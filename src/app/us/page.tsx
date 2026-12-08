import Image from "next/image";
import Link from "next/link";
import { AppFrame } from "@/components/app-frame";
import { CoupleFogHeart } from "@/components/couple-fog-heart";
import { ProfileMenu } from "@/components/profile-menu";
import { Card } from "@/components/ui";
import { DHAKA_TIME_ZONE } from "@/lib/dhaka-time";
import { getProfilePageData } from "@/lib/navigation-data";
import { requireUser } from "@/lib/supabase/auth";

function dateInDhaka(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: DHAKA_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function addCalendarMonths(date: Date, months: number): Date {
  const monthIndex = date.getUTCMonth() + months;
  const year = date.getUTCFullYear() + Math.floor(monthIndex / 12);
  const month = ((monthIndex % 12) + 12) % 12;
  const day = Math.min(date.getUTCDate(), new Date(Date.UTC(year, month + 1, 0)).getUTCDate());
  return new Date(Date.UTC(year, month, day));
}

function calendarDaysBetween(start: Date, end: Date): number {
  return Math.round((end.getTime() - start.getTime()) / 86_400_000);
}

export default async function UsPage({ searchParams }: { searchParams: Promise<{ updated?: string }> }) {
  const params = await searchParams;
  const profileUpdated = params.updated === "1";
  const user = await requireUser();
  const data = await getProfilePageData(user.id);
  const { membership, myProfile } = data;
  if (!membership) {
    const headerStart = <ProfileMenu photoUrl={data.avatarUrl} name={myProfile?.name ?? "Your profile"} />;
    return (
      <AppFrame title="Profile" className="profile-page-frame" headerStart={headerStart} hideTitle>
        <div className="space-y-4">
          {profileUpdated ? <Card className="border-primary/40 bg-blush text-center font-bold text-primary"><p role="status">Your profile was updated successfully.</p></Card> : null}
          <Card className="love-profile-card text-center">
            <div className="profile-avatar-orbit profile-avatar-orbit-single">
              {data.avatarUrl ? (
                <Image
                  src={data.avatarUrl}
                  alt={`${myProfile?.name ?? "Your"} profile photo`}
                  width={96}
                  height={96}
                  unoptimized
                  className="profile-avatar profile-avatar-single object-cover"
                />
              ) : (
                <div className="profile-avatar profile-avatar-single profile-avatar-initial">
                  {myProfile?.name.charAt(0).toUpperCase() ?? "♡"}
                </div>
              )}
            </div>
            <h2 className="mt-4 text-2xl font-bold">{myProfile?.name ?? "Your profile"}</h2>
            {myProfile ? <p className="mt-1 text-sm text-ink-soft">@{myProfile.username} · {myProfile.bio || "A little corner is waiting."}</p> : null}
          </Card>
          <Card>
            <h2 className="font-bold">Your partner is not here yet</h2>
            <p className="mt-1 text-sm text-ink-soft">Pairing is optional. When your partner has made a profile, find them by their exact username.</p>
            <Link href="/pair" className="primary-button mt-4 w-full">Find and add partner</Link>
          </Card>
        </div>
      </AppFrame>
    );
  }
  const { couple, dateCount, memoriesCount, partner, avatarUrls: avatarEntries } = data;
  const me = myProfile;
  const dhakaToday = dateInDhaka(new Date());
  const sinceDate = couple?.together_since ?? dhakaToday;
  const since = new Date(`${sinceDate}T00:00:00Z`);
  const today = new Date(`${dhakaToday}T00:00:00Z`);
  const daysTogether = Math.max(0, calendarDaysBetween(since, today));
  let yearsTogether = since > today ? 0 : today.getUTCFullYear() - since.getUTCFullYear();
  let anniversary = addCalendarMonths(since, yearsTogether * 12);
  if (since <= today && anniversary > today) {
    yearsTogether -= 1;
    anniversary = addCalendarMonths(since, yearsTogether * 12);
  }
  let monthsTogether = since > today
    ? 0
    : (today.getUTCFullYear() - anniversary.getUTCFullYear()) * 12
      + today.getUTCMonth() - anniversary.getUTCMonth();
  let monthiversary = addCalendarMonths(anniversary, monthsTogether);
  if (since <= today && monthiversary > today) {
    monthsTogether -= 1;
    monthiversary = addCalendarMonths(anniversary, monthsTogether);
  }
  const remainingDaysTogether = since > today ? 0 : calendarDaysBetween(monthiversary, today);
  const sinceDisplay = since.toLocaleDateString("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
  const avatarUrls = new Map<string, string>(avatarEntries);
  const headerStart = <ProfileMenu photoUrl={me ? avatarUrls.get(me.id) ?? null : null} name={me?.name ?? "Your profile"} />;
  return (
    <AppFrame title="Profile" className="profile-page-frame" headerStart={headerStart} hideTitle>
      <div className="profile-content">
        {profileUpdated ? <Card className="border-primary/40 bg-blush text-center font-bold text-primary"><p role="status">Your profile was updated successfully.</p></Card> : null}
        <Card className="love-profile-card profile-couple-card text-center">
          <CoupleFogHeart
            me={me ? { name: me.name, avatarUrl: avatarUrls.get(me.id) ?? null } : null}
            partner={partner ? { name: partner.name, avatarUrl: avatarUrls.get(partner.id) ?? null } : null}
            className="profile-couple-visual"
          />
          <h2 className="profile-couple-title">
            <span className="profile-couple-line">
              {me?.name} <span className="profile-couple-ampersand">&amp;</span>
            </span>
            <span className="profile-couple-line">
              {partner?.name ?? "your person"}
              <span className="profile-together-since">
                <span className="profile-together-label">since</span>
                <time dateTime={sinceDate}>{sinceDisplay}</time>
              </span>
            </span>
          </h2>
        </Card>
        <div className="profile-stats grid grid-cols-3 gap-2 text-center">
          <Stat
            icon="calendar"
            value={`${daysTogether.toLocaleString()}D`}
            label="days together"
            detail={`| ${yearsTogether}Y ${monthsTogether}M ${remainingDaysTogether}D`}
          />
          <Stat icon="dates" value={String(dateCount ?? 0)} label="dates planned" />
          <Stat icon="memories" value={String(memoriesCount ?? 0)} label="memories saved" />
        </div>
      </div>
    </AppFrame>
  );
}

function Stat({ icon, value, label, detail }: {
  icon: "calendar" | "dates" | "memories";
  value: string;
  label: string;
  detail?: string;
}) {
  return (
    <Card className="profile-stat-card">
      <div className="profile-stat-icon" aria-hidden="true">
        <StatIcon name={icon} />
      </div>
      <p className="profile-stat-value">{value}</p>
      <p className="profile-stat-label">{label}</p>
      {detail ? <p className="profile-stat-detail">{detail}</p> : null}
    </Card>
  );
}

function StatIcon({ name }: { name: "calendar" | "dates" | "memories" }) {
  if (name === "calendar") {
    return (
      <svg viewBox="0 0 64 64" fill="none">
        <rect x="11" y="16" width="38" height="34" rx="6" fill="#FFF8FA" stroke="#b4235a" strokeWidth="2.5" />
        <path d="M11 26h38" stroke="#b4235a" strokeWidth="2.5" />
        <path d="M21 11v10M39 11v10" stroke="#b4235a" strokeLinecap="round" strokeWidth="3.5" />
        <path d="M19 32h5v5h-5zM28 32h5v5h-5zM37 32h5v5h-5zM19 41h5v5h-5zM28 41h5v5h-5z" fill="#F2A5BD" />
        <path d="M47 36c-4-4-10 2-5 7l7 7 7-7c5-5-1-11-5-7l-2 2-2-2Z" fill="#F46C92" stroke="#b4235a" strokeLinejoin="round" strokeWidth="2" />
        <path d="m52 20 2-5 2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" fill="#F2A5BD" stroke="#b4235a" strokeLinejoin="round" strokeWidth="1.5" />
      </svg>
    );
  }

  if (name === "dates") {
    return (
      <svg viewBox="0 0 64 64" fill="none">
        <g transform="rotate(10 23 38)">
          <path d="M11 24h18l-2 25a3 3 0 0 1-3 3h-8a3 3 0 0 1-3-3l-2-25Z" fill="#F9DDE6" stroke="#b4235a" strokeWidth="2.3" />
          <path d="M12 30h16M19 14l-2 13" stroke="#b4235a" strokeLinecap="round" strokeWidth="2.3" />
          <path d="M15 39c4 3 8 3 12 0" stroke="#DA6689" strokeLinecap="round" strokeWidth="2" />
          <circle cx="18" cy="44" r="1.8" fill="#b4235a" /><circle cx="24" cy="47" r="1.8" fill="#b4235a" />
        </g>
        <g transform="rotate(-9 43 38)">
          <path d="M35 24h18l-2 25a3 3 0 0 1-3 3h-8a3 3 0 0 1-3-3l-2-25Z" fill="#F5D0DD" stroke="#b4235a" strokeWidth="2.3" />
          <path d="M36 30h16M43 14l2 13" stroke="#b4235a" strokeLinecap="round" strokeWidth="2.3" />
          <path d="M39 39c4 3 8 3 12 0" stroke="#DA6689" strokeLinecap="round" strokeWidth="2" />
          <circle cx="42" cy="45" r="1.8" fill="#b4235a" /><circle cx="48" cy="47" r="1.8" fill="#b4235a" />
        </g>
        <path d="M27 12c-4-4-9 2-4 7l5 5 5-5c5-5 0-11-4-7l-1 1-1-1Z" fill="#F46C92" stroke="#b4235a" strokeWidth="1.8" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 64 64" fill="none">
      <g transform="rotate(11 34 32)">
        <rect x="17" y="12" width="32" height="40" rx="4" fill="#FFF8FA" stroke="#b4235a" strokeWidth="2.4" />
        <path d="M22 18h22v7H22z" fill="#F6DCE5" stroke="#b4235a" strokeWidth="1.8" />
        <circle cx="33" cy="36" r="9" fill="#F2A5BD" stroke="#b4235a" strokeWidth="2.4" />
        <circle cx="33" cy="36" r="4" fill="#D8779A" stroke="#b4235a" strokeWidth="1.5" />
        <circle cx="43" cy="29" r="1.7" fill="#b4235a" />
      </g>
      <path d="m13 17 2-5 2 5 5 2-5 2-2 5-2-5-5-2 5-2ZM50 47l1.5-4 1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5Z" fill="#F2A5BD" stroke="#b4235a" strokeLinejoin="round" strokeWidth="1.5" />
    </svg>
  );
}
