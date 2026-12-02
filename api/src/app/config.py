import os
from pathlib import Path

ADMIN_TOKEN = os.environ.get("ADMIN_TOKEN", "dev")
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

UPLOAD_DIR = Path(
    os.environ.get(
        "UPLOAD_DIR",
        str(Path(__file__).resolve().parent.parent / "uploads"),
    )
)

DEFAULT_SCORING = {
    "discovery_base": 5,
    "task_base": 5,
    "clue_1_cost": 1,
    "clue_2_cost": 2,
    "task_skip_cost": 4,
}