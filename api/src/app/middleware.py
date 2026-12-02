"""Ogranicz rozmiar żądania przed parsowaniem i otwarciem transakcji SQLite."""

from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Receive, Scope, Send

MAX_REQUEST_BYTES = 9 * 1024 * 1024


class RequestBodyLimitMiddleware:
    def __init__(self, app: ASGIApp, max_bytes: int = MAX_REQUEST_BYTES):
        self.app = app
        self.max_bytes = max_bytes

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http" or scope["method"] not in {"POST", "PATCH", "PUT", "DELETE"}:
            await self.app(scope, receive, send)
            return
        headers = dict(scope.get("headers", []))
        length = headers.get(b"content-length")
        if length is not None:
            try:
                size = int(length)
                if size < 0:
                    raise ValueError
            except ValueError:
                await self._error(scope, receive, send, 400, "Niepoprawny rozmiar żądania.")
                return
            if size > self.max_bytes:
                await self._error(scope, receive, send, 413, "Żądanie przekracza limit 9 MB.")
                return
        content = bytearray()
        while True:
            message = await receive()
            if message["type"] == "http.disconnect":
                return
            chunk = message.get("body", b"")
            if len(content) + len(chunk) > self.max_bytes:
                await self._error(scope, receive, send, 413, "Żądanie przekracza limit 9 MB.")
                return
            content.extend(chunk)
            if not message.get("more_body", False):
                break
        replayed = False

        async def replay():
            nonlocal replayed
            if not replayed:
                replayed = True
                return {"type": "http.request", "body": bytes(content), "more_body": False}
            return await receive()

        await self.app(scope, replay, send)

    @staticmethod
    async def _error(scope, receive, send, code, message):
        response = JSONResponse(status_code=code, content={"error": {
            "code": "request_too_large" if code == 413 else "validation_error", "message": message,
        }})
        await response(scope, receive, send)
