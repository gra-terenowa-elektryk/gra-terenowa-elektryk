"""Sprawdzenie aktualizacji istniejącej bazy, a nie tylko instalacji od zera."""

import asyncio
from uuid import uuid4

from tortoise import Tortoise
from tortoise.connection import get_connection
from tortoise.migrations.executor import MigrationExecutor, MigrationTarget

from app.models import Game, Team
from app.tortoise_migrate import apply_pending_migrations


def test_upgrade_0001_preserves_existing_submissions_and_is_repeatable(tmp_path):
    async def upgrade():
        config = {
            "connections": {"default": f"sqlite://{(tmp_path / 'legacy.sqlite3').as_posix()}"},
            "apps": {"models": {"models": ["app.models"], "default_connection": "default", "migrations": "app.migrations"}},
        }
        await Tortoise.init(config=config)
        try:
            connection = get_connection("default")
            executor = MigrationExecutor(connection, config["apps"])
            await executor.migrate([MigrationTarget("models", "0001_initial")])
            columns = await connection.execute_query_dict("PRAGMA table_info(submission)")
            assert "response_data" not in {column["name"] for column in columns}
            game = await Game.create(title="Gra archiwalna", scoring={"task_base": 5})
            lobby_id = str(uuid4())
            await connection.execute_query(
                "INSERT INTO lobby (id, game_id, join_code, status, created_at) VALUES (?, ?, ?, ?, ?)",
                [lobby_id, str(game.id), "ABCDEF", "waiting", "2026-11-01 10:00:00"],
            )
            await Team.create(lobby_id=lobby_id, team_name="Dawna drużyna", score=17)
            team_id = (await connection.execute_query_dict("SELECT id FROM team"))[0]["id"]
            submission_id = str(uuid4())
            await connection.execute_query(
                "INSERT INTO submission (id, team_id, checkpoint_id, kind, client_submission_id, captured_at, client_lat, client_lng, verification_status, points_awarded, review_note, submitted_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                [submission_id, team_id, str(uuid4()), "discovery", str(uuid4()), "2026-11-01 10:00:00", 52.0, 19.7, "auto_accepted", 5, "Stara ocena", "2026-11-01 10:00:00"],
            )
            await apply_pending_migrations(config)
            await apply_pending_migrations(config)
            columns = await connection.execute_query_dict("PRAGMA table_info(submission)")
            assert "response_data" in {column["name"] for column in columns}
            lobby_columns = await connection.execute_query_dict("PRAGMA table_info(lobby)")
            assert "points_to_visit" in {column["name"] for column in lobby_columns}
            legacy_lobby = await connection.execute_query_dict(
                "SELECT points_to_visit FROM lobby",
            )
            assert legacy_lobby == [{"points_to_visit": None}]
            rows = await connection.execute_query_dict("SELECT id, points_awarded, review_note, response_data FROM submission")
            assert rows == [{"id": submission_id, "points_awarded": 5, "review_note": "Stara ocena", "response_data": None}]
            assert (await Team.get()).score == 17
            assert (await Game.get()).title == "Gra archiwalna"
        finally:
            await Tortoise.close_connections()

    asyncio.run(upgrade())
