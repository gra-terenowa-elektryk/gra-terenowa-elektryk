from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import FileResponse
from fastapi.security import HTTPAuthorizationCredentials

from app.config import UPLOAD_DIR
from app.deps import _check_admin_token, security, team_from_bearer
from app.models import Submission, UploadedFile

router = APIRouter(prefix="/uploads", tags=["uploads"])


async def require_upload_reader(
    file_id: UUID,
    credentials: HTTPAuthorizationCredentials | None = Depends(security),
    admin_token: str | None = Query(None),
) -> None:
    bearer = credentials.credentials if credentials else None
    try:
        _check_admin_token(bearer or admin_token)
        return
    except HTTPException:
        pass

    team = await team_from_bearer(credentials)
    if team is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={
                "error": {
                    "code": "unauthorized",
                    "message": "Brak uprawnień do pliku.",
                }
            },
        )
    if team.status != "active":
        raise HTTPException(
            status_code=403,
            detail={"error": {"code": "team_not_allowed", "message": "Drużyna została wykluczona."}},
        )
    owns = await Submission.filter(team_id=team.id, photo_file_id=file_id).exists()
    if not owns:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "error": {
                    "code": "forbidden",
                    "message": "Brak dostępu do pliku.",
                }
            },
        )


@router.get("/{file_id}")
async def get_upload(
    file_id: UUID,
    _: None = Depends(require_upload_reader),
) -> FileResponse:
    record = await UploadedFile.get_or_none(id=file_id)
    if record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"error": {"code": "not_found", "message": "Nie znaleziono pliku."}},
        )
    path = UPLOAD_DIR / record.storage_name
    if not path.is_file():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"error": {"code": "not_found", "message": "Brak pliku na dysku."}},
        )
    return FileResponse(
        path,
        media_type=record.content_type,
        headers={"Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff"},
    )
