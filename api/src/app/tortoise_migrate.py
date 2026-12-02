from __future__ import annotations

from typing import Any

from tortoise.config import TortoiseConfig
from tortoise.connection import get_connection
from tortoise.migrations.executor import MigrationExecutor


async def apply_pending_migrations(tortoise_config: dict[str, Any]) -> None:
    config = TortoiseConfig.from_dict(tortoise_config).to_dict()
    apps_by_connection: dict[str, dict[str, Any]] = {}
    for label, app_config in config.get("apps", {}).items():
        connection_name = app_config.get("default_connection", "default")
        apps_by_connection.setdefault(connection_name, {})[label] = app_config

    for connection_name, subset in apps_by_connection.items():
        connection = get_connection(connection_name)
        executor = MigrationExecutor(connection, subset)
        await executor.migrate(None)