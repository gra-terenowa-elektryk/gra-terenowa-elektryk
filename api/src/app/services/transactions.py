"""Atomic REST writes; realtime messages are sent only after a successful commit."""

import logging
from collections.abc import Awaitable, Callable
from contextvars import ContextVar
from functools import wraps
from typing import Any

from fastapi import Request
from fastapi.routing import APIRoute
from tortoise.transactions import in_transaction

logger = logging.getLogger(__name__)
_callbacks: ContextVar[list | None] = ContextVar("after_commit_callbacks", default=None)
_rollbacks: ContextVar[list | None] = ContextVar("rollback_callbacks", default=None)


def on_rollback(callback: Callable[[], None]) -> None:
    callbacks = _rollbacks.get()
    if callbacks is not None:
        callbacks.append(callback)


def after_commit(function: Callable[..., Awaitable[None]]):
    @wraps(function)
    async def deferred(*args: Any, **kwargs: Any) -> None:
        callbacks = _callbacks.get()
        if callbacks is not None:
            callbacks.append((function, args, kwargs))
        else:
            await function(*args, **kwargs)

    return deferred


class AtomicRoute(APIRoute):
    def get_route_handler(self):
        original = super().get_route_handler()

        async def handler(request: Request):
            if request.method not in {"POST", "PATCH", "PUT", "DELETE"}:
                return await original(request)
            callbacks: list = []
            token = _callbacks.set(callbacks)
            rollback_callbacks: list = []
            rollback_token = _rollbacks.set(rollback_callbacks)
            try:
                # Dependencies (including token/team lookup) execute inside the
                # transaction, so SQLite serializes the entire read/modify/write.
                async with in_transaction():
                    response = await original(request)
            except BaseException:
                for callback in reversed(rollback_callbacks):
                    try:
                        callback()
                    except Exception:
                        logger.exception("Nie udało się posprzątać pliku po wycofaniu zapisu")
                raise
            finally:
                _callbacks.reset(token)
                _rollbacks.reset(rollback_token)
            for callback, args, kwargs in callbacks:
                try:
                    await callback(*args, **kwargs)
                except Exception:
                    # A dropped supplementary socket must not turn a committed
                    # HTTP operation into a failure which the outbox retries.
                    logger.exception("Nie udało się wysłać zdarzenia po zapisie")
            return response

        return handler
