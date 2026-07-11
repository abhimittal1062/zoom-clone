export interface Meeting {
  id: number;
  meeting_code: string;
  title: string;
  description: string | null;
  scheduled_at: string;
  duration_minutes: number;
  status: "scheduled" | "active" | "ended" | "cancelled";
  started_at: string | null;
  ended_at: string | null;
  created_at: string;
  invite_link: string;
  participant_count: number;
  is_joinable: boolean;
}

export interface MeetingCreateResponse extends Meeting {
  host_token: string;
  participant_id: number | null;
  participant_token: string | null;
  is_host: true;
}

export interface ParticipantJoinResponse {
  id: number;
  meeting_code: string;
  display_name: string;
  participant_token: string;
  is_host: boolean;
  mic_enabled: boolean;
  camera_enabled: boolean;
}

export interface ParticipantSession {
  meetingCode: string;
  meetingTitle: string;
  participantId: number;
  participantToken: string;
  displayName: string;
  isHost: boolean;
  micEnabled: boolean;
  cameraEnabled: boolean;
}

export interface RemoteParticipant {
  id: number;
  displayName: string;
  isHost: boolean;
  micEnabled: boolean;
  cameraEnabled: boolean;
  stream?: MediaStream;
}

export interface ChatMessage {
  id: string;
  senderId: number;
  senderName: string;
  text: string;
  sentAt: string;
}
