"use client";

import {
  CalendarPlus,
  Link2,
  MonitorUp,
  Plus,
  Sparkles,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import ActionCard from "@/components/ActionCard";
import EmptyState from "@/components/EmptyState";
import Header from "@/components/Header";
import LoadingCards from "@/components/LoadingCards";
import MeetingCard from "@/components/MeetingCard";
import Toast from "@/components/Toast";
import { ApiError, meetingsApi } from "@/lib/api";
import {
  getHostToken,
  saveHostToken,
  saveMeetingSession,
} from "@/lib/session";
import { copyText } from "@/lib/utils";
import type { Meeting, ParticipantSession } from "@/types/meeting";

const DEFAULT_NAME = "Abhishek Mittal";

export default function DashboardPage() {
  const router = useRouter();
  const [upcoming, setUpcoming] = useState<Meeting[]>([]);
  const [recent, setRecent] = useState<Meeting[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [openingMeeting, setOpeningMeeting] = useState<string | null>(null);
  const [hostMeetingCodes, setHostMeetingCodes] = useState<Set<string>>(new Set());
  const [now, setNow] = useState<Date | null>(null);
  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error" | "info";
  } | null>(null);

  const today = now
    ? new Intl.DateTimeFormat("en-IN", {
        weekday: "long",
        day: "2-digit",
        month: "long",
        year: "numeric",
      }).format(now)
    : "Loading date...";

  const currentTime = now
    ? new Intl.DateTimeFormat("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
      }).format(now)
    : "--:--";

  const showToast = useCallback(
    (message: string, type: "success" | "error" | "info" = "info") => {
      setToast({ message, type });
      window.setTimeout(() => setToast(null), 3200);
    },
    [],
  );

  const loadMeetings = useCallback(async () => {
    setLoading(true);
    try {
      const [upcomingMeetings, recentMeetings] = await Promise.all([
        meetingsApi.upcoming(),
        meetingsApi.recent(),
      ]);
      setUpcoming(upcomingMeetings);
      setRecent(recentMeetings);
      setHostMeetingCodes(
        new Set(
          upcomingMeetings
            .filter((meeting) => Boolean(getHostToken(meeting.meeting_code)))
            .map((meeting) => meeting.meeting_code),
        ),
      );
    } catch (error) {
      showToast(
        error instanceof ApiError ? error.message : "Could not load meetings. Is the backend running?",
        "error",
      );
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadMeetings();
  }, [loadMeetings]);

  useEffect(() => {
    setNow(new Date());
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    if (query.get("scheduled") === "1") {
      showToast("Meeting scheduled successfully.", "success");
      window.history.replaceState({}, "", "/");
    }
  }, [showToast]);

  async function createNewMeeting(): Promise<void> {
    setCreating(true);
    try {
      const meeting = await meetingsApi.instant(DEFAULT_NAME);
      if (!meeting.participant_id || !meeting.participant_token) {
        throw new Error("Host participant session was not created.");
      }

      const session: ParticipantSession = {
        meetingCode: meeting.meeting_code,
        meetingTitle: meeting.title,
        participantId: meeting.participant_id,
        participantToken: meeting.participant_token,
        displayName: DEFAULT_NAME,
        isHost: true,
        micEnabled: true,
        cameraEnabled: true,
      };
      saveHostToken(meeting.meeting_code, meeting.host_token);
      saveMeetingSession(session);
      router.push(`/meeting/${meeting.meeting_code}/preview`);
    } catch (error) {
      showToast(
        error instanceof ApiError ? error.message : "Unable to create a meeting.",
        "error",
      );
      setCreating(false);
    }
  }

  async function openScheduledMeeting(meeting: Meeting): Promise<void> {
    setOpeningMeeting(meeting.meeting_code);
    try {
      const hostToken = getHostToken(meeting.meeting_code);
      const participant = await meetingsApi.join(
        meeting.meeting_code,
        DEFAULT_NAME,
        hostToken,
      );
      saveMeetingSession({
        meetingCode: meeting.meeting_code,
        meetingTitle: meeting.title,
        participantId: participant.id,
        participantToken: participant.participant_token,
        displayName: participant.display_name,
        isHost: participant.is_host,
        micEnabled: participant.mic_enabled,
        cameraEnabled: participant.camera_enabled,
      });
      router.push(`/meeting/${meeting.meeting_code}/preview`);
    } catch (error) {
      showToast(
        error instanceof ApiError ? error.message : "Unable to open this meeting.",
        "error",
      );
      setOpeningMeeting(null);
    }
  }

  async function restartMeeting(): Promise<void> {
    await createNewMeeting();
  }

  async function copyInvite(meeting: Meeting): Promise<void> {
    const link = `${window.location.origin}/join?meetingId=${meeting.meeting_code}`;
    try {
      await copyText(link);
      showToast("Invite link copied to clipboard.", "success");
    } catch {
      showToast("Copy failed. Please copy the link manually.", "error");
    }
  }

  return (
    <div className="app-shell">
      <Header />
      {toast && <Toast message={toast.message} type={toast.type} />}

      <main className="dashboard">
        <section className="dashboard-hero">
          <div>
            <p className="eyebrow">
              <Sparkles size={14} /> Your meeting workspace
            </p>
            <h1>Good to see you, Abhishek.</h1>
            <p>
              Start a secure video meeting, join with an invite, or plan your next conversation.
            </p>
          </div>
          <div className="date-card">
            <strong>{currentTime}</strong>
            <span>{today}</span>
          </div>
        </section>

        <section className="action-grid" aria-label="Meeting actions">
          <ActionCard
            title={creating ? "Creating..." : "New Meeting"}
            description="Start an instant video meeting"
            icon={Plus}
            tone="orange"
            onClick={() => void createNewMeeting()}
            disabled={creating}
          />
          <ActionCard
            title="Join Meeting"
            description="Enter a meeting ID or invite link"
            icon={Link2}
            tone="blue"
            onClick={() => router.push("/join")}
          />
          <ActionCard
            title="Schedule"
            description="Plan a meeting for later"
            icon={CalendarPlus}
            tone="purple"
            onClick={() => router.push("/schedule")}
          />
          <ActionCard
            title="Share Screen"
            description="Available after you enter a room"
            icon={MonitorUp}
            tone="green"
            onClick={() => showToast("Start or join a meeting to share your screen.")}
          />
        </section>

        <section className="section">
          <div className="section-heading">
            <div>
              <h2>Upcoming meetings</h2>
              <p>Your scheduled conversations, ordered by start time.</p>
            </div>
            <button className="text-button" type="button" onClick={() => void loadMeetings()}>
              Refresh
            </button>
          </div>

          {loading ? (
            <LoadingCards />
          ) : upcoming.length ? (
            <div className="meeting-grid">
              {upcoming.map((meeting) => {
                const isOwnedMeeting = hostMeetingCodes.has(meeting.meeting_code);
                return (
                  <MeetingCard
                    key={meeting.id}
                    meeting={meeting}
                    mode="upcoming"
                    onPrimary={(selected) => void openScheduledMeeting(selected)}
                    onCopy={(selected) => void copyInvite(selected)}
                    primaryLabel={isOwnedMeeting ? "Start" : "Join"}
                    loading={openingMeeting === meeting.meeting_code}
                  />
                );
              })}
            </div>
          ) : (
            <EmptyState
              title="No upcoming meetings"
              description="Schedule a meeting and it will appear here."
            />
          )}
        </section>

        <section className="section">
          <div className="section-heading">
            <div>
              <h2>Recent meetings</h2>
              <p>Quick access to meetings that have already ended.</p>
            </div>
          </div>

          {loading ? (
            <LoadingCards />
          ) : recent.length ? (
            <div className="meeting-grid">
              {recent.map((meeting) => (
                <MeetingCard
                  key={meeting.id}
                  meeting={meeting}
                  mode="recent"
                  onPrimary={() => void restartMeeting()}
                  loading={creating}
                />
              ))}
            </div>
          ) : (
            <EmptyState
              title="No recent meetings"
              description="Completed meetings will appear here automatically."
            />
          )}
        </section>
      </main>
    </div>
  );
}
