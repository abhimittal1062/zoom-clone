# Interview preparation - VideoMeet Zoom Clone

## 60-second project explanation

I built a Zoom-inspired full-stack video conferencing platform using Next.js and TypeScript on the frontend, FastAPI and SQLAlchemy on the backend, and SQLite for persistence. The REST API handles instant meeting creation, scheduling, validation, participant joins, upcoming meetings, recent meetings, and meeting lifecycle changes. WebSockets are used only for real-time signaling and room events. Browser audio and video use WebRTC peer-to-peer connections, so normal media does not pass through FastAPI. I separated meeting and participant entities, added unique meeting codes and private session tokens, seeded sample data idempotently, and implemented responsive UI, device preview, chat, participant state synchronization, host mute-all, participant removal, and end-for-everyone controls.

## Code map

### `backend/app/models.py`

Defines `User`, `Meeting`, and `Participant`. Relationships and indexes live here.

### `backend/app/schemas.py`

Validates all request payloads, including title length, name length, date/time, and duration.

### `backend/app/services/meeting_service.py`

Contains business logic so routers remain thin. It generates meeting codes, creates the default user, creates/schedules/joins meetings, verifies participant credentials, and serializes responses.

### `backend/app/routers/meetings.py`

Contains REST routes only. It delegates business decisions to the service layer.

### `backend/app/routers/websocket.py`

Maintains connected participants by meeting code and routes signaling messages. It also validates host-only commands.

### `frontend/hooks/useMeetingRoom.ts`

Owns local media, WebSocket connection, peer connections, offer/answer handling, ICE queues, remote streams, state synchronization, chat, and cleanup.

### `frontend/app/meeting/[meetingId]/page.tsx`

Only handles meeting-room presentation and user actions. Real-time connection details stay in the hook.

## Important design decisions

### Why FastAPI?

FastAPI provides Pydantic validation, automatic Swagger documentation, dependency-based database sessions, async WebSockets, and clear Python typing.

### Why SQLite?

SQLite was explicitly required and is enough for assignment-scale traffic. SQLAlchemy keeps the data layer portable, so PostgreSQL can replace SQLite later.

### Why separate meetings and participants?

One meeting has multiple participants. A separate participant table avoids repeated meeting data, preserves join/leave history, and supports host and media-state fields.

### Why a unique database constraint after checking availability?

The availability check provides a friendly flow, while the unique constraint is the final protection against concurrent duplicate creation.

### Why WebSocket plus WebRTC?

WebRTC needs signaling to exchange SDP offers, answers, and ICE candidates. WebSocket provides the signaling channel. Once negotiated, media travels directly between browser peers.

### Does video pass through FastAPI?

No. FastAPI handles meeting data and signaling messages. WebRTC carries audio/video between browser peers.

### What architecture is used for group calls?

A mesh topology. Every browser creates one peer connection per remote participant. This is simple and appropriate for a small assignment demo.

### Why is mesh not suitable for large rooms?

Each participant uploads one media stream per remote peer. Upload bandwidth and CPU usage grow rapidly. A production system should use an SFU.

### How is a host identified?

Each meeting has a private UUID host token. A scheduled meeting stores it in the host browser. During join, the backend compares it using constant-time comparison and marks that participant as host.

### How are participant sessions protected?

Each join creates a random participant token. WebSocket and sensitive lifecycle operations verify meeting ID, participant ID, and token.

### How is page refresh handled?

The browser keeps the participant session in `sessionStorage`. A socket disconnect marks the participant as left. A reconnect with the same valid token reactivates that participant record, while explicit leave clears the browser session.

### How are timestamps handled?

The browser sends ISO UTC. The backend normalizes timestamps for SQLite comparison, then adds UTC information when returning JSON. The frontend renders in local time.

### How is cleanup handled?

On leave/unmount, the code stops all media tracks, closes all `RTCPeerConnection` instances, clears ICE queues, closes the WebSocket, and marks the participant as left.

### What happens if camera permission is denied?

The media request falls back from audio+video to audio-only, then video-only, then an empty stream. The user can still enter with a clear device warning.

### What happens when ICE arrives before SDP?

ICE candidates are queued per participant until the peer has a remote description, then flushed in order.

### How would you scale the backend?

Use PostgreSQL for persistence, Redis pub/sub for distributed WebSockets, sticky sessions or a gateway, an SFU for media, TURN servers for NAT traversal, and container orchestration.

### How would you add authentication?

Add user registration/login, password hashing, access and refresh tokens, protected meeting ownership, server-side host authorization, and invitation permissions.

## Expected demo order

1. Open dashboard and show seeded upcoming/recent meetings.
2. Schedule a new meeting and copy its invite.
3. Start the scheduled meeting as host.
4. Show device preview and join.
5. Open the invite in incognito and join with another name.
6. Demonstrate two video tiles.
7. Toggle microphone and camera.
8. Open participants and chat panels.
9. Use host mute-all or remove participant.
10. End for everyone.
11. Return to dashboard and show the meeting in Recent Meetings.

## Honest limitations answer

The project uses mesh WebRTC and in-memory WebSocket presence because that keeps the assignment self-contained and demonstrates the protocols clearly. It is correct for small rooms but not a replacement for Zoom's global media infrastructure. Production would require TURN, an SFU, distributed room state, stronger authentication, monitoring, and capacity controls.
