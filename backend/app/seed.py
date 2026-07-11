"""Idempotent sample data required by the assignment."""

from __future__ import annotations

import uuid
from datetime import timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Meeting, Participant, utc_now
from app.services.meeting_service import generate_meeting_code, get_or_create_default_user


def seed_database(database: Session) -> None:
    """Create sample upcoming and recent meetings only when no meetings exist."""
    meeting_count = database.scalar(select(func.count(Meeting.id))) or 0
    if meeting_count > 0:
        get_or_create_default_user(database)
        return

    user = get_or_create_default_user(database)
    now = utc_now()

    sample_meetings = [
        {
            "title": "Weekly Engineering Sync",
            "description": "Discuss sprint progress, risks, and next actions.",
            "scheduled_at": now + timedelta(days=1, hours=2),
            "duration_minutes": 45,
            "status": "scheduled",
        },
        {
            "title": "Product Design Review",
            "description": "Review the final Zoom clone user experience.",
            "scheduled_at": now + timedelta(days=3, hours=1),
            "duration_minutes": 60,
            "status": "scheduled",
        },
        {
            "title": "Assignment Planning",
            "description": "Initial architecture and task breakdown.",
            "scheduled_at": now - timedelta(days=2, hours=1),
            "duration_minutes": 30,
            "status": "ended",
            "started_at": now - timedelta(days=2, hours=1),
            "ended_at": now - timedelta(days=2, minutes=30),
        },
        {
            "title": "Sprint Retrospective",
            "description": "Review what went well and what can improve.",
            "scheduled_at": now - timedelta(days=5),
            "duration_minutes": 45,
            "status": "ended",
            "started_at": now - timedelta(days=5),
            "ended_at": now - timedelta(days=5) + timedelta(minutes=45),
        },
    ]

    for index, data in enumerate(sample_meetings):
        meeting = Meeting(
            meeting_code=generate_meeting_code(database),
            invite_token=str(uuid.uuid4()),
            host_token=str(uuid.uuid4()),
            host_id=user.id,
            **data,
        )
        database.add(meeting)
        database.flush()

        if data["status"] == "ended":
            database.add_all(
                [
                    Participant(
                        meeting_id=meeting.id,
                        display_name="Abhishek Mittal",
                        participant_token=str(uuid.uuid4()),
                        is_host=True,
                        joined_at=data["started_at"],
                        left_at=data["ended_at"],
                    ),
                    Participant(
                        meeting_id=meeting.id,
                        display_name=f"Demo Participant {index + 1}",
                        participant_token=str(uuid.uuid4()),
                        is_host=False,
                        joined_at=data["started_at"] + timedelta(minutes=2),
                        left_at=data["ended_at"],
                    ),
                ]
            )

    database.commit()
