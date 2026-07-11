"""Business logic shared by REST and WebSocket meeting workflows."""

from __future__ import annotations

import secrets
import uuid
from datetime import UTC, datetime

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.config import settings
from app.models import Meeting, Participant, User, utc_now
from app.schemas import ScheduledMeetingCreate

DEFAULT_USER_EMAIL = "mittalabhishek7.2004@gmail.com"
DEFAULT_USER_NAME = "Abhishek Mittal"




def expose_utc(value: datetime | None) -> datetime | None:
    """Attach UTC timezone information to naive SQLite values for API JSON."""
    if value is None or value.tzinfo is not None:
        return value
    return value.replace(tzinfo=UTC)

def normalize_to_utc_naive(value: datetime) -> datetime:
    """Convert aware input to naive UTC for consistent SQLite storage."""
    if value.tzinfo is None:
        return value
    return value.astimezone(UTC).replace(tzinfo=None)


def get_or_create_default_user(database: Session) -> User:
    """Return the assignment's assumed logged-in user."""
    user = database.scalar(select(User).where(User.email == DEFAULT_USER_EMAIL))
    if user:
        return user

    user = User(full_name=DEFAULT_USER_NAME, email=DEFAULT_USER_EMAIL)
    database.add(user)
    database.commit()
    database.refresh(user)
    return user


def generate_meeting_code(database: Session) -> str:
    """Generate a readable ten-digit code and verify database uniqueness."""
    for _ in range(20):
        first_digit = str(secrets.randbelow(9) + 1)
        remaining_digits = "".join(str(secrets.randbelow(10)) for _ in range(9))
        code = first_digit + remaining_digits
        exists = database.scalar(select(Meeting.id).where(Meeting.meeting_code == code))
        if not exists:
            return code

    raise HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail="Unable to generate a unique meeting ID. Please try again.",
    )


def build_invite_link(meeting_code: str) -> str:
    """Create a shareable frontend join link."""
    return f"{settings.frontend_url}/join?meetingId={meeting_code}"


def active_participant_count(database: Session, meeting_id: int) -> int:
    """Count participants who have not left the room."""
    count = database.scalar(
        select(func.count(Participant.id)).where(
            Participant.meeting_id == meeting_id,
            Participant.left_at.is_(None),
        )
    )
    return int(count or 0)


def total_participant_count(database: Session, meeting_id: int) -> int:
    """Count all recorded joins for a meeting."""
    count = database.scalar(
        select(func.count(Participant.id)).where(Participant.meeting_id == meeting_id)
    )
    return int(count or 0)


def meeting_to_dict(
    database: Session,
    meeting: Meeting,
    *,
    include_host_token: bool = False,
    participant: Participant | None = None,
) -> dict:
    """Serialize a meeting with computed invite and participant information."""
    participant_count = (
        active_participant_count(database, meeting.id)
        if meeting.status == "active"
        else total_participant_count(database, meeting.id)
    )

    payload: dict = {
        "id": meeting.id,
        "meeting_code": meeting.meeting_code,
        "title": meeting.title,
        "description": meeting.description,
        "scheduled_at": expose_utc(meeting.scheduled_at),
        "duration_minutes": meeting.duration_minutes,
        "status": meeting.status,
        "started_at": expose_utc(meeting.started_at),
        "ended_at": expose_utc(meeting.ended_at),
        "created_at": expose_utc(meeting.created_at),
        "invite_link": build_invite_link(meeting.meeting_code),
        "participant_count": participant_count,
        "is_joinable": meeting.status not in {"ended", "cancelled"},
    }

    if include_host_token:
        payload.update(
            {
                "host_token": meeting.host_token,
                "participant_id": participant.id if participant else None,
                "participant_token": participant.participant_token if participant else None,
                "is_host": True,
            }
        )

    return payload


def create_instant_meeting(database: Session, host_name: str) -> tuple[Meeting, Participant]:
    """Create an active meeting and its host participant in one transaction."""
    host_user = get_or_create_default_user(database)
    now = utc_now()
    meeting = Meeting(
        meeting_code=generate_meeting_code(database),
        invite_token=str(uuid.uuid4()),
        host_token=str(uuid.uuid4()),
        title=f"{host_name}'s Meeting",
        description="Instant video meeting",
        host_id=host_user.id,
        scheduled_at=now,
        duration_minutes=60,
        status="active",
        started_at=now,
    )
    database.add(meeting)
    database.flush()

    participant = Participant(
        meeting_id=meeting.id,
        display_name=host_name,
        participant_token=str(uuid.uuid4()),
        is_host=True,
    )
    database.add(participant)
    database.commit()
    database.refresh(meeting)
    database.refresh(participant)
    return meeting, participant


def schedule_meeting(database: Session, payload: ScheduledMeetingCreate) -> Meeting:
    """Store a scheduled meeting owned by the default assignment user."""
    host_user = get_or_create_default_user(database)
    scheduled_at = normalize_to_utc_naive(payload.scheduled_at)

    if scheduled_at <= utc_now():
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Scheduled date and time must be in the future.",
        )

    meeting = Meeting(
        meeting_code=generate_meeting_code(database),
        invite_token=str(uuid.uuid4()),
        host_token=str(uuid.uuid4()),
        title=payload.title,
        description=payload.description,
        host_id=host_user.id,
        scheduled_at=scheduled_at,
        duration_minutes=payload.duration_minutes,
        status="scheduled",
    )
    database.add(meeting)
    database.commit()
    database.refresh(meeting)
    return meeting


def get_meeting_or_404(database: Session, meeting_code: str) -> Meeting:
    """Resolve a meeting by code or return a clear API error."""
    normalized_code = "".join(character for character in meeting_code if character.isdigit())
    meeting = database.scalar(
        select(Meeting).where(Meeting.meeting_code == normalized_code)
    )
    if not meeting:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Meeting not found.",
        )
    return meeting


def join_meeting(
    database: Session,
    meeting: Meeting,
    display_name: str,
    host_token: str | None,
) -> Participant:
    """Validate meeting state and create one participant join record."""
    if meeting.status in {"ended", "cancelled"}:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This meeting has already ended.",
        )

    is_host = bool(host_token and secrets.compare_digest(host_token, meeting.host_token))
    participant = Participant(
        meeting_id=meeting.id,
        display_name=display_name,
        participant_token=str(uuid.uuid4()),
        is_host=is_host,
    )
    database.add(participant)

    if meeting.status == "scheduled":
        meeting.status = "active"
        meeting.started_at = utc_now()

    database.commit()
    database.refresh(participant)
    return participant


def verify_participant(
    database: Session,
    meeting: Meeting,
    participant_id: int,
    participant_token: str,
) -> Participant:
    """Verify that a participant belongs to the meeting and owns the token."""
    participant = database.scalar(
        select(Participant).where(
            Participant.id == participant_id,
            Participant.meeting_id == meeting.id,
        )
    )
    if not participant or not secrets.compare_digest(
        participant.participant_token,
        participant_token,
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Invalid participant credentials.",
        )
    return participant


def end_meeting(database: Session, meeting: Meeting, participant: Participant) -> Meeting:
    """End a meeting after confirming the caller is the host."""
    if not participant.is_host:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the host can end the meeting.",
        )

    meeting.status = "ended"
    meeting.ended_at = utc_now()
    database.query(Participant).filter(
        Participant.meeting_id == meeting.id,
        Participant.left_at.is_(None),
    ).update({Participant.left_at: utc_now()}, synchronize_session=False)
    database.commit()
    database.refresh(meeting)
    return meeting
