import asyncio
import uuid
import warnings
from io import BytesIO
from pathlib import Path

from fastapi import HTTPException, status
from PIL import Image, ImageOps, UnidentifiedImageError

from app.config import UPLOAD_DIR
from app.models import UploadedFile
from app.services.transactions import on_rollback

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
    if content_type not in ALLOWED_PHOTO_TYPES:
        raise HTTPException(
            status_code=422,
            detail={
                "error": {
                    "code": "invalid_photo",
                    "message": "Nieobsługiwany typ pliku.",
                }
            },
        )
    if size <= 0 or size > MAX_PHOTO_BYTES:
        raise HTTPException(
            status_code=422,
            detail={
                "error": {
                    "code": "invalid_photo",
                    "message": "Plik przekracza 8 MB.",
                }
            },
        )


def _sanitize_photo(content: bytes, content_type: str) -> tuple[bytes, str]:
    validate_photo(content_type, len(content))
    expected_format = {"image/jpeg": "JPEG", "image/jpg": "JPEG", "image/png": "PNG", "image/webp": "WEBP"}[content_type]
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(BytesIO(content)) as image:
                if image.format != expected_format or image.width * image.height > 32_000_000:
                    raise ValueError("Niedozwolony format lub rozmiar obrazu")
                image.verify()
            with Image.open(BytesIO(content)) as image:
                # Honor phone rotation, then discard EXIF (including GPS), text,
                # original filenames and other unneeded personal metadata.
                clean = ImageOps.exif_transpose(image).convert("RGB" if expected_format == "JPEG" else "RGBA")
                clean.info.clear()
                output = BytesIO()
                clean.save(output, format=expected_format)
                sanitized = output.getvalue()
                validate_photo(content_type, len(sanitized))
                return sanitized, "image/jpeg" if expected_format == "JPEG" else content_type
    except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError, Image.DecompressionBombWarning) as exc:
        raise HTTPException(
            status_code=422,
            detail={"error": {"code": "invalid_photo", "message": "Plik nie jest poprawnym zdjęciem JPEG, PNG lub WebP (maks. 32 megapiksele)."}},
        ) from exc


async def store_upload(
    content: bytes,
    content_type: str,
) -> UploadedFile:
    content, content_type = await asyncio.to_thread(_sanitize_photo, content, content_type)
    file_id = uuid.uuid4()
    ext = EXT_BY_TYPE.get(content_type, ".bin")
    storage_name = f"{file_id}{ext}"
    path: Path = UPLOAD_DIR / storage_name
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    await asyncio.to_thread(path.write_bytes, content)
    on_rollback(lambda: path.unlink(missing_ok=True))
    try:
        return await UploadedFile.create(
            id=file_id,
            content_type=content_type,
            storage_name=storage_name,
            byte_size=len(content),
        )
    except BaseException:
        path.unlink(missing_ok=True)
        raise
