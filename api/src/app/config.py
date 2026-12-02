import os
from pathlib import Path

APP_ENV = os.environ.get("APP_ENV", "development").strip().lower()
if APP_ENV not in {"development", "test", "production"}:
    raise ValueError("APP_ENV musi mieć wartość development, test albo production.")

ADMIN_TOKEN = os.environ.get("ADMIN_TOKEN", "dev" if APP_ENV != "production" else "")
if APP_ENV == "production" and (len(ADMIN_TOKEN.strip()) < 32 or ADMIN_TOKEN != ADMIN_TOKEN.strip()):
    raise ValueError("Produkcja wymaga ADMIN_TOKEN o długości co najmniej 32 znaków, bez skrajnych spacji.")

CORS_ORIGINS = [
    origin.strip().rstrip("/")
    for origin in os.environ.get(
        "CORS_ORIGINS", "http://127.0.0.1:5173,http://localhost:5173,http://localhost:8081,"
        "http://127.0.0.1:8081,http://localhost:4174,http://127.0.0.1:4174"
    ).split(",")
    if origin.strip()
]
if "*" in CORS_ORIGINS:
    raise ValueError("CORS_ORIGINS wymaga jawnej listy adresów; wildcard nie jest dozwolony.")
DATABASE_URL = os.environ.get("DATABASE_URL", "sqlite://db.sqlite3")

TORTOISE_ORM = {
    "connections": {"default": DATABASE_URL},
    "apps": {
        "models": {
            "models": ["app.models"],
            "default_connection": "default",
            "migrations": "app.migrations",
        }
    },
}

_api_root = Path(__file__).resolve().parents[2]
_legacy_uploads = _api_root / "src" / "uploads"
UPLOAD_DIR = Path(
    os.environ.get(
        "UPLOAD_DIR",
        str(_legacy_uploads if _legacy_uploads.is_dir() else _api_root / "uploads"),
    )
)

DEFAULT_SCORING = {
    "discovery_base": 5,
    "task_base": 5,
    "clue_1_cost": 1,
    "clue_2_cost": 2,
    "task_skip_cost": 4,
}
