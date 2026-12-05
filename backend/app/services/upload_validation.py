"""In-memory image upload validation and filename sanitization for SAHAAY AI."""

from __future__ import annotations

import re
from pathlib import Path

from fastapi import HTTPException, UploadFile, status

MAX_IMAGE_BYTES = 5 * 1024 * 1024  # 5 MB

ALLOWED_IMAGE_MIME_TYPES = frozenset(
    {
        "image/jpeg",
        "image/png",
        "image/webp",
    }
)

ALLOWED_IMAGE_EXTENSIONS: dict[str, str] = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
}


def sanitize_filename(raw_name: str | None) -> str:
    """Strip directory traversal and unsafe characters from an uploaded filename."""
    base_name = Path(raw_name or "attachment").name
    cleaned = re.sub(r"[^A-Za-z0-9._-]", "_", base_name).strip("._")
    return cleaned[:80] if cleaned else "attachment"


def detect_image_mime_from_magic(data: bytes) -> str | None:
    """Identify image MIME type strictly from leading magic bytes."""
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    return None


async def validate_optional_image(
    image: UploadFile | None,
) -> tuple[bytes, str, str] | None:
    """Validate optional uploaded image by extension, MIME type, size, and magic bytes."""
    if image is None:
        return None

    raw_filename = (image.filename or "").strip()
    raw_content_type = (image.content_type or "").strip().lower()

    data = await image.read(MAX_IMAGE_BYTES + 1)
    await image.close()

    if not raw_filename and len(data) == 0:
        return None

    if len(data) == 0:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Uploaded image file is empty.",
        )

    if len(data) > MAX_IMAGE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail="Uploaded image exceeds the 5 MB size limit.",
        )

    ext = Path(raw_filename).suffix.lower()
    if ext not in ALLOWED_IMAGE_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Unsupported image file type. Allowed formats: JPEG, PNG, and WebP.",
        )

    if raw_content_type and raw_content_type not in ALLOWED_IMAGE_MIME_TYPES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Unsupported image MIME type. Allowed types: image/jpeg, image/png, image/webp.",
        )

    detected_mime = detect_image_mime_from_magic(data)
    if detected_mime is None or detected_mime != ALLOWED_IMAGE_EXTENSIONS[ext]:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Uploaded file contents do not match a valid JPEG, PNG, or WebP image.",
        )

    return data, detected_mime, sanitize_filename(raw_filename)
