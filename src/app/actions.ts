"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient as createAuthClient } from "@supabase/supabase-js";
import { z } from "zod";
import { requireUser } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { EMAIL_DELIVERY_PAUSED, sendAppEmail } from "@/lib/notifications/email";
import type { ActionState } from "@/lib/action-state";
import { albumSchema, dateSchema, explorePostSchema, importantDateSchema, profileSchema } from "@/lib/validation/forms";
import { MAX_MEMORY_PHOTOS, MAX_PHOTO_BYTES, MAX_THUMBNAIL_BYTES } from "@/lib/photo-limits";
import { DATE_OPTION_CATEGORIES } from "@/lib/date-options";
import { normalizeJpeg } from "@/lib/images/normalize-jpeg";
import { t } from "@/lib/text";

function value(formData: FormData, key: string): string {
  const field = formData.get(key);
  return typeof field === "string" ? field : "";
}

async function uploadAvatar(
  formData: FormData,
  userId: string,
): Promise<string | null> {
  const photo = formData.get("photo");
  if (!(photo instanceof File) || photo.size === 0) return null;
  const bytes = await normalizeJpeg(photo, "Profile photo");
  const path = `avatars/${userId}/${crypto.randomUUID()}.jpg`;
  const { error } = await createAdminClient().storage.from("photos").upload(path, bytes, {
    contentType: "image/jpeg",
    cacheControl: "3600",
    upsert: false,
  });
  if (error) {
    console.error("Profile photo upload failed.", error);
    throw new Error("Profile photo upload failed. Please try again.");
  }
  return path;
}

function nullableNumber(input: string): number | null {
  return input === "" ? null : Number(input);
}

function fail(message: string): ActionState {
  return { error: message };
}

function databaseMessage(message: string): string {
  if (/duplicate key|unique constraint/i.test(message)) return "That username or request is already in use.";
  if (/maps_url|Google Maps/i.test(message)) return "Use a valid Google Maps link, or leave the link blank.";
  if (/not_authenticated|JWT/i.test(message)) return "Your session expired. Please sign in again.";
  if (/rate_limited/i.test(message)) return t.explore.rateLimited;
  if (/not paired|couple/i.test(message)) return "Pair your accounts before using this feature.";
  return "We could not save that just now. Please check the details and try again.";
}

function logDatabaseError(context: string, error: unknown) {
  console.error(`${context}.`, error);
}

function failDatabase(context: string, error: { message: string }): ActionState {
  logDatabaseError(context, error);
  return fail(databaseMessage(error.message));
}

export async function signOut() {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut();
  if (error) {
    logDatabaseError("Could not sign out", error);
    throw new Error("We could not sign out. Please try again.");
  }
  redirect("/login");
}

export async function signOutEverywhere() {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut({ scope: "global" });
  if (error) {
    logDatabaseError("Could not sign out of all devices", error);
    throw new Error("We could not sign out of all devices. Please try again.");
  }
  redirect("/login");
}

export async function unpairCurrentCouple(): Promise<never> {
  await requireUser();
  const supabase = await createClient();
  const { error } = await supabase.rpc("unpair_current_couple");
  if (error) {
    logDatabaseError("Could not unpair accounts", error);
    throw new Error("We could not unpair these accounts. Please try again.");
  }
  for (const path of ["/", "/pair", "/profile", "/us", "/memories", "/dates", "/notifications", "/settings"]) {
    revalidatePath(path);
  }
  redirect("/pair?unpaired=1");
}

export async function saveProfile(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const parsed = profileSchema.safeParse({
    name: value(formData, "name"),
    username: value(formData, "username"),
    bio: value(formData, "bio"),
    birthDay: nullableNumber(value(formData, "birth_day")),
    birthMonth: nullableNumber(value(formData, "birth_month")),
    birthYear: nullableNumber(value(formData, "birth_year")),
  });
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check your profile details.");
  if ((parsed.data.birthDay === null) !== (parsed.data.birthMonth === null)) {
    return fail("Choose both the day and month for your birthday.");
  }

  const supabase = await createClient();
  let photoPath: string | null;
  try {
    photoPath = await uploadAvatar(formData, user.id);
  } catch (error) {
    if (error instanceof Error) return fail(error.message);
    throw error;
  }
  const { error } = await supabase.from("profiles").insert({
      id: user.id,
      name: parsed.data.name,
      username: parsed.data.username,
      bio: parsed.data.bio || null,
      birth_day: parsed.data.birthDay,
      birth_month: parsed.data.birthMonth,
      birth_year: parsed.data.birthYear,
      ...(photoPath ? { photo_path: photoPath } : {}),
    });
  if (error) {
    if (photoPath) {
      const { error: cleanupError } = await createAdminClient().storage.from("photos").remove([photoPath]);
      if (cleanupError) logDatabaseError("Temporary avatar cleanup failed", cleanupError);
    }
    return failDatabase("Profile save failed", error);
  }
  revalidatePath("/");
  redirect("/pair?optional=1");
}

export async function sendPairRequest(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const receiverId = z.string().uuid().safeParse(value(formData, "receiver_id"));
  if (!receiverId.success) return fail("Choose a valid profile first.");
  await requireUser();
  const supabase = await createClient();
  const { error } = await supabase.rpc("send_pair_request", { p_receiver_id: receiverId.data });
  if (error) {
    return failDatabase("Pair request failed", error);
  }
  const emailSent = await sendAppEmail(receiverId.data, "pair_request_received");
  revalidatePath("/pair");
  redirect(`/pair?sent=1${emailSent ? "" : "&email=not-sent"}`);
}

export async function respondPairRequest(formData: FormData) {
  const requestId = z.string().uuid().safeParse(value(formData, "request_id"));
  const acceptValue = value(formData, "accept");
  if (acceptValue !== "true" && acceptValue !== "false") throw new Error("Choose whether to accept or decline the request.");
  const accept = acceptValue === "true";
  if (!requestId.success) throw new Error("Invalid pairing request.");
  await requireUser();
  const supabase = await createClient();
  const { data: coupleId, error } = await supabase.rpc("respond_pair_request", {
    p_request_id: requestId.data,
    p_accept: accept,
  });
  if (error) {
    logDatabaseError("Could not respond to pairing request", error);
    throw new Error(databaseMessage(error.message));
  }
  if (accept && coupleId) {
    const { data: members, error: membersError } = await supabase
      .from("couple_members")
      .select("user_id")
      .eq("couple_id", coupleId);
    if (membersError) {
      logDatabaseError("Pairing succeeded, but notification recipients could not be loaded", membersError);
      throw new Error("Pairing succeeded, but notifications could not be prepared. Please refresh.");
    }
    await Promise.all((members ?? []).map((member) => sendAppEmail(member.user_id, "paired")));
  }
  revalidatePath("/");
  revalidatePath("/pair");
  redirect(accept ? "/" : "/pair?declined=1");
}

export async function createDate(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const raw = {
    name: value(formData, "name"),
    mood: value(formData, "mood"),
    activity: value(formData, "activity"),
    placeId: value(formData, "place_id") || undefined,
    placeName: value(formData, "place_name"),
    address: value(formData, "address"),
    mapsUrl: value(formData, "maps_url"),
    savePlace: value(formData, "save_place") === "true",
    food: value(formData, "food"),
    day: value(formData, "day"),
    startTime: value(formData, "start_time"),
    timeLabel: value(formData, "time_label"),
    creatorOutfitStyle: value(formData, "creator_outfit_style"),
    creatorOutfitColor: value(formData, "creator_outfit_color"),
    partnerOutfitStyle: value(formData, "partner_outfit_style"),
    partnerOutfitColor: value(formData, "partner_outfit_color"),
  };
  const parsed = dateSchema.safeParse(raw);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check your date plan.");
  if (!parsed.data.placeId && !parsed.data.placeName) return fail("Name the place for your date.");
  await requireUser();
  const supabase = await createClient();
  const { data: partnerId, error: partnerError } = await supabase.rpc("current_partner_id");
  if (partnerError || !partnerId) return fail("Pair your accounts before planning a date.");
  let placeId = parsed.data.placeId;
  let createdPlaceId: string | null = null;
  if (placeId) {
    const { data: place, error } = await supabase.from("places").select("id").eq("id", placeId).maybeSingle();
    if (error) return failDatabase("Could not load the saved place", error);
    if (!place) return fail("That saved place is no longer available.");
  } else {
    const { data: place, error } = await supabase
      .from("places")
      .insert({
        name: parsed.data.placeName,
        address: parsed.data.address || null,
        maps_url: parsed.data.mapsUrl,
        saved: parsed.data.savePlace,
      })
      .select("id")
      .single();
    if (error || !place) {
      if (error) return failDatabase("Could not save the place", error);
      return fail(databaseMessage("Place was not saved."));
    }
    placeId = place.id;
    createdPlaceId = place.id;
  }

  const { data: date, error } = await supabase
    .from("dates")
    .insert({
      name: parsed.data.name || null,
      mood: parsed.data.mood,
      activity: parsed.data.activity,
      place_id: placeId,
      food: parsed.data.food,
      day: parsed.data.day,
      start_time: parsed.data.startTime,
      time_label: parsed.data.timeLabel,
      creator_outfit_style: parsed.data.creatorOutfitStyle || null,
      creator_outfit_color: parsed.data.creatorOutfitColor || null,
      partner_outfit_style: parsed.data.partnerOutfitStyle || null,
      partner_outfit_color: parsed.data.partnerOutfitColor || null,
    })
    .select("id")
    .single();
  if (error || !date) {
    if (createdPlaceId && !parsed.data.savePlace) {
      const { error: cleanupError } = await supabase.from("places").delete().eq("id", createdPlaceId);
      if (cleanupError) {
        logDatabaseError("Temporary place cleanup failed", cleanupError);
      }
    }
    if (error) logDatabaseError("Date save failed", error);
    return fail(databaseMessage(error?.message ?? "Date was not saved."));
  }
  const emailSent = await sendAppEmail(partnerId, "date_requested", date.id);
  revalidatePath("/");
  revalidatePath("/profile");
  revalidatePath("/us");
  revalidatePath("/notifications");
  redirect(`/dates/${date.id}${emailSent ? "" : "?email=not-sent"}`);
}

export async function manageDateOption(
  categoryValue: string,
  operationValue: string,
  optionIdValue: string,
  labelValue: string,
): Promise<ActionState> {
  const category = z.enum(DATE_OPTION_CATEGORIES).safeParse(categoryValue);
  const operation = z.enum(["add", "rename", "delete"]).safeParse(operationValue);
  if (!category.success || !operation.success) return fail("Choose a valid date-planning option.");

  const label = labelValue.trim();
  if (operation.data !== "delete" && (!label || label.length > 40)) {
    return fail("Choices must be between 1 and 40 characters.");
  }
  const optionId = operation.data === "add" ? null : z.string().uuid().safeParse(optionIdValue);
  if (optionId && !optionId.success) return fail("Choose a valid date-planning option.");

  await requireUser();
  const supabase = await createClient();
  const { data: coupleId, error: coupleError } = await supabase.rpc("current_couple_id");
  if (coupleError || !coupleId) return fail("Pair your accounts before managing date choices.");

  if (operation.data === "add") {
    const { data: lastOption, error: sortError } = await supabase
      .from("date_options")
      .select("sort_order")
      .eq("category", category.data)
      .order("sort_order", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (sortError) return fail("Could not load this group's choices.");
    const { error } = await supabase.from("date_options").insert({
      couple_id: coupleId,
      category: category.data,
      label,
      sort_order: (lastOption?.sort_order ?? -1) + 1,
    });
    if (error) {
      return fail(/duplicate key|unique constraint/i.test(error.message)
        ? "That choice already exists in this group."
        : "Could not add that choice. Please try again.");
    }
  } else if (operation.data === "rename" && optionId && optionId.success) {
    const { data, error } = await supabase
      .from("date_options")
      .update({ label })
      .eq("id", optionId.data)
      .eq("category", category.data)
      .select("id")
      .maybeSingle();
    if (error) {
      return fail(/duplicate key|unique constraint/i.test(error.message)
        ? "That choice already exists in this group."
        : "Could not rename that choice. Please try again.");
    }
    if (!data) return fail("That choice is no longer available.");
  } else if (operation.data === "delete" && optionId && optionId.success) {
    const { count, error: countError } = await supabase
      .from("date_options")
      .select("id", { count: "exact", head: true })
      .eq("category", category.data);
    if (countError) return fail("Could not check this group's choices.");
    if ((count ?? 0) <= 1) return fail("Keep at least one choice in each group.");
    const { data, error } = await supabase
      .from("date_options")
      .delete()
      .eq("id", optionId.data)
      .eq("category", category.data)
      .select("id")
      .maybeSingle();
    if (error) return fail("Could not delete that choice. Please try again.");
    if (!data) return fail("That choice is no longer available.");
  }

  revalidatePath("/dates/new");
  return { error: null, success: operation.data === "delete" ? "Choice deleted." : "Choices saved." };
}

export async function updateDate(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const dateId = z.string().uuid().safeParse(value(formData, "date_id"));
  const day = z.iso.date().safeParse(value(formData, "day"));
  const startTime = value(formData, "start_time");
  if (!dateId.success || !day.success || !/^\d{2}:\d{2}$/.test(startTime)) {
    return fail("Check the date and time.");
  }
  const user = await requireUser();
  const supabase = await createClient();
  const { data: date, error: dateError } = await supabase
    .from("dates")
    .select("created_by")
    .eq("id", dateId.data)
    .maybeSingle();
  if (dateError || !date) return fail("No pending date request was available to edit.");
  if (date.created_by !== user.id) return fail("Only the person who planned this date can edit it.");
  const { data, error } = await supabase
    .from("dates")
    .update({
      name: value(formData, "name").slice(0, 80) || null,
      day: day.data,
      start_time: startTime,
      time_label: value(formData, "time_label").slice(0, 40),
    })
    .eq("id", dateId.data)
    .eq("status", "pending")
    .select("id")
    .maybeSingle();
  if (error) return failDatabase("Could not update the date request", error);
  if (!data) return fail("No pending date request was available to edit.");
  const { data: partnerId, error: partnerError } = await supabase.rpc("current_partner_id");
  if (partnerError) return fail("Your update was saved, but we could not prepare its email notification.");
  if (partnerId) await sendAppEmail(partnerId, "date_changed", dateId.data);
  revalidatePath("/");
  revalidatePath(`/dates/${dateId.data}`);
  return { error: null, success: "Your date request is updated." };
}

export async function reviseDate(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const dateId = z.string().uuid().safeParse(value(formData, "date_id"));
  const day = z.iso.date().safeParse(value(formData, "day"));
  const startTime = value(formData, "start_time");
  const name = value(formData, "name").slice(0, 80);
  const timeLabel = value(formData, "time_label").slice(0, 40);
  if (!dateId.success || !day.success || !/^\d{2}:\d{2}$/.test(startTime)) {
    return fail("Check the date and time.");
  }
  const supabase = await createClient();
  await requireUser();
  const { data: partnerId, error: partnerError } = await supabase.rpc("current_partner_id");
  if (partnerError || !partnerId) return fail("Could not verify your partner.");
  const { error } = await supabase.rpc("revise_date_request", {
    p_date_id: dateId.data,
    p_name: name,
    p_day: day.data,
    p_start_time: startTime,
    p_time_label: timeLabel,
  });
  if (error) return failDatabase("Could not send the updated date request", error);
  await sendAppEmail(partnerId, "date_changed", dateId.data);
  revalidatePath("/");
  revalidatePath(`/dates/${dateId.data}`);
  revalidatePath("/notifications");
  return { error: null, success: "Your updated date request is on its way." };
}

export async function suggestDateChange(formData: FormData) {
  const dateId = z.string().uuid().safeParse(value(formData, "date_id"));
  if (!dateId.success) throw new Error("Invalid date request.");
  await requireUser();
  const supabase = await createClient();
  const { data: date, error: dateError } = await supabase.from("dates").select("created_by").eq("id", dateId.data).maybeSingle();
  if (dateError || !date) {
    if (dateError) logDatabaseError("Could not load the date request", dateError);
    throw new Error("Date request not found.");
  }
  const { error } = await supabase.rpc("suggest_date_change", { p_date_id: dateId.data });
  if (error) {
    logDatabaseError("Could not suggest a date change", error);
    throw new Error(databaseMessage(error.message));
  }
  await sendAppEmail(date.created_by, "date_changed", dateId.data);
  revalidatePath("/");
  revalidatePath(`/dates/${dateId.data}`);
  revalidatePath("/notifications");
  redirect(`/dates/${dateId.data}`);
}

export async function confirmDate(formData: FormData) {
  const dateId = z.string().uuid().safeParse(value(formData, "date_id"));
  if (!dateId.success) throw new Error("Invalid date request.");
  await requireUser();
  const supabase = await createClient();
  const { data: date, error: dateError } = await supabase.from("dates").select("created_by").eq("id", dateId.data).maybeSingle();
  if (dateError || !date) {
    if (dateError) logDatabaseError("Could not load the date request", dateError);
    throw new Error("Date request not found.");
  }
  const { error } = await supabase.rpc("confirm_date", { p_date_id: dateId.data });
  if (error) {
    logDatabaseError("Could not confirm the date", error);
    throw new Error(databaseMessage(error.message));
  }
  const emailSent = await sendAppEmail(date.created_by, "date_confirmed", dateId.data);
  revalidatePath("/");
  revalidatePath(`/dates/${dateId.data}`);
  revalidatePath("/notifications");
  redirect(`/dates/${dateId.data}${emailSent ? "" : "?email=not-sent"}`);
}

export async function cancelDate(formData: FormData) {
  const dateId = z.string().uuid().safeParse(value(formData, "date_id"));
  if (!dateId.success) throw new Error("Invalid date request.");
  await requireUser();
  const supabase = await createClient();
  const { data: partnerId, error: partnerError } = await supabase.rpc("current_partner_id");
  if (partnerError) {
    logDatabaseError("Could not verify the date partner", partnerError);
    throw new Error("Could not verify the date partner.");
  }
  const { error } = await supabase.rpc("cancel_date", { p_date_id: dateId.data });
  if (error) {
    logDatabaseError("Could not cancel the date", error);
    throw new Error(databaseMessage(error.message));
  }
  if (partnerId) await sendAppEmail(partnerId, "date_cancelled", dateId.data);
  revalidatePath("/");
  revalidatePath(`/dates/${dateId.data}`);
  revalidatePath("/notifications");
  redirect("/");
}

export async function createAlbum(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = albumSchema.safeParse({
    title: value(formData, "title"),
    albumDate: value(formData, "album_date"),
  });
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the album details.");
  await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("albums")
    .insert({ title: parsed.data.title, album_date: parsed.data.albumDate })
    .select("id")
    .single();
  if (error || !data) {
    if (error) return failDatabase("Album creation failed", error);
    return fail(databaseMessage("Album was not created."));
  }
  revalidatePath("/memories");
  revalidatePath("/profile");
  revalidatePath("/us");
  redirect(`/memories/${data.id}`);
}

export async function createExplorePost(_previous: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const parsed = explorePostSchema.safeParse({
    category: value(formData, "category"),
    content: value(formData, "content"),
  });
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? t.explore.checkPost);

  const supabase = await createClient();
  const { error } = await supabase.rpc("create_explore_post", {
    p_category: parsed.data.category,
    p_content: parsed.data.content,
  });
  if (error) {
    return failDatabase("Explore post creation failed", error);
  }

  revalidatePath("/explore");
  return { error: null, success: t.explore.postSaved };
}

export async function deleteExplorePost(_previous: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const postId = z.string().uuid().safeParse(value(formData, "post_id"));
  if (!postId.success) return fail("Choose a valid reminder.");

  const supabase = await createClient();
  const { data: deleted, error } = await supabase.rpc("delete_explore_post", { p_post_id: postId.data });
  if (error) {
    return failDatabase("Explore post deletion failed", error);
  }
  if (!deleted) return fail("This reminder is no longer available.");
  revalidatePath("/explore");
  return { error: null, success: t.explore.deleted };
}

export async function createImportantDate(_previous: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const parsed = importantDateSchema.safeParse({
    what: value(formData, "what"),
    date: value(formData, "date"),
  });
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? t.importantDates.required);
  }

  const supabase = await createClient();
  const { error } = await supabase.from("important_dates").insert({
    event_name: parsed.data.what,
    event_date: parsed.data.date,
  });
  if (error) return failDatabase("Could not save the important date", error);

  revalidatePath("/important-dates");
  revalidatePath("/");
  return { error: null, success: t.importantDates.saved };
}

export async function updateAlbum(
  albumId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsedId = z.string().uuid().safeParse(albumId);
  const parsedAlbum = albumSchema.safeParse({
    title: value(formData, "title"),
    albumDate: value(formData, "album_date"),
  });
  if (!parsedId.success) return fail("Choose a valid album.");
  if (!parsedAlbum.success) return fail(parsedAlbum.error.issues[0]?.message ?? "Check the album details.");

  await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("albums")
    .update({ title: parsedAlbum.data.title, album_date: parsedAlbum.data.albumDate })
    .eq("id", parsedId.data)
    .select("id")
    .maybeSingle();
  if (error) return failDatabase("Could not update album details", error);
  if (!data) return fail("This album is no longer available.");

  revalidatePath(`/memories/${parsedId.data}`);
  revalidatePath("/memories");
  return { error: null, success: "Album details saved." };
}

export async function deleteAlbum(albumId: string): Promise<never> {
  const parsedId = z.string().uuid().safeParse(albumId);
  if (!parsedId.success) throw new Error("Choose a valid album.");
  await requireUser();
  const supabase = await createClient();
  const { data: photos, error: photosError } = await supabase
    .from("photos")
    .select("storage_path, thumb_path")
    .eq("album_id", parsedId.data);
  if (photosError) {
    logDatabaseError("Could not prepare album deletion", photosError);
    throw new Error("We could not prepare this album for deletion.");
  }

  const { data: deletedAlbum, error: deleteError } = await supabase
    .from("albums")
    .delete()
    .eq("id", parsedId.data)
    .select("id")
    .maybeSingle();
  if (deleteError) {
    logDatabaseError("Could not delete album", deleteError);
    throw new Error("We could not delete this album. It may contain photos added by your partner.");
  }
  if (!deletedAlbum) throw new Error("This album is no longer available.");

  const paths = [...new Set((photos ?? []).flatMap((photo) => [photo.storage_path, photo.thumb_path].filter((path): path is string => Boolean(path))))];
  const { error: cleanupError } = paths.length
    ? await createAdminClient().storage.from("photos").remove(paths)
    : { error: null };
  if (cleanupError) logDatabaseError("Album storage cleanup failed", cleanupError);
  revalidatePath("/memories");
  revalidatePath(`/memories/${parsedId.data}`);
  revalidatePath("/profile");
  revalidatePath("/us");
  redirect(cleanupError ? "/memories?cleanup=failed" : "/memories?deleted=album");
}

async function getCoupleId(userId: string): Promise<string> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("couple_members").select("couple_id").eq("user_id", userId).maybeSingle();
  if (error) {
    logDatabaseError("Could not verify couple membership", error);
    throw new Error("We could not verify your account pairing. Please try again.");
  }
  if (!data) throw new Error("Pair your accounts before adding photos.");
  return data.couple_id;
}

async function validatedJpeg(
  value: FormDataEntryValue | undefined,
  label: string,
  maxBytes = MAX_PHOTO_BYTES,
): Promise<Uint8Array> {
  if (!(value instanceof File) || value.size < 1) throw new Error(`${label} is missing.`);
  return normalizeJpeg(value, label, maxBytes);
}

async function uploadJpeg(
  bytes: Uint8Array,
  path: string,
  admin: ReturnType<typeof createAdminClient>,
): Promise<void> {
  const { error } = await admin.storage.from("photos").upload(path, bytes, {
    contentType: "image/jpeg",
    cacheControl: "3600",
    upsert: false,
  });
  if (error) {
    logDatabaseError("Photo upload failed", error);
    throw new Error("Photo upload failed. Please try again.");
  }
}

export async function uploadMemoryPhoto(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const albumId = z.string().uuid().safeParse(value(formData, "album_id"));
  if (!albumId.success) return fail("Choose an album for this photo.");
  const rawPhotos = formData.getAll("photo").filter((entry) => !(entry instanceof File && entry.name === "" && entry.size === 0));
  const rawThumbnails = formData.getAll("thumbnail").filter((entry) => !(entry instanceof File && entry.name === "" && entry.size === 0));
  if (rawPhotos.length > MAX_MEMORY_PHOTOS) return fail(`Choose no more than ${MAX_MEMORY_PHOTOS} photos at a time.`);
  if (!rawPhotos.length) return fail("Choose at least one photo.");
  if (rawThumbnails.length !== rawPhotos.length) return fail("Each photo needs its matching thumbnail. Please choose the photos again.");

  let photos: Uint8Array[];
  let thumbnails: Uint8Array[];
  try {
    photos = [];
    for (let index = 0; index < rawPhotos.length; index++) {
      photos.push(await validatedJpeg(rawPhotos[index], `Photo ${index + 1}`));
    }
    thumbnails = [];
    for (let index = 0; index < rawThumbnails.length; index++) {
      thumbnails.push(await validatedJpeg(
        rawThumbnails[index],
        `Thumbnail ${index + 1}`,
        MAX_THUMBNAIL_BYTES,
      ));
    }
  } catch (error) {
    if (error instanceof Error) return fail(error.message);
    throw error;
  }

  const supabase = await createClient();
  const admin = createAdminClient();
  const { data: partnerId, error: partnerError } = await supabase.rpc("current_partner_id");
  if (partnerError || !partnerId) return fail("Pair your accounts before adding shared memories.");
  const coupleId = await getCoupleId(user.id);
  const uploadedPaths: string[] = [];
  const rows: { album_id: string; storage_path: string; thumb_path: string; caption: string | null; size_bytes: number }[] = [];
  const uploadErrors: Error[] = [];
  let nextIndex = 0;
  const worker = async () => {
    while (nextIndex < photos.length && !uploadErrors.length) {
      const index = nextIndex++;
      const photo = photos[index];
      const thumbnail = thumbnails[index];
      if (!photo || !thumbnail) {
        uploadErrors.push(new Error("A photo or thumbnail is missing."));
        break;
      }
      const storagePath = `${coupleId}/albums/${crypto.randomUUID()}.jpg`;
      const thumbPath = `${coupleId}/albums/${crypto.randomUUID()}.jpg`;
      try {
        await uploadJpeg(photo, storagePath, admin);
        uploadedPaths.push(storagePath);
        await uploadJpeg(thumbnail, thumbPath, admin);
        uploadedPaths.push(thumbPath);
        rows[index] = {
          album_id: albumId.data,
          storage_path: storagePath,
          thumb_path: thumbPath,
          caption: null,
          size_bytes: photo.byteLength,
        };
      } catch (error) {
        uploadErrors.push(error instanceof Error ? error : new Error("Photo upload failed."));
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(3, photos.length) }, worker));

  async function removeUploadedFiles(): Promise<string | null> {
    if (!uploadedPaths.length) return null;
    const { error } = await admin.storage.from("photos").remove(uploadedPaths);
    return error?.message ?? null;
  }

  const uploadError = uploadErrors[0];
  if (uploadError) {
    const cleanupError = await removeUploadedFiles();
    if (cleanupError) logDatabaseError("Temporary photo cleanup failed", cleanupError);
    return fail(uploadError.message);
  }

  const { error: insertError } = await supabase
    .from("photos")
    .insert(rows);
  if (insertError) {
    const cleanupError = await removeUploadedFiles();
    logDatabaseError("Photo records insert failed", insertError);
    if (cleanupError) logDatabaseError("Temporary photo cleanup failed", cleanupError);
    return fail(databaseMessage(insertError.message));
  }
  await sendAppEmail(partnerId, "photos_added");
  revalidatePath(`/memories/${albumId.data}`);
  revalidatePath("/memories");
  revalidatePath("/notifications");
  redirect(`/memories/${albumId.data}`);
}

export async function deleteMemoryPhoto(albumId: string, photoId: string): Promise<never> {
  const parsedAlbumId = z.string().uuid().safeParse(albumId);
  const parsedPhotoId = z.string().uuid().safeParse(photoId);
  if (!parsedAlbumId.success || !parsedPhotoId.success) throw new Error("Choose a valid photo.");
  await requireUser();
  const supabase = await createClient();
  const { data: photo, error: photoError } = await supabase
    .from("photos")
    .select("storage_path, thumb_path")
    .eq("id", parsedPhotoId.data)
    .eq("album_id", parsedAlbumId.data)
    .maybeSingle();
  if (photoError) {
    logDatabaseError("Could not load photo before deleting it", photoError);
    throw new Error("We could not load this photo. Please try again.");
  }
  if (!photo) throw new Error("This photo is no longer available.");

  const { data: deletedPhoto, error: deleteError } = await supabase
    .from("photos")
    .delete()
    .eq("id", parsedPhotoId.data)
    .eq("album_id", parsedAlbumId.data)
    .select("id")
    .maybeSingle();
  if (deleteError) {
    logDatabaseError("Could not delete photo", deleteError);
    throw new Error("We could not delete this photo. Please try again.");
  }
  if (!deletedPhoto) throw new Error("This photo is no longer available.");

  const paths = [...new Set([photo.storage_path, photo.thumb_path].filter((path): path is string => Boolean(path)))];
  const { error: cleanupError } = await createAdminClient().storage.from("photos").remove(paths);
  if (cleanupError) logDatabaseError("Photo storage cleanup failed", cleanupError);
  revalidatePath(`/memories/${parsedAlbumId.data}`);
  revalidatePath("/memories");
  redirect(cleanupError ? `/memories/${parsedAlbumId.data}?cleanup=failed` : `/memories/${parsedAlbumId.data}?deleted=photo`);
}

export async function updateProfileSettings(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = profileSchema.safeParse({
    name: value(formData, "name"),
    username: value(formData, "username"),
    bio: value(formData, "bio"),
    birthDay: nullableNumber(value(formData, "birth_day")),
    birthMonth: nullableNumber(value(formData, "birth_month")),
    birthYear: nullableNumber(value(formData, "birth_year")),
  });
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check your profile details.");
  if ((parsed.data.birthDay === null) !== (parsed.data.birthMonth === null)) return fail("Choose both birthday fields or leave both blank.");
  const user = await requireUser();
  const supabase = await createClient();
  const { data: currentProfile, error: currentProfileError } = await supabase
    .from("profiles")
    .select("photo_path")
    .eq("id", user.id)
    .maybeSingle();
  if (currentProfileError) {
    logDatabaseError("Could not load the current profile photo", currentProfileError);
    return fail("We could not update your profile. Please try again.");
  }
  let photoPath: string | null;
  try {
    photoPath = await uploadAvatar(formData, user.id);
  } catch (error) {
    if (error instanceof Error) return fail(error.message);
    throw error;
  }
  const { error } = await supabase.from("profiles").update({
    name: parsed.data.name,
    username: parsed.data.username,
    bio: parsed.data.bio || null,
    birth_day: parsed.data.birthDay,
    birth_month: parsed.data.birthMonth,
    birth_year: parsed.data.birthYear,
    ...(photoPath ? { photo_path: photoPath } : {}),
  }).eq("id", user.id);
  if (error) {
    if (photoPath) {
      const { error: cleanupError } = await createAdminClient().storage.from("photos").remove([photoPath]);
      if (cleanupError) logDatabaseError("Temporary avatar cleanup failed", cleanupError);
    }
    return failDatabase("Profile update failed", error);
  }
  let avatarCleanupFailed = false;
  if (photoPath && currentProfile?.photo_path && currentProfile.photo_path !== photoPath) {
    const { error: cleanupError } = await createAdminClient().storage.from("photos").remove([currentProfile.photo_path]);
    if (cleanupError) {
      logDatabaseError("Previous avatar cleanup failed", cleanupError);
      avatarCleanupFailed = true;
    }
  }
  revalidatePath("/");
  revalidatePath("/us");
  revalidatePath("/profile");
  revalidatePath("/profile/edit");
  redirect(avatarCleanupFailed ? "/profile/edit?cleanup=failed" : "/profile?updated=1");
}

export async function setEmailAlerts(formData: FormData) {
  const user = await requireUser();
  const enabledValue = value(formData, "enabled");
  if (enabledValue !== "true" && enabledValue !== "false") throw new Error("Invalid email preference.");
  const enabled = enabledValue === "true";
  if (enabled && (EMAIL_DELIVERY_PAUSED || !process.env.RESEND_API_KEY || !process.env.RESEND_FROM_EMAIL || !process.env.SUPABASE_SERVICE_ROLE_KEY)) {
    throw new Error(EMAIL_DELIVERY_PAUSED
      ? "Email alerts are temporarily paused."
      : "Email alerts cannot be enabled until Resend and the Supabase server key are configured.");
  }
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ email_alerts: enabled }).eq("id", user.id);
  if (error) {
    logDatabaseError("Could not update email preferences", error);
    throw new Error("We could not update email preferences. Please try again.");
  }
  revalidatePath("/settings");
}

export async function markNotificationRead(formData: FormData) {
  const id = z.string().uuid().safeParse(value(formData, "notification_id"));
  if (!id.success) throw new Error("Invalid notification.");
  await requireUser();
  const supabase = await createClient();
  const { error } = await supabase.from("notifications").update({ is_read: true }).eq("id", id.data);
  if (error) {
    logDatabaseError("Could not mark notification as read", error);
    throw new Error("We could not update this notification. Please try again.");
  }
  revalidatePath("/notifications");
}

export async function markAllNotificationsRead() {
  const user = await requireUser();
  const supabase = await createClient();
  const { error } = await supabase.from("notifications").update({ is_read: true }).eq("recipient_id", user.id);
  if (error) {
    logDatabaseError("Could not mark notifications as read", error);
    throw new Error("We could not update notifications. Please try again.");
  }
  revalidatePath("/notifications");
}

export async function changePassword(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const currentPassword = value(formData, "current_password");
  const password = value(formData, "password");
  if (!currentPassword) return fail("Enter your current password.");
  if (password.length < 12 || password.length > 128) return fail("Use a password between 12 and 128 characters.");

  const email = user.email;
  if (!email) return fail("Your account does not have an email address to verify.");

  const verifier = createAuthClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } },
  );
  const { data: verification, error: verificationError } = await verifier.auth.signInWithPassword({
    email,
    password: currentPassword,
  });
  if (verificationError) {
    if (verificationError.code === "invalid_credentials") return fail("Your current password is incorrect.");
    logDatabaseError("Current password verification failed", verificationError);
    return fail("We could not verify your current password. Please try again.");
  }
  if (verification.user.id !== user.id) return fail("Your current password is incorrect.");

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    logDatabaseError("Password update failed", error);
    return fail("We could not change your password. Please try again.");
  }
  const { error: revokeError } = await supabase.auth.signOut({ scope: "others" });
  if (revokeError) {
    logDatabaseError("Other session revocation failed after password update", revokeError);
    return fail("Your password changed, but other sessions could not be signed out. Please sign out everywhere.");
  }
  revalidatePath("/settings");
  return { error: null, success: "Password updated." };
}
