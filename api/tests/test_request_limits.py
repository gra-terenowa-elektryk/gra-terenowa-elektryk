import asyncio
import logging

from app.log_filters import RedactCredentials
from app.middleware import RequestBodyLimitMiddleware


def test_declared_oversized_body_is_rejected_before_endpoint(client):
    response = client.post("/api/v1/teams/join", headers={"Content-Length": "999999999"}, content=b"{}")
    assert response.status_code == 413
    assert response.json()["error"]["code"] == "request_too_large"


def test_stream_without_content_length_is_bounded():
    sent = []
    called = []

    async def app(*_args):
        called.append(True)

    chunks = iter([
        {"type": "http.request", "body": b"1234", "more_body": True},
        {"type": "http.request", "body": b"5678", "more_body": False},
    ])

    async def receive():
        return next(chunks)

    async def send(message):
        sent.append(message)

    asyncio.run(RequestBodyLimitMiddleware(app, max_bytes=7)(
        {"type": "http", "method": "POST", "headers": []}, receive, send,
    ))
    assert not called
    assert sent[0]["status"] == 413


def test_socket_credentials_are_redacted_from_formatted_logs():
    record = logging.LogRecord("uvicorn.error", logging.INFO, "", 0,
        '%s - "WebSocket %s" [accepted]',
        ("127.0.0.1", "/api/v1/ws/teams?access_token=secret-value&other=1"), None)
    assert RedactCredentials().filter(record)
    assert "secret-value" not in record.getMessage()
    assert "other=1" in record.getMessage()
