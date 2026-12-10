// frontend/src/components/rooms/RoomCard.tsx
"use client";

import { Link } from "react-router-dom";
import AvatarWithFlag from "@/components/share/AvatarWithFlag";
import { resolveCountry } from "../lib/country";
import type { LiveRoom, RoomUserProfile } from "../services/room.service";

// ============================================================
// ANIMATED MIC SVG (Loader Style)
// ============================================================
function AnimatedMicIcon() {
  return (
    <svg
      version="1.1"
      xmlns="http://www.w3.org/2000/svg"
      xmlnsXlink="http://www.w3.org/1999/xlink"
      x="0px"
      y="0px"
      width="20px"
      height="20px"
      viewBox="0 0 24 24"
      xmlSpace="preserve"
      className="shrink-0 mt-1"
    >
      <rect x="0" y="4" width="4" height="7" fill="currentColor" className="text-secondary" style={{ transformOrigin: "2px 7.5px" }}>
        <animateTransform
          attributeType="xml"
          attributeName="transform"
          type="scale"
          values="1,1; 1,3; 1,1"
          begin="0s"
          dur="0.6s"
          repeatCount="indefinite"
        />
      </rect>
      <rect x="10" y="4" width="4" height="7" fill="currentColor" className="text-secondary" style={{ transformOrigin: "12px 7.5px" }}>
        <animateTransform
          attributeType="xml"
          attributeName="transform"
          type="scale"
          values="1,1; 1,3; 1,1"
          begin="0.2s"
          dur="0.6s"
          repeatCount="indefinite"
        />
      </rect>
      <rect x="20" y="4" width="4" height="7" fill="currentColor" className="text-secondary" style={{ transformOrigin: "22px 7.5px" }}>
        <animateTransform
          attributeType="xml"
          attributeName="transform"
          type="scale"
          values="1,1; 1,3; 1,1"
          begin="0.4s"
          dur="0.6s"
          repeatCount="indefinite"
        />
      </rect>
    </svg>
  );
}

// ============================================================
// TYPES
// ============================================================
export type RoomCardProps = LiveRoom;

// ============================================================
// PARTICIPANT AVATAR GROUP
// ============================================================
interface ParticipantAvatarGroupProps {
  members: RoomUserProfile[];
  totalCount: number;
  maxDisplay?: number;
}

const ParticipantAvatarGroup = ({
  members,
  totalCount,
  maxDisplay = 4,
}: ParticipantAvatarGroupProps) => {
  const displayMembers = members.slice(0, maxDisplay);

  return (
    <div className="flex items-center">
      <div className="flex -space-x-2">
        {displayMembers.map((member) => {
          const country = resolveCountry(member.country);
          return (
            <AvatarWithFlag
              key={member.id}
              userId={member.id}
              username={member.username}
              avatarUrl={member.profile_image}
              countryCode={country.code}
              countryFlagUrl={country.flagUrl}
              size="sm"
              avatarClassName="h-7 w-7 border-2 border-avatar-ring text-[10px]"
              flagClassName="h-4 w-4"
              showCountryFlag={Boolean(member.country?.trim().length === 2)}
            />
          );
        })}
      </div>
      <span className="ml-3 text-xs font-medium text-text-secondary">
        {totalCount} {totalCount === 1 ? "member" : "members"}
      </span>
    </div>
  );
};

// ============================================================
// ROOM CARD SKELETON
// ============================================================
export function RoomCardSkeleton() {
  return (
    <div className="min-h-[180px] rounded-2xl border border-border/60 bg-surface p-5 shadow-sm animate-pulse flex flex-col justify-between">
      {/* Top badges */}
      <div className="mb-3 flex items-center gap-2">
        <div className="h-6 w-16 rounded-full bg-surface-muted" />
        <div className="h-6 w-12 rounded-full bg-surface-muted" />
      </div>

      {/* Title */}
      <div className="space-y-2 mb-4">
        <div className="h-5 w-3/4 rounded-md bg-surface-muted" />
        <div className="h-4 w-1/2 rounded-md bg-surface-muted" />
      </div>

      {/* Bottom row */}
      <div className="mt-auto flex items-end justify-between border-t border-border/40 pt-4">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-full bg-surface-muted" />
          <div className="space-y-1.5">
            <div className="h-3.5 w-20 rounded bg-surface-muted" />
            <div className="h-2.5 w-12 rounded bg-surface-muted" />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex -space-x-2">
            <div className="h-7 w-7 rounded-full bg-surface-muted" />
            <div className="h-7 w-7 rounded-full bg-surface-muted" />
          </div>
          <div className="h-3 w-14 rounded bg-surface-muted ml-2" />
        </div>
      </div>
    </div>
  );
}

// ============================================================
// MAIN ROOM CARD COMPONENT
// ============================================================
export default function RoomCard({
  id,
  title,
  language,
  owner,
  members,
  member_count,
  status,
}: RoomCardProps) {
  const ownerCountry = resolveCountry(owner.country);

  return (
    <Link
      to={`/rooms/${id}`}
      state={{ room: { id, title, language, owner, members, member_count, status }, owner }}
      className="
        group relative block min-h-[180px] rounded-2xl
        border border-border/60
        bg-surface
        shadow-sm
        
       
      "
    >
      <div className="relative z-10 flex min-h-[180px] flex-col p-5">
        {/* ===== TOP ROW: Badges ===== */}
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="rounded-full border border-secondary/20 bg-secondary/10 px-2.5 py-1 text-xs font-medium text-secondary">
            {language}
          </span>

          <span className="inline-flex items-center gap-1 rounded-full border border-secondary/30 bg-secondary/20 px-2.5 py-1 text-xs font-medium text-secondary">
            <span className="relative flex h-1.5 w-1.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-secondary opacity-75" />
              <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-secondary" />
            </span>
            Live
          </span>
        </div>

        {/* ===== ROOM TITLE ===== */}
        <div className="flex items-start gap-2">
          <AnimatedMicIcon />
          <h3 className="line-clamp-2 text-lg font-semibold leading-tight text-text-primary">
            {title}
          </h3>
        </div>

        {/* ===== BOTTOM ROW: Owner + Members ===== */}
        <div className="mt-auto flex flex-wrap items-end justify-between gap-4 border-t border-border/40 pt-4">
          {/* Owner Info */}
          <div className="flex items-center gap-2.5">
            <AvatarWithFlag
              userId={owner.id}
              username={owner.username}
              avatarUrl={owner.profile_image}
              countryCode={ownerCountry.code}
              countryFlagUrl={ownerCountry.flagUrl}
              size="md"
              avatarClassName="h-9 w-9 border-2 border-avatar-ring text-xs"
              flagClassName="h-[18px] w-[18px]"
              showCountryFlag={Boolean(owner.country?.trim().length === 2)}
            />

            <div>
              <p className="text-sm font-semibold text-text-primary">
                {owner.username}
              </p>
              <p className="text-xs text-text-secondary">
                Owner
              </p>
            </div>
          </div>

          {/* Members */}
          <ParticipantAvatarGroup
            members={members}
            totalCount={member_count}
            maxDisplay={4}
          />
        </div>
      </div>
    </Link>
  );
}
