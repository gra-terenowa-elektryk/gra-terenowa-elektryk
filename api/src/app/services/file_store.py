import uuid
from pathlib import Path

from app.config import UPLOAD_DIR
from app.models import UploadedFile

MAX_PHOTO_BYTES = 8 * 1024 * 1024
ALLOWED_PHOTO_TYPES = frozenset(
    {"image/jpeg", "image/png", "image/webp", "image/jpg"}
)

EXT_BY_TYPE = {
    "image/jpeg": ".jpg",
    "image/jpg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}


def validate_photo(content_type: str, size: int) -> None:
    from fastapi import HTTPException, status

    if content_type not in ALLOWED_PHOTO_TYPES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={
                "error": {
                    "code": "invalid_photo",
                    "message": "Nieobsługiwany typ pliku.",
                }
            },
        )
    if size > MAX_PHOTO_BYTES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={
                "error": {
                    "code": "invalid_photo",
                    "message": "Plik przekracza 8 MB.",
                }
            },
        )


async def store_upload(
    content: bytes,
    content_type: str,
) -> UploadedFile:
    validate_photo(content_type, len(content))
    file_id = uuid.uuid4()
    ext = EXT_BY_TYPE.get(content_type, ".bin")
    storage_name = f"{file_id}{ext}"
    path: Path = UPLOAD_DIR / storage_name
    path.write_bytes(content)
    return await UploadedFile.create(
        id=file_id,
        content_type=content_type,
        storage_name=storage_name,
        byte_size=len(content),
    )