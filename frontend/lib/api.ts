import type {
  Meeting,
  MeetingCreateResponse,
  ParticipantJoinResponse,
} from "@/types/meeting";

const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/$/, "");
export const WS_URL = (process.env.NEXT_PUBLIC_WS_URL || "ws://localhost:8000").replace(/\/$/, "");

interface ApiErrorPayload {
  detail?: string;
}

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function apiRequest<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    let message = "Something went wrong. Please try again.";
    try {
      const payload = (await response.json()) as ApiErrorPayload;
      if (payload.detail) message = payload.detail;
    } catch {
      // Keep the friendly fallback if the backend did not return JSON.
    }
    throw new ApiError(message, response.status);
  }

  return (await response.json()) as T;
}

export const meetingsApi = {
  upcoming: () => apiRequest<Meeting[]>("/api/meetings/upcoming"),
  recent: () => apiRequest<Meeting[]>("/api/meetings/recent"),
  get: (meetingCode: string) =>
    apiRequest<Meeting>(`/api/meetings/${encodeURIComponent(meetingCode)}`),
  instant: (hostName: string) =>
    apiRequest<MeetingCreateResponse>("/api/meetings/instant", {
      method: "POST",
      body: JSON.stringify({ host_name: hostName }),
    }),
  schedule: (payload: {
    title: string;
    description?: string;
    scheduled_at: string;
    duration_minutes: number;
  }) =>
    apiRequest<MeetingCreateResponse>("/api/meetings/schedule", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  join: (meetingCode: string, displayName: string, hostToken?: string | null) =>
    apiRequest<ParticipantJoinResponse>(
      `/api/meetings/${encodeURIComponent(meetingCode)}/join`,
      {
        method: "POST",
        body: JSON.stringify({
          display_name: displayName,
          host_token: hostToken || null,
        }),
      },
    ),
  leave: (meetingCode: string, participantId: number, participantToken: string) =>
    apiRequest<{ message: string }>(
      `/api/meetings/${encodeURIComponent(meetingCode)}/leave`,
      {
        method: "POST",
        body: JSON.stringify({
          participant_id: participantId,
          participant_token: participantToken,
        }),
      },
    ),
  end: (meetingCode: string, participantId: number, participantToken: string) =>
    apiRequest<Meeting>(`/api/meetings/${encodeURIComponent(meetingCode)}/end`, {
      method: "PATCH",
      body: JSON.stringify({
        participant_id: participantId,
        participant_token: participantToken,
      }),
    }),
};
