"use client";

import {
  CalendarDays,
  Clock3,
  Copy,
  Play,
  RotateCcw,
  Users,
} from "lucide-react";

import type { Meeting } from "@/types/meeting";
import { formatDateTime, formatMeetingCode } from "@/lib/utils";

interface MeetingCardProps {
  meeting: Meeting;
  mode: "upcoming" | "recent";
  onPrimary: (meeting: Meeting) => void;
  onCopy?: (meeting: Meeting) => void;
  primaryLabel?: string;
  loading?: boolean;
}

export default function MeetingCard({
  meeting,
  mode,
  onPrimary,
  onCopy,
  primaryLabel,
  loading = false,
}: MeetingCardProps) {
  const isUpcoming = mode === "upcoming";

  return (
    <article className="meeting-card">
      <div className="meeting-card__top">
        <span className={`status-pill status-pill--${meeting.status}`}>
          {meeting.status}
        </span>
        <span className="meeting-code">ID {formatMeetingCode(meeting.meeting_code)}</span>
      </div>

      <div className="meeting-card__body">
        <h3>{meeting.title}</h3>
        <p>{meeting.description || "No description added."}</p>

        <div className="meeting-meta">
          <span>
            <CalendarDays size={16} />
            {formatDateTime(meeting.ended_at || meeting.scheduled_at)}
          </span>
          <span>
            <Clock3 size={16} />
            {meeting.duration_minutes} minutes
          </span>
          {!isUpcoming && (
            <span>
              <Users size={16} />
              {meeting.participant_count} participants
            </span>
          )}
        </div>
      </div>

      <div className="meeting-card__footer">
        <button
          className="button button--primary button--small"
          type="button"
          onClick={() => onPrimary(meeting)}
          disabled={loading}
        >
          {isUpcoming ? <Play size={16} fill="currentColor" /> : <RotateCcw size={16} />}
          {loading ? "Opening..." : primaryLabel || (isUpcoming ? "Start" : "Start again")}
        </button>

        {isUpcoming && onCopy && (
          <button
            className="button button--secondary button--small"
            type="button"
            onClick={() => onCopy(meeting)}
          >
            <Copy size={16} />
            Copy invite
          </button>
        )}
      </div>
    </article>
  );
}
