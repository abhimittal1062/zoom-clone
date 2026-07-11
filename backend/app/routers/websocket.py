"""WebSocket signaling server for WebRTC rooms and host controls."""

from __future__ import annotations

import logging
from collections import defaultdict

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.models import Meeting, Participant, utc_now

logger = logging.getLogger(__name__)
router = APIRouter(tags=["websocket"])


class ConnectionManager:
    """Keep active sockets grouped by meeting code and participant ID."""

    def __init__(self) -> None:
        self.rooms: dict[str, dict[int, WebSocket]] = defaultdict(dict)

    def participant_ids(self, meeting_code: str) -> list[int]:
        return list(self.rooms.get(meeting_code, {}).keys())

    async def connect(
        self,
        meeting_code: str,
        participant_id: int,
        websocket: WebSocket,
    ) -> None:
        await websocket.accept()
        self.rooms[meeting_code][participant_id] = websocket

    def disconnect(self, meeting_code: str, participant_id: int) -> bool:
        room = self.rooms.get(meeting_code)
        if not room or participant_id not in room:
            return False
        room.pop(participant_id, None)
        if not room:
            self.rooms.pop(meeting_code, None)
        return True

    async def send_to(
        self,
        meeting_code: str,
        participant_id: int,
        message: dict,
    ) -> bool:
        websocket = self.rooms.get(meeting_code, {}).get(participant_id)
        if not websocket:
            return False
        await websocket.send_json(message)
        return True

    async def broadcast(
        self,
        meeting_code: str,
        message: dict,
        *,
        exclude: set[int] | None = None,
    ) -> None:
        excluded = exclude or set()
        room = list(self.rooms.get(meeting_code, {}).items())
        for participant_id, websocket in room:
            if participant_id in excluded:
                continue
            try:
                await websocket.send_json(message)
            except RuntimeError:
                self.disconnect(meeting_code, participant_id)

    async def close_participant(
        self,
        meeting_code: str,
        participant_id: int,
        code: int = 1000,
    ) -> None:
        websocket = self.rooms.get(meeting_code, {}).get(participant_id)
        self.disconnect(meeting_code, participant_id)
        if websocket:
            try:
                await websocket.close(code=code)
            except RuntimeError:
                pass

    async def close_room(self, meeting_code: str, code: int = 1000) -> None:
        room = list(self.rooms.pop(meeting_code, {}).values())
        for websocket in room:
            try:
                await websocket.close(code=code)
            except RuntimeError:
                pass


manager = ConnectionManager()


def get_socket_identity(
    database: Session,
    meeting_code: str,
    participant_id: int,
    token: str,
) -> tuple[Meeting | None, Participant | None]:
    """Validate meeting and participant credentials before accepting a socket."""
    meeting = database.scalar(
        select(Meeting).where(Meeting.meeting_code == meeting_code)
    )
    if not meeting or meeting.status in {"ended", "cancelled"}:
        return meeting, None

    participant = database.scalar(
        select(Participant).where(
            Participant.id == participant_id,
            Participant.meeting_id == meeting.id,
            Participant.participant_token == token,
        )
    )
    # A page refresh closes the old socket before the browser reconnects.
    # Re-activate the same authenticated participant instead of forcing a new join.
    if participant and participant.left_at is not None:
        participant.left_at = None
        participant.joined_at = utc_now()
        database.commit()
    return meeting, participant


@router.websocket("/ws/meetings/{meeting_code}/{participant_id}")
async def meeting_socket(
    websocket: WebSocket,
    meeting_code: str,
    participant_id: int,
) -> None:
    """Exchange SDP, ICE, media state, chat, and host-control messages."""
    token = websocket.query_params.get("token", "")
    database = SessionLocal()
    meeting: Meeting | None = None
    participant: Participant | None = None
    connected = False

    try:
        meeting, participant = get_socket_identity(
            database,
            meeting_code,
            participant_id,
            token,
        )
        if not meeting or not participant:
            await websocket.close(code=1008, reason="Invalid meeting or participant session")
            return

        existing_ids = manager.participant_ids(meeting_code)
        await manager.connect(meeting_code, participant_id, websocket)
        connected = True

        existing_participants = []
        if existing_ids:
            rows = database.scalars(
                select(Participant).where(Participant.id.in_(existing_ids))
            ).all()
            existing_participants = [
                {
                    "id": row.id,
                    "displayName": row.display_name,
                    "isHost": row.is_host,
                    "micEnabled": row.mic_enabled,
                    "cameraEnabled": row.camera_enabled,
                }
                for row in rows
            ]

        await websocket.send_json(
            {
                "type": "existing-participants",
                "participants": existing_participants,
            }
        )
        await manager.broadcast(
            meeting_code,
            {
                "type": "participant-joined",
                "participant": {
                    "id": participant.id,
                    "displayName": participant.display_name,
                    "isHost": participant.is_host,
                    "micEnabled": participant.mic_enabled,
                    "cameraEnabled": participant.camera_enabled,
                },
            },
            exclude={participant_id},
        )

        while True:
            message = await websocket.receive_json()
            message_type = message.get("type")

            if message_type in {"offer", "answer", "ice-candidate"}:
                target_id = int(message.get("targetId", 0))
                if target_id <= 0:
                    continue
                delivered = await manager.send_to(
                    meeting_code,
                    target_id,
                    {
                        **message,
                        "senderId": participant_id,
                        "senderName": participant.display_name,
                    },
                )
                if not delivered:
                    await websocket.send_json(
                        {
                            "type": "signal-error",
                            "message": "The target participant is no longer connected.",
                            "targetId": target_id,
                        }
                    )

            elif message_type == "media-state":
                participant.mic_enabled = bool(message.get("micEnabled", True))
                participant.camera_enabled = bool(message.get("cameraEnabled", True))
                database.commit()
                await manager.broadcast(
                    meeting_code,
                    {
                        "type": "media-state",
                        "participantId": participant_id,
                        "micEnabled": participant.mic_enabled,
                        "cameraEnabled": participant.camera_enabled,
                    },
                    exclude={participant_id},
                )

            elif message_type == "chat-message":
                text = str(message.get("text", "")).strip()[:1000]
                if text:
                    await manager.broadcast(
                        meeting_code,
                        {
                            "type": "chat-message",
                            "senderId": participant_id,
                            "senderName": participant.display_name,
                            "text": text,
                            "sentAt": utc_now().isoformat() + "Z",
                        },
                    )

            elif message_type == "mute-all" and participant.is_host:
                await manager.broadcast(
                    meeting_code,
                    {"type": "mute-all", "requestedBy": participant_id},
                    exclude={participant_id},
                )

            elif message_type == "remove-participant" and participant.is_host:
                target_id = int(message.get("targetId", 0))
                target = database.scalar(
                    select(Participant).where(
                        Participant.id == target_id,
                        Participant.meeting_id == meeting.id,
                        Participant.left_at.is_(None),
                    )
                )
                if target and not target.is_host:
                    target.left_at = utc_now()
                    database.commit()
                    await manager.send_to(
                        meeting_code,
                        target_id,
                        {
                            "type": "removed",
                            "message": "You were removed from the meeting by the host.",
                        },
                    )
                    await manager.close_participant(meeting_code, target_id, code=1008)
                    await manager.broadcast(
                        meeting_code,
                        {"type": "participant-left", "participantId": target_id},
                    )

            elif message_type == "end-meeting" and participant.is_host:
                meeting.status = "ended"
                meeting.ended_at = utc_now()
                database.query(Participant).filter(
                    Participant.meeting_id == meeting.id,
                    Participant.left_at.is_(None),
                ).update({Participant.left_at: utc_now()}, synchronize_session=False)
                database.commit()
                await manager.broadcast(
                    meeting_code,
                    {
                        "type": "meeting-ended",
                        "message": "The host ended the meeting.",
                    },
                )
                await manager.close_room(meeting_code)
                connected = False
                break

    except WebSocketDisconnect:
        pass
    except Exception:
        logger.exception("Unexpected meeting WebSocket error")
    finally:
        if connected and manager.disconnect(meeting_code, participant_id):
            if participant and participant.left_at is None:
                participant.left_at = utc_now()
                database.commit()
            await manager.broadcast(
                meeting_code,
                {"type": "participant-left", "participantId": participant_id},
            )
        database.close()
