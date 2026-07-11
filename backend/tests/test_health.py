"""Basic smoke tests for the FastAPI application."""

from fastapi.testclient import TestClient

from app.main import app


def test_health_check() -> None:
    with TestClient(app) as client:
        response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_upcoming_meetings_are_seeded() -> None:
    with TestClient(app) as client:
        response = client.get("/api/meetings/upcoming")
    assert response.status_code == 200
    assert isinstance(response.json(), list)
