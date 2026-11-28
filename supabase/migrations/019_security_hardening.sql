-- Require AAL2 for all application data and every SECURITY DEFINER API function.
create or replace function private.require_aal2()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if (select auth.jwt()->>'aal') is distinct from 'aal2' then
    raise exception 'mfa_required' using errcode = '42501';
  end if;
end;
$$;
revoke all on function private.require_aal2() from public, anon, authenticated;

-- Helper functions used by policies must not reveal couple membership to AAL1 sessions.
create or replace function public.current_couple_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select cm.couple_id
  from public.couple_members cm
  where cm.user_id = (select auth.uid())
    and (select auth.jwt()->>'aal') = 'aal2';
$$;

create or replace function public.is_couple_member(p_couple_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.couple_members cm
    where cm.user_id = (select auth.uid())
      and cm.couple_id = p_couple_id
      and (select auth.jwt()->>'aal') = 'aal2'
  );
$$;

create or replace function public.current_partner_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select other.user_id
  from public.couple_members me
  join public.couple_members other
    on other.couple_id = me.couple_id and other.user_id <> me.user_id
  where me.user_id = (select auth.uid())
    and (select auth.jwt()->>'aal') = 'aal2';
$$;

create or replace function public.search_profile_by_username(p_username text)
returns table (id uuid, name text, username text, bio text, photo_path text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_name text;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  perform private.require_aal2();
  perform private.check_rate_limit('username_search', 20, interval '10 minutes');

  if exists (select 1 from public.couple_members cm where cm.user_id = v_uid) then
    return;
  end if;

  v_name := regexp_replace(lower(btrim(coalesce(p_username, ''))), '^@', '');
  if v_name !~ '^[a-z0-9_]{3,20}$' then
    return;
  end if;

  return query
    select p.id, p.name, p.username, p.bio, p.photo_path
    from public.profiles p
    where p.username = v_name
      and p.id <> v_uid
      and not exists (select 1 from public.couple_members cm where cm.user_id = p.id);
end;
$$;

create or replace function public.send_pair_request(p_receiver_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  perform private.require_aal2();
  perform private.check_rate_limit('pair_request_send', 5, interval '1 hour');

  if p_receiver_id is null or p_receiver_id = v_uid then
    raise exception 'invalid_receiver' using errcode = '22023';
  end if;
  if not exists (select 1 from public.profiles where id = v_uid) then
    raise exception 'profile_required' using errcode = '55000';
  end if;
  if not exists (select 1 from public.profiles where id = p_receiver_id) then
    raise exception 'receiver_not_found' using errcode = 'P0002';
  end if;
  if exists (select 1 from public.couple_members where user_id in (v_uid, p_receiver_id)) then
    raise exception 'already_paired' using errcode = '55000';
  end if;
  if exists (
    select 1 from public.pair_requests pr
    where pr.status = 'pending'
      and ((pr.sender_id = v_uid and pr.receiver_id = p_receiver_id)
        or (pr.sender_id = p_receiver_id and pr.receiver_id = v_uid))
  ) then
    raise exception 'request_already_pending' using errcode = '55000';
  end if;

  insert into public.pair_requests (sender_id, receiver_id)
  values (v_uid, p_receiver_id)
  returning id into v_id;
  perform private.notify(p_receiver_id, v_uid, 'pair_request_received', 'pair_request', v_id);
  return v_id;
end;
$$;

create or replace function public.respond_pair_request(p_request_id uuid, p_accept boolean)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_req public.pair_requests%rowtype;
  v_couple uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  perform private.require_aal2();
  if p_accept is null then
    raise exception 'invalid_answer' using errcode = '22023';
  end if;

  select * into v_req from public.pair_requests where id = p_request_id for update;
  if not found or v_uid not in (v_req.sender_id, v_req.receiver_id) then
    raise exception 'request_not_found' using errcode = 'P0002';
  end if;
  if v_req.receiver_id <> v_uid then
    raise exception 'only_receiver_can_answer' using errcode = '42501';
  end if;
  if v_req.status <> 'pending' then
    raise exception 'request_not_pending' using errcode = '55000';
  end if;
  if not p_accept then
    update public.pair_requests set status = 'declined', responded_at = now() where id = v_req.id;
    return null;
  end if;
  if exists (
    select 1 from public.couple_members
    where user_id in (v_req.sender_id, v_req.receiver_id)
  ) then
    raise exception 'already_paired' using errcode = '55000';
  end if;

  select c.id into v_couple
  from public.couples c
  where c.member_a = least(v_req.sender_id, v_req.receiver_id)
    and c.member_b = greatest(v_req.sender_id, v_req.receiver_id)
  for update;

  if v_couple is null then
    insert into public.couples (member_a, member_b, pair_request_id)
    values (least(v_req.sender_id, v_req.receiver_id),
            greatest(v_req.sender_id, v_req.receiver_id),
            v_req.id)
    returning id into v_couple;
  else
    insert into public.couple_members (user_id, couple_id)
    values (v_req.sender_id, v_couple), (v_req.receiver_id, v_couple);
  end if;

  update public.pair_requests set status = 'accepted', responded_at = now() where id = v_req.id;
  perform private.notify(v_req.sender_id, v_uid, 'paired', 'couple', v_couple);
  perform private.notify(v_req.receiver_id, v_uid, 'paired', 'couple', v_couple);
  return v_couple;
end;
$$;

create or replace function public.get_my_pair_requests()
returns table (
  request_id uuid, direction text, status text, created_at timestamptz,
  other_id uuid, other_name text, other_username text, other_bio text, other_photo_path text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  perform private.require_aal2();
  return query
    select pr.id,
           case when pr.receiver_id = (select auth.uid()) then 'incoming' else 'outgoing' end,
           pr.status,
           pr.created_at,
           o.id, o.name, o.username, o.bio, o.photo_path
    from public.pair_requests pr
    join public.profiles o
      on o.id = case when pr.receiver_id = (select auth.uid()) then pr.sender_id else pr.receiver_id end
    where pr.status = 'pending'
      and (select auth.uid()) in (pr.sender_id, pr.receiver_id)
    order by pr.created_at desc;
end;
$$;

create or replace function public.confirm_date(p_date_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_date public.dates%rowtype;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  perform private.require_aal2();

  select * into v_date from public.dates where id = p_date_id for update;
  if not found or not exists (
    select 1 from public.couple_members cm where cm.user_id = v_uid and cm.couple_id = v_date.couple_id
  ) then
    raise exception 'date_not_found' using errcode = 'P0002';
  end if;
  if v_date.created_by = v_uid then
    raise exception 'creator_cannot_confirm' using errcode = '42501';
  end if;
  if v_date.status <> 'pending' then
    raise exception 'date_not_pending' using errcode = '55000';
  end if;
  update public.dates
     set status = 'confirmed', confirmed_by = v_uid, confirmed_at = now()
   where id = v_date.id;
  perform private.notify(v_date.created_by, v_uid, 'date_confirmed', 'date', v_date.id);
end;
$$;

create or replace function public.cancel_date(p_date_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_date public.dates%rowtype;
  v_partner uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  perform private.require_aal2();

  select * into v_date from public.dates where id = p_date_id for update;
  if not found or not exists (
    select 1 from public.couple_members cm where cm.user_id = v_uid and cm.couple_id = v_date.couple_id
  ) then
    raise exception 'date_not_found' using errcode = 'P0002';
  end if;
  if v_date.created_by <> v_uid then
    raise exception 'only_creator_can_cancel' using errcode = '42501';
  end if;
  if v_date.status <> 'pending' then
    raise exception 'date_not_pending' using errcode = '55000';
  end if;
  update public.dates set status = 'cancelled' where id = v_date.id;
  select cm.user_id into v_partner
    from public.couple_members cm
   where cm.couple_id = v_date.couple_id and cm.user_id <> v_uid;
  if v_partner is not null then
    perform private.notify(v_partner, v_uid, 'date_cancelled', 'date', v_date.id);
  end if;
end;
$$;

create or replace function public.suggest_date_change(p_date_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_date public.dates%rowtype;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  perform private.require_aal2();

  select * into v_date from public.dates where id = p_date_id for update;
  if not found or not exists (
    select 1 from public.couple_members cm where cm.user_id = v_uid and cm.couple_id = v_date.couple_id
  ) then
    raise exception 'date_not_found' using errcode = 'P0002';
  end if;
  if v_date.created_by = v_uid then
    raise exception 'creator_cannot_suggest' using errcode = '42501';
  end if;
  if v_date.status <> 'pending' then
    raise exception 'date_not_pending' using errcode = '55000';
  end if;
  update public.dates set status = 'changed' where id = v_date.id;
  perform private.notify(v_date.created_by, v_uid, 'date_changed', 'date', v_date.id);
end;
$$;

create or replace function public.revise_date_request(
  p_date_id uuid, p_name text, p_day date, p_start_time time, p_time_label text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_date public.dates%rowtype;
  v_partner uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  perform private.require_aal2();
  if p_day is null or p_start_time is null
     or char_length(coalesce(p_name, '')) > 80
     or char_length(coalesce(p_time_label, '')) > 40 then
    raise exception 'invalid_date_details' using errcode = '22023';
  end if;

  select * into v_date from public.dates where id = p_date_id for update;
  if not found or not exists (
    select 1 from public.couple_members cm where cm.user_id = v_uid and cm.couple_id = v_date.couple_id
  ) then
    raise exception 'date_not_found' using errcode = 'P0002';
  end if;
  if v_date.created_by <> v_uid then
    raise exception 'only_creator_can_revise' using errcode = '42501';
  end if;
  if v_date.status <> 'changed' then
    raise exception 'date_not_changed' using errcode = '55000';
  end if;
  update public.dates
     set name = nullif(btrim(p_name), ''),
         day = p_day,
         start_time = p_start_time,
         time_label = nullif(btrim(p_time_label), ''),
         status = 'pending'
   where id = v_date.id;
  select cm.user_id into v_partner
    from public.couple_members cm
   where cm.couple_id = v_date.couple_id and cm.user_id <> v_uid;
  if v_partner is not null then
    perform private.notify(v_partner, v_uid, 'date_changed', 'date', v_date.id);
  end if;
end;
$$;

create or replace function public.unpair_current_couple()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_couple_id uuid;
  v_member_a uuid;
  v_member_b uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  perform private.require_aal2();

  select cm.couple_id, c.member_a, c.member_b
    into v_couple_id, v_member_a, v_member_b
    from public.couple_members cm
    join public.couples c on c.id = cm.couple_id
   where cm.user_id = v_uid
   for update of cm, c;
  if v_couple_id is null then
    raise exception 'not_paired' using errcode = '55000';
  end if;

  update public.pair_requests
     set status = 'declined', responded_at = now()
   where status = 'pending'
     and sender_id in (v_member_a, v_member_b)
     and receiver_id in (v_member_a, v_member_b);
  delete from public.couple_members where couple_id = v_couple_id;
  return v_couple_id;
end;
$$;

create or replace function public.get_explore_posts()
returns table (id uuid, category text, content text, created_at timestamptz, is_own boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  perform private.require_aal2();
  return query
    select ep.id, ep.category, ep.content, ep.created_at,
           coalesce(ep.author_id = (select auth.uid()), false)
      from public.explore_posts ep
     order by ep.created_at desc, ep.id desc;
end;
$$;

create or replace function public.create_explore_post(p_category text, p_content text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_post_id uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  perform private.require_aal2();
  if p_category not in ('social_media', 'sunnah', 'intentional_love')
     or char_length(btrim(coalesce(p_content, ''))) not between 1 and 500 then
    raise exception 'invalid_explore_post' using errcode = '22023';
  end if;
  perform private.check_rate_limit('explore_post', 5, interval '1 hour');
  insert into public.explore_posts (category, content, author_id)
  values (p_category, btrim(p_content), v_uid)
  returning id into v_post_id;
  return v_post_id;
end;
$$;

create or replace function public.delete_explore_post(p_post_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  perform private.require_aal2();
  delete from public.explore_posts where id = p_post_id and author_id = v_uid;
  return found;
end;
$$;

revoke all on function public.search_profile_by_username(text) from public, anon, authenticated;
revoke all on function public.send_pair_request(uuid) from public, anon, authenticated;
revoke all on function public.respond_pair_request(uuid, boolean) from public, anon, authenticated;
revoke all on function public.get_my_pair_requests() from public, anon, authenticated;
revoke all on function public.confirm_date(uuid) from public, anon, authenticated;
revoke all on function public.cancel_date(uuid) from public, anon, authenticated;
revoke all on function public.suggest_date_change(uuid) from public, anon, authenticated;
revoke all on function public.revise_date_request(uuid, text, date, time, text) from public, anon, authenticated;
revoke all on function public.unpair_current_couple() from public, anon, authenticated;
revoke all on function public.get_explore_posts() from public, anon, authenticated;
revoke all on function public.create_explore_post(text, text) from public, anon, authenticated;
revoke all on function public.delete_explore_post(uuid) from public, anon, authenticated;
grant execute on function public.search_profile_by_username(text) to authenticated;
grant execute on function public.send_pair_request(uuid) to authenticated;
grant execute on function public.respond_pair_request(uuid, boolean) to authenticated;
grant execute on function public.get_my_pair_requests() to authenticated;
grant execute on function public.confirm_date(uuid) to authenticated;
grant execute on function public.cancel_date(uuid) to authenticated;
grant execute on function public.suggest_date_change(uuid) to authenticated;
grant execute on function public.revise_date_request(uuid, text, date, time, text) to authenticated;
grant execute on function public.unpair_current_couple() to authenticated;
grant execute on function public.get_explore_posts() to authenticated;
grant execute on function public.create_explore_post(text, text) to authenticated;
grant execute on function public.delete_explore_post(uuid) to authenticated;

-- Existing pair data stays in place, but neither account can access it until they pair again.
do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'profiles', 'pair_requests', 'couples', 'couple_members', 'places', 'dates',
    'albums', 'photos', 'notifications', 'date_options', 'important_dates', 'explore_posts'
  ] loop
    execute format(
      'create policy require_aal2 on public.%I as restrictive for all to authenticated using ((select auth.jwt()->>''aal'') = ''aal2'') with check ((select auth.jwt()->>''aal'') = ''aal2'')',
      table_name
    );
  end loop;
end $$;

-- Only album creators can remove albums, and only if every contained photo is theirs.
drop policy if exists albums_delete_couple on public.albums;
create policy albums_delete_creator on public.albums
  for delete to authenticated
  using (couple_id = (select public.current_couple_id()) and created_by = (select auth.uid()));

drop policy if exists photos_delete_couple on public.photos;
create policy photos_delete_uploader on public.photos
  for delete to authenticated
  using (couple_id = (select public.current_couple_id()) and uploaded_by = (select auth.uid()));

create or replace function public.guard_album_delete()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.photos p
    where p.album_id = old.id and p.uploaded_by <> (select auth.uid())
  ) then
    raise exception 'album_contains_partner_photos' using errcode = '42501';
  end if;
  return old;
end;
$$;
revoke all on function public.guard_album_delete() from public, anon, authenticated;
drop trigger if exists albums_guard_delete on public.albums;
create trigger albums_guard_delete
  before delete on public.albums
  for each row execute function public.guard_album_delete();

-- Storage writes and deletes happen through authenticated server actions only.
drop policy if exists photos_avatars_insert on storage.objects;
drop policy if exists photos_avatars_delete on storage.objects;
drop policy if exists photos_couple_insert on storage.objects;
drop policy if exists photos_couple_delete on storage.objects;
update storage.buckets
   set file_size_limit = 409600,
       allowed_mime_types = array['image/jpeg']
 where id = 'photos';
create policy photos_require_aal2 on storage.objects
  as restrictive for all to authenticated
  using ((select auth.jwt()->>'aal') = 'aal2')
  with check ((select auth.jwt()->>'aal') = 'aal2');

-- Explore is private to authenticated accounts; all writes use the checked/rate-limited RPCs.
revoke all on public.explore_posts from anon, authenticated;
grant select (id, category, content, created_at) on public.explore_posts to authenticated;
create policy explore_posts_authenticated_read on public.explore_posts
  for select to authenticated using (true);
create policy explore_posts_owner_delete on public.explore_posts
  for delete to authenticated using (author_id = (select auth.uid()));
drop policy if exists explore_posts_public_read on public.explore_posts;
drop policy if exists explore_posts_authenticated_insert on public.explore_posts;

-- Calendar text rejects control characters even when clients bypass form validation.
alter table public.dates
  add constraint dates_calendar_text_no_controls
  check ((name is null or name !~ '[[:cntrl:]]') and (food is null or food !~ '[[:cntrl:]]'))
  not valid;
alter table public.places
  add constraint places_calendar_text_no_controls
  check ((name is null or name !~ '[[:cntrl:]]') and (address is null or address !~ '[[:cntrl:]]'))
  not valid;
