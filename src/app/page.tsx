import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AppFrame } from "@/components/app-frame";
import { Card } from "@/components/ui";
import { getDatesHomeData } from "@/lib/navigation-data";
import { DHAKA_TIME_ZONE } from "@/lib/dhaka-time";
import { t } from "@/lib/text";

function dhakaDateParts(date: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: DHAKA_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((part) => part.type === type)?.value);
  return { year: get("year"), month: get("month"), day: get("day") };
}

function anniversaryOrdinal(years: number): string {
  const remainder = years % 100;
  const suffix = remainder >= 11 && remainder <= 13
    ? "th"
    : years % 10 === 1
      ? "st"
      : years % 10 === 2
        ? "nd"
        : years % 10 === 3
          ? "rd"
          : "th";
  return `${years}${suffix}`;
}

function HomeLoading() {
  return (
    <AppFrame title={t.app.name}>
      <div className="skeleton-fade space-y-4" aria-label="Loading dates" aria-hidden="true">
        <section className="rounded-card bg-white/70 p-5">
          <div className="ui-skeleton h-4 w-44 rounded-full" />
          <div className="ui-skeleton mt-3 h-7 w-56 max-w-full rounded-full" />
          <div className="ui-skeleton mt-4 h-11 w-36 rounded-full" />
        </section>
        <div className="flex items-center justify-between">
          <div className="ui-skeleton h-6 w-28 rounded-full" />
          <div className="ui-skeleton h-4 w-24 rounded-full" />
        </div>
        <section className="rounded-card bg-white/65 p-5">
          <div className="flex justify-between gap-4">
            <div className="flex-1 space-y-3">
              <div className="ui-skeleton h-5 w-40 max-w-full rounded-full" />
              <div className="ui-skeleton h-4 w-48 max-w-full rounded-full" />
              <div className="ui-skeleton h-4 w-32 max-w-full rounded-full" />
            </div>
            <div className="ui-skeleton h-6 w-20 rounded-full" />
          </div>
        </section>
        <div className="grid grid-cols-2 gap-3">
          {Array.from({ length: 4 }, (_, index) => (
            <div className="ui-skeleton h-28 rounded-card" key={index} />
          ))}
        </div>
      </div>
    </AppFrame>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<HomeLoading />}>
      <HomeContent />
    </Suspense>
  );
}

async function HomeContent() {
  const data = await getDatesHomeData();
  if (!data) redirect("/login");
  const { profile, membership, partner, togetherSince, dates, places: placeRows } = data;
  if (!profile) redirect("/profile/setup");
  const places = new Map(placeRows.map((place) => [place.id, place]));
  const upcoming = dates.filter((date) => date.status !== "cancelled");
  await connection();
  const today = dhakaDateParts(new Date());
  const isMyBirthday = profile.birth_day === today.day && profile.birth_month === today.month;
  const isPartnerBirthday = partner?.birth_day === today.day && partner.birth_month === today.month;
  const isBirthday = isMyBirthday || isPartnerBirthday;
  const birthdayName = isMyBirthday && isPartnerBirthday
    ? `${profile.name} & ${partner?.name ?? "your partner"}`
    : isMyBirthday
      ? profile.name
      : partner?.name ?? "your partner";
  const myAge = profile.birth_year ? today.year - profile.birth_year : null;
  const partnerAge = partner?.birth_year ? today.year - partner.birth_year : null;
  const birthdayAge = isMyBirthday && isPartnerBirthday
    ? myAge !== null && partnerAge !== null
      ? `You are ${myAge} today, and ${partner?.name} is ${partnerAge}!`
      : myAge !== null
        ? `You are ${myAge} today!`
        : partnerAge !== null
          ? `${partner?.name} is ${partnerAge} today!`
          : undefined
    : isMyBirthday && myAge !== null
      ? `You are ${myAge} today!`
      : isPartnerBirthday && partnerAge !== null
        ? `You are ${partnerAge} today!`
        : undefined;
  const anniversaryDate = togetherSince ? new Date(`${togetherSince}T00:00:00Z`) : null;
  const anniversaryYears = anniversaryDate ? today.year - anniversaryDate.getUTCFullYear() : 0;
  const isAnniversary = Boolean(
    anniversaryDate &&
    anniversaryYears > 0 &&
    anniversaryDate.getUTCMonth() + 1 === today.month &&
    anniversaryDate.getUTCDate() === today.day,
  );

  return (
    <AppFrame title={`Hi, ${profile.name}`}>
      <div className="space-y-4">
        {isBirthday ? (
          <CelebrationCard
            kind="birthday"
            eyebrow={isMyBirthday && isPartnerBirthday ? "Both your birthdays today" : "Birthday today"}
            title={`Happy birthday to ${birthdayName}!`}
            subtitle={birthdayAge}
            message="Wishing you a birthday filled with moments that make you smile, people who make you feel loved, and memories you’ll cherish all year long. May this new chapter bring you everything you’ve been working toward and more."
            primaryLabel="See memories"
            secondaryLabel="Plan a surprise"
          />
        ) : null}
        {isAnniversary ? (
          <CelebrationCard
            kind="anniversary"
            eyebrow="Today is your anniversary"
            title={`Happy ${anniversaryOrdinal(anniversaryYears)} Anniversary`}
            message="MashaAllah on another beautiful year together. May Allah protect your bond, deepen your understanding, and keep you both as a source of comfort and coolness to each other’s eyes in this life and in Jannah."
            details={`${profile.name} & ${partner?.name ?? "your person"} · Together for ${anniversaryYears} ${anniversaryYears === 1 ? "year" : "years"}, 0 months, 0 days`}
            primaryLabel="See memories"
            secondaryLabel="Plan a date"
          />
        ) : null}
        {!membership ? (
          <Card className="border-primary/40 bg-blush">
            <p className="text-sm font-bold text-primary">Your profile is ready</p>
            <h2 className="mt-1 text-xl font-bold">Want to invite your partner?</h2>
            <p className="mt-2 text-sm text-ink-soft">Pairing is optional for now. You can do it whenever they have made their profile.</p>
            <Link className="primary-button mt-4 inline-flex" href="/pair">Find and add partner</Link>
          </Card>
        ) : null}
        <Card className="love-hero bg-blush">
          <p className="text-sm font-semibold text-ink-soft">Make a little plan together</p>
          <h2 className="mt-1 text-2xl font-bold">A date is just a few taps away.</h2>
          {membership ? (
            <Link className="primary-button mt-4 inline-flex" href="/dates/new">Plan a date <span aria-hidden="true">♡</span></Link>
          ) : (
            <Link className="secondary-button mt-4 inline-flex" href="/pair">Pair to start planning <span aria-hidden="true">♡</span></Link>
          )}
        </Card>
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold">Our dates</h2>
          <Link className="text-sm font-bold text-primary" href="/notifications">Notifications →</Link>
        </div>
        {upcoming.length ? upcoming.map((date) => {
          const place = places.get(date.place_id);
          return (
            <Link href={`/dates/${date.id}`} key={date.id} className="block">
              <Card className="transition hover:-translate-y-0.5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-bold">{date.name || `${date.mood ?? "Our"} ${date.activity ?? "date"}`}</p>
                    <p className="mt-1 text-sm text-ink-soft">
                      {new Date(`${date.day}T12:00:00`).toLocaleDateString("en", { weekday: "short", day: "numeric", month: "short" })}
                      {" · "}{date.time_label || date.start_time.slice(0, 5)} · Dhaka time
                    </p>
                    <p className="mt-2 text-sm">{place?.name ?? "Place"}{place?.address ? ` · ${place.address}` : ""}</p>
                  </div>
                  <span className={`status-pill status-${date.status}`}>{date.status}</span>
                </div>
              </Card>
            </Link>
          );
        }) : (
          <Card className="love-empty text-center">
            <div className="love-ring-small" aria-hidden="true">
              <svg viewBox="0 0 100 90">
                <defs>
                  <linearGradient id="plan-heart-gradient" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#ff8bab" />
                    <stop offset="1" stopColor="#e53e70" />
                  </linearGradient>
                  <filter id="plan-heart-fluff-filter" x="-30%" y="-30%" width="160%" height="160%">
                    <feTurbulence type="fractalNoise" baseFrequency=".04" numOctaves="2" seed="6" result="fluff" />
                    <feDisplacementMap in="SourceGraphic" in2="fluff" scale="1.4" result="softShape" />
                    <feGaussianBlur in="softShape" stdDeviation="1.2" result="softGlow" />
                    <feMerge>
                      <feMergeNode in="softGlow" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>
                <path
                  d="M50 86C12 56 2 38 2 24 2 10 13 2 26 2 37 2 46 8 50 17 54 8 63 2 74 2 87 2 98 10 98 24 98 38 88 56 50 86Z"
                  fill="url(#plan-heart-gradient)"
                  filter="url(#plan-heart-fluff-filter)"
                />
                <ellipse cx="30" cy="21" rx="13" ry="6" fill="#fff" opacity=".35" transform="rotate(-30 30 21)" />
              </svg>
            </div>
            <p className="mt-2 font-bold">Your story starts with a plan.</p>
            <p className="mt-1 text-sm text-ink-soft">Plan your first date together.</p>
          </Card>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Link href="/memories">
            <Card className="home-shortcut-card home-shortcut-memories h-full">
              <span className="home-shortcut-icon" aria-hidden="true"><DashboardShortcutIcon name="memories" /></span>
              <p className="font-bold">Memories</p>
            </Card>
          </Link>
          <Link href="/important-dates">
            <Card className="home-shortcut-card home-shortcut-dates h-full">
              <span className="home-shortcut-icon" aria-hidden="true"><DashboardShortcutIcon name="dates" /></span>
              <p className="font-bold">{t.importantDates.title}</p>
            </Card>
          </Link>
          <Link href="/settings">
            <Card className="home-shortcut-card home-shortcut-settings h-full">
              <span className="home-shortcut-icon" aria-hidden="true"><DashboardShortcutIcon name="settings" /></span>
              <p className="font-bold">Settings</p>
            </Card>
          </Link>
          <Link href="/profile">
            <Card className="home-shortcut-card home-shortcut-profile h-full">
              <span className="home-shortcut-icon" aria-hidden="true"><DashboardShortcutIcon name="profile" /></span>
              <p className="font-bold">Profile</p>
            </Card>
          </Link>
        </div>
      </div>
    </AppFrame>
  );
}

function DashboardShortcutIcon({ name }: { name: "memories" | "dates" | "settings" | "profile" }) {
  if (name === "memories") {
    return (
      <svg viewBox="0 0 32 32" fill="none">
        <rect x="6" y="5" width="19" height="22" rx="4" fill="#55B9C4" />
        <circle cx="12" cy="12" r="2" fill="#FFF" />
        <path d="m8.5 23 5.2-5 3.4 3 3.4-3 3 3" stroke="#FFF" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
        <path d="M10 3.5h11" stroke="#278B98" strokeLinecap="round" strokeWidth="2" />
      </svg>
    );
  }

  if (name === "dates") {
    return (
      <svg viewBox="0 0 32 32" fill="none">
        <rect x="5" y="7" width="22" height="20" rx="5" fill="#EF87A8" />
        <path d="M10 4.5v5M22 4.5v5M5 12h22" stroke="#B94E75" strokeLinecap="round" strokeWidth="2" />
        <path d="M16 23s-5-3.1-5-6.1a2.7 2.7 0 0 1 5-1.3 2.7 2.7 0 0 1 5 1.3c0 3-5 6.1-5 6.1Z" fill="#FFF5F8" />
      </svg>
    );
  }

  if (name === "settings") {
    return (
      <svg viewBox="0 0 32 32" fill="none">
        <path d="m16 4 2.2 2.1 3-.1 1.2 2.7 2.7 1.2-.1 3L27 15l-1.9 2.2.1 3-2.7 1.2-1.2 2.7-3-.1L16 26l-2.2-2.1-3 .1-1.2-2.7-2.7-1.2.1-3L5 15l2.1-2.2-.1-3 2.7-1.2 1.2-2.7 3 .1L16 4Z" fill="#9A83D2" />
        <circle cx="16" cy="15" r="5" fill="#F8F3FF" />
        <circle cx="16" cy="15" r="2" fill="#9A83D2" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 32 32" fill="none">
      <circle cx="15" cy="11" r="5" fill="#E99572" />
      <path d="M5.5 26c.5-5 3.8-8 9.5-8s9 3 9.5 8" fill="#E99572" />
      <path d="M24.5 11.5s-3-1.9-3-3.7a1.7 1.7 0 0 1 3-1 1.7 1.7 0 0 1 3 1c0 1.8-3 3.7-3 3.7Z" fill="#E95E83" />
    </svg>
  );
}

function CelebrationCard({
  kind,
  eyebrow,
  title,
  subtitle,
  message,
  details,
  primaryLabel,
  secondaryLabel,
}: {
  kind: "birthday" | "anniversary";
  eyebrow: string;
  title: string;
  subtitle?: string;
  message: string;
  details?: string;
  primaryLabel: string;
  secondaryLabel: string;
}) {
  return (
    <Card className={`celebration-card celebration-${kind}`}>
      <span className="celebration-balloons" aria-hidden="true">
        <span className="celebration-balloon" />
        <span className="celebration-balloon" />
        <span className="celebration-balloon" />
        <span className="celebration-balloon" />
      </span>
      <span className="celebration-sparkles" aria-hidden="true">♥ · ✦ · ♥</span>
      <p className="celebration-eyebrow">{eyebrow}</p>
      <h2>{title}</h2>
      {subtitle ? <p className="celebration-age">{subtitle}</p> : null}
      {details ? <p className="celebration-details">{details}</p> : null}
      <p className="celebration-message">{message}</p>
      <div className="celebration-actions">
        <Link href="/memories" className="celebration-action celebration-action-light">{primaryLabel}</Link>
        <Link href="/dates/new" className="celebration-action celebration-action-outline">{secondaryLabel}</Link>
      </div>
    </Card>
  );
}
