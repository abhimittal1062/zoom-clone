"""End-to-end API and WebSocket smoke tests for the core assignment flow."""

from fastapi.testclient import TestClient

from app.main import app


def test_instant_join_websocket_and_end_flow() -> None:
    with TestClient(app) as client:
        create_response = client.post(
            "/api/meetings/instant",
            json={"host_name": "Abhishek Mittal"},
        )
        assert create_response.status_code == 201
        created = create_response.json()
        meeting_code = created["meeting_code"]
        host_id = created["participant_id"]
        host_token = created["participant_token"]

        validation_response = client.get(f"/api/meetings/{meeting_code}")
        assert validation_response.status_code == 200
        assert validation_response.json()["status"] == "active"

        join_response = client.post(
            f"/api/meetings/{meeting_code}/join",
            json={"display_name": "Second Participant"},
        )
        assert join_response.status_code == 200
        joined = join_response.json()

        with client.websocket_connect(
            f"/ws/meetings/{meeting_code}/{host_id}?token={host_token}"
        ) as host_socket:
            host_existing = host_socket.receive_json()
            assert host_existing["type"] == "existing-participants"

            with client.websocket_connect(
                f"/ws/meetings/{meeting_code}/{joined['id']}?token={joined['participant_token']}"
            ) as participant_socket:
                participant_existing = participant_socket.receive_json()
                assert participant_existing["type"] == "existing-participants"
                assert participant_existing["participants"][0]["id"] == host_id

                host_join_notice = host_socket.receive_json()
                assert host_join_notice["type"] == "participant-joined"
                assert host_join_notice["participant"]["id"] == joined["id"]

                host_socket.send_json({"type": "end-meeting"})
                ended_for_host = host_socket.receive_json()
                ended_for_participant = participant_socket.receive_json()
                assert ended_for_host["type"] == "meeting-ended"
                assert ended_for_participant["type"] == "meeting-ended"

        ended_response = client.get(f"/api/meetings/{meeting_code}")
        assert ended_response.status_code == 200
        assert ended_response.json()["status"] == "ended"


def test_invalid_meeting_returns_not_found() -> None:
    with TestClient(app) as client:
        response = client.get("/api/meetings/9999999999")
    assert response.status_code == 404
    assert response.json()["detail"] == "Meeting not found."
