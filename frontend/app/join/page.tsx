"use client";

import { Info, Link2, Video } from "lucide-react";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";

import Header from "@/components/Header";
import { ApiError, meetingsApi } from "@/lib/api";
import { getHostToken, saveMeetingSession } from "@/lib/session";
import { extractMeetingCode } from "@/lib/utils";

export default function JoinMeetingPage() {
  const router = useRouter();
  const [meetingInput, setMeetingInput] = useState("");
  const [displayName, setDisplayName] = useState("Abhishek Mittal");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const meetingId = query.get("meetingId");
    if (meetingId) setMeetingInput(meetingId);
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError("");

    const meetingCode = extractMeetingCode(meetingInput);
    const cleanedName = displayName.trim();

    if (meetingCode.length !== 10) {
      setError("Enter a valid 10-digit meeting ID or a complete invite link.");
      return;
    }
    if (cleanedName.length < 2) {
      setError("Display name must contain at least 2 characters.");
      return;
    }

    setSubmitting(true);
    try {
      const meeting = await meetingsApi.get(meetingCode);
      if (!meeting.is_joinable) {
        setError("This meeting has already ended.");
        return;
      }

      const participant = await meetingsApi.join(
        meetingCode,
        cleanedName,
        getHostToken(meetingCode),
      );
      saveMeetingSession({
        meetingCode,
        meetingTitle: meeting.title,
        participantId: participant.id,
        participantToken: participant.participant_token,
        displayName: participant.display_name,
        isHost: participant.is_host,
        micEnabled: participant.mic_enabled,
        cameraEnabled: participant.camera_enabled,
      });
      router.push(`/meeting/${meetingCode}/preview`);
    } catch (caughtError) {
      setError(
        caughtError instanceof ApiError
          ? caughtError.message
          : "Unable to join. Check that the backend is running and try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="app-shell">
      <Header compact />
      <main className="form-page">
        <div className="form-layout">
          <section className="form-illustration" aria-hidden="true">
            <div className="form-illustration__visual">
              <div className="visual-camera">
                <Video size={57} strokeWidth={1.7} />
              </div>
            </div>
            <h2>Join from anywhere.</h2>
            <p>
              Use a meeting ID or paste the complete invitation. You can check your camera and
              microphone before entering the room.
            </p>
          </section>

          <section className="form-card">
            <div className="form-card__header">
              <h1>Join a meeting</h1>
              <p>Enter the meeting information shared by the host.</p>
            </div>

            <form className="form-stack" onSubmit={(event) => void handleSubmit(event)}>
              <div className="field">
                <label htmlFor="meeting-input">Meeting ID or invite link</label>
                <input
                  id="meeting-input"
                  value={meetingInput}
                  onChange={(event) => setMeetingInput(event.target.value)}
                  placeholder="Example: 482 139 7251"
                  autoComplete="off"
                  autoFocus
                />
                <span className="field__hint">
                  Spaces and dashes are accepted automatically.
                </span>
              </div>

              <div className="field">
                <label htmlFor="display-name">Your display name</label>
                <input
                  id="display-name"
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  placeholder="Enter your name"
                  maxLength={80}
                  autoComplete="name"
                />
              </div>

              <div className="inline-note">
                <Info size={16} />
                <span>
                  The meeting must exist in the database and must not be ended or cancelled.
                </span>
              </div>

              {error && <div className="form-error">{error}</div>}

              <button className="button button--primary button--wide" disabled={submitting}>
                <Link2 size={18} />
                {submitting ? "Checking meeting..." : "Continue to preview"}
              </button>
              <button
                className="button button--secondary button--wide"
                type="button"
                onClick={() => router.push("/")}
              >
                Back to dashboard
              </button>
            </form>
          </section>
        </div>
      </main>
    </div>
  );
}
