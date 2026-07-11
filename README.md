# VideoMeet - Zoom Clone

A full-stack video conferencing application built for the **SDE Fullstack Assignment**. It reproduces the main Zoom-style workflows: dashboard, instant meeting creation, meeting validation and joining, meeting scheduling, upcoming/recent meetings, device preview, real-time WebRTC video rooms, participant management, chat, and host controls.

## Submission identity

- **Full name:** Abhishek Mittal
- **College:** Thapar Institute of Engineering and Technology
- **Contact:** 9041980638
- **Email:** mittalabhishek7.2004@gmail.com

## Feature checklist

### Required features

- Zoom-inspired responsive dashboard
- New Meeting, Join Meeting, and Schedule Meeting actions
- Unique readable 10-digit meeting IDs
- Shareable invitation links
- Meeting existence and state validation
- Display name before joining
- Date, time, description, and duration scheduling
- SQLite persistence and normalized schema
- Upcoming meetings and recent meetings
- Idempotent sample data seed
- Device preview before joining
- WebRTC audio/video for small rooms
- WebSocket signaling
- Clean error, loading, and empty states
- Setup and deployment documentation

### Bonus features

- Mobile, tablet, and desktop layouts
- Host/private token for scheduled meetings
- In-meeting participant panel
- Host mute-all control
- Host remove-participant control
- Host end-for-everyone control
- In-meeting text chat
- Camera/microphone state synchronization
- Refresh/reconnect support for the same participant session
- Dockerfiles and Docker Compose
- Automated API and WebSocket tests

## Technology stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 15, React 19, TypeScript, CSS, Lucide icons |
| Backend | Python, FastAPI, Pydantic, SQLAlchemy |
| Database | SQLite |
| Real-time signaling | Native WebSockets |
| Audio/video | Browser WebRTC mesh connections |
| Frontend deployment | Vercel recommended |
| Backend deployment | Render or Railway recommended |

## Architecture

```text
Next.js browser client
        |
        | REST: meeting creation, scheduling, validation, join/leave
        v
FastAPI backend --------------------> SQLite database
        ^
        |
        | WebSocket: SDP offers/answers, ICE, state, chat, host controls
        |
Browser A <--------- WebRTC peer media ---------> Browser B
```

The backend does **not** relay normal audio/video. FastAPI handles persistence and signaling. After negotiation, media travels through peer-to-peer WebRTC connections.

## Database design

```mermaid
erDiagram
    USER ||--o{ MEETING : hosts
    MEETING ||--o{ PARTICIPANT : contains

    USER {
        int id PK
        string full_name
        string email UK
        string avatar_url
        datetime created_at
        datetime updated_at
    }

    MEETING {
        int id PK
        string meeting_code UK
        string invite_token UK
        string host_token UK
        string title
        text description
        int host_id FK
        datetime scheduled_at
        int duration_minutes
        string status
        datetime started_at
        datetime ended_at
        datetime created_at
        datetime updated_at
    }

    PARTICIPANT {
        int id PK
        int meeting_id FK
        string display_name
        string participant_token UK
        boolean is_host
        boolean mic_enabled
        boolean camera_enabled
        datetime joined_at
        datetime left_at
        datetime created_at
    }
```

### Why this schema?

Meeting metadata and participant joins are separate because one meeting has many participants. This avoids duplicating meeting details and preserves join/leave history. Unique constraints protect meeting codes and session tokens. Composite indexes support upcoming-meeting and active-participant queries.

## Project structure

```text
zoom-clone-complete/
├── frontend/
│   ├── app/                       # Next.js routes
│   ├── components/                # Reusable UI components
│   ├── hooks/useMeetingRoom.ts    # WebRTC and WebSocket logic
│   ├── lib/                       # API, session, and utility helpers
│   └── types/                     # Shared TypeScript interfaces
├── backend/
│   ├── app/
│   │   ├── routers/               # REST and WebSocket routes
│   │   ├── services/              # Meeting business logic
│   │   ├── models.py              # SQLAlchemy schema
│   │   ├── schemas.py             # Pydantic validation
│   │   ├── seed.py                # Idempotent sample data
│   │   └── main.py                # FastAPI entrypoint
│   └── tests/                     # API/WebSocket smoke tests
├── SETUP_HINDI.md                 # Step-by-step Hindi setup
├── INTERVIEW_PREP.md              # Explanation and interview answers
├── TESTING_CHECKLIST.md           # Manual verification plan
└── SUBMISSION_FORM.txt            # Form-ready response
```

## Local setup

### Prerequisites

- Node.js 20+
- npm 10+
- Python 3.11+
- Git
- Chrome or Edge

### 1. Start the backend

```bash
cd backend
python -m venv .venv
```

Activate the virtual environment.

Windows PowerShell:

```powershell
.venv\Scripts\Activate.ps1
```

macOS/Linux:

```bash
source .venv/bin/activate
```

Install and run:

```bash
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload
```

Open:

- API: `http://localhost:8000`
- Swagger: `http://localhost:8000/docs`
- Health: `http://localhost:8000/health`

The schema and sample data are created automatically on first startup.

### 2. Start the frontend

In another terminal:

```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`.

Windows users can copy `.env.example` manually and rename it `.env.local`.

### 3. Environment variables

Frontend `.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_WS_URL=ws://localhost:8000
```

Backend `.env`:

```env
FRONTEND_URL=http://localhost:3000
DATABASE_URL=sqlite:///./zoom_clone.db
```

Multiple production frontend origins can be comma-separated in `FRONTEND_URL`.

## API reference

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/health` | Deployment health check |
| POST | `/api/meetings/instant` | Create active meeting and host session |
| POST | `/api/meetings/schedule` | Create future meeting |
| GET | `/api/meetings/upcoming` | List scheduled meetings |
| GET | `/api/meetings/recent` | List ended meetings |
| GET | `/api/meetings/{code}` | Validate and inspect meeting |
| POST | `/api/meetings/{code}/join` | Create participant session |
| GET | `/api/meetings/{code}/participants` | List active participants |
| PATCH | `/api/meetings/{code}/participants/{id}/media` | Persist media state fallback |
| POST | `/api/meetings/{code}/leave` | Mark participant as left |
| PATCH | `/api/meetings/{code}/end` | Host-only REST end fallback |
| WS | `/ws/meetings/{code}/{participantId}?token=...` | WebRTC signaling and real-time room events |

## WebRTC flow

1. User joins through REST and receives a participant ID and private token.
2. Meeting room requests camera and microphone access with fallbacks.
3. Browser opens an authenticated room WebSocket.
4. Server returns already connected participants.
5. New participant creates an `RTCPeerConnection` for every existing participant.
6. SDP offer and answer messages pass through the WebSocket.
7. ICE candidates pass through the WebSocket.
8. Browser peers establish direct media connections.
9. Media-state, chat, leave, remove, mute-all, and end events remain on the WebSocket.
10. Every media track, peer connection, and socket is closed during cleanup.

## Run tests

```bash
cd backend
pytest -q
```

The suite covers:

- health endpoint
- automatic sample data
- instant meeting creation
- meeting validation
- participant join
- two WebSocket clients in one room
- participant-joined event
- host end-for-everyone event
- ended status persistence
- invalid meeting rejection

## Docker Compose

From the repository root:

```bash
docker compose up --build
```

Then open:

- Frontend: `http://localhost:3000`
- Backend: `http://localhost:8000`

## Deployment

### Frontend on Vercel

1. Push this project to a public GitHub repository.
2. Import the repository in Vercel.
3. Set **Root Directory** to `frontend`.
4. Add:

```env
NEXT_PUBLIC_API_URL=https://YOUR_BACKEND_DOMAIN
NEXT_PUBLIC_WS_URL=wss://YOUR_BACKEND_DOMAIN
```

5. Deploy.

### Backend on Render

1. Create a new Web Service from the same GitHub repository.
2. Set **Root Directory** to `backend`.
3. Use the included Dockerfile, or use:
   - Build command: `pip install -r requirements.txt`
   - Start command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
4. Set:

```env
FRONTEND_URL=https://YOUR_VERCEL_DOMAIN
DATABASE_URL=sqlite:////var/data/zoom_clone.db
```

5. Add a persistent disk mounted at `/var/data`.
6. Deploy the backend.
7. Update Vercel with the final backend URL and redeploy.

Production camera/microphone access requires HTTPS. Production WebSockets must use `wss://`.

## Assumptions

- A default user is logged in because authentication was optional in the assignment.
- The default user is Abhishek Mittal.
- The browser stores the host token locally for meetings scheduled on that browser.
- The WebRTC mesh design targets small assignment/demo rooms.
- Sample upcoming and recent meetings are seeded only when the database has no meetings.
- Meeting timestamps are stored as UTC and rendered in the browser's local timezone.

## Known limitations

- Mesh WebRTC increases upload bandwidth with every participant and is not suitable for large rooms.
- A public STUN server is included, but reliable production connectivity requires a TURN server.
- In-memory WebSocket room state does not span multiple backend instances.
- Full authentication and server-side user sessions are intentionally out of scope.
- Screen-share track replacement is shown as a future improvement rather than part of the required feature set.

## Production evolution

For a real large-scale product:

- PostgreSQL instead of SQLite
- Redis for distributed presence and pub/sub
- SFU such as LiveKit, mediasoup, Janus, or Jitsi
- TURN infrastructure
- Auth with refresh tokens and role-based permissions
- Background jobs for reminders
- Recording and cloud storage
- Observability, rate limiting, audit logs, and automated browser tests

## Submission

Replace the two placeholders in `SUBMISSION_FORM.txt` after deployment:

- public GitHub repository URL
- deployed frontend URL

Then paste the completed response into the assignment form.
