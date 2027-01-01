from pathlib import Path

from fastapi import HTTPException, UploadFile, status

MAX_UPLOAD_BYTES = 25 * 1024 * 1024  # 25 MB safety limit per file


def read_upload_file(upload: UploadFile) -> tuple[str, bytes, str, int]:
    """Read and validate an uploaded file so its bytes can be stored in PostgreSQL.

    Returns (original_filename, file_bytes, content_type, size_bytes).
    """
    original_name = Path(upload.filename or "file").name.strip() or "file"
    raw_bytes = upload.file.read(MAX_UPLOAD_BYTES + 1)
    size_bytes = len(raw_bytes)

    if size_bytes == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )
    if size_bytes > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="File exceeds the 25 MB upload limit.",
        )

    content_type = upload.content_type or "application/octet-stream"
    return original_name, raw_bytes, content_type, size_bytes


def content_disposition_header(filename: str) -> dict[str, str]:
    """Build a safe Content-Disposition attachment header."""
    safe_name = filename.replace('"', "").replace("\r", "").replace("\n", "")
    return {"Content-Disposition": f'attachment; filename="{safe_name}"'}
