"""REST endpoints for meeting creation, scheduling, joining, and history."""

from __future__ import annotations

from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Meeting, Participant, utc_now
from app.schemas import (
    EndMeetingRequest,
    InstantMeetingCreate,
    MediaStateUpdate,
    MeetingCreateResponse,
    MeetingResponse,
    ParticipantJoin,
    ParticipantLeave,
    ParticipantListItem,
    ParticipantResponse,
    ScheduledMeetingCreate,
)
from app.services.meeting_service import (
    create_instant_meeting,
    end_meeting,
    get_meeting_or_404,
    join_meeting,
    meeting_to_dict,
    schedule_meeting,
    verify_participant,
)

router = APIRouter(prefix="/api/meetings", tags=["meetings"])


@router.post(
    "/instant",
    response_model=MeetingCreateResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_instant(
    payload: InstantMeetingCreate,
    database: Session = Depends(get_db),
) -> dict:
    """Create a meeting immediately and return its host session."""
    meeting, participant = create_instant_meeting(database, payload.host_name)
    return meeting_to_dict(
        database,
        meeting,
        include_host_token=True,
        participant=participant,
    )


@router.post(
    "/schedule",
    response_model=MeetingCreateResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_scheduled(
    payload: ScheduledMeetingCreate,
    database: Session = Depends(get_db),
) -> dict:
    """Create a future meeting and return its private host token."""
    meeting = schedule_meeting(database, payload)
    return meeting_to_dict(database, meeting, include_host_token=True)


@router.get("/upcoming", response_model=list[MeetingResponse])
def list_upcoming(database: Session = Depends(get_db)) -> list[dict]:
    """Return scheduled meetings from the current time onward."""
    now = utc_now()
    meetings = database.scalars(
        select(Meeting)
        .where(
            Meeting.status == "scheduled",
            Meeting.scheduled_at >= now - timedelta(minutes=5),
        )
        .order_by(Meeting.scheduled_at.asc())
        .limit(20)
    ).all()
    return [meeting_to_dict(database, meeting) for meeting in meetings]


@router.get("/recent", response_model=list[MeetingResponse])
def list_recent(database: Session = Depends(get_db)) -> list[dict]:
    """Return recently ended meetings in reverse chronological order."""
    meetings = database.scalars(
        select(Meeting)
        .where(Meeting.status == "ended")
        .order_by(Meeting.ended_at.desc(), Meeting.created_at.desc())
        .limit(20)
    ).all()
    return [meeting_to_dict(database, meeting) for meeting in meetings]


@router.get("/{meeting_code}", response_model=MeetingResponse)
def get_meeting(
    meeting_code: str,
    database: Session = Depends(get_db),
) -> dict:
    """Validate a meeting code and return safe public details."""
    meeting = get_meeting_or_404(database, meeting_code)
    return meeting_to_dict(database, meeting)


@router.post("/{meeting_code}/join", response_model=ParticipantResponse)
def join_existing_meeting(
    meeting_code: str,
    payload: ParticipantJoin,
    database: Session = Depends(get_db),
) -> dict:
    """Join a valid meeting and create a participant session token."""
    meeting = get_meeting_or_404(database, meeting_code)
    participant = join_meeting(
        database,
        meeting,
        payload.display_name,
        payload.host_token,
    )
    return {
        "id": participant.id,
        "meeting_code": meeting.meeting_code,
        "display_name": participant.display_name,
        "participant_token": participant.participant_token,
        "is_host": participant.is_host,
        "mic_enabled": participant.mic_enabled,
        "camera_enabled": participant.camera_enabled,
    }


@router.get(
    "/{meeting_code}/participants",
    response_model=list[ParticipantListItem],
)
def list_participants(
    meeting_code: str,
    database: Session = Depends(get_db),
) -> list[Participant]:
    """Return active participants for the meeting panel."""
    meeting = get_meeting_or_404(database, meeting_code)
    return list(
        database.scalars(
            select(Participant)
            .where(
                Participant.meeting_id == meeting.id,
                Participant.left_at.is_(None),
            )
            .order_by(Participant.is_host.desc(), Participant.joined_at.asc())
        ).all()
    )


@router.patch("/{meeting_code}/participants/{participant_id}/media")
def update_media_state(
    meeting_code: str,
    participant_id: int,
    payload: MediaStateUpdate,
    database: Session = Depends(get_db),
) -> dict[str, bool]:
    """REST fallback for persisting camera and microphone state."""
    meeting = get_meeting_or_404(database, meeting_code)
    participant = database.scalar(
        select(Participant).where(
            Participant.id == participant_id,
            Participant.meeting_id == meeting.id,
            Participant.left_at.is_(None),
        )
    )
    if not participant:
        raise HTTPException(status_code=404, detail="Participant not found.")

    participant.mic_enabled = payload.mic_enabled
    participant.camera_enabled = payload.camera_enabled
    database.commit()
    return {
        "mic_enabled": participant.mic_enabled,
        "camera_enabled": participant.camera_enabled,
    }


@router.post("/{meeting_code}/leave")
def leave_meeting(
    meeting_code: str,
    payload: ParticipantLeave,
    database: Session = Depends(get_db),
) -> dict[str, str]:
    """Mark a participant as left; safe to call more than once."""
    meeting = get_meeting_or_404(database, meeting_code)
    participant = verify_participant(
        database,
        meeting,
        payload.participant_id,
        payload.participant_token,
    )
    if participant.left_at is None:
        participant.left_at = utc_now()
        database.commit()
    return {"message": "Participant left the meeting."}


@router.patch("/{meeting_code}/end", response_model=MeetingResponse)
def end_existing_meeting(
    meeting_code: str,
    payload: EndMeetingRequest,
    database: Session = Depends(get_db),
) -> dict:
    """Host-only REST fallback for ending a meeting."""
    meeting = get_meeting_or_404(database, meeting_code)
    participant = verify_participant(
        database,
        meeting,
        payload.participant_id,
        payload.participant_token,
    )
    meeting = end_meeting(database, meeting, participant)
    return meeting_to_dict(database, meeting)
