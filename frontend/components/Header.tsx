"use client";

import { Bell, HelpCircle, Search, Settings, Video } from "lucide-react";
import Link from "next/link";

interface HeaderProps {
  compact?: boolean;
}

export default function Header({ compact = false }: HeaderProps) {
  return (
    <header className={`app-header ${compact ? "app-header--compact" : ""}`}>
      <Link className="brand" href="/" aria-label="VideoMeet home">
        <span className="brand__mark">
          <Video size={22} strokeWidth={2.5} />
        </span>
        <span>VideoMeet</span>
      </Link>

      {!compact && (
        <div className="header-search" aria-label="Search placeholder">
          <Search size={17} />
          <span>Search meetings</span>
          <kbd>⌘ K</kbd>
        </div>
      )}

      <nav className="header-actions" aria-label="Account actions">
        {!compact && (
          <>
            <button className="icon-button" aria-label="Help" type="button">
              <HelpCircle size={19} />
            </button>
            <button className="icon-button" aria-label="Notifications" type="button">
              <Bell size={19} />
              <span className="notification-dot" />
            </button>
            <button className="icon-button" aria-label="Settings" type="button">
              <Settings size={19} />
            </button>
          </>
        )}
        <div className="profile-chip">
          <span className="avatar">AM</span>
          {!compact && (
            <span className="profile-chip__text">
              <strong>Abhishek Mittal</strong>
              <small>Personal</small>
            </span>
          )}
        </div>
      </nav>
    </header>
  );
}
