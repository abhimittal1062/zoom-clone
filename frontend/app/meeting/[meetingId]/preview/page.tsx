"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Info,
  Mic,
  MicOff,
  Video,
  VideoOff,
} from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { getMeetingSession, saveMeetingSession } from "@/lib/session";
import { formatMeetingCode, getInitials } from "@/lib/utils";
import type { ParticipantSession } from "@/types/meeting";

async function requestBestEffortMedia(): Promise<MediaStream> {
  try {
    return await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
  } catch {
    try {
      return await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
    } catch {
      try {
        return await navigator.mediaDevices.getUserMedia({ audio: false, video: true });
      } catch {
        return new MediaStream();
      }
    }
  }
}

export default function MeetingPreviewPage() {
  const params = useParams<{ meetingId: string }>();
  const router = useRouter();
  const meetingCode = params.meetingId;
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [session, setSession] = useState<ParticipantSession | null>(null);
  const [micEnabled, setMicEnabled] = useState(true);
  const [cameraEnabled, setCameraEnabled] = useState(true);
  const [hasMic, setHasMic] = useState(false);
  const [hasCamera, setHasCamera] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const storedSession = getMeetingSession(meetingCode);
    if (!storedSession) {
      router.replace(`/join?meetingId=${meetingCode}`);
      return;
    }

    setSession(storedSession);
    setMicEnabled(storedSession.micEnabled);
    setCameraEnabled(storedSession.cameraEnabled);

    let cancelled = false;
    void requestBestEffortMedia().then((stream) => {
      if (cancelled) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      streamRef.current = stream;
      const audioTrack = stream.getAudioTracks()[0];
      const videoTrack = stream.getVideoTracks()[0];
      if (audioTrack) audioTrack.enabled = storedSession.micEnabled;
      if (videoTrack) videoTrack.enabled = storedSession.cameraEnabled;
      setHasMic(Boolean(audioTrack));
      setHasCamera(Boolean(videoTrack));
      if (videoRef.current) videoRef.current.srcObject = stream;
      setLoading(false);
    });

    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, [meetingCode, router]);

  function toggleMic(): void {
    const track = streamRef.current?.getAudioTracks()[0];
    if (!track) return;
    track.enabled = !micEnabled;
    setMicEnabled((current) => !current);
  }

  function toggleCamera(): void {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    track.enabled = !cameraEnabled;
    setCameraEnabled((current) => !current);
  }

  function joinRoom(): void {
    if (!session) return;
    saveMeetingSession({ ...session, micEnabled, cameraEnabled });
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    router.push(`/meeting/${meetingCode}`);
  }

  if (!session) {
    return <div className="preview-page" />;
  }

  return (
    <main className="preview-page">
      <header className="preview-header">
        <div className="brand">
          <span className="brand__mark">
            <Video size={22} />
          </span>
          <span>VideoMeet</span>
        </div>
        <div className="preview-header__meeting">
          Meeting ID: {formatMeetingCode(meetingCode)}
        </div>
      </header>

      <div className="preview-content">
        <section className="preview-video">
          {cameraEnabled && hasCamera ? (
            <video ref={videoRef} autoPlay playsInline muted />
          ) : (
            <div className="preview-video__fallback">
              <div>
                <span>{getInitials(session.displayName)}</span>
                <p>{loading ? "Checking devices..." : "Your camera is off"}</p>
              </div>
            </div>
          )}

          <div className="preview-controls">
            <button
              className={`round-control ${!micEnabled || !hasMic ? "round-control--off" : ""}`}
              type="button"
              onClick={toggleMic}
              aria-label={micEnabled ? "Mute microphone" : "Unmute microphone"}
            >
              {micEnabled && hasMic ? <Mic size={20} /> : <MicOff size={20} />}
            </button>
            <button
              className={`round-control ${!cameraEnabled || !hasCamera ? "round-control--off" : ""}`}
              type="button"
              onClick={toggleCamera}
              aria-label={cameraEnabled ? "Turn camera off" : "Turn camera on"}
            >
              {cameraEnabled && hasCamera ? <Video size={20} /> : <VideoOff size={20} />}
            </button>
          </div>
        </section>

        <section className="preview-panel">
          <h1>Ready to join?</h1>
          <p>Review your name and device settings before entering the meeting.</p>

          <div className="field">
            <label>Display name</label>
            <input value={session.displayName} readOnly />
          </div>

          <div className="preview-device-status">
            <span className={hasMic ? "device-ok" : "device-warning"}>
              {hasMic ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}
              {hasMic ? "Microphone is available" : "Microphone is unavailable"}
            </span>
            <span className={hasCamera ? "device-ok" : "device-warning"}>
              {hasCamera ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}
              {hasCamera ? "Camera is available" : "Camera is unavailable"}
            </span>
          </div>

          <div className="inline-note">
            <Info size={16} />
            <span>
              You can join even if a device is unavailable and change controls inside the room.
            </span>
          </div>

          <button
            className="button button--primary button--wide"
            type="button"
            onClick={joinRoom}
            disabled={loading}
            style={{ marginTop: 18 }}
          >
            <Video size={18} />
            {loading ? "Checking devices..." : "Join meeting"}
          </button>
          <button
            className="button button--secondary button--wide"
            type="button"
            onClick={() => router.push("/")}
            style={{ marginTop: 10 }}
          >
            Cancel
          </button>
        </section>
      </div>
    </main>
  );
}
