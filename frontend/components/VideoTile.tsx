"use client";

import { MicOff, ShieldCheck, VideoOff } from "lucide-react";
import { useEffect, useRef } from "react";

import { getInitials } from "@/lib/utils";

interface VideoTileProps {
  name: string;
  stream?: MediaStream | null;
  micEnabled: boolean;
  cameraEnabled: boolean;
  isHost?: boolean;
  isLocal?: boolean;
  mirrored?: boolean;
}

export default function VideoTile({
  name,
  stream,
  micEnabled,
  cameraEnabled,
  isHost = false,
  isLocal = false,
  mirrored = false,
}: VideoTileProps) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  return (
    <article className="video-tile">
      {cameraEnabled && stream ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={isLocal}
          className={mirrored ? "video-tile__video video-tile__video--mirrored" : "video-tile__video"}
        />
      ) : (
        <div className="video-tile__avatar-wrap">
          <span className="video-tile__avatar">{getInitials(name)}</span>
          <span className="video-tile__camera-off">
            <VideoOff size={17} /> Camera is off
          </span>
        </div>
      )}

      <div className="video-tile__gradient" />
      <div className="video-tile__label">
        <span>
          {name} {isLocal ? "(You)" : ""}
        </span>
        {isHost && <ShieldCheck size={15} aria-label="Host" />}
        {!micEnabled && <MicOff size={15} aria-label="Muted" />}
      </div>
    </article>
  );
}
