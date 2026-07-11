"use client";

import { CalendarCheck2, Check, Copy, Info, Video } from "lucide-react";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";

import Header from "@/components/Header";
import Modal from "@/components/Modal";
import { ApiError, meetingsApi } from "@/lib/api";
import { saveHostToken } from "@/lib/session";
import { copyText, formatDateTime, formatMeetingCode } from "@/lib/utils";
import type { MeetingCreateResponse } from "@/types/meeting";

function getDefaultDateAndTime(): { date: string; time: string } {
  const future = new Date(Date.now() + 60 * 60 * 1000);
  const year = future.getFullYear();
  const month = String(future.getMonth() + 1).padStart(2, "0");
  const day = String(future.getDate()).padStart(2, "0");
  const hour = String(future.getHours()).padStart(2, "0");
  const minute = future.getMinutes() < 30 ? "30" : "00";
  return { date: `${year}-${month}-${day}`, time: `${hour}:${minute}` };
}

export default function ScheduleMeetingPage() {
  const router = useRouter();
  const [title, setTitle] = useState("Project Discussion");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [duration, setDuration] = useState(45);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [createdMeeting, setCreatedMeeting] = useState<MeetingCreateResponse | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const defaults = getDefaultDateAndTime();
    setDate(defaults.date);
    setTime(defaults.time);
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError("");

    const scheduledDate = new Date(`${date}T${time}`);
    if (title.trim().length < 3) {
      setError("Meeting title must contain at least 3 characters.");
      return;
    }
    if (Number.isNaN(scheduledDate.getTime()) || scheduledDate <= new Date()) {
      setError("Choose a valid date and time in the future.");
      return;
    }

    setSubmitting(true);
    try {
      const meeting = await meetingsApi.schedule({
        title: title.trim(),
        description: description.trim() || undefined,
        scheduled_at: scheduledDate.toISOString(),
        duration_minutes: duration,
      });
      saveHostToken(meeting.meeting_code, meeting.host_token);
      setCreatedMeeting(meeting);
    } catch (caughtError) {
      setError(
        caughtError instanceof ApiError
          ? caughtError.message
          : "Unable to schedule the meeting. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function copyInvite(): Promise<void> {
    if (!createdMeeting) return;
    const link = `${window.location.origin}/join?meetingId=${createdMeeting.meeting_code}`;
    await copyText(link);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="app-shell">
      <Header compact />
      <main className="form-page">
        <div className="form-layout">
          <section className="form-illustration" aria-hidden="true">
            <div className="form-illustration__visual">
              <div className="visual-camera">
                <CalendarCheck2 size={57} strokeWidth={1.7} />
              </div>
            </div>
            <h2>Plan the conversation.</h2>
            <p>
              Every scheduled meeting receives a unique meeting ID, private host token, and
              shareable invitation link.
            </p>
          </section>

          <section className="form-card">
            <div className="form-card__header">
              <h1>Schedule a meeting</h1>
              <p>Add the basic information. It will appear on your dashboard immediately.</p>
            </div>

            <form className="form-stack" onSubmit={(event) => void handleSubmit(event)}>
              <div className="field">
                <label htmlFor="title">Meeting title</label>
                <input
                  id="title"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  maxLength={150}
                  placeholder="Weekly engineering sync"
                  autoFocus
                />
              </div>

              <div className="field">
                <label htmlFor="description">Description (optional)</label>
                <textarea
                  id="description"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  maxLength={2000}
                  placeholder="Add agenda, goals, or context for participants."
                />
              </div>

              <div className="form-row">
                <div className="field">
                  <label htmlFor="date">Date</label>
                  <input
                    id="date"
                    type="date"
                    value={date}
                    onChange={(event) => setDate(event.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="time">Start time</label>
                  <input
                    id="time"
                    type="time"
                    value={time}
                    onChange={(event) => setTime(event.target.value)}
                  />
                </div>
              </div>

              <div className="field">
                <label htmlFor="duration">Duration</label>
                <select
                  id="duration"
                  value={duration}
                  onChange={(event) => setDuration(Number(event.target.value))}
                >
                  {[15, 30, 45, 60, 90, 120].map((minutes) => (
                    <option value={minutes} key={minutes}>
                      {minutes} minutes
                    </option>
                  ))}
                </select>
              </div>

              <div className="inline-note">
                <Info size={16} />
                <span>Times are entered in your local timezone and stored in UTC by the API.</span>
              </div>

              {error && <div className="form-error">{error}</div>}

              <button className="button button--primary button--wide" disabled={submitting}>
                <CalendarCheck2 size={18} />
                {submitting ? "Scheduling..." : "Schedule meeting"}
              </button>
              <button
                className="button button--secondary button--wide"
                type="button"
                onClick={() => router.push("/")}
              >
                Cancel
              </button>
            </form>
          </section>
        </div>
      </main>

      <Modal
        open={Boolean(createdMeeting)}
        title="Meeting scheduled"
        onClose={() => router.push("/?scheduled=1")}
      >
        {createdMeeting && (
          <div>
            <div className="success-mark">
              <Check size={31} strokeWidth={2.5} />
            </div>
            <div className="success-copy">
              <h3>{createdMeeting.title}</h3>
              <p>
                {formatDateTime(createdMeeting.scheduled_at)} · {createdMeeting.duration_minutes}{" "}
                minutes
              </p>
              <p>Meeting ID: {formatMeetingCode(createdMeeting.meeting_code)}</p>
            </div>
            <div className="copy-box">
              <code>{`${typeof window !== "undefined" ? window.location.origin : ""}/join?meetingId=${createdMeeting.meeting_code}`}</code>
              <button className="button button--primary button--small" onClick={() => void copyInvite()}>
                {copied ? <Check size={15} /> : <Copy size={15} />}
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
            <button
              className="button button--primary button--wide"
              type="button"
              onClick={() => router.push("/?scheduled=1")}
            >
              <Video size={18} /> Back to dashboard
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
}
