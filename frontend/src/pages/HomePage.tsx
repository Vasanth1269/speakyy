// frontend/src/pages/student/Home.tsx
"use client";

import { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useReducedMotion } from "framer-motion";
import { DotLottieReact } from "@lottiefiles/dotlottie-react";
import {
  Plus, Mic, X,
  AlertCircle, Loader2, RefreshCw,
} from "lucide-react";
import RoomCard, { RoomCardSkeleton } from "@/components/RoomCard";
import { createRoom, getLiveRooms, type LiveRoom } from "../services/room.service";
import { ApiError } from "../services/api";
import { createRoomSchema } from "@speake/contracts";
import { getSocket } from "../services/socket";

// ============================================================
// FILTER OPTIONS
// ============================================================
const PRIMARY_FILTERS = [
  "All","English","Spanish","French","German","Italian",
  "Japanese","Chinese","Korean","More",
];

const SECONDARY_FILTERS = [
  "Chat","Games","Culture","Beginner Friendly","Casual",
  "Debate","Language Exchange","Business","Travel",
];

const NAV_TABS = ["Voice", "Live", "Explore"];

const HOME_BANNERS = [
  { src: "/banner1.png", title: "Hall of Fame" },
  { src: "/banner2.png", title: "Winter Mystery Box" },
  { src: "/banner3.png", title: "Day 366" },
  { src: "/banner4.png", title: "Zodiac Wish" },
];

const HOME_BANNER_INTERVAL_MS = 5000;

function HomeBannerCarousel() {
  const reduceMotion = useReducedMotion();
  const [slidePosition, setSlidePosition] = useState(1);
  const [isTransitionEnabled, setIsTransitionEnabled] = useState(true);
  const [isHovered, setIsHovered] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const activeIndex =
    (slidePosition - 1 + HOME_BANNERS.length) % HOME_BANNERS.length;
  const slides = [
    HOME_BANNERS[HOME_BANNERS.length - 1],
    ...HOME_BANNERS,
    HOME_BANNERS[0],
  ];

  useEffect(() => {
    if (isHovered || reduceMotion) return;

    const intervalId = window.setInterval(() => {
      setSlidePosition((position) => position + 1);
    }, HOME_BANNER_INTERVAL_MS);

    return () => window.clearInterval(intervalId);
  }, [isHovered, reduceMotion]);

  useEffect(() => {
    if (isTransitionEnabled) return;

    const frameId = window.requestAnimationFrame(() => {
      setIsTransitionEnabled(true);
    });

    return () => window.cancelAnimationFrame(frameId);
  }, [isTransitionEnabled]);

  useEffect(() => {
    if (!reduceMotion) return;

    const resetPosition =
      slidePosition === 0
        ? HOME_BANNERS.length
        : slidePosition === HOME_BANNERS.length + 1
          ? 1
          : null;
    if (resetPosition === null) return;

    const frameId = window.requestAnimationFrame(() => {
      setSlidePosition(resetPosition);
      setIsTransitionEnabled(false);
    });

    return () => window.cancelAnimationFrame(frameId);
  }, [reduceMotion, slidePosition]);

  const moveBy = (direction: -1 | 1) => {
    setSlidePosition((position) => {
      if (reduceMotion) {
        return (
          ((position - 1 + direction + HOME_BANNERS.length) %
            HOME_BANNERS.length) +
          1
        );
      }

      return position + direction;
    });
  };

  const navigateToBanner = (index: number) => {
    if (reduceMotion) {
      setSlidePosition(index + 1);
    } else if (activeIndex === 0 && index === HOME_BANNERS.length - 1) {
      setSlidePosition(0);
    } else if (activeIndex === HOME_BANNERS.length - 1 && index === 0) {
      setSlidePosition(HOME_BANNERS.length + 1);
    } else {
      setSlidePosition(index + 1);
    }
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    touchStartX.current = event.pointerType === "touch" ? event.clientX : null;
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    const startX = touchStartX.current;
    touchStartX.current = null;
    if (startX === null) return;

    const swipeDistance = event.clientX - startX;
    if (Math.abs(swipeDistance) < 40) return;

    moveBy(swipeDistance < 0 ? 1 : -1);
  };

  return (
    <div
      role="region"
      aria-label="Featured banners"
      aria-roledescription="carousel"
      className="relative overflow-hidden rounded-xl border border-border touch-pan-y"
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") setIsHovered(true);
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse") setIsHovered(false);
      }}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => {
        touchStartX.current = null;
      }}
    >
      <div
        className={`flex h-[112px] sm:h-[150px] md:h-[170px] ${
          reduceMotion || !isTransitionEnabled
            ? "transition-none"
            : "transition-transform duration-700 ease-in-out"
        }`}
        style={{ transform: `translateX(-${slidePosition * 100}%)` }}
        onTransitionEnd={(event) => {
          if (event.propertyName !== "transform") return;
          if (slidePosition === 0) {
            setIsTransitionEnabled(false);
            setSlidePosition(HOME_BANNERS.length);
          } else if (slidePosition === HOME_BANNERS.length + 1) {
            setIsTransitionEnabled(false);
            setSlidePosition(1);
          }
        }}
      >
        {slides.map((banner, index) => {
          const isClone = index === 0 || index === slides.length - 1;
          const bannerIndex = isClone
            ? index === 0
              ? HOME_BANNERS.length - 1
              : 0
            : index - 1;

          return (
            <div
              key={`${banner.src}-${index}`}
              role="group"
              aria-roledescription="slide"
              aria-label={`${bannerIndex + 1} of ${HOME_BANNERS.length}: ${banner.title}`}
              aria-hidden={isClone}
              className="w-full flex-none bg-cover bg-center"
              style={{ backgroundImage: `url("${banner.src}")` }}
            />
          );
        })}
      </div>

      <div className="absolute inset-x-0 bottom-2.5 flex justify-center">
        <div className="flex items-center gap-1.5 rounded-full bg-surface-muted/70 px-2.5 py-1.5">
          {HOME_BANNERS.map((banner, index) => (
            <button
              key={banner.src}
              type="button"
              aria-label={`Go to banner ${index + 1}: ${banner.title}`}
              aria-current={activeIndex === index ? "true" : undefined}
              onClick={() => navigateToBanner(index)}
              className={`h-2 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface-muted ${
                reduceMotion ? "" : "transition-all"
              } ${
                activeIndex === index
                  ? "w-5 bg-primary"
                  : "w-2 bg-text-primary/70 hover:bg-text-primary"
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

// ============================================================
// CREATE ROOM MODAL
// ============================================================
interface CreateRoomModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const POPULAR_LANGUAGES = [
  "English",
  "Spanish",
  "French",
  "German",
  "Italian",
  "Japanese",
  "Chinese",
  "Korean",
  "Portuguese",
  "Russian",
  "Arabic",
  "Hindi",
  "Turkish",
  "Dutch",
  "Polish",
  "Swedish",
  "Vietnamese",
  "Indonesian",
];

const CreateRoomModal = ({ isOpen, onClose }: CreateRoomModalProps) => {
  const navigate = useNavigate();
  const [title, setTitle] = useState("");
  const [language, setLanguage] = useState("English");
  const [customLanguage, setCustomLanguage] = useState("");
  const [isCustomLanguage, setIsCustomLanguage] = useState(false);
  const [description, setDescription] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{
    title?: string;
    language?: string;
    description?: string;
  }>({});

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen && !isSubmitting) onClose();
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [isOpen, isSubmitting, onClose]);

  useEffect(() => {
    document.body.style.overflow = isOpen ? "hidden" : "unset";
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setErrorMessage(null);
    setFieldErrors({});

    const selectedLanguage = isCustomLanguage ? customLanguage.trim() : language.trim();

    // Validate using existing shared contract
    const validationResult = createRoomSchema.safeParse({
      title: title.trim(),
      language: selectedLanguage,
      description: description.trim() ? description.trim() : undefined,
    });

    if (!validationResult.success) {
      const issues = validationResult.error.flatten().fieldErrors;
      setFieldErrors({
        title: issues.title?.[0],
        language: issues.language?.[0],
        description: issues.description?.[0],
      });
      return;
    }

    setIsSubmitting(true);

    try {
      const { room, owner } = await createRoom({
        title: validationResult.data.title,
        language: validationResult.data.language,
        description: validationResult.data.description,
      });

      // Successful creation: navigate directly to /rooms/:roomId
      onClose();
      navigate(`/rooms/${room.id}`, { state: { room, owner } });
    } catch (err: unknown) {
      // Keep user on the modal/page, show clear error, retain entered form values
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else if (err instanceof Error) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Failed to create room. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-surface-muted/60 backdrop-blur-sm"
        onClick={() => {
          if (!isSubmitting) onClose();
        }}
      />

      {/* Modal Content */}
      <div
        className="relative w-full max-w-[540px] max-h-[92vh] overflow-y-auto bg-background rounded-t-2xl md:rounded-2xl shadow-2xl border border-border scrollbar-hide [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]"
        onClick={(e) => e.stopPropagation()}
      >
        <form onSubmit={handleSubmit} className="p-6">
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <h1 className="text-2xl font-bold text-text-primary tracking-tight">
              Create a Room
            </h1>
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="text-text-muted hover:text-text-primary transition-colors disabled:opacity-50"
              aria-label="Close"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          {/* API Error Alert */}
          {errorMessage && (
            <div className="mb-5 flex items-start gap-3 rounded-xl border border-danger/40 bg-danger/10 p-3.5 text-sm text-danger">
              <AlertCircle className="h-5 w-5 flex-shrink-0 mt-0.5" />
              <div className="flex-1 font-medium">{errorMessage}</div>
            </div>
          )}

          {/* Room Title */}
          <div className="mb-4">
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="room-title" className="text-sm font-medium text-text-primary">
                Room Title <span className="text-primary">*</span>
              </label>
              <span className="text-xs text-text-muted">{title.length}/100</span>
            </div>
            <input
              id="room-title"
              type="text"
              placeholder="e.g. English Speaking Practice"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (fieldErrors.title) {
                  setFieldErrors((prev) => ({ ...prev, title: undefined }));
                }
                if (errorMessage) setErrorMessage(null);
              }}
              disabled={isSubmitting}
              maxLength={100}
              className={`w-full rounded-xl border bg-surface px-4 py-3 text-base text-text-primary placeholder:text-text-muted outline-none transition-colors focus:border-primary ${
                fieldErrors.title ? "border-danger" : "border-border"
              }`}
              autoFocus
            />
            {fieldErrors.title && (
              <p className="mt-1 text-xs text-danger font-medium">{fieldErrors.title}</p>
            )}
          </div>

          {/* Language */}
          <div className="mb-4">
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="room-language" className="text-sm font-medium text-text-primary">
                Language <span className="text-primary">*</span>
              </label>
            </div>
            <select
              id="room-language"
              value={isCustomLanguage ? "OTHER" : language}
              onChange={(e) => {
                if (e.target.value === "OTHER") {
                  setIsCustomLanguage(true);
                  setLanguage(customLanguage);
                } else {
                  setIsCustomLanguage(false);
                  setLanguage(e.target.value);
                }
                if (fieldErrors.language) {
                  setFieldErrors((prev) => ({ ...prev, language: undefined }));
                }
                if (errorMessage) setErrorMessage(null);
              }}
              disabled={isSubmitting}
              className={`w-full rounded-xl border bg-surface px-4 py-3 text-base text-text-primary outline-none transition-colors focus:border-primary ${
                fieldErrors.language ? "border-danger" : "border-border"
              }`}
            >
              {POPULAR_LANGUAGES.map((lang) => (
                <option key={lang} value={lang} className="bg-surface text-text-primary">
                  {lang}
                </option>
              ))}
              <option value="OTHER" className="bg-surface text-text-primary">
                Other (type language)...
              </option>
            </select>
            {isCustomLanguage && (
              <input
                type="text"
                placeholder="Enter language name..."
                value={customLanguage}
                onChange={(e) => {
                  setCustomLanguage(e.target.value);
                  setLanguage(e.target.value);
                  if (fieldErrors.language) {
                    setFieldErrors((prev) => ({ ...prev, language: undefined }));
                  }
                  if (errorMessage) setErrorMessage(null);
                }}
                disabled={isSubmitting}
                maxLength={50}
                className="mt-2 w-full rounded-xl border border-border bg-surface px-4 py-3 text-base text-text-primary placeholder:text-text-muted outline-none transition-colors focus:border-primary"
              />
            )}
            {fieldErrors.language && (
              <p className="mt-1 text-xs text-danger font-medium">{fieldErrors.language}</p>
            )}
          </div>

          {/* Description */}
          <div className="mb-6">
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="room-description" className="text-sm font-medium text-text-primary">
                Description <span className="text-xs text-text-muted">(Optional)</span>
              </label>
              <span className="text-xs text-text-muted">{description.length}/500</span>
            </div>
            <textarea
              id="room-description"
              rows={3}
              placeholder="Let's talk about daily life, hobbies, and practice speaking."
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                if (fieldErrors.description) {
                  setFieldErrors((prev) => ({ ...prev, description: undefined }));
                }
                if (errorMessage) setErrorMessage(null);
              }}
              disabled={isSubmitting}
              maxLength={500}
              className={`w-full rounded-xl border bg-surface px-4 py-3 text-base text-text-primary placeholder:text-text-muted outline-none resize-none transition-colors focus:border-primary ${
                fieldErrors.description ? "border-danger" : "border-border"
              }`}
            />
            {fieldErrors.description && (
              <p className="mt-1 text-xs text-danger font-medium">{fieldErrors.description}</p>
            )}
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full flex items-center justify-center gap-2 rounded-full bg-primary py-3.5 px-6 text-base font-semibold text-text-primary shadow-lg shadow-primary/25 transition-all hover:bg-primary-hover hover:shadow-primary/40 hover:scale-[1.01] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:scale-100 disabled:hover:shadow-none"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                <span>Creating Room...</span>
              </>
            ) : (
              <>
                <Mic className="h-5 w-5" />
                <span>Create Room</span>
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};


// ============================================================
// MAIN HOME PAGE
// ============================================================
export default function HomePage() {
  const [searchQuery] = useState("");
  const [selectedPrimaryFilter, setSelectedPrimaryFilter] = useState("All");
  const [selectedSecondaryFilters, setSelectedSecondaryFilters] = useState<string[]>([]);
  const [showSecondaryFilters, setShowSecondaryFilters] = useState(false);
  const [showAllPrimaryFilters, setShowAllPrimaryFilters] = useState(false);
  const [activeTab, setActiveTab] = useState("Voice");
  const [isCreateRoomOpen, setIsCreateRoomOpen] = useState(false);

  const [rooms, setRooms] = useState<LiveRoom[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchRooms = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const liveRooms = await getLiveRooms();
      setRooms(liveRooms);
    } catch (err: unknown) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Failed to load live rooms");
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void fetchRooms();
  }, []);

  useEffect(() => {
    const socket = getSocket();

    const handleRoomCreated = (room: LiveRoom) => {
      if (!room || typeof room.id !== "string") return;
      setRooms((current) => {
        if (current.some((item) => item.id === room.id)) {
          return current;
        }
        return [room, ...current];
      });
    };

    const handleRoomUpdated = (room: LiveRoom) => {
      if (!room || typeof room.id !== "string") return;
      setRooms((current) =>
        current.map((item) => (item.id === room.id ? room : item)),
      );
    };

    const handleRoomClosed = ({ roomId }: { roomId?: string }) => {
      if (!roomId) return;
      setRooms((current) => current.filter((room) => room.id !== roomId));
    };

    socket.on("room:created", handleRoomCreated);
    socket.on("room:updated", handleRoomUpdated);
    socket.on("room:closed", handleRoomClosed);

    return () => {
      socket.off("room:created", handleRoomCreated);
      socket.off("room:updated", handleRoomUpdated);
      socket.off("room:closed", handleRoomClosed);
    };
  }, []);

  const filteredRooms = rooms.filter((room) => {
    const matchesSearch = room.title.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesPrimary =
      selectedPrimaryFilter === "All" ||
      room.language.toLowerCase() === selectedPrimaryFilter.toLowerCase();
    return matchesSearch && matchesPrimary;
  });

  const toggleSecondaryFilter = (filter: string) => {
    setSelectedSecondaryFilters((prev) =>
      prev.includes(filter) ? prev.filter((f) => f !== filter) : [...prev, filter]
    );
  };

  const handleMoreClick = () => {
    setShowSecondaryFilters(!showSecondaryFilters);
    if (!showSecondaryFilters) setShowAllPrimaryFilters(true);
  };

  const handleCreateRoom = () => setIsCreateRoomOpen(true);

  const visiblePrimaryFilters = showAllPrimaryFilters
    ? PRIMARY_FILTERS
    : PRIMARY_FILTERS.slice(0, 5);

  return (
    <div className="min-h-screen bg-background">
      <div className="relative z-10">
        {/* ===== HOME TOP NAV ===== */}
        <div className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur-xl">
          <div className="mx-auto flex h-16 w-full max-w-[850px] items-center justify-between px-4 sm:px-6">
            <Link to="/home" aria-label="Home">
              <img
                src="/speak-logo.png"
                alt=""
                className="h-9 w-36 object-contain"
              />
            </Link>

            {/* Center tabs — active = primary */}
           

            <div className="flex items-center gap-2">
              {/* Create Room — ACTION → orange */}
              <button
                onClick={handleCreateRoom}
                className="
                  flex items-center justify-center gap-2
                  rounded-full bg-primary
                  text-text-primary font-medium
              
                  sm:rounded-lg sm:px-4 sm:py-2 sm:text-sm
                  h-10 w-10 sm:w-auto
                "
                aria-label="Create room"
              >
                <span className="sm:hidden">
                  <Mic className="h-5 w-5" />
                </span>
                <span className="hidden sm:inline">Create Room</span>
                <Plus className="hidden sm:inline h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* ===== CONTENT ===== */}
        <div className="mx-auto w-full max-w-[850px] px-4 py-5 sm:px-6 sm:py-6">
          {/* ===== PRIMARY FILTER BAR ===== */}
          <div className="-mx-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
            <div className="flex min-w-max gap-2">
              {visiblePrimaryFilters.map((filter) => (
                <button
                  key={filter}
                  onClick={() => {
                    if (filter === "More") { handleMoreClick(); return; }
                    setSelectedPrimaryFilter(filter);
                    if (filter !== "All") setShowSecondaryFilters(false);
                  }}
                  className={`
                    whitespace-nowrap rounded-full px-4 py-2
                    text-sm font-medium transition-colors
                    ${
                      selectedPrimaryFilter === filter
                        ? "bg-primary text-text-primary"
                        : "text-text-secondary hover:bg-primary/10 hover:text-primary"
                    }
                  `}
                >
                  {filter}
                </button>
              ))}
            </div>
          </div>

          {/* ===== SECONDARY FILTER ROW ===== */}
          {showSecondaryFilters && (
            <div className="mb-4 pb-4 border-b border-border">
              <div className="flex flex-wrap gap-2">
                {SECONDARY_FILTERS.map((filter) => (
                  <button
                    key={filter}
                    onClick={() => toggleSecondaryFilter(filter)}
                    className={`
                      px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap transition-all
                      ${
                        selectedSecondaryFilters.includes(filter)
                          ? "bg-primary/15 text-primary border border-primary/30"
                          : "text-text-secondary hover:text-text-primary hover:bg-primary/5"
                      }
                    `}
                  >
                    {filter}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* ===== PROMOTION BANNER ===== */}
          <section className="mb-6">
            <HomeBannerCarousel />
          </section>

          {/* ===== DIVIDER ===== */}
          <div className="w-full h-px bg-border mb-6" />

          {/* ===== ROOM FEED ===== */}
          <div className="space-y-6">
            {isLoading ? (
              <div className="space-y-4">
                <RoomCardSkeleton />
                <RoomCardSkeleton />
                <RoomCardSkeleton />
              </div>
            ) : error ? (
              <div className="flex flex-col items-center justify-center py-12 text-center rounded-2xl border border-danger/30 bg-danger/5 p-6">
                <div className="rounded-full bg-danger/10 p-3 mb-3 text-danger">
                  <AlertCircle className="h-6 w-6" />
                </div>
                <h3 className="text-base font-semibold text-text-primary mb-1">
                  Unable to load live rooms
                </h3>
                <p className="text-sm text-text-secondary max-w-sm mb-4">
                  {error}
                </p>
                <button
                  onClick={() => void fetchRooms()}
                  className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-text-primary transition-all hover:bg-primary-hover shadow-md shadow-primary/20 hover:scale-[1.02] active:scale-[0.98]"
                >
                  <RefreshCw className="h-4 w-4" />
                  Retry
                </button>
              </div>
            ) : filteredRooms.length > 0 ? (
              <div>
                {/* Live dot — teal (identity) */}
                <div className="flex items-center gap-2 mb-4">
                  <div className="h-2 w-2 rounded-full bg-secondary animate-pulse" />
                  <h2 className="text-lg font-semibold text-text-primary">Live Now</h2>
                  <span className="text-sm text-text-secondary">
                    ({filteredRooms.length} {filteredRooms.length === 1 ? "room" : "rooms"})
                  </span>
                </div>
                <div className="space-y-4">
                  {filteredRooms.map((room) => (
                    <RoomCard key={room.id} {...room} />
                  ))}
                </div>
              </div>
            ) : (
              /* Empty State */
              <div className="flex flex-col items-center justify-center py-10 text-center sm:py-14">
                <div
                  role="img"
                  aria-label="Animated world map"
                  className="mb-4 h-48 w-48 sm:h-56 sm:w-56 md:h-64 md:w-64"
                >
                  <DotLottieReact
                    src="/map%20world.lottie"
                    loop
                    autoplay
                    aria-hidden="true"
                    className="h-full w-full"
                  />
                </div>
                <h3 className="text-lg font-semibold text-text-primary">No live rooms yet</h3>
                <p className="mt-1 max-w-sm text-sm text-text-secondary">
                  Be the first to start a conversation!
                </p>
                <button
                  onClick={handleCreateRoom}
                  className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-text-primary hover:bg-primary-hover hover:shadow-lg hover:shadow-primary/25 hover:scale-105 transition-all"
                >
                  <Plus className="h-4 w-4" />
                  Create a Room
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ===== CREATE ROOM MODAL ===== */}
      <CreateRoomModal
        isOpen={isCreateRoomOpen}
        onClose={() => setIsCreateRoomOpen(false)}
      />
    </div>
  );
}