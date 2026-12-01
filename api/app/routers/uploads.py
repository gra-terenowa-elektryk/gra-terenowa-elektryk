from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import FileResponse

from app.config import UPLOAD_DIR
from app.deps import require_admin_bearer_or_query
from app.models import UploadedFile

router = APIRouter(prefix="/uploads", tags=["uploads"])


@router.get("/{file_id}")
async def get_upload(
    file_id: UUID,
    _: None = Depends(require_admin_bearer_or_query),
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
    return FileResponse(path, media_type=record.content_type)