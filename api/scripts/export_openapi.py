"""Zapisuje bieżący kontrakt FastAPI do admin/openapi.json (wejście Orval)."""
from __future__ import annotations

import json
from pathlib import Path

from app.main import app

API_ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = API_ROOT.parent
OUT = REPO_ROOT / "admin" / "openapi.json"


def main() -> None:
    OUT.parent.mkdir(parents=True, exist_ok=True)
    payload = app.openapi()
    OUT.write_text(
        json.dumps(payload, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    paths = len(payload.get("paths", {}))
    schemas = len(payload.get("components", {}).get("schemas", {}))
    print(f"Zapisano {OUT} ({paths} ścieżek, {schemas} schematów)")


if __name__ == "__main__":
    main()