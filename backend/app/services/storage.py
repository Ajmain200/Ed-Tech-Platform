import shutil
import uuid
from pathlib import Path

from fastapi import HTTPException, UploadFile, status

UPLOADS_ROOT = Path(__file__).resolve().parent.parent.parent / "uploads"
MAX_UPLOAD_BYTES = 25 * 1024 * 1024  # 25 MB safety limit per file


def save_upload_file(upload: UploadFile, *subfolders: str) -> tuple[str, str, str, int]:
    """Persist an uploaded file under backend/uploads/... using a safe UUID name.

    Returns (original_filename, relative_stored_path, content_type, size_bytes).
    """
    original_name = Path(upload.filename or "file").name.strip() or "file"
    suffix = Path(original_name).suffix[:20]
    target_dir = UPLOADS_ROOT.joinpath(*subfolders)
    target_dir.mkdir(parents=True, exist_ok=True)

    stored_name = f"{uuid.uuid4().hex}{suffix}"
    target_path = target_dir / stored_name

    with target_path.open("wb") as out_file:
        shutil.copyfileobj(upload.file, out_file)

    size_bytes = target_path.stat().st_size
    if size_bytes == 0:
        target_path.unlink(missing_ok=True)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )
    if size_bytes > MAX_UPLOAD_BYTES:
        target_path.unlink(missing_ok=True)
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="File exceeds the 25 MB upload limit.",
        )

    rel_path = target_path.relative_to(UPLOADS_ROOT).as_posix()
    content_type = upload.content_type or "application/octet-stream"
    return original_name, rel_path, content_type, size_bytes


def resolve_stored_file(relative_path: str) -> Path:
    """Resolve a stored relative path safely inside UPLOADS_ROOT."""
    candidate = (UPLOADS_ROOT / relative_path).resolve()
    root_resolved = UPLOADS_ROOT.resolve()
    if not candidate.is_relative_to(root_resolved) or not candidate.is_file():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="File not found on server.",
        )
    return candidate


def delete_stored_file(relative_path: str) -> None:
    """Best-effort cleanup when replacing an older submission file."""
    candidate = (UPLOADS_ROOT / relative_path).resolve()
    root_resolved = UPLOADS_ROOT.resolve()
    if candidate.is_relative_to(root_resolved) and candidate.is_file():
        candidate.unlink(missing_ok=True)
