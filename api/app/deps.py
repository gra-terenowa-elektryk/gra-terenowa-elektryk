from fastapi import Depends, HTTPException, Query, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.config import ADMIN_TOKEN

security = HTTPBearer(auto_error=False)


def _check_admin_token(token: str | None) -> None:
    if token != ADMIN_TOKEN:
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