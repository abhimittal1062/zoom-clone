"use client";

import {
  Check,
  Copy,
  LogOut,
  MessageSquare,
  Mic,
  MicOff,
  MonitorUp,
  MoreHorizontal,
  Send,
  ShieldCheck,
  UserRoundX,
  Users,
  Video,
  VideoOff,
  VolumeX,
  X,
} from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import {
  CSSProperties,
  FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import Modal from "@/components/Modal";
import VideoTile from "@/components/VideoTile";
import { useMeetingRoom } from "@/hooks/useMeetingRoom";
import { getMeetingSession } from "@/lib/session";
import { copyText, formatMeetingCode, formatTime, getInitials } from "@/lib/utils";
import type { ParticipantSession } from "@/types/meeting";

type Panel = "participants" | "chat" | null;
type ConfirmAction = "leave" | "end" | null;

export default function MeetingRoomPage() {
  const params = useParams<{ meetingId: string }>();
  const router = useRouter();
  const meetingCode = params.meetingId;
  const [session, setSession] = useState<ParticipantSession | null>(null);

  useEffect(() => {
    const stored = getMeetingSession(meetingCode);
    if (!stored) {
      router.replace(`/join?meetingId=${meetingCode}`);
      return;
    }
    setSession(stored);
  }, [meetingCode, router]);

  if (!session) return <div className="meeting-room" />;

  return <ActiveMeetingRoom session={session} />;
}

function ActiveMeetingRoom({ session }: { session: ParticipantSession }) {
  const router = useRouter();
  const [panel, setPanel] = useState<Panel>(null);
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);
  const [chatInput, setChatInput] = useState("");
  const [localNotice, setLocalNotice] = useState("");
  const [terminatedReason, setTerminatedReason] = useState("");

  const handleTerminated = useCallback((reason: string) => {
    setTerminatedReason(reason);
  }, []);

  const room = useMeetingRoom({
    meetingCode: session.meetingCode,
    session,
    onTerminated: handleTerminated,
  });

  const participantCount = room.remoteParticipants.length + 1;
  const gridColumns = useMemo(() => {
    if (participantCount <= 1) return 1;
    if (participantCount <= 4) return 2;
    if (participantCount <= 9) return 3;
    return 4;
  }, [participantCount]);

  function temporaryNotice(message: string): void {
    setLocalNotice(message);
    window.setTimeout(() => setLocalNotice(""), 2600);
  }

  async function copyInvite(): Promise<void> {
    try {
      await copyText(`${window.location.origin}/join?meetingId=${session.meetingCode}`);
      temporaryNotice("Invite link copied.");
    } catch {
      temporaryNotice("Could not copy the invite link.");
    }
  }

  async function confirmExit(): Promise<void> {
    const action = confirmAction;
    setConfirmAction(null);
    if (action === "end") {
      await room.endMeeting();
      return;
    }
    if (action === "leave") {
      await room.leaveMeeting();
      router.push("/");
    }
  }

  function sendChat(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!chatInput.trim()) return;
    room.sendChatMessage(chatInput);
    setChatInput("");
  }

  function shareScreenInfo(): void {
    temporaryNotice(
      "Screen-share UI is ready; production track replacement is listed as a future improvement.",
    );
  }

  const activeNotice = localNotice || room.notice || room.deviceWarning;

  return (
    <main className="meeting-room">
      <header className="meeting-topbar">
        <div className="meeting-topbar__left">
          <span className="meeting-security" title="Encrypted signaling and peer media">
            <ShieldCheck size={16} />
          </span>
          <div className="meeting-title">
            <strong>{session.meetingTitle}</strong>
            <small>Meeting ID: {formatMeetingCode(session.meetingCode)}</small>
          </div>
        </div>

        <div className="meeting-topbar__right">
          <span
            className={`connection-pill ${
              room.connectionStatus === "connected" ? "connection-pill--connected" : ""
            }`}
          >
            {room.connectionStatus}
          </span>
          <button className="meeting-copy-button" type="button" onClick={() => void copyInvite()}>
            <Copy size={13} />
            <span>Copy invite</span>
          </button>
        </div>
      </header>

      {activeNotice && <div className="meeting-notice">{activeNotice}</div>}

      <div className={`meeting-stage ${panel ? "meeting-stage--panel-open" : ""}`}>
        <section className="video-area">
          <div
            className="video-grid"
            style={{ "--grid-columns": gridColumns } as CSSProperties}
          >
            <VideoTile
              name={session.displayName}
              stream={room.localStream}
              micEnabled={room.micEnabled}
              cameraEnabled={room.cameraEnabled}
              isHost={session.isHost}
              isLocal
              mirrored
            />
            {room.remoteParticipants.map((participant) => (
              <VideoTile
                key={participant.id}
                name={participant.displayName}
                stream={participant.stream}
                micEnabled={participant.micEnabled}
                cameraEnabled={participant.cameraEnabled}
                isHost={participant.isHost}
              />
            ))}
          </div>
        </section>

        {panel === "participants" && (
          <aside className="side-panel">
            <div className="side-panel__header">
              <h2>Participants ({participantCount})</h2>
              <button className="icon-button" type="button" onClick={() => setPanel(null)}>
                <X size={18} />
              </button>
            </div>
            <div className="side-panel__body">
              <div className="participant-row">
                <span className="participant-row__avatar">{getInitials(session.displayName)}</span>
                <span className="participant-row__copy">
                  <strong>{session.displayName} (You)</strong>
                  <small>{session.isHost ? "Host" : "Participant"}</small>
                </span>
                <span className="participant-row__icons">
                  {room.micEnabled ? <Mic size={14} /> : <MicOff size={14} />}
                  {room.cameraEnabled ? <Video size={14} /> : <VideoOff size={14} />}
                </span>
              </div>

              {room.remoteParticipants.map((participant) => (
                <div className="participant-row" key={participant.id}>
                  <span className="participant-row__avatar">
                    {getInitials(participant.displayName)}
                  </span>
                  <span className="participant-row__copy">
                    <strong>{participant.displayName}</strong>
                    <small>{participant.isHost ? "Host" : "Participant"}</small>
                  </span>
                  {session.isHost && !participant.isHost ? (
                    <button
                      className="participant-remove"
                      type="button"
                      onClick={() => room.removeParticipant(participant.id)}
                    >
                      Remove
                    </button>
                  ) : (
                    <span className="participant-row__icons">
                      {participant.micEnabled ? <Mic size={14} /> : <MicOff size={14} />}
                      {participant.cameraEnabled ? <Video size={14} /> : <VideoOff size={14} />}
                    </span>
                  )}
                </div>
              ))}
            </div>
            {session.isHost && participantCount > 1 && (
              <div className="side-panel__footer">
                <button className="button button--secondary button--wide" onClick={room.muteAll}>
                  <VolumeX size={16} /> Mute all participants
                </button>
              </div>
            )}
          </aside>
        )}

        {panel === "chat" && (
          <aside className="side-panel">
            <div className="side-panel__header">
              <h2>In-meeting chat</h2>
              <button className="icon-button" type="button" onClick={() => setPanel(null)}>
                <X size={18} />
              </button>
            </div>
            <div className="side-panel__body chat-list">
              {room.messages.length === 0 ? (
                <div className="empty-state" style={{ borderColor: "#343943", background: "#20242b" }}>
                  <span className="empty-state__icon">
                    <MessageSquare size={22} />
                  </span>
                  <div>
                    <strong>Start the conversation</strong>
                    <p>Messages are delivered to participants currently in the room.</p>
                  </div>
                </div>
              ) : (
                room.messages.map((message) => (
                  <article className="chat-message" key={message.id}>
                    <div className="chat-message__meta">
                      <strong>
                        {message.senderId === session.participantId ? "You" : message.senderName}
                      </strong>
                      <time>{formatTime(message.sentAt)}</time>
                    </div>
                    <p>{message.text}</p>
                  </article>
                ))
              )}
            </div>
            <div className="side-panel__footer">
              <form className="chat-form" onSubmit={sendChat}>
                <input
                  value={chatInput}
                  onChange={(event) => setChatInput(event.target.value)}
                  placeholder="Type a message..."
                  maxLength={1000}
                />
                <button className="chat-send" aria-label="Send message">
                  <Send size={15} />
                </button>
              </form>
            </div>
          </aside>
        )}
      </div>

      <footer className="meeting-toolbar">
        <div className="toolbar-group">
          <button
            className={`toolbar-button ${!room.micEnabled ? "toolbar-button--off" : ""}`}
            type="button"
            onClick={room.toggleMic}
          >
            {room.micEnabled ? <Mic size={21} /> : <MicOff size={21} />}
            <span>{room.micEnabled ? "Mute" : "Unmute"}</span>
          </button>
          <button
            className={`toolbar-button ${!room.cameraEnabled ? "toolbar-button--off" : ""}`}
            type="button"
            onClick={room.toggleCamera}
          >
            {room.cameraEnabled ? <Video size={21} /> : <VideoOff size={21} />}
            <span>{room.cameraEnabled ? "Stop Video" : "Start Video"}</span>
          </button>
        </div>

        <div className="toolbar-group toolbar-group--center">
          <button
            className={`toolbar-button ${panel === "participants" ? "toolbar-button--active" : ""}`}
            type="button"
            onClick={() => setPanel(panel === "participants" ? null : "participants")}
          >
            <Users size={21} />
            <span>Participants</span>
            <span className="toolbar-button__badge">{participantCount}</span>
          </button>
          <button
            className={`toolbar-button ${panel === "chat" ? "toolbar-button--active" : ""}`}
            type="button"
            onClick={() => setPanel(panel === "chat" ? null : "chat")}
          >
            <MessageSquare size={21} />
            <span>Chat</span>
          </button>
          <button className="toolbar-button" type="button" onClick={shareScreenInfo}>
            <MonitorUp size={21} />
            <span>Share Screen</span>
          </button>
          {session.isHost && (
            <button className="toolbar-button" type="button" onClick={room.muteAll}>
              <VolumeX size={21} />
              <span>Mute All</span>
            </button>
          )}
          <button className="toolbar-button" type="button" onClick={() => temporaryNotice("More controls can be added here.") }>
            <MoreHorizontal size={21} />
            <span>More</span>
          </button>
        </div>

        <div className="toolbar-group toolbar-group--right">
          <button
            className="leave-button"
            type="button"
            onClick={() => setConfirmAction(session.isHost ? "end" : "leave")}
          >
            {session.isHost ? "End" : "Leave"}
          </button>
        </div>
      </footer>

      <Modal
        open={Boolean(confirmAction)}
        title={confirmAction === "end" ? "End meeting for everyone?" : "Leave meeting?"}
        onClose={() => setConfirmAction(null)}
      >
        <p style={{ marginTop: 0, color: "#687386", lineHeight: 1.6 }}>
          {confirmAction === "end"
            ? "All connected participants will be removed and this meeting will move to Recent Meetings."
            : "Your camera and microphone will stop and your participant record will be marked as left."}
        </p>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
          <button className="button button--secondary" type="button" onClick={() => setConfirmAction(null)}>
            Cancel
          </button>
          <button className="button button--danger" type="button" onClick={() => void confirmExit()}>
            {confirmAction === "end" ? <UserRoundX size={17} /> : <LogOut size={17} />}
            {confirmAction === "end" ? "End for everyone" : "Leave"}
          </button>
        </div>
      </Modal>

      <Modal open={Boolean(terminatedReason)} title="Meeting ended" onClose={() => router.push("/")}>
        <div className="success-mark">
          <Check size={30} />
        </div>
        <div className="success-copy">
          <h3>You have left the room</h3>
          <p>{terminatedReason}</p>
        </div>
        <button
          className="button button--primary button--wide"
          type="button"
          onClick={() => router.push("/")}
          style={{ marginTop: 20 }}
        >
          Return to dashboard
        </button>
      </Modal>
    </main>
  );
}
