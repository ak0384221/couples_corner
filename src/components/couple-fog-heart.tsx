import Image from "next/image";
import { Heart } from "@/components/heart";
import styles from "./couple-fog-heart.module.css";

type CouplePerson = {
  name: string;
  avatarUrl: string | null;
};

export function CoupleFogHeart({
  me,
  partner,
  showEmptyAvatars = false,
  className = "",
}: {
  me: CouplePerson | null;
  partner: CouplePerson | null;
  showEmptyAvatars?: boolean;
  className?: string;
}) {
  const renderAvatar = (person: CouplePerson | null, position: "you" | "partner") => {
    if (!person && !showEmptyAvatars) return null;
    const className = `${styles.avatar} ${styles[position]}`;

    if (person?.avatarUrl) {
      return <Image src={person.avatarUrl} alt="" width={72} height={72} unoptimized className={className} />;
    }

    return (
      <div className={`${className} ${styles.initial}`}>
        {person ? person.name.charAt(0).toUpperCase() : <PersonIcon />}
      </div>
    );
  };

  return (
    <div
      className={[styles.coupleVisual, partner || showEmptyAvatars ? "" : styles.unpaired, className].filter(Boolean).join(" ")}
      role="img"
      aria-label={`${me?.name ?? "You"} and ${partner?.name ?? "your person"} together`}
    >
      <svg className={styles.fog} viewBox="0 0 320 240" aria-hidden="true">
        <defs>
          <filter id="couple-fog-filter" x="-30%" y="-30%" width="160%" height="160%">
            <feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="3" seed="7" result="noise" />
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="18" />
            <feGaussianBlur stdDeviation="2.5" />
          </filter>
        </defs>
        <circle className={styles.outerFog} cx="160" cy="120" r="140" filter="url(#couple-fog-filter)" />
        <circle className={styles.middleFog} cx="160" cy="120" r="100" filter="url(#couple-fog-filter)" />
        <circle className={styles.innerFog} cx="160" cy="120" r="62" filter="url(#couple-fog-filter)" />
      </svg>
      {renderAvatar(me, "you")}
      {renderAvatar(partner, "partner")}
      <div className={styles.heart}>
        <Heart size={60} />
      </div>
    </div>
  );
}

function PersonIcon() {
  return (
    <svg className={styles.personGlyph} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <circle cx="12" cy="8" r="3.5" />
      <path d="M4.5 20c.7-3.6 3.3-5.5 7.5-5.5s6.8 1.9 7.5 5.5" strokeLinecap="round" />
    </svg>
  );
}
