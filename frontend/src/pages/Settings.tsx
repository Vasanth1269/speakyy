// frontend/src/pages/student/Settings.tsx
"use client";

import {
  UserRound,
  Bell,
  ShieldCheck,
  MessageCircle,
  Languages,
  Moon,
  Info,
  CircleHelp,
  LogOut,
  ChevronRight,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../features/AuthContext";

// ============================================================
// TYPES
// ============================================================
import type { LucideIcon } from "lucide-react";

interface SettingsItem {
  id: string;
  label: string;
  icon: LucideIcon;
  path?: string;
  action?: () => void;
  destructive?: boolean;
}

interface SettingsGroup {
  id: string;
  items: SettingsItem[];
}

// ============================================================
// SETTINGS ROW
// ============================================================
interface SettingsRowProps {
  icon: LucideIcon;
  label: string;
  onClick?: () => void;
  destructive?: boolean;
  chevron?: boolean;
}

function SettingsRow({
  icon: Icon,
  label,
  onClick,
  destructive = false,
  chevron = true,
}: SettingsRowProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`
        flex w-full items-center gap-4 px-4 md:px-5 min-h-16
        transition-colors duration-150
        hover:bg-primary/10
        focus-visible:outline-none
        focus-visible:ring-2
        focus-visible:ring-primary
        focus-visible:ring-offset-2
        focus-visible:ring-offset-background
      `}
    >
      {/* Icon well — teal (identity marker for the category) */}
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary/10">
        <Icon className="h-5 w-5 text-secondary" />
      </div>
      <span
        className={`flex-1 text-left text-sm font-medium ${
          destructive ? "text-danger" : "text-text-primary"
        }`}
      >
        {label}
      </span>
      {chevron && <ChevronRight className="h-5 w-5 text-text-muted" />}
    </button>
  );
}

// ============================================================
// SETTINGS GROUP
// ============================================================
interface SettingsGroupProps {
  children: React.ReactNode;
  className?: string;
}

function SettingsGroup({ children, className = "" }: SettingsGroupProps) {
  return (
    <div
      className={`rounded-xl overflow-hidden bg-surface border border-border shadow-sm ${className}`}
    >
      {children}
    </div>
  );
}

// ============================================================
// SETTINGS DIVIDER
// ============================================================
function SettingsDivider() {
  return <div className="h-px bg-border mx-4 md:mx-5" />;
}

// ============================================================
// MAIN SETTINGS PAGE
// ============================================================
export default function SettingsPage() {
  const navigate = useNavigate();
  const { logout } = useAuth();

  const handleLogout = async () => {
    try {
      await logout();
      navigate("/auth");
    } catch (error) {
      console.error("Logout failed", error);
    }
  };

  const handleAccount = () => {
    navigate("/profile");
  };

  const handleNotifications = () => {
    console.log("Open notifications settings");
  };

  const handlePrivacy = () => {
    console.log("Open privacy settings");
  };

  const handleChatSettings = () => {
    console.log("Open chat settings");
  };

  const handleLanguagePreferences = () => {
    console.log("Open language preferences");
  };

  const handleAppearance = () => {
    console.log("Open appearance settings");
  };

  const handleAbout = () => {
    console.log("Open about");
  };

  const handleHelp = () => {
    console.log("Open help & support");
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto w-full max-w-[720px] px-4 py-6 md:px-8 md:py-8">
        {/* ===== HEADER ===== */}
        <h1 className="mb-6 text-2xl font-semibold text-text-primary md:text-3xl">
          Settings
        </h1>

        {/* ===== GROUP 1: Account ===== */}
        <SettingsGroup className="mb-4">
          <SettingsRow
            icon={UserRound}
            label="Account"
            onClick={handleAccount}
          />
        </SettingsGroup>

        {/* ===== GROUP 2: Notifications & Privacy ===== */}
        <SettingsGroup className="mb-4">
          <SettingsRow
            icon={Bell}
            label="Notifications"
            onClick={handleNotifications}
          />
          <SettingsDivider />
          <SettingsRow
            icon={ShieldCheck}
            label="Privacy"
            onClick={handlePrivacy}
          />
        </SettingsGroup>

        {/* ===== GROUP 3: Chat & Language ===== */}
        <SettingsGroup className="mb-4">
          <SettingsRow
            icon={MessageCircle}
            label="Chat Settings"
            onClick={handleChatSettings}
          />
          <SettingsDivider />
          <SettingsRow
            icon={Languages}
            label="Language Preferences"
            onClick={handleLanguagePreferences}
          />
        </SettingsGroup>

        {/* ===== GROUP 4: Appearance ===== */}
        <SettingsGroup className="mb-4">
          <SettingsRow
            icon={Moon}
            label="Appearance"
            onClick={handleAppearance}
          />
        </SettingsGroup>

        {/* ===== GROUP 5: About & Help ===== */}
        <SettingsGroup className="mb-4">
          <SettingsRow
            icon={Info}
            label="About"
            onClick={handleAbout}
          />
          <SettingsDivider />
          <SettingsRow
            icon={CircleHelp}
            label="Help & Support"
            onClick={handleHelp}
          />
        </SettingsGroup>

        {/* ===== GROUP 6: Sign Out (destructive) ===== */}
        <SettingsGroup className="mt-6">
          <SettingsRow
            icon={LogOut}
            label="Sign Out"
            destructive={true}
            chevron={false}
            onClick={() => void handleLogout()}
          />
        </SettingsGroup>

        {/* ===== VERSION ===== */}
        <div className="mt-6 text-center text-xs text-text-muted">
          Version 1.0.0
        </div>
      </div>
    </div>
  );
}