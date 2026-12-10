// frontend/src/components/layout/MainLayout.tsx
"use client";

import { useState, useEffect } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  Home,
  Users,
  MessageCircle,
  Bell,
  User,
  Settings,
  Plus,
  LogOut,
  Menu,
  X,
  MoreHorizontal,
} from "lucide-react";
import AvatarWithFlag from "./AvatarWithFlag";
import { useAuth } from "../../features/AuthContext";
import {
  fetchUnreadNotificationCount,
  subscribeToUnreadNotificationCount,
} from "../../services/notification.service";
import {
  getMyProfile,
  subscribeToProfileAvatarUpdates,
  type UserProfileResponse,
} from "../../services/profile.service";
import { getSocket } from "../../services/socket";
import {
  applyPrivateMessageUnreadUpdate,
  fetchPrivateMessageUnreadCounts,
  subscribeToPrivateMessageUnreadCount,
  type PrivateMessageUnreadUpdate,
} from "../../services/privateUnread.service";

// ============================================================
// NAVIGATION ITEMS
// ============================================================
const NAV_ITEMS = [
  { path: "/home", label: "Home", icon: Home },
  { path: "/connections", label: "Connections", icon: Users },
  { path: "/messages", label: "Messages", icon: MessageCircle },
  { path: "/notifications", label: "Notifications", icon: Bell, badge: 0 },
  { path: "/profile", label: "Profile", icon: User },
  { path: "/settings", label: "Settings", icon: Settings },
];

// ============================================================
// MOBILE BOTTOM NAVIGATION
// ============================================================
function MobileBottomNav() {
  const [notificationCount, setNotificationCount] = useState(0);
  const [privateMessageUnreadCount, setPrivateMessageUnreadCount] = useState(0);

  useEffect(() => subscribeToUnreadNotificationCount(setNotificationCount), []);
  useEffect(
    () => subscribeToPrivateMessageUnreadCount(setPrivateMessageUnreadCount),
    [],
  );

  const mobileNavItems = [
    { path: "/home", label: "", icon: Home },
    { path: "/connections", label: "", icon: Users },
    { path: "/messages", label: "", icon: MessageCircle, badge: privateMessageUnreadCount },
    { path: "/notifications", label: "", icon: Bell, badge: notificationCount },
    { path: "/profile", label: "", icon: User },
  ];

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-border bg-surface shadow-lg">
      <div className="flex items-center justify-around px-2 py-1.5">
        {mobileNavItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) => `
                flex flex-col items-center gap-0.5 rounded-lg px-3 py-1.5 text-[10px] font-medium transition-colors
                ${
                  isActive
                    ? "text-primary"
                    : "text-text-secondary hover:text-text-primary"
                }
              `}
            >
              <div className="relative">
                <Icon className="h-5 w-5" />
                {/* Badge — orange (attention) */}
                {item.badge && (
                  <span className="absolute -right-1.5 -top-1.5 flex min-w-[16px] items-center justify-center rounded-full bg-primary px-1 text-[9px] font-semibold text-text-primary leading-[1.2]">
                    {item.badge > 99 ? "99+" : item.badge}
                  </span>
                )}
              </div>
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}

// ============================================================
// SIDEBAR NAVIGATION
// ============================================================
interface SidebarProps {
  compact?: boolean;
}

function Sidebar({ compact = false }: SidebarProps) {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);
  const [notificationCount, setNotificationCount] = useState(0);
  const [privateMessageUnreadCount, setPrivateMessageUnreadCount] = useState(0);
  const [profile, setProfile] = useState<UserProfileResponse | null>(null);
  const [profileLoadError, setProfileLoadError] = useState(false);

  useEffect(
    () => subscribeToUnreadNotificationCount(setNotificationCount),
    [],
  );
  useEffect(
    () => subscribeToPrivateMessageUnreadCount(setPrivateMessageUnreadCount),
    [],
  );

  useEffect(() => {
    let isMounted = true;
    const unsubscribeAvatarUpdates = subscribeToProfileAvatarUpdates(
      (profileImage) => {
        setProfile((currentProfile) =>
          currentProfile
            ? { ...currentProfile, profile_image: profileImage }
            : currentProfile,
        );
      },
    );

    void getMyProfile()
      .then((userProfile) => {
        if (isMounted) setProfile(userProfile);
      })
      .catch((error: unknown) => {
        console.error("Failed to load account profile:", error);
        if (isMounted) setProfileLoadError(true);
      });

    return () => {
      isMounted = false;
      unsubscribeAvatarUpdates();
    };
  }, []);

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 768) setIsMobileOpen(false);
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (isAccountMenuOpen) {
        const target = e.target as HTMLElement;
        if (!target.closest(".account-menu")) setIsAccountMenuOpen(false);
      }
    };
    document.addEventListener("click", handleClickOutside);
    return () => document.removeEventListener("click", handleClickOutside);
  }, [isAccountMenuOpen]);

  const handleLogout = async () => {
    try {
      await logout();
      navigate("/auth");
    } catch (error) {
      console.error("Logout failed", error);
    }
  };

  return (
    <>
      {/* Mobile hamburger */}
     

      {/* Mobile backdrop */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-surface-muted/50 backdrop-blur-sm md:hidden"
          onClick={() => setIsMobileOpen(false)}
        />
      )}

      <aside
        className={`
          hidden h-screen shrink-0
          border-r border-border
          bg-surface
          md:sticky md:top-0 md:z-40 md:flex
          transition-[width] duration-200 ease-out
          ${isMobileOpen ? "fixed inset-y-0 left-0 z-40 flex translate-x-0" : ""}
          md:translate-x-0
          ${compact ? "w-[88px]" : "w-[88px] xl:w-[275px]"}
        `}
      >
        <div
          className={`ml-auto flex h-full w-full flex-col px-2 py-2 ${
            compact ? "max-w-[88px]" : "max-w-[260px] xl:px-3"
          }`}
        >
          {/* Brand — orange (identity) */}
          <div
            className={`flex items-center ${
              compact ? "justify-center" : "justify-start"
            } px-2 pb-4 pt-1`}
          >
            <Link
              to="/home"
              className={`flex h-11 w-full min-w-0 items-center rounded-full transition-colors hover:bg-primary/5 ${
                compact ? "justify-center" : "justify-center xl:justify-start"
              }`}
              aria-label="Home"
            >
              <img
                src="/speak-logo.png"
                alt=""
                className="h-10 w-full max-w-[60px] object-contain xl:max-w-[220px]"
              />
            </Link>
          </div>

          {/* Nav items — active = primary orange */}
         
<nav
            className={`flex flex-col ${
              compact ? "items-center" : "items-start"
            } gap-0.5 flex-1 pt-2`}
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const navBadge =
                item.path === "/notifications"
                  ? notificationCount
                  : item.path === "/messages"
                    ? privateMessageUnreadCount
                    : 0;
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  className={({ isActive }) => `
                    group flex w-full items-center ${
                      compact ? "justify-center" : "justify-start"
                    } gap-4 rounded-full px-3 py-3
                    text-[17px] transition-colors
                    focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface
                    ${
                      isActive
                        ? "font-semibold text-primary bg-primary/10"
                        : "font-normal text-text-secondary hover:text-primary hover:bg-primary/5"
                    }
                  `}
                >
                  <div className="relative flex h-7 w-7 items-center justify-center">
                    <Icon className="h-6 w-6 xl:h-7 xl:w-7" />
                    {/* Badge — orange (attention) */}
                    {navBadge > 0 && (
                      <span className="absolute -right-2 -top-2 flex min-w-[20px] items-center justify-center rounded-full bg-primary px-1 text-[10px] xl:text-[11px] font-semibold text-text-primary leading-[1.2]">
                        {navBadge > 99
                          ? "99+"
                          : navBadge}
                      </span>
                    )}
                  </div>
                  {!compact && (
                    <span className="hidden xl:inline text-[17px]">
                      {item.label}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav> 


          {/* Create Room — ACTION → orange */}
          <div className={`py-2 ${compact ? "flex justify-center" : ""}`}>
            <NavLink
              to="/rooms/create"
              className={`
                flex h-12 items-center justify-center rounded-full
                bg-primary
                text-text-primary
          
                focus-visible:outline-none
                focus-visible:ring-2
                focus-visible:ring-primary
                focus-visible:ring-offset-2
                focus-visible:ring-offset-surface
                ${compact ? "w-12" : "w-12 xl:w-full"}
              `}
            >
              <Plus className="h-5 w-5" />
              {!compact && (
                <span className="hidden xl:inline text-[15px] font-semibold">
                  Create Room
                </span>
              )}
            </NavLink>
          </div>

          {/* Account menu */}
          <div
            className={`relative mt-auto py-2 account-menu ${
              compact ? "flex justify-center" : ""
            }`}
          >
            <button
              type="button"
              onClick={() => setIsAccountMenuOpen(!isAccountMenuOpen)}
              className={`
                flex w-full items-center ${
                  compact ? "justify-center" : "justify-start"
                } gap-3 rounded-full p-2 xl:p-2.5 text-left
                transition-colors hover:bg-primary/5
                focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface
              `}
              aria-label="Account menu"
            >
              <AvatarWithFlag
                userId={profile?.id}
                username={profile?.username}
                avatarUrl={profile?.profile_image}
                size="md"
                avatarClassName="h-9 w-9 border border-border text-sm xl:h-10 xl:w-10 xl:text-base"
                showCountryFlag={false}
              />

              {!compact && (
                <div className="hidden xl:block min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-text-primary">
                    {profile?.email ??
                      (profileLoadError ? "Account unavailable" : "Loading account…")}
                  </p>
                </div>
              )}

              {!compact && (
                <MoreHorizontal className="hidden xl:block h-5 w-5 text-text-muted" />
              )}
            </button>

            {/* Account popup menu */}
            {isAccountMenuOpen && (
              <div
                className={`absolute bottom-full left-0 right-0 z-50 mb-2 rounded-xl border border-border bg-surface shadow-xl py-2 overflow-hidden ${
                  compact ? "mx-2 w-[200px]" : ""
                }`}
              >
                <Link
                  to="/profile"
                  className="flex items-center gap-3 px-4 py-2.5 text-sm text-text-primary hover:bg-primary/5 hover:text-primary transition-colors"
                  onClick={() => setIsAccountMenuOpen(false)}
                >
                  <User className="h-4 w-4" />
                  Profile
                </Link>
                <Link
                  to="/settings"
                  className="flex items-center gap-3 px-4 py-2.5 text-sm text-text-secondary hover:bg-primary/5 hover:text-primary transition-colors"
                  onClick={() => setIsAccountMenuOpen(false)}
                >
                  <Settings className="h-4 w-4" />
                  Settings
                </Link>
                <button
                  className="flex w-full items-center gap-3 px-4 py-2.5 text-sm text-danger hover:bg-danger/10 transition-colors"
                  onClick={() => {
                    setIsAccountMenuOpen(false);
                    void handleLogout();
                  }}
                >
                  <LogOut className="h-4 w-4" />
                  Logout
                </button>
              </div>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}

// ============================================================
// MAIN LAYOUT
// ============================================================
interface MainLayoutProps {
  children?: React.ReactNode;
}

export default function MainLayout({ children }: MainLayoutProps) {
  const location = useLocation();

  const isLiveRoom = location.pathname.startsWith("/rooms/");
  const isMessagesPage = location.pathname.startsWith("/messages");

  useEffect(() => {
    const refreshNotificationCount = () => {
      void fetchUnreadNotificationCount().catch((error) => {
        console.error("Failed to load unread notification count:", error);
      });
    };

    refreshNotificationCount();
    void fetchPrivateMessageUnreadCounts().catch((error) => {
      console.error("Failed to load private-message unread counts:", error);
    });

    const socket = getSocket();
    const handleUnreadNotificationUpdate = refreshNotificationCount;
    const handlePrivateMessageUnreadUpdate = (
      update: PrivateMessageUnreadUpdate,
    ) => {
      if (
        typeof update?.conversationId === "string" &&
        Number.isFinite(update.totalUnreadCount) &&
        Number.isFinite(update.conversationUnreadCount)
      ) {
        applyPrivateMessageUnreadUpdate(update);
      }
    };
    socket.on("notification:new", handleUnreadNotificationUpdate);
    socket.on("friend-request:new", handleUnreadNotificationUpdate);
    socket.on(
      "private-message:unread-count-updated",
      handlePrivateMessageUnreadUpdate,
    );

    return () => {
      socket.off("notification:new", handleUnreadNotificationUpdate);
      socket.off("friend-request:new", handleUnreadNotificationUpdate);
      socket.off(
        "private-message:unread-count-updated",
        handlePrivateMessageUnreadUpdate,
      );
    };
  }, []);

  return (
    <div
      className={`
        bg-background
        ${isLiveRoom ? "h-dvh overflow-hidden" : "min-h-screen"}
      `}
    >
      <div
        className={`
          mx-auto flex w-full max-w-[1400px]
          ${isLiveRoom ? "h-full" : "min-h-screen"}
        `}
      >
        <Sidebar compact={isMessagesPage || isLiveRoom} />

        <main
          className={`
            min-w-0 flex-1
            ${isLiveRoom ? "h-full overflow-hidden" : ""}
          `}
        >
          {children || <Outlet />}
        </main>
      </div>

      {!isLiveRoom && <MobileBottomNav />}
    </div>
  );
}