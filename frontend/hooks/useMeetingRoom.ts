"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { meetingsApi, WS_URL } from "@/lib/api";
import { clearMeetingSession, saveMeetingSession } from "@/lib/session";
import type {
  ChatMessage,
  ParticipantSession,
  RemoteParticipant,
} from "@/types/meeting";

interface SocketParticipant {
  id: number;
  displayName: string;
  isHost: boolean;
  micEnabled: boolean;
  cameraEnabled: boolean;
}

interface UseMeetingRoomOptions {
  meetingCode: string;
  session: ParticipantSession;
  onTerminated: (reason: string) => void;
}

type ConnectionStatus = "connecting" | "connected" | "disconnected";

const peerConfiguration: RTCConfiguration = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ],
};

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

export function useMeetingRoom({
  meetingCode,
  session,
  onTerminated,
}: UseMeetingRoomOptions) {
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteParticipants, setRemoteParticipants] = useState<RemoteParticipant[]>([]);
  const [micEnabled, setMicEnabled] = useState(session.micEnabled);
  const [cameraEnabled, setCameraEnabled] = useState(session.cameraEnabled);
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>("connecting");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [notice, setNotice] = useState("");
  const [deviceWarning, setDeviceWarning] = useState("");

  const websocketRef = useRef<WebSocket | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const peerConnectionsRef = useRef(new Map<number, RTCPeerConnection>());
  const candidateQueuesRef = useRef(new Map<number, RTCIceCandidateInit[]>());
  const micEnabledRef = useRef(session.micEnabled);
  const cameraEnabledRef = useRef(session.cameraEnabled);
  const leavingRef = useRef(false);
  const terminatedRef = useRef(false);
  const noticeTimeoutRef = useRef<number | null>(null);

  const showNotice = useCallback((message: string) => {
    setNotice(message);
    if (noticeTimeoutRef.current) window.clearTimeout(noticeTimeoutRef.current);
    noticeTimeoutRef.current = window.setTimeout(() => setNotice(""), 3200);
  }, []);

  const sendSocketMessage = useCallback((message: Record<string, unknown>): boolean => {
    const websocket = websocketRef.current;
    if (!websocket || websocket.readyState !== WebSocket.OPEN) return false;
    websocket.send(JSON.stringify(message));
    return true;
  }, []);

  const updateRemoteParticipant = useCallback(
    (participant: SocketParticipant | Partial<RemoteParticipant> & { id: number }) => {
      setRemoteParticipants((current) => {
        const index = current.findIndex((item) => item.id === participant.id);
        if (index === -1) {
          return [
            ...current,
            {
              id: participant.id,
              displayName: participant.displayName || `Participant ${participant.id}`,
              isHost: participant.isHost ?? false,
              micEnabled: participant.micEnabled ?? true,
              cameraEnabled: participant.cameraEnabled ?? true,
              stream: (participant as Partial<RemoteParticipant>).stream,
            },
          ];
        }

        const next = [...current];
        next[index] = { ...next[index], ...participant };
        return next;
      });
    },
    [],
  );

  const removePeer = useCallback((participantId: number) => {
    const peerConnection = peerConnectionsRef.current.get(participantId);
    if (peerConnection) {
      peerConnection.ontrack = null;
      peerConnection.onicecandidate = null;
      peerConnection.close();
      peerConnectionsRef.current.delete(participantId);
    }
    candidateQueuesRef.current.delete(participantId);
    setRemoteParticipants((current) => current.filter((item) => item.id !== participantId));
  }, []);

  const createPeerConnection = useCallback(
    (participantId: number): RTCPeerConnection => {
      const existing = peerConnectionsRef.current.get(participantId);
      if (existing) return existing;

      const peerConnection = new RTCPeerConnection(peerConfiguration);
      peerConnectionsRef.current.set(participantId, peerConnection);

      localStreamRef.current?.getTracks().forEach((track) => {
        peerConnection.addTrack(track, localStreamRef.current as MediaStream);
      });

      peerConnection.onicecandidate = (event) => {
        if (!event.candidate) return;
        sendSocketMessage({
          type: "ice-candidate",
          targetId: participantId,
          candidate: event.candidate.toJSON(),
        });
      };

      peerConnection.ontrack = (event) => {
        const stream = event.streams[0] || new MediaStream([event.track]);
        updateRemoteParticipant({ id: participantId, stream });
      };

      peerConnection.onconnectionstatechange = () => {
        if (["failed", "closed"].includes(peerConnection.connectionState)) {
          removePeer(participantId);
        }
      };

      return peerConnection;
    },
    [removePeer, sendSocketMessage, updateRemoteParticipant],
  );

  const flushQueuedCandidates = useCallback(async (participantId: number) => {
    const peerConnection = peerConnectionsRef.current.get(participantId);
    const queue = candidateQueuesRef.current.get(participantId) || [];
    if (!peerConnection?.remoteDescription) return;

    for (const candidate of queue) {
      try {
        await peerConnection.addIceCandidate(candidate);
      } catch {
        // A stale candidate can be ignored after a participant reconnects.
      }
    }
    candidateQueuesRef.current.delete(participantId);
  }, []);

  const createAndSendOffer = useCallback(
    async (participantId: number) => {
      const peerConnection = createPeerConnection(participantId);
      const offer = await peerConnection.createOffer();
      await peerConnection.setLocalDescription(offer);
      sendSocketMessage({
        type: "offer",
        targetId: participantId,
        sdp: peerConnection.localDescription,
      });
    },
    [createPeerConnection, sendSocketMessage],
  );

  const cleanupResources = useCallback(() => {
    leavingRef.current = true;
    const websocket = websocketRef.current;
    websocketRef.current = null;
    if (websocket && websocket.readyState < WebSocket.CLOSING) websocket.close();

    peerConnectionsRef.current.forEach((connection) => connection.close());
    peerConnectionsRef.current.clear();
    candidateQueuesRef.current.clear();

    localStreamRef.current?.getTracks().forEach((track) => track.stop());
    localStreamRef.current = null;
    setLocalStream(null);
  }, []);

  const terminateLocally = useCallback(
    (reason: string) => {
      if (terminatedRef.current) return;
      terminatedRef.current = true;
      cleanupResources();
      clearMeetingSession(meetingCode);
      onTerminated(reason);
    },
    [cleanupResources, meetingCode, onTerminated],
  );

  useEffect(() => {
    let cancelled = false;

    async function initializeRoom(): Promise<void> {
      const stream = await requestBestEffortMedia();
      if (cancelled) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      const audioTrack = stream.getAudioTracks()[0];
      const videoTrack = stream.getVideoTracks()[0];
      if (audioTrack) audioTrack.enabled = session.micEnabled;
      if (videoTrack) videoTrack.enabled = session.cameraEnabled;
      if (!audioTrack && !videoTrack) {
        setDeviceWarning("Camera and microphone are unavailable. You joined in listen-only mode.");
      } else if (!audioTrack) {
        setDeviceWarning("Microphone is unavailable. You joined with video only.");
      } else if (!videoTrack) {
        setDeviceWarning("Camera is unavailable. You joined with audio only.");
      }

      localStreamRef.current = stream;
      setLocalStream(stream);

      const websocket = new WebSocket(
        `${WS_URL}/ws/meetings/${meetingCode}/${session.participantId}?token=${encodeURIComponent(
          session.participantToken,
        )}`,
      );
      websocketRef.current = websocket;

      websocket.onopen = () => {
        setConnectionStatus("connected");
        sendSocketMessage({
          type: "media-state",
          micEnabled: micEnabledRef.current,
          cameraEnabled: cameraEnabledRef.current,
        });
      };

      websocket.onmessage = (event) => {
        void (async () => {
          const message = JSON.parse(event.data) as Record<string, unknown>;
          const type = String(message.type || "");

          if (type === "existing-participants") {
            const participants = (message.participants || []) as SocketParticipant[];
            for (const participant of participants) {
              updateRemoteParticipant(participant);
              await createAndSendOffer(participant.id);
            }
          }

          if (type === "participant-joined") {
            updateRemoteParticipant(message.participant as SocketParticipant);
          }

          if (type === "offer") {
            const senderId = Number(message.senderId);
            updateRemoteParticipant({
              id: senderId,
              displayName: String(message.senderName || `Participant ${senderId}`),
            });
            const peerConnection = createPeerConnection(senderId);
            await peerConnection.setRemoteDescription(
              message.sdp as RTCSessionDescriptionInit,
            );
            await flushQueuedCandidates(senderId);
            const answer = await peerConnection.createAnswer();
            await peerConnection.setLocalDescription(answer);
            sendSocketMessage({
              type: "answer",
              targetId: senderId,
              sdp: peerConnection.localDescription,
            });
          }

          if (type === "answer") {
            const senderId = Number(message.senderId);
            const peerConnection = peerConnectionsRef.current.get(senderId);
            if (peerConnection) {
              await peerConnection.setRemoteDescription(
                message.sdp as RTCSessionDescriptionInit,
              );
              await flushQueuedCandidates(senderId);
            }
          }

          if (type === "ice-candidate") {
            const senderId = Number(message.senderId);
            const candidate = message.candidate as RTCIceCandidateInit;
            const peerConnection = createPeerConnection(senderId);
            if (peerConnection.remoteDescription) {
              await peerConnection.addIceCandidate(candidate);
            } else {
              const queue = candidateQueuesRef.current.get(senderId) || [];
              queue.push(candidate);
              candidateQueuesRef.current.set(senderId, queue);
            }
          }

          if (type === "participant-left") {
            removePeer(Number(message.participantId));
          }

          if (type === "media-state") {
            updateRemoteParticipant({
              id: Number(message.participantId),
              micEnabled: Boolean(message.micEnabled),
              cameraEnabled: Boolean(message.cameraEnabled),
            });
          }

          if (type === "chat-message") {
            setMessages((current) => [
              ...current,
              {
                id: `${String(message.senderId)}-${String(message.sentAt)}-${current.length}`,
                senderId: Number(message.senderId),
                senderName: String(message.senderName),
                text: String(message.text),
                sentAt: String(message.sentAt),
              },
            ]);
          }

          if (type === "mute-all") {
            const track = localStreamRef.current?.getAudioTracks()[0];
            if (track) track.enabled = false;
            micEnabledRef.current = false;
            setMicEnabled(false);
            saveMeetingSession({ ...session, micEnabled: false });
            sendSocketMessage({
              type: "media-state",
              micEnabled: false,
              cameraEnabled: cameraEnabledRef.current,
            });
            showNotice("The host muted all participants.");
          }

          if (type === "removed") {
            terminateLocally(String(message.message || "You were removed by the host."));
          }

          if (type === "meeting-ended") {
            terminateLocally(String(message.message || "The host ended the meeting."));
          }

          if (type === "signal-error") {
            showNotice(String(message.message || "A participant disconnected."));
          }
        })().catch(() => showNotice("A real-time connection message could not be processed."));
      };

      websocket.onerror = () => {
        setConnectionStatus("disconnected");
        showNotice("Real-time connection error. Check the backend WebSocket URL.");
      };

      websocket.onclose = () => {
        if (!leavingRef.current && !terminatedRef.current) {
          setConnectionStatus("disconnected");
          showNotice("Disconnected from the signaling server.");
        }
      };
    }

    void initializeRoom();

    return () => {
      cancelled = true;
      if (!leavingRef.current && !terminatedRef.current) {
        void meetingsApi.leave(
          meetingCode,
          session.participantId,
          session.participantToken,
        ).catch(() => undefined);
      }
      cleanupResources();
      if (noticeTimeoutRef.current) window.clearTimeout(noticeTimeoutRef.current);
    };
  }, [
    cleanupResources,
    createAndSendOffer,
    createPeerConnection,
    flushQueuedCandidates,
    meetingCode,
    removePeer,
    sendSocketMessage,
    session,
    showNotice,
    terminateLocally,
    updateRemoteParticipant,
  ]);

  const toggleMic = useCallback(() => {
    const track = localStreamRef.current?.getAudioTracks()[0];
    if (!track) {
      showNotice("No microphone is available on this device.");
      return;
    }
    const next = !micEnabledRef.current;
    track.enabled = next;
    micEnabledRef.current = next;
    setMicEnabled(next);
    saveMeetingSession({ ...session, micEnabled: next, cameraEnabled: cameraEnabledRef.current });
    sendSocketMessage({
      type: "media-state",
      micEnabled: next,
      cameraEnabled: cameraEnabledRef.current,
    });
  }, [sendSocketMessage, session, showNotice]);

  const toggleCamera = useCallback(() => {
    const track = localStreamRef.current?.getVideoTracks()[0];
    if (!track) {
      showNotice("No camera is available on this device.");
      return;
    }
    const next = !cameraEnabledRef.current;
    track.enabled = next;
    cameraEnabledRef.current = next;
    setCameraEnabled(next);
    saveMeetingSession({ ...session, micEnabled: micEnabledRef.current, cameraEnabled: next });
    sendSocketMessage({
      type: "media-state",
      micEnabled: micEnabledRef.current,
      cameraEnabled: next,
    });
  }, [sendSocketMessage, session, showNotice]);

  const sendChatMessage = useCallback(
    (text: string) => {
      const cleaned = text.trim();
      if (!cleaned) return;
      sendSocketMessage({ type: "chat-message", text: cleaned });
    },
    [sendSocketMessage],
  );

  const muteAll = useCallback(() => {
    if (!session.isHost) return;
    sendSocketMessage({ type: "mute-all" });
    showNotice("Mute request sent to all participants.");
  }, [sendSocketMessage, session.isHost, showNotice]);

  const removeParticipant = useCallback(
    (participantId: number) => {
      if (!session.isHost) return;
      sendSocketMessage({ type: "remove-participant", targetId: participantId });
    },
    [sendSocketMessage, session.isHost],
  );

  const leaveMeeting = useCallback(async () => {
    if (leavingRef.current) return;
    leavingRef.current = true;
    try {
      await meetingsApi.leave(
        meetingCode,
        session.participantId,
        session.participantToken,
      );
    } catch {
      // Local cleanup is more important than blocking the user on a failed leave request.
    }
    cleanupResources();
    clearMeetingSession(meetingCode);
  }, [cleanupResources, meetingCode, session.participantId, session.participantToken]);

  const endMeeting = useCallback(async () => {
    if (!session.isHost || leavingRef.current) return;
    const sent = sendSocketMessage({ type: "end-meeting" });
    if (!sent) {
      try {
        await meetingsApi.end(
          meetingCode,
          session.participantId,
          session.participantToken,
        );
      } finally {
        terminateLocally("You ended the meeting.");
      }
    }
  }, [meetingCode, sendSocketMessage, session, terminateLocally]);

  return {
    localStream,
    remoteParticipants,
    micEnabled,
    cameraEnabled,
    connectionStatus,
    messages,
    notice,
    deviceWarning,
    toggleMic,
    toggleCamera,
    sendChatMessage,
    muteAll,
    removeParticipant,
    leaveMeeting,
    endMeeting,
  };
}
