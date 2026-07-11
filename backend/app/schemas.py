"""Pydantic request and response schemas."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator


class InstantMeetingCreate(BaseModel):
    """Payload for creating and immediately hosting a meeting."""

    host_name: str = Field(default="Abhishek Mittal", min_length=2, max_length=80)

    @field_validator("host_name")
    @classmethod
    def clean_host_name(cls, value: str) -> str:
        return value.strip()


class ScheduledMeetingCreate(BaseModel):
    """Payload for scheduling a future meeting."""

    title: str = Field(min_length=3, max_length=150)
    description: str | None = Field(default=None, max_length=2000)
    scheduled_at: datetime
    duration_minutes: int = Field(default=30, ge=15, le=480)

    @field_validator("title")
    @classmethod
    def clean_title(cls, value: str) -> str:
        return value.strip()

    @field_validator("description")
    @classmethod
    def clean_description(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None


class ParticipantJoin(BaseModel):
    """Payload for joining an existing meeting."""

    display_name: str = Field(min_length=2, max_length=80)
    host_token: str | None = None

    @field_validator("display_name")
    @classmethod
    def clean_display_name(cls, value: str) -> str:
        return value.strip()


class ParticipantLeave(BaseModel):
    """Payload used to mark a participant as having left."""

    participant_id: int
    participant_token: str


class MediaStateUpdate(BaseModel):
    """Current microphone and camera state."""

    mic_enabled: bool
    camera_enabled: bool


class MeetingResponse(BaseModel):
    """Public meeting data returned to the frontend."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    meeting_code: str
    title: str
    description: str | None
    scheduled_at: datetime
    duration_minutes: int
    status: str
    started_at: datetime | None
    ended_at: datetime | None
    created_at: datetime
    invite_link: str
    participant_count: int = 0
    is_joinable: bool


class MeetingCreateResponse(MeetingResponse):
    """Creation response containing host information needed by the browser."""

    host_token: str
    participant_id: int | None = None
    participant_token: str | None = None
    is_host: bool = True


class ParticipantResponse(BaseModel):
    """Participant identity returned after a successful join."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    meeting_code: str
    display_name: str
    participant_token: str
    is_host: bool
    mic_enabled: bool
    camera_enabled: bool


class ParticipantListItem(BaseModel):
    """Safe participant details shown inside the participant panel."""

    id: int
    display_name: str
    is_host: bool
    mic_enabled: bool
    camera_enabled: bool
    joined_at: datetime


class EndMeetingRequest(BaseModel):
    """Host credentials used by the REST end-meeting fallback."""

    participant_id: int
    participant_token: str
