import type { ParticipantSession } from "@/types/meeting";

const sessionKey = (meetingCode: string) => `videomeet-session-${meetingCode}`;
const hostKey = (meetingCode: string) => `videomeet-host-${meetingCode}`;

export function saveMeetingSession(session: ParticipantSession): void {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(sessionKey(session.meetingCode), JSON.stringify(session));
}

export function getMeetingSession(meetingCode: string): ParticipantSession | null {
  if (typeof window === "undefined") return null;
  const raw = sessionStorage.getItem(sessionKey(meetingCode));
  if (!raw) return null;

  try {
    return JSON.parse(raw) as ParticipantSession;
  } catch {
    sessionStorage.removeItem(sessionKey(meetingCode));
    return null;
  }
}

export function clearMeetingSession(meetingCode: string): void {
  if (typeof window === "undefined") return;
  sessionStorage.removeItem(sessionKey(meetingCode));
}

export function saveHostToken(meetingCode: string, token: string): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(hostKey(meetingCode), token);
}

export function getHostToken(meetingCode: string): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(hostKey(meetingCode));
}
