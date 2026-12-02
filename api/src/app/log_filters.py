"""Nie zapisuj sekretów z query WebSocket w logach dostępu uvicorn."""

import logging
import re

_QUERY_SECRET = re.compile(r"((?:access_token|admin_token)=)[^&\s\"']+", re.IGNORECASE)


def redact(value):
    return _QUERY_SECRET.sub(r"\1[REDACTED]", value) if isinstance(value, str) else value


class RedactCredentials(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        record.msg = redact(record.msg)
        if isinstance(record.args, tuple):
            record.args = tuple(redact(value) for value in record.args)
        elif isinstance(record.args, dict):
            record.args = {key: redact(value) for key, value in record.args.items()}
        return True
