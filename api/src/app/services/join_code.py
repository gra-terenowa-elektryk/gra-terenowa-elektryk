import secrets

from app.models import Lobby

JOIN_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"


def _random_code() -> str:
    return "".join(secrets.choice(JOIN_CODE_ALPHABET) for _ in range(6))


async def generate_join_code() -> str:
    for _ in range(32):
        code = _random_code()
        # Old lobbies remain queryable; reusing their code makes join ambiguous.
        clash = await Lobby.filter(join_code=code).exists()
        if not clash:
            return code
    raise RuntimeError("Nie udało się wygenerować unikalnego kodu lobby.")
