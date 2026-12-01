import os

ADMIN_TOKEN = os.environ.get("ADMIN_TOKEN", "dev")
DATABASE_URL = os.environ.get("DATABASE_URL", "sqlite://db.sqlite3")

DEFAULT_SCORING = {
    "discovery_base": 5,
    "task_base": 5,
    "clue_1_cost": 1,
    "clue_2_cost": 2,
    "task_skip_cost": 4,
}