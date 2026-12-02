import secrets

from fastapi import Depends, HTTPException, Query, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.config import ADMIN_TOKEN
from app.models import Team
from app.services.access_token import hash_access_token

security = HTTPBearer(auto_error=False)
team_security = HTTPBearer(auto_error=False)


def _check_admin_token(token: str | None) -> None:
    if not token or not secrets.compare_digest(token.encode(), ADMIN_TOKEN.encode()):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={
                "error": {
                    "code": "unauthorized",
                    "message": "Brak lub nieprawidłowy token admina.",
                }
            },
        )


async def require_admin(
    credentials: HTTPAuthorizationCredentials | None = Depends(security),
) -> None:
    token = credentials.credentials if credentials else None
    _check_admin_token(token)


async def require_admin_bearer_or_query(
    credentials: HTTPAuthorizationCredentials | None = Depends(security),
    admin_token: str | None = Query(None),
) -> None:
    bearer = credentials.credentials if credentials else None
    _check_admin_token(bearer or admin_token)


async def team_from_bearer(
    credentials: HTTPAuthorizationCredentials | None = Depends(team_security),
) -> Team | None:
    if credentials is None:
        return None
    token_hash = hash_access_token(credentials.credentials)
    return await Team.get_or_none(access_token_hash=token_hash)


async def require_team(
    credentials: HTTPAuthorizationCredentials | None = Depends(team_security),
) -> Team:
    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={
                "error": {
                    "code": "unauthorized",
                    "message": "Brak tokenu drużyny.",
                }
            },
        )
    token_hash = hash_access_token(credentials.credentials)
    team = await Team.get_or_none(access_token_hash=token_hash)
    if team is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={
                "error": {
                    "code": "unauthorized",
                    "message": "Nieprawidłowy token drużyny.",
                }
            },
        )
    if team.status != "active":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "error": {
                    "code": "team_not_allowed",
                    "message": "Drużyna nie może wykonywać tej operacji.",
                }
            },
        )
    return team
