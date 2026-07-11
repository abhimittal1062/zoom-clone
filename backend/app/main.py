"""FastAPI application entrypoint."""

from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.database import Base, SessionLocal, engine
from app.routers.meetings import router as meetings_router
from app.routers.websocket import router as websocket_router
from app.seed import seed_database


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Create schema and idempotent sample data when the app starts."""
    Base.metadata.create_all(bind=engine)
    database = SessionLocal()
    try:
        seed_database(database)
    finally:
        database.close()
    yield


app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    description="Meeting management API and WebRTC signaling for the Zoom Clone assignment.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(meetings_router)
app.include_router(websocket_router)


@app.get("/health", tags=["system"])
def health_check() -> dict[str, str]:
    """Deployment health check."""
    return {"status": "ok", "service": settings.app_name}


@app.get("/", tags=["system"])
def root() -> dict[str, str]:
    """Provide useful links when the API root is opened."""
    return {
        "message": "VideoMeet API is running.",
        "documentation": "/docs",
        "health": "/health",
    }
