"""Uruchomienie serwera deweloperskiego: ``uv run python -m app``."""

from __future__ import annotations

import argparse

import uvicorn


def _parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Serwer HTTP API (FastAPI + uvicorn)")
    parser.add_argument("--host", default="127.0.0.1", help="Adres nasłuchu (domyślnie 127.0.0.1)")
    parser.add_argument("--port", type=int, default=8000, help="Port (domyślnie 8000)")
    parser.add_argument(
        "--reload",
        action="store_true",
        help="Przeładowanie kodu przy zmianach (tylko dev)",
    )
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> None:
    args = _parse_args(argv)
    uvicorn.run(
        "app.main:app",
        host=args.host,
        port=args.port,
        reload=args.reload,
    )


if __name__ == "__main__":
    main()