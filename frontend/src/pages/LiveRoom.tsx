// frontend/src/pages/LiveRoom.tsx
"use client";

import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Crown,
  LogOut,
  Megaphone,
  Mic,
  MicOff,
  Send,
  Users,
  AlertCircle,
  Loader2,
  MoreVertical,
  RefreshCw,
  X,
} from "lucide-react";
import { RoomEvent as LiveKitRoomEvent } from "livekit-client";
import AvatarWithFlag from "@/components/share/AvatarWithFlag";
import {
  getLiveRoomById,
  joinRoom,
  leaveRoom,
  requestStage,
  acceptStageRequest,
  rejectStageRequest,
  inviteToStage,
  acceptStageInvitation,
  rejectStageInvitation,
  removeSpeakerFromStage,
  removeRoomMember,
  getRoomMessages,
  sendRoomMessage,
  type RoomMessage,
} from "../services/room.service";
import {
  getSocket,
  joinRoomSocket,
  leaveRoomSocket,
} from "../services/socket";
import { liveKitService } from "../services/livekit.service";

// ============================================================
// LIVE INDICATOR SVG — teal (identity: "happening now")
// ============================================================
function LiveIndicator() {
  return (
    <svg
      version="1.1"
      xmlns="http://www.w3.org/2000/svg"
      xmlnsXlink="http://www.w3.org/1999/xlink"
      x="0px"
      y="0px"
      width="16px"
      height="16px"
      viewBox="0 0 24 24"
      xmlSpace="preserve"
      className="inline-block text-secondary"
    >
      <rect
        x="0"
        y="8.5"
        width="4"
        height="7"
        fill="currentColor"
        style={{ transformOrigin: "2px 12px" }}
      >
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
      <rect
        x="10"
        y="8.5"
        width="4"
        height="7"
        fill="currentColor"
        style={{ transformOrigin: "12px 12px" }}
      >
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
      <rect
        x="20"
        y="8.5"
        width="4"
        height="7"
        fill="currentColor"
        style={{ transformOrigin: "22px 12px" }}
      >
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
// COUNTRY RESOLVER UTILITY
// ============================================================
const COUNTRY_CODE_MAP: Record<string, string> = {
  "united states": "us",
  usa: "us",
  "united kingdom": "gb",
  uk: "gb",
  canada: "ca",
  australia: "au",
  india: "in",
  japan: "jp",
  "south korea": "kr",
  korea: "kr",
  china: "cn",
  france: "fr",
  germany: "de",
  spain: "es",
  italy: "it",
  brazil: "br",
  mexico: "mx",
  "south africa": "za",
  nigeria: "ng",
  egypt: "eg",
  "saudi arabia": "sa",
  turkey: "tr",
  russia: "ru",
  netherlands: "nl",
  chile: "cl",
};

function resolveCountry(country: string | null | undefined): {
  code: string;
  flagUrl: string;
} {
  if (!country || !country.trim()) {
    return { code: "UN", flagUrl: "https://flagcdn.com/w40/un.png" };
  }
  const trimmed = country.trim();
  if (trimmed.length === 2) {
    const code = trimmed.toLowerCase();
    return {
      code: code.toUpperCase(),
      flagUrl: `https://flagcdn.com/w40/${code}.png`,
    };
  }
  const mappedCode = COUNTRY_CODE_MAP[trimmed.toLowerCase()] || "un";
  return {
    code: mappedCode.toUpperCase(),
    flagUrl: `https://flagcdn.com/w40/${mappedCode}.png`,
  };
}

// ============================================================
// TYPES
// ============================================================
interface RoomParticipant {
  id: string;
  name: string;
  avatarUrl?: string | null;
  countryCode: string;
  countryFlagUrl: string;
  isOwner?: boolean;
  role?: "owner" | "speaker" | "listener";
}

interface StageSeat {
  seatIndex: number;
  occupant: RoomParticipant | null;
}

interface RoomEvent {
  id: string;
  type: "message" | "announcement" | "notice" | "user_joined" | "user_left";
  text: string;
  createdAt: Date;
  user?: {
    id?: string;
    name: string;
    avatarUrl?: string | null;
    countryCode?: string;
    countryFlagUrl?: string;
  };
}

const QUICK_CHIPS = ["Hey everyone! 👋", "Happy to be here!", "Practice time! 🎙️"];

// ============================================================
// SPEAKING WAVE — pulsing ring behind active speaker avatar
// ============================================================
function SpeakingWave({ audioLevel }: { audioLevel?: number }) {
  // Scale wave intensity slightly with audio level (0–1), capped for subtlety
  const scale = 1 + Math.min(audioLevel ?? 0.5, 1) * 0.18;
  return (
    <>
      <span
        className="absolute inset-0 rounded-full animate-ping"
        style={{
          background:
            "radial-gradient(circle, var(--secondary) 0%, transparent 70%)",
          opacity: 0.28,
          transform: `scale(${scale})`,
          animationDuration: "1.1s",
        }}
      />
      <span
        className="absolute inset-0 rounded-full animate-ping"
        style={{
          background:
            "radial-gradient(circle, var(--secondary) 0%, transparent 70%)",
          opacity: 0.14,
          transform: `scale(${scale * 1.22})`,
          animationDuration: "1.4s",
          animationDelay: "0.25s",
        }}
      />
    </>
  );
}

// ============================================================
// SPEAKER SEAT
// ============================================================
function SpeakerSeat({
  seat,
  ownerId,
  isCurrentUser,
  canRequestStage,
  onRequestStage,
  isSpeaking,
  isMuted,
  onToggleMute,
  onSelectParticipant,
}: {
  seat: StageSeat;
  ownerId: string;
  isCurrentUser: boolean;
  canRequestStage?: boolean;
  onRequestStage?: () => void;
  isSpeaking?: boolean;
  isMuted?: boolean;
  onToggleMute?: () => void;
  onSelectParticipant?: (participant: RoomParticipant) => void;
}) {
  if (!seat.occupant) {
    if (canRequestStage) {
      return (
        <button
          type="button"
          onClick={onRequestStage}
          className="flex flex-col items-center gap-1 group focus-visible:outline-none cursor-pointer"
          title="Request to join stage"
          aria-label="Request to join stage"
        >
          <div
            className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-dashed border-border text-text-muted transition-colors duration-150 group-hover:border-primary group-hover:text-primary sm:h-14 sm:w-14"
          >
            <Mic className="h-4 w-4 sm:h-5 sm:w-5" />
          </div>
          <span className="text-[9px] font-medium text-text-muted transition-colors duration-150 group-hover:text-primary sm:text-[11px]">
            Open
          </span>
        </button>
      );
    }
    return (
      <div className="flex flex-col items-center gap-1">
        <div
          className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-dashed border-border text-text-muted transition-colors duration-150 sm:h-14 sm:w-14"
          aria-label="Open stage seat"
        >
          <Mic className="h-4 w-4 sm:h-5 sm:w-5" />
        </div>
        <span className="text-[9px] font-medium text-text-muted sm:text-[11px]">
          Open
        </span>
      </div>
    );
  }

  const participant = seat.occupant;
  const isSeatOwner = Boolean(participant.isOwner || participant.id === ownerId);
  // Only show wave when actually speaking and not muted
  const showWave = Boolean(isSpeaking && !isMuted);

  return (
    <div className="flex flex-col items-center gap-1">
      <div className="relative">
        {/* Speaking wave rings — positioned behind avatar via z-index */}
        {showWave && (
          <div className="absolute inset-[-6px] z-0 rounded-full">
            <SpeakingWave />
          </div>
        )}
        <button
          type="button"
          onClick={() => onSelectParticipant?.(participant)}
          className="relative z-10 block rounded-full focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary cursor-pointer transition-transform hover:scale-105"
          title={`View ${participant.name}`}
        >
          <AvatarWithFlag
            userId={participant.id}
            username={participant.name}
            avatarUrl={participant.avatarUrl ?? undefined}
            countryCode={participant.countryCode}
            countryFlagUrl={participant.countryFlagUrl}
            size="md"
            showCountryFlag
          />
        </button>

        {/* Crown — teal (identity: "this person hosts") */}
        {isSeatOwner && (
          <div className="absolute -top-1 -left-1 z-20 flex h-4 w-4 items-center justify-center rounded-full bg-secondary ring-2 ring-surface sm:h-5 sm:w-5">
            <Crown
              className="h-2.5 w-2.5 text-surface sm:h-3 sm:w-3"
              fill="currentColor"
            />
          </div>
        )}

        {/* Muted indicator badge — only for non-current-user speakers (so others can see they're muted) */}
        {!isCurrentUser && isMuted && (
          <div className="absolute -bottom-0.5 -right-0.5 z-20 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-danger ring-1 ring-surface sm:h-4 sm:w-4">
            <MicOff className="h-2 w-2 text-white sm:h-2.5 sm:w-2.5" />
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={() => onSelectParticipant?.(participant)}
        className="flex max-w-[65px] items-center justify-center gap-0.5 truncate text-center text-[9px] font-medium text-text-secondary sm:max-w-[85px] sm:text-xs hover:text-text-primary transition-colors cursor-pointer"
        title={`View ${participant.name}`}
      >
        {isSeatOwner && (
          <Crown className="h-2 w-2 shrink-0 text-secondary sm:h-2.5 sm:w-2.5" />
        )}
        <span className="truncate">
          {isCurrentUser ? "You" : participant.name}
        </span>
      </button>

      {/* Mute/Unmute button — visible ONLY to the current user when they're a speaker */}
      {isCurrentUser && onToggleMute && (
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={isMuted ? "Unmute microphone" : "Mute microphone"}
          title={isMuted ? "Unmute" : "Mute"}
          className={[
            "mt-0.5 flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[8px] font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary sm:text-[10px]",
            isMuted
              ? "border border-danger/40 bg-danger/10 text-danger hover:bg-danger/20"
              : "border border-border bg-surface-muted text-text-muted hover:border-primary/50 hover:text-primary",
          ].join(" ")}
        >
          {isMuted ? (
            <MicOff className="h-2 w-2 sm:h-2.5 sm:w-2.5" />
          ) : (
            <Mic className="h-2 w-2 sm:h-2.5 sm:w-2.5" />
          )}
          {isMuted ? "Muted" : "Mute"}
        </button>
      )}
    </div>
  );
}

// ============================================================
// LISTENER STRIP
// ============================================================
function ListenerStrip({
  listeners,
  currentUserId,
  onSelectListener,
}: {
  listeners: RoomParticipant[];
  currentUserId?: string | null;
  onSelectListener?: (listener: RoomParticipant) => void;
}) {
  const displayListeners = listeners.slice(0, 12);
  const remainingCount = listeners.length - displayListeners.length;

  if (listeners.length === 0) {
    return (
      <div className="flex items-center gap-1.5 py-2 text-sm text-text-muted">
        <Users className="h-3.5 w-3.5" />
        <span className="text-xs">No listeners yet</span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1.5 py-1 sm:gap-3">
      <Users className="h-3.5 w-3.5 shrink-0 text-text-muted sm:h-4 sm:w-4" />
      <div className="flex flex-wrap items-center gap-1.5 sm:gap-3">
        {displayListeners.map((listener) => {
          const isCurrentUser = listener.id === currentUserId;

          return (
            <button
              type="button"
              key={listener.id}
              onClick={() => onSelectListener?.(listener)}
              className="group relative flex flex-col items-center gap-0.5 sm:gap-1 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary rounded-lg transition-transform hover:scale-105 cursor-pointer"
              title={`View ${listener.name}`}
            >
              <AvatarWithFlag
                userId={listener.id}
                username={listener.name}
                avatarUrl={listener.avatarUrl ?? undefined}
                countryCode={listener.countryCode}
                countryFlagUrl={listener.countryFlagUrl}
                size="sm"
                showCountryFlag
              />
              <span className="max-w-[45px] truncate text-[8px] text-text-muted sm:max-w-[60px] sm:text-[10px] group-hover:text-text-primary transition-colors">
                {isCurrentUser ? "You" : listener.name}
              </span>
            </button>
          );
        })}
        {remainingCount > 0 && (
          <div className="flex flex-col items-center gap-0.5 sm:gap-1">
            <div className="flex h-6 w-6 items-center justify-center rounded-full bg-secondary/10 text-[8px] font-medium text-text-secondary sm:h-8 sm:w-8 sm:text-xs">
              +{remainingCount}
            </div>
            <span className="text-[7px] text-text-muted sm:text-[9px]">More</span>
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================
// ROOM HEADER
// ============================================================
function RoomHeader({
  title,
  language,
  memberCount,
  isOwner,
  isLeaving,
  onBack,
  onLeaveRoom,
}: {
  title: string;
  language: string;
  memberCount: number;
  isOwner: boolean;
  isLeaving: boolean;
  onBack: () => void;
  onLeaveRoom: () => void;
}) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);

  return (
    <div className="flex items-center justify-between border-b border-border pb-1.5 sm:pb-3">
      <div className="flex items-start gap-1.5 sm:gap-3">
        <button
          onClick={onBack}
          aria-label="Go back"
          className="mt-0.5 rounded-lg p-1 text-text-muted transition-colors duration-150 hover:bg-primary/5 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:p-1.5"
        >
          <ArrowLeft className="h-4 w-4 sm:h-5 sm:w-5" />
        </button>

        <div>
          <div className="flex flex-wrap items-center gap-1 sm:gap-2">
            <span className="flex items-center gap-0.5 rounded-full bg-secondary/15 px-1.5 py-0.5 text-[8px] font-medium text-secondary sm:px-2 sm:text-[10px]">
              <LiveIndicator />
              LIVE
            </span>
            <h1 className="text-sm font-semibold text-text-primary sm:text-lg sm:text-xl">
              {title}
            </h1>
          </div>

          <div className="mt-0.5 flex flex-wrap items-center gap-1 sm:mt-1.5 sm:gap-2">
            <span className="rounded-md bg-secondary/10 px-1.5 py-0.5 text-[8px] font-semibold text-secondary sm:px-2 sm:text-[11px]">
              {language}
            </span>

            <span className="flex items-center gap-0.5 text-[8px] text-text-muted sm:text-[11px]">
              <Users className="h-2 w-2 sm:h-3 sm:w-3" />
              {memberCount} {memberCount === 1 ? "member" : "members"}
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1 sm:gap-2">
        {isOwner ? (
          <button
            onClick={() => setConfirmOpen(true)}
            disabled={isLeaving}
            className="flex items-center gap-0.5 rounded-lg border border-danger/30 px-2 py-1 text-[9px] font-semibold text-danger transition-colors duration-150 hover:bg-danger/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger disabled:opacity-50 sm:gap-1.5 sm:px-3 sm:py-1.5 sm:text-xs"
          >
            {isLeaving ? (
              <Loader2 className="h-3 w-3 animate-spin sm:h-3.5 sm:w-3.5" />
            ) : (
              <LogOut className="h-2.5 w-2.5 sm:h-3.5 sm:w-3.5" />
            )}
            <span className="hidden sm:inline">
              {isLeaving ? "Ending..." : "End Room"}
            </span>
          </button>
        ) : (
          <button
            onClick={() => setLeaveConfirmOpen(true)}
            disabled={isLeaving}
            className="flex items-center gap-0.5 rounded-lg border border-border px-2 py-1 text-[9px] font-semibold text-text-secondary transition-colors duration-150 hover:bg-primary/5 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50 sm:gap-1.5 sm:px-3 sm:py-1.5 sm:text-xs"
          >
            {isLeaving ? (
              <Loader2 className="h-3 w-3 animate-spin sm:h-3.5 sm:w-3.5" />
            ) : (
              <LogOut className="h-2.5 w-2.5 sm:h-3.5 sm:w-3.5" />
            )}
            <span className="hidden sm:inline">
              {isLeaving ? "Leaving..." : "Leave"}
            </span>
          </button>
        )}
      </div>

      {/* End Room Confirmation */}
      {confirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-surface-muted/60 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-border bg-surface p-5 shadow-2xl">
            <h2 className="text-base font-semibold text-text-primary">
              End this room?
            </h2>
            <p className="mt-1.5 text-sm leading-5 text-text-secondary">
              This will end the room for all participants and return you to Home.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={isLeaving}
                onClick={() => setConfirmOpen(false)}
                className="rounded-lg px-3.5 py-2 text-sm font-medium text-text-secondary transition-colors duration-150 hover:bg-surface-muted"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isLeaving}
                onClick={() => {
                  setConfirmOpen(false);
                  onLeaveRoom();
                }}
                className="rounded-lg bg-danger px-3.5 py-2 text-sm font-semibold text-text-primary transition-colors duration-150 hover:bg-danger/90 disabled:opacity-50"
              >
                {isLeaving ? "Ending..." : "End Room"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Leave Room Confirmation */}
      {leaveConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-surface-muted/60 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-border bg-surface p-5 shadow-2xl">
            <h2 className="text-base font-semibold text-text-primary">
              Leave this room?
            </h2>
            <p className="mt-1.5 text-sm leading-5 text-text-secondary">
              You will leave the current voice room and return to Home.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={isLeaving}
                onClick={() => setLeaveConfirmOpen(false)}
                className="rounded-lg px-3.5 py-2 text-sm font-medium text-text-secondary transition-colors duration-150 hover:bg-surface-muted"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isLeaving}
                onClick={() => {
                  setLeaveConfirmOpen(false);
                  onLeaveRoom();
                }}
                className="rounded-lg bg-danger px-3.5 py-2 text-sm font-semibold text-text-primary transition-colors duration-150 hover:bg-danger/90 disabled:opacity-50"
              >
                {isLeaving ? "Leaving..." : "Leave Room"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================
// ROOM CHAT FEED
// ============================================================
function RoomChatFeed({ events }: { events: RoomEvent[] }) {
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [events]);

  const formatTime = (date: Date) =>
    date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  return (
    <div className="space-y-2 px-2 py-2 sm:space-y-3 sm:px-4 sm:py-3">
      {events.map((event) => {
        if (event.type === "announcement") {
          return (
            <div
              key={event.id}
              className="flex items-start gap-1.5 rounded-lg border border-secondary/15 bg-secondary/5 px-2 py-1.5 sm:gap-2 sm:px-2.5 sm:py-2"
            >
              <Megaphone className="mt-0.5 h-3.5 w-3.5 shrink-0 text-secondary sm:h-4 sm:w-4" />
              <p className="text-xs leading-4 text-text-secondary sm:text-sm sm:leading-5">
                <span className="mr-1 font-semibold text-secondary sm:mr-1.5">
                  Announcement
                </span>
                {event.text}
              </p>
            </div>
          );
        }

        return (
          <div key={event.id} className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline gap-1.5">
                <span className="truncate text-xs font-semibold text-text-primary">
                  {event.user?.name || "Participant"}
                </span>
                <span className="shrink-0 text-[10px] text-text-muted">
                  {formatTime(event.createdAt)}
                </span>
              </div>
              <p className="mt-0.5 break-words text-xs text-text-secondary sm:text-sm">
                {event.text}
              </p>
            </div>
          </div>
        );
      })}
      <div ref={chatEndRef} />
    </div>
  );
}

// ============================================================
// ROOM CHAT PANEL
// ============================================================
function RoomChatPanel({
  events,
  chatMessages,
  roomActive,
  isSending,
  sendError,
  onSend,
}: {
  events: RoomEvent[];
  chatMessages: RoomMessage[];
  roomActive: boolean;
  isSending: boolean;
  sendError: string | null;
  onSend: (text: string) => Promise<void>;
}) {
  const [draft, setDraft] = useState("");

  const handleSend = async () => {
    const trimmed = draft.trim();
    if (!trimmed || !roomActive || isSending) return;
    const prevDraft = trimmed;
    setDraft("");
    try {
      await onSend(prevDraft);
    } catch {
      // On failure: restore the draft so the user can retry
      setDraft(prevDraft);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
    }
  };

  // Build the merged feed: welcome announcement + real messages
  const formatTime = (date: Date) =>
    date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  return (
    <div className="flex h-full min-h-0 w-full flex-col overflow-hidden bg-surface xl:max-w-[380px] xl:shrink-0 xl:rounded-2xl xl:border xl:border-border">
      <div className="flex shrink-0 items-center justify-between border-b border-border px-2 py-1.5 sm:px-4 sm:py-3">
        <h2 className="text-xs font-semibold text-text-primary/70 sm:text-sm">
          Room Chat
        </h2>
        <Users className="h-3.5 w-3.5 text-text-muted sm:h-4 sm:w-4" />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {/* System announcements */}
        <RoomChatFeed events={events} />
        {/* Real chat messages from API + Socket.IO */}
        <div className="space-y-2 px-2 py-2 sm:space-y-3 sm:px-4 sm:py-3">
          {chatMessages.map((msg) => (
            <div key={msg.id} className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-1.5">
                  <span className="truncate text-xs font-semibold text-text-primary">
                    {msg.username}
                  </span>
                  <span className="shrink-0 text-[10px] text-text-muted">
                    {formatTime(new Date(msg.createdAt))}
                  </span>
                </div>
                <p className="mt-0.5 break-words text-xs text-text-secondary sm:text-sm">
                  {msg.content}
                </p>
              </div>
            </div>
          ))}
          {/* Scroll anchor */}
          <ChatScrollAnchor messages={chatMessages} />
        </div>
      </div>

      {sendError && (
        <div className="shrink-0 border-t border-danger/20 bg-danger/5 px-2 py-1 sm:px-4">
          <p className="text-[10px] text-danger sm:text-xs">{sendError}</p>
        </div>
      )}

      {roomActive ? (
        <div className="shrink-0 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)]">
          <div className="px-2 pt-1 sm:px-4 sm:pt-2">
            <div className="flex gap-1 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] sm:gap-2 sm:pb-2 [&::-webkit-scrollbar]:hidden">
              {QUICK_CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => setDraft(chip)}
                  className="whitespace-nowrap rounded-full bg-primary/5 px-2 py-0.5 text-[8px] text-text-secondary transition-colors hover:bg-primary/10 hover:text-primary sm:px-3 sm:py-1.5 sm:text-xs"
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>

          <div className="px-2 pb-1.5 sm:px-4 sm:pb-3">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <input
                type="text"
                placeholder="Type a message..."
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={handleKeyDown}
                disabled={isSending}
                className="h-8 min-w-0 flex-1 rounded-full border border-border bg-surface-muted px-2.5 text-xs text-text-primary outline-none placeholder:text-text-muted focus:border-primary disabled:opacity-60 sm:h-10 sm:px-4 sm:text-sm"
              />
              <button
                type="button"
                onClick={() => void handleSend()}
                disabled={!draft.trim() || isSending}
                aria-label="Send message"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-text-primary transition-opacity hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-40 sm:h-10 sm:w-10"
              >
                {isSending ? (
                  <Loader2 className="h-3 w-3 animate-spin sm:h-4 sm:w-4" />
                ) : (
                  <Send className="h-3 w-3 sm:h-4 sm:w-4" />
                )}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="shrink-0 border-t border-border p-2 text-center sm:p-4">
          <p className="text-[10px] text-text-muted sm:text-xs">
            Room chat is closed — this room has ended.
          </p>
        </div>
      )}
    </div>
  );
}

// ============================================================
// CHAT SCROLL ANCHOR
// ============================================================
function ChatScrollAnchor({ messages }: { messages: RoomMessage[] }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);
  return <div ref={ref} />;
}

// ============================================================
// TOAST NOTIFICATION
// ============================================================
function Toast({ message, onClose }: { message: string; onClose: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onClose, 2500);
    return () => clearTimeout(timer);
  }, [onClose]);

  return (
    <div className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 animate-in fade-in slide-in-from-bottom-4 duration-200 md:bottom-6">
      <div className="rounded-full border border-border bg-surface px-4 py-2 text-xs font-medium text-text-primary shadow-lg sm:text-sm">
        {message}
      </div>
    </div>
  );
}

// ============================================================
// MAIN LIVE ROOM PAGE
// ============================================================
export default function LiveRoomPage() {
  const navigate = useNavigate();
  const { roomId } = useParams<{ roomId: string }>();
  const location = useLocation();

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isLeaving, setIsLeaving] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [roomTitle, setRoomTitle] = useState("");
  const [roomLanguage, setRoomLanguage] = useState("");
  const [roomStatus, setRoomStatus] = useState<"active" | "ended">("active");
  const [memberCount, setMemberCount] = useState(1);
  const [ownerId, setOwnerId] = useState<string>("");
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [currentUserRole, setCurrentUserRole] = useState<"owner" | "speaker" | "listener">("listener");

  // Mute state — tracks local participant microphone enabled state
  const [isMuted, setIsMuted] = useState(false);
  // Set of LiveKit participant identities that are currently speaking
  const [speakingIdentities, setSpeakingIdentities] = useState<Set<string>>(new Set());

  const [stageRequestPending, setStageRequestPending] = useState(false);
  const [pendingInvitations, setPendingInvitations] = useState<Record<string, boolean>>({});
  const [incomingRequest, setIncomingRequest] = useState<{
    roomId: string;
    user: {
      id: string;
      username: string;
      profile_image: string | null;
      country: string | null;
      role: string;
    };
  } | null>(null);
  const [incomingInvitation, setIncomingInvitation] = useState<{
    roomId: string;
    roomTitle: string;
    owner: {
      id: string;
      username: string;
      profile_image: string | null;
    };
  } | null>(null);
  const [selectedParticipant, setSelectedParticipant] = useState<RoomParticipant | null>(null);
  const [isOwnerMenuOpen, setIsOwnerMenuOpen] = useState(false);
  const [isRemovingMember, setIsRemovingMember] = useState(false);
  const [isRemovedFromRoom, setIsRemovedFromRoom] = useState(false);

  const [stage, setStage] = useState<StageSeat[]>(() =>
    Array.from({ length: 8 }, (_, i) => ({
      seatIndex: i + 1,
      occupant: null,
    }))
  );

  const [listeners, setListeners] = useState<RoomParticipant[]>([]);
  const [events, setEvents] = useState<RoomEvent[]>([]);
  const [chatMessages, setChatMessages] = useState<RoomMessage[]>([]);
  const [isSendingMessage, setIsSendingMessage] = useState(false);
  const [sendMessageError, setSendMessageError] = useState<string | null>(null);

  const isOwner = Boolean(currentUserId && ownerId && currentUserId === ownerId);
  const canRequestStage = !isOwner && currentUserRole === "listener";
  const occupiedSeats = stage.filter((s) => s.occupant).length;

  const showToast = (message: string) => setToastMessage(message);
  const clearToast = () => setToastMessage(null);

  useEffect(() => {
    let isCancelled = false;

    if (!roomId) {
      navigate("/home", { replace: true });
      return;
    }

    async function enterRoom() {
      setIsLoading(true);
      setError(null);

      try {
        // 1. Consume state passed from room creation or RoomCard if available
        const stateRoom = (location.state as any)?.room;
        const stateOwner = (location.state as any)?.owner;

        let activeRoom = stateRoom ?? null;
        let roomOwner = stateOwner ?? stateRoom?.owner ?? null;

        // If room details weren't passed through route state, load from getLiveRooms
        if (!activeRoom || !roomOwner) {
          const liveRoom = await getLiveRoomById(roomId!);
          if (liveRoom) {
            activeRoom = liveRoom;
            roomOwner = liveRoom.owner;
          }
        }

        // 2. Execute joinRoom API
        const joinResult = await joinRoom(roomId!);
        if (isCancelled) return;

        const joinedMember = joinResult.member;
        const joinedRoom = joinResult.room;

        setCurrentUserId(joinedMember.id);
        setCurrentUserRole(joinedMember.role);

        const resolvedTitle = activeRoom?.title || joinedRoom.title;
        const resolvedLanguage = activeRoom?.language || joinedRoom.language;
        setRoomTitle(resolvedTitle);
        setRoomLanguage(resolvedLanguage);
        setRoomStatus(joinedRoom.status);

        // Determine owner profile
        const finalOwner =
          joinedMember.role === "owner"
            ? joinedMember
            : roomOwner ?? {
              id: activeRoom?.owner?.id || "owner",
              username: activeRoom?.owner?.username || "Room Owner",
              profile_image: activeRoom?.owner?.profile_image ?? null,
              country: activeRoom?.owner?.country ?? null,
            };

        setOwnerId(finalOwner.id);

        const ownerCountry = resolveCountry(finalOwner.country);
        const ownerParticipant: RoomParticipant = {
          id: finalOwner.id,
          name: finalOwner.username,
          avatarUrl: finalOwner.profile_image,
          countryCode: ownerCountry.code,
          countryFlagUrl: ownerCountry.flagUrl,
          isOwner: true,
          role: "owner",
        };

        // Owner ALWAYS appears first on Stage (seat 1). Seats 2..8 are empty.
        const newStage: StageSeat[] = Array.from({ length: 8 }, (_, i) => ({
          seatIndex: i + 1,
          occupant: i === 0 ? ownerParticipant : null,
        }));

        // If current user is a speaker, place them on stage
        if (joinedMember.role === "speaker") {
          const joinedCountry = resolveCountry(joinedMember.country);
          newStage[1] = {
            seatIndex: 2,
            occupant: {
              id: joinedMember.id,
              name: joinedMember.username,
              avatarUrl: joinedMember.profile_image,
              countryCode: joinedCountry.code,
              countryFlagUrl: joinedCountry.flagUrl,
              role: "speaker",
            },
          };
        }

        setStage(newStage);

        // Assemble Listeners:
        const initialListeners: RoomParticipant[] = [];

        if (joinedMember.role === "listener") {
          const joinedCountry = resolveCountry(joinedMember.country);
          initialListeners.push({
            id: joinedMember.id,
            name: joinedMember.username,
            avatarUrl: joinedMember.profile_image,
            countryCode: joinedCountry.code,
            countryFlagUrl: joinedCountry.flagUrl,
            role: "listener",
          });
        }

        // Add any other active members from the room
        if (activeRoom?.members && Array.isArray(activeRoom.members)) {
          for (const m of activeRoom.members) {
            if (m.id !== finalOwner.id && m.id !== joinedMember.id) {
              const c = resolveCountry(m.country);
              initialListeners.push({
                id: m.id,
                name: m.username,
                avatarUrl: m.profile_image,
                countryCode: c.code,
                countryFlagUrl: c.flagUrl,
                role: "listener",
              });
            }
          }
        }

        setListeners(initialListeners);
        setMemberCount(activeRoom?.member_count || (1 + initialListeners.length));

        setEvents([
          {
            id: "welcome-announcement",
            type: "announcement",
            text: `Welcome to ${resolvedTitle}! Practice speaking and respect everyone in the room.`,
            createdAt: new Date(),
          },
        ]);

        // Load the latest 20 messages
        try {
          const history = await getRoomMessages(roomId!);
          if (!isCancelled) {
            setChatMessages(history);
          }
        } catch {
          // Message history is non-critical — the room is still usable without it
        }

        setIsLoading(false);

        // Connect to LiveKit for real-time audio transport
        void liveKitService.connectLiveKit(roomId!, joinedMember.role);
      } catch (err: unknown) {
        if (isCancelled) return;
        setIsLoading(false);
        const message =
          err instanceof Error
            ? err.message
            : "Failed to join this room. It may have ended or does not exist.";
        setError(message);
      }
    }

    void enterRoom();

    return () => {
      isCancelled = true;
      liveKitService.disconnectLiveKit();
    };
  }, [roomId, location.state, navigate]);

  // LiveKit: track active speakers and sync local mute state
  useEffect(() => {
    // Poll for the room to be connected (it may connect slightly after render)
    let rafId: number;
    let room = liveKitService.getRoom();

    const subscribe = (lkRoom: import("livekit-client").Room) => {
      const handleActiveSpeakers = (speakers: import("livekit-client").Participant[]) => {
        const identities = new Set(speakers.map((p) => p.identity));
        setSpeakingIdentities(identities);
      };

      const handleLocalTrackMuted = () => {
        setIsMuted(!lkRoom.localParticipant.isMicrophoneEnabled);
      };

      lkRoom.on(LiveKitRoomEvent.ActiveSpeakersChanged, handleActiveSpeakers);
      lkRoom.on(LiveKitRoomEvent.LocalTrackPublished, handleLocalTrackMuted);
      lkRoom.on(LiveKitRoomEvent.LocalTrackUnpublished, handleLocalTrackMuted);

      // Sync initial mute state
      setIsMuted(!lkRoom.localParticipant.isMicrophoneEnabled);

      return () => {
        lkRoom.off(LiveKitRoomEvent.ActiveSpeakersChanged, handleActiveSpeakers);
        lkRoom.off(LiveKitRoomEvent.LocalTrackPublished, handleLocalTrackMuted);
        lkRoom.off(LiveKitRoomEvent.LocalTrackUnpublished, handleLocalTrackMuted);
      };
    };

    let cleanup: (() => void) | undefined;

    if (room && room.state === "connected") {
      cleanup = subscribe(room);
    } else {
      // Wait for the room to connect via rAF polling (max ~2 s)
      let attempts = 0;
      const MAX_ATTEMPTS = 120; // 120 × 16ms ≈ 2s
      const poll = () => {
        room = liveKitService.getRoom();
        if (room && room.state === "connected") {
          cleanup = subscribe(room);
        } else if (attempts++ < MAX_ATTEMPTS) {
          rafId = requestAnimationFrame(poll);
        }
      };
      rafId = requestAnimationFrame(poll);
    }

    return () => {
      cancelAnimationFrame(rafId);
      cleanup?.();
    };
  }, [currentUserRole]);

  // Mute / Unmute handler — uses existing LiveKit connection, no token re-fetch
  const handleToggleMute = async () => {
    const newEnabled = isMuted; // if currently muted, we want to enable
    const actual = await liveKitService.setMicrophoneEnabled(newEnabled);
    setIsMuted(!actual);
  };

  // Socket.IO realtime stage events
  useEffect(() => {
    if (!roomId) return;

    const socket = getSocket();
    joinRoomSocket(roomId);

    // 1. stage:request (for owner)
    const handleStageRequest = (data: any) => {
      if (data && (data.roomId === roomId || !data.roomId)) {
        const userObj = data.user || {
          id: data.id,
          username: data.username,
          profile_image: data.profile_image,
          country: data.country,
          role: data.role || "listener",
        };
        setIncomingRequest({
          roomId,
          user: userObj,
        });
      }
    };

    // 2. stage:invite (for listener)
    const handleStageInvite = (data: any) => {
      if (data && data.roomId === roomId) {
        setIncomingInvitation(data);
      }
    };

    // 3. stage:accepted (broadcast to room)
    const handleStageAccepted = (data: any) => {
      if (!data || data.roomId !== roomId) return;
      const user = data.user;
      if (!user) return;

      const userCountry = resolveCountry(user.country);
      const promotedParticipant: RoomParticipant = {
        id: user.id,
        name: user.username,
        avatarUrl: user.profile_image,
        countryCode: userCountry.code,
        countryFlagUrl: userCountry.flagUrl,
        role: "speaker",
      };

      // Add to stage if not already there
      setStage((prev) => {
        const alreadyOnStage = prev.some((s) => s.occupant?.id === user.id);
        if (alreadyOnStage) return prev;
        const firstEmptyIndex = prev.findIndex((s) => !s.occupant);
        if (firstEmptyIndex === -1) return prev;
        const next = [...prev];
        next[firstEmptyIndex] = {
          ...next[firstEmptyIndex],
          occupant: promotedParticipant,
        };
        return next;
      });

      // Remove from listeners
      setListeners((prev) => prev.filter((l) => l.id !== user.id));

      // If current user was promoted
      if (user.id === currentUserId) {
        setCurrentUserRole("speaker");
        setStageRequestPending(false);
        setIncomingInvitation(null);
        void liveKitService.promoteToSpeaker(roomId);
      }

      // Cleanup pending invitations / requests
      setPendingInvitations((prev) => {
        if (!prev[user.id]) return prev;
        const updated = { ...prev };
        delete updated[user.id];
        return updated;
      });

      setIncomingRequest((prev) => (prev?.user?.id === user.id ? null : prev));
    };

    // 4. stage:rejected (targeted to user or owner)
    const handleStageRejected = (data: any) => {
      if (!data || data.roomId !== roomId) return;
      setStageRequestPending(false);
      if (data.userId) {
        setPendingInvitations((prev) => {
          if (!prev[data.userId]) return prev;
          const updated = { ...prev };
          delete updated[data.userId];
          return updated;
        });
      }
    };

    // 5. room:member-joined (broadcast to room when someone joins)
    const handleMemberJoined = (data: any) => {
      if (!data || data.roomId !== roomId) return;
      const user = data.user;
      if (!user || user.id === currentUserId) return;

      if (user.role === "listener") {
        const userCountry = resolveCountry(user.country);
        const newParticipant: RoomParticipant = {
          id: user.id,
          name: user.username,
          avatarUrl: user.profile_image,
          countryCode: userCountry.code,
          countryFlagUrl: userCountry.flagUrl,
          role: "listener",
        };

        setListeners((prev) => {
          if (prev.some((l) => l.id === user.id)) return prev;
          return [...prev, newParticipant];
        });
      }
      setMemberCount((prev) => prev + 1);
    };

    // 6. room:member-left (broadcast to room when someone leaves)
    const handleMemberLeft = (data: any) => {
      if (!data || data.roomId !== roomId) return;
      const leftUserId = data.userId;
      if (!leftUserId || leftUserId === currentUserId) return;

      setListeners((prev) => prev.filter((l) => l.id !== leftUserId));
      setStage((prev) =>
        prev.map((seat, index) => {
          if (index === 0) return seat;
          if (seat.occupant?.id === leftUserId) {
            return { ...seat, occupant: null };
          }
          return seat;
        })
      );
      setMemberCount((prev) => Math.max(1, prev - 1));
    };

    // 7. stage:removed (broadcast to room when owner removes speaker from stage)
    const handleStageRemoved = (data: any) => {
      if (!data || data.roomId !== roomId) return;
      const targetId = data.userId;
      if (!targetId) return;

      // Demote participant from stage to listeners
      setStage((prevStage) => {
        const seat = prevStage.find((s) => s.occupant?.id === targetId);
        const demotedOccupant = seat?.occupant;
        if (demotedOccupant) {
          setListeners((prevListeners) => {
            if (prevListeners.some((l) => l.id === targetId)) return prevListeners;
            return [...prevListeners, { ...demotedOccupant, role: "listener" }];
          });
        }
        return prevStage.map((s, idx) => {
          if (idx === 0) return s;
          return s.occupant?.id === targetId ? { ...s, occupant: null } : s;
        });
      });

      // If current user is the removed speaker
      if (targetId === currentUserId) {
        setCurrentUserRole("listener");
        void liveKitService.setMicrophoneEnabled(false);
        setIsMuted(true);
        showToast("You've been removed from the stage.");
      }
    };

    // 8. room:member-removed (broadcast to room when owner removes listener from room)
    const handleMemberRemoved = (data: any) => {
      if (!data || data.roomId !== roomId) return;
      const targetId = data.userId;
      if (!targetId) return;

      // If current user is the removed listener
      if (targetId === currentUserId) {
        liveKitService.disconnectLiveKit();
        leaveRoomSocket(roomId);
        setIsRemovedFromRoom(true);
        return;
      }

      // Other member removed
      setListeners((prev) => prev.filter((l) => l.id !== targetId));
      setStage((prev) =>
        prev.map((seat, index) => {
          if (index === 0) return seat;
          if (seat.occupant?.id === targetId) {
            return { ...seat, occupant: null };
          }
          return seat;
        })
      );
      setMemberCount((prev) => Math.max(1, prev - 1));
    };

    // 9. room:message — real-time chat
    const handleRoomMessage = (data: any) => {
      if (!data || data.roomId !== roomId) return;
      const msg = data.message as RoomMessage;
      if (!msg) return;
      setChatMessages((prev) => {
        // Guard against duplicates by id
        if (prev.some((m) => m.id === msg.id)) return prev;
        return [...prev, msg];
      });
    };

    socket.on("stage:request", handleStageRequest);
    socket.on("stage:invite", handleStageInvite);
    socket.on("stage:accepted", handleStageAccepted);
    socket.on("stage:rejected", handleStageRejected);
    socket.on("room:member-joined", handleMemberJoined);
    socket.on("room:member-left", handleMemberLeft);
    socket.on("stage:removed", handleStageRemoved);
    socket.on("room:member-removed", handleMemberRemoved);
    socket.on("room:message", handleRoomMessage);

    return () => {
      socket.off("stage:request", handleStageRequest);
      socket.off("stage:invite", handleStageInvite);
      socket.off("stage:accepted", handleStageAccepted);
      socket.off("stage:rejected", handleStageRejected);
      socket.off("room:member-joined", handleMemberJoined);
      socket.off("room:member-left", handleMemberLeft);
      socket.off("stage:removed", handleStageRemoved);
      socket.off("room:member-removed", handleMemberRemoved);
      socket.off("room:message", handleRoomMessage);
      leaveRoomSocket(roomId);
    };
  }, [roomId, currentUserId]);

  // Listener requests stage
  const handleRequestStage = async () => {
    if (!roomId) return;
    if (stageRequestPending) {
      showToast("Request sent");
      return;
    }

    try {
      await requestStage(roomId);
      setStageRequestPending(true);
      showToast("Request sent");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to send stage request";
      showToast(msg);
    }
  };

  // Owner invites listener
  const handleSendStageInvitation = async (listener: RoomParticipant) => {
    if (!roomId) return;
    if (pendingInvitations[listener.id]) {
      showToast("Request sent");
      return;
    }

    try {
      await inviteToStage(roomId, listener.id);
      setPendingInvitations((prev) => ({ ...prev, [listener.id]: true }));
      showToast("Request sent");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to send invitation";
      showToast(msg);
    }
  };

  // Owner accepts stage request
  const handleAcceptIncomingRequest = async () => {
    if (!roomId || !incomingRequest) return;
    const targetUserId = incomingRequest.user.id;
    try {
      await acceptStageRequest(roomId, targetUserId);
      setIncomingRequest(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to accept request";
      showToast(msg);
    }
  };

  // Owner rejects stage request
  const handleRejectIncomingRequest = async () => {
    if (!roomId || !incomingRequest) return;
    const targetUserId = incomingRequest.user.id;
    try {
      await rejectStageRequest(roomId, targetUserId);
      setIncomingRequest(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to reject request";
      showToast(msg);
    }
  };

  // Listener accepts stage invitation
  const handleAcceptIncomingInvitation = async () => {
    if (!roomId || !currentUserId) return;
    try {
      await acceptStageInvitation(roomId, currentUserId);
      setIncomingInvitation(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to accept invitation";
      showToast(msg);
    }
  };

  // Listener rejects stage invitation
  const handleRejectIncomingInvitation = async () => {
    if (!roomId || !currentUserId) return;
    try {
      await rejectStageInvitation(roomId, currentUserId);
      setIncomingInvitation(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to reject invitation";
      showToast(msg);
    }
  };

  // Owner removes speaker from stage
  const handleRemoveSpeaker = async (speaker: RoomParticipant) => {
    if (!roomId || isRemovingMember) return;
    setIsRemovingMember(true);
    try {
      await removeSpeakerFromStage(roomId, speaker.id);
      setSelectedParticipant(null);
      setIsOwnerMenuOpen(false);

      // Snappy local UI update
      setStage((prev) =>
        prev.map((s, idx) => {
          if (idx === 0) return s;
          return s.occupant?.id === speaker.id ? { ...s, occupant: null } : s;
        })
      );
      setListeners((prev) => {
        if (prev.some((l) => l.id === speaker.id)) return prev;
        return [...prev, { ...speaker, role: "listener" }];
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to remove speaker from stage";
      showToast(msg);
    } finally {
      setIsRemovingMember(false);
    }
  };

  // Owner removes listener from room
  const handleRemoveListener = async (listener: RoomParticipant) => {
    if (!roomId || isRemovingMember) return;
    setIsRemovingMember(true);
    try {
      await removeRoomMember(roomId, listener.id);
      setSelectedParticipant(null);
      setIsOwnerMenuOpen(false);

      // Snappy local UI update
      setListeners((prev) => prev.filter((l) => l.id !== listener.id));
      setMemberCount((prev) => Math.max(1, prev - 1));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to remove listener from room";
      showToast(msg);
    } finally {
      setIsRemovingMember(false);
    }
  };

  const handleLeaveRoom = async () => {
    if (!roomId || isLeaving) return;

    setIsLeaving(true);
    try {
      liveKitService.disconnectLiveKit();
      leaveRoomSocket(roomId);
      await leaveRoom(roomId);
      navigate("/home", { replace: true });
    } catch (err: unknown) {
      setIsLeaving(false);
      const msg =
        err instanceof Error
          ? err.message
          : "Failed to leave room. Please try again.";
      showToast(msg);
    }
  };

  const handleSendMessage = async (text: string) => {
    if (!roomId || isSendingMessage) return;
    setSendMessageError(null);
    setIsSendingMessage(true);
    try {
      await sendRoomMessage(roomId, text);
      // Message will appear via the room:message Socket.IO event (backend broadcasts to sender too)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to send message. Please try again.";
      setSendMessageError(msg);
      // Re-throw so RoomChatPanel can restore the draft
      throw err;
    } finally {
      setIsSendingMessage(false);
    }
  };

  // Loading State
  if (isLoading) {
    return (
      <div className="flex h-dvh w-full items-center justify-center bg-background p-4">
        <div className="flex flex-col items-center gap-3 text-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm font-medium text-text-secondary">
            Entering live room...
          </p>
        </div>
      </div>
    );
  }

  // Error State
  if (error) {
    return (
      <div className="flex h-dvh w-full items-center justify-center bg-background p-4">
        <div className="w-full max-w-sm rounded-2xl border border-danger/30 bg-surface p-6 text-center shadow-xl">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-danger/10 text-danger">
            <AlertCircle className="h-6 w-6" />
          </div>
          <h2 className="text-base font-semibold text-text-primary">
            Unable to enter room
          </h2>
          <p className="mt-2 text-xs leading-5 text-text-secondary sm:text-sm">
            {error}
          </p>
          <div className="mt-5 flex flex-col gap-2">
            <button
              onClick={() => navigate("/home", { replace: true })}
              className="w-full rounded-xl bg-primary py-2.5 text-sm font-semibold text-text-primary transition-all hover:bg-primary-hover"
            >
              Back to Home
            </button>
            <button
              onClick={() => window.location.reload()}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-border py-2 text-xs font-medium text-text-secondary transition-colors hover:bg-surface-muted hover:text-text-primary"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Try again
            </button>
          </div>
        </div>
      </div>
    );
  }

  const roomActive = roomStatus === "active";

  return (
    <div className="h-dvh w-full overflow-hidden bg-background">
      {/* Toast Notification */}
      {toastMessage && <Toast message={toastMessage} onClose={clearToast} />}

      {/* Owner: Automatic Stage Request Card */}
      {incomingRequest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-surface-muted/60 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-border bg-surface p-5 shadow-2xl">
            <div className="text-center">
              <h2 className="text-base font-semibold text-text-primary">
                Stage Request
              </h2>
              <p className="mt-1 text-xs text-text-secondary">
                {incomingRequest.user.username} wants to join the stage
              </p>
            </div>
            <div className="my-5 flex flex-col items-center justify-center">
              <AvatarWithFlag
                userId={incomingRequest.user.id}
                username={incomingRequest.user.username}
                avatarUrl={incomingRequest.user.profile_image ?? undefined}
                countryCode={resolveCountry(incomingRequest.user.country).code}
                countryFlagUrl={resolveCountry(incomingRequest.user.country).flagUrl}
                size="lg"
                showCountryFlag
              />
              <span className="mt-2 text-sm font-semibold text-text-primary">
                {incomingRequest.user.username}
              </span>
              {incomingRequest.user.country && (
                <span className="text-xs text-text-muted">
                  {incomingRequest.user.country}
                </span>
              )}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={handleRejectIncomingRequest}
                className="flex-1 rounded-xl border border-danger/30 py-2.5 text-xs font-semibold text-danger transition-colors hover:bg-danger/10"
              >
                Reject
              </button>
              <button
                type="button"
                onClick={handleAcceptIncomingRequest}
                className="flex-1 rounded-xl bg-primary py-2.5 text-xs font-semibold text-text-primary transition-colors hover:bg-primary-hover"
              >
                Accept
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Listener: Automatic Stage Invitation Card */}
      {incomingInvitation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-surface-muted/60 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-border bg-surface p-5 shadow-2xl">
            <div className="text-center">
              <h2 className="text-base font-semibold text-text-primary">
                Stage Invitation
              </h2>
              <p className="mt-1 text-xs text-text-secondary">
                {incomingInvitation.owner.username} invited you to the stage
              </p>
            </div>
            <div className="my-5 flex flex-col items-center justify-center">
              <AvatarWithFlag
                userId={incomingInvitation.owner.id}
                username={incomingInvitation.owner.username}
                avatarUrl={incomingInvitation.owner.profile_image ?? undefined}
                countryCode="UN"
                countryFlagUrl="https://flagcdn.com/w40/un.png"
                size="lg"
                showCountryFlag={false}
              />
              <span className="mt-2 text-sm font-semibold text-text-primary">
                {incomingInvitation.owner.username}
              </span>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={handleRejectIncomingInvitation}
                className="flex-1 rounded-xl border border-border py-2.5 text-xs font-semibold text-text-secondary transition-colors hover:bg-surface-muted hover:text-text-primary"
              >
                Reject
              </button>
              <button
                type="button"
                onClick={handleAcceptIncomingInvitation}
                className="flex-1 rounded-xl bg-primary py-2.5 text-xs font-semibold text-text-primary transition-colors hover:bg-primary-hover"
              >
                Accept
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Removed from Room Modal (Affected user kicked by owner) */}
      {isRemovedFromRoom && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-surface-muted/80 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-border bg-surface p-6 text-center shadow-2xl">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-danger/10 text-danger">
              <AlertCircle className="h-6 w-6" />
            </div>
            <h2 className="text-base font-semibold text-text-primary">
              Removed from room
            </h2>
            <p className="mt-2 text-xs leading-5 text-text-secondary sm:text-sm">
              You've been removed from this room by the owner.
            </p>
            <div className="mt-5">
              <button
                type="button"
                onClick={() => navigate("/home", { replace: true })}
                className="w-full rounded-xl bg-primary py-2.5 text-xs font-semibold text-text-primary transition-all hover:bg-primary-hover sm:text-sm cursor-pointer"
              >
                Go to Home
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Participant Profile Card (Listeners, Speakers, and Owner) */}
      {selectedParticipant && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-surface-muted/60 p-4">
          <div className="relative w-full max-w-xs rounded-2xl border border-border bg-surface p-5 shadow-2xl text-center">
            {/* Top action bar: 3-dot moderation menu (owner only, not on self) and Close button */}
            <div className="absolute top-3.5 right-3.5 flex items-center gap-1">
              {isOwner && selectedParticipant.id !== currentUserId && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setIsOwnerMenuOpen((prev) => !prev)}
                    className="rounded-lg p-1 text-text-muted hover:bg-surface-muted hover:text-text-primary transition-colors cursor-pointer"
                    aria-label="Moderation options"
                    title="Moderation options"
                  >
                    <MoreVertical className="h-4 w-4" />
                  </button>

                  {isOwnerMenuOpen && (
                    <div className="absolute right-0 mt-1 w-44 rounded-xl border border-border bg-surface p-1 shadow-xl z-20 text-left">
                      {selectedParticipant.role === "speaker" && (
                        <button
                          type="button"
                          disabled={isRemovingMember}
                          onClick={() => handleRemoveSpeaker(selectedParticipant)}
                          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-danger hover:bg-danger/10 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {isRemovingMember ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <MicOff className="h-3.5 w-3.5" />
                          )}
                          Remove from stage
                        </button>
                      )}

                      {selectedParticipant.role === "listener" && (
                        <button
                          type="button"
                          disabled={isRemovingMember}
                          onClick={() => handleRemoveListener(selectedParticipant)}
                          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-danger hover:bg-danger/10 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {isRemovingMember ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <LogOut className="h-3.5 w-3.5" />
                          )}
                          Remove from room
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setSelectedParticipant(null);
                  setIsOwnerMenuOpen(false);
                }}
                className="rounded-lg p-1 text-text-muted hover:bg-surface-muted hover:text-text-primary transition-colors cursor-pointer"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="my-3 flex flex-col items-center justify-center">
              <AvatarWithFlag
                userId={selectedParticipant.id}
                username={selectedParticipant.name}
                avatarUrl={selectedParticipant.avatarUrl ?? undefined}
                countryCode={selectedParticipant.countryCode}
                countryFlagUrl={selectedParticipant.countryFlagUrl}
                size="lg"
                showCountryFlag
              />
              <h3 className="mt-2 text-sm font-semibold text-text-primary">
                {selectedParticipant.name}
              </h3>
              <div className="mt-0.5 flex items-center gap-1.5 text-xs text-text-muted">
                {selectedParticipant.countryCode && (
                  <span>{selectedParticipant.countryCode}</span>
                )}
                {selectedParticipant.countryCode && selectedParticipant.role && <span>•</span>}
                <span className="capitalize">{selectedParticipant.role || "Participant"}</span>
              </div>
            </div>

            <div className="mt-4 flex flex-col gap-2">
              {/* Owner can invite listener to stage */}
              {isOwner && selectedParticipant.role === "listener" && selectedParticipant.id !== currentUserId && (
                <button
                  type="button"
                  onClick={() => handleSendStageInvitation(selectedParticipant)}
                  className="w-full rounded-xl bg-primary py-2.5 text-xs font-semibold text-text-primary transition-colors hover:bg-primary-hover cursor-pointer"
                >
                  Send Invite to Stage
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  showToast(`Followed ${selectedParticipant.name}`);
                }}
                className="w-full rounded-xl border border-border py-2 text-xs font-medium text-text-secondary transition-colors hover:bg-surface-muted hover:text-text-primary cursor-pointer"
              >
                Follow
              </button>

              <button
                type="button"
                onClick={() => {
                  // Profile page navigation is not implemented in this task
                }}
                className="w-full rounded-xl border border-border py-2 text-xs font-medium text-text-secondary transition-colors hover:bg-surface-muted hover:text-text-primary cursor-pointer"
              >
                More Details
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="mx-auto flex h-full w-full max-w-[1180px] flex-col gap-1 overflow-hidden px-1.5 py-1.5 sm:gap-2 sm:px-3 sm:py-3 xl:flex-row xl:gap-5 xl:px-6 xl:py-5">
        {/* STAGE & PARTICIPANTS AREA */}
        <div className="flex min-w-0 shrink-0 flex-col xl:min-h-0 xl:flex-1 xl:overflow-hidden">
          <RoomHeader
            title={roomTitle}
            language={roomLanguage}
            memberCount={memberCount}
            isOwner={isOwner}
            isLeaving={isLeaving}
            onBack={() => {
              if (window.history.length > 1) {
                navigate(-1);
              } else {
                navigate("/home");
              }
            }}
            onLeaveRoom={handleLeaveRoom}
          />

          <div className="mt-1 shrink-0 rounded-xl border border-border bg-surface px-2 py-1.5 sm:mt-2 sm:rounded-2xl sm:p-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[8px] font-semibold uppercase tracking-wide text-text-muted sm:text-xs">
                Stage · {occupiedSeats}/8
              </h2>
            </div>

            <div className="mt-1 grid grid-cols-4 gap-x-1 gap-y-1 sm:mt-2 sm:gap-x-3 sm:gap-y-2">
              {stage.map((seat) => {
                const isCurrentUserSeat = seat.occupant?.id === currentUserId;
                const isSpeakerOnStage =
                  currentUserRole === "speaker" || currentUserRole === "owner";
                // speaking: check LiveKit identity (identity = userId in our token setup)
                const participantIdentity = seat.occupant?.id ?? "";
                const isSpeaking = speakingIdentities.has(participantIdentity);
                // mute: for current user use local isMuted state; others — speaking implies not muted
                const seatMuted = isCurrentUserSeat ? isMuted : false;
                return (
                  <SpeakerSeat
                    key={seat.seatIndex}
                    seat={seat}
                    ownerId={ownerId}
                    isCurrentUser={isCurrentUserSeat}
                    canRequestStage={canRequestStage}
                    onRequestStage={handleRequestStage}
                    isSpeaking={isSpeaking}
                    isMuted={seatMuted}
                    onToggleMute={
                      isCurrentUserSeat && isSpeakerOnStage
                        ? handleToggleMute
                        : undefined
                    }
                    onSelectParticipant={(participant) => {
                      const isSeatOwner = Boolean(participant.isOwner || participant.id === ownerId);
                      const resolvedRole = isSeatOwner ? "owner" : (participant.role || "speaker");
                      setSelectedParticipant({
                        ...participant,
                        role: resolvedRole,
                        isOwner: isSeatOwner,
                      });
                      setIsOwnerMenuOpen(false);
                    }}
                  />
                );
              })}
            </div>

            <div className="my-1 h-px bg-border sm:my-2" />

            <ListenerStrip
              listeners={listeners}
              currentUserId={currentUserId}
              onSelectListener={(listener) => {
                setSelectedParticipant({
                  ...listener,
                  role: "listener",
                });
                setIsOwnerMenuOpen(false);
              }}
            />
          </div>
        </div>

        {/* ROOM CHAT PANEL */}
        <div className="mt-1 min-h-0 flex-1 overflow-hidden xl:mt-0 xl:h-full xl:flex-none">
          <RoomChatPanel
            events={events}
            chatMessages={chatMessages}
            roomActive={roomActive}
            isSending={isSendingMessage}
            sendError={sendMessageError}
            onSend={handleSendMessage}
          />
        </div>
      </div>
    </div>
  );
}