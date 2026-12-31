from fastapi import APIRouter, Depends, File, Form, Query, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User
from app.routers.auth import get_current_user
from app.schemas.classroom import (
    AssignmentFolderCreate,
    AssignmentFolderResponse,
    AssignmentSubmissionResponse,
    ClassroomCreate,
    ClassroomSummary,
    DiscussionCommentCreate,
    DiscussionCommentResponse,
    DiscussionPostCreate,
    DiscussionPostResponse,
    MaterialFileResponse,
    MaterialFolderCreate,
    MaterialFolderResponse,
    MembershipDecisionRequest,
    MembershipResponse,
    ReviewCreateRequest,
    ReviewResponse,
    TeacherReviewSummary,
)
from app.services import classroom as classroom_service
from app.services.storage import resolve_stored_file

router = APIRouter(prefix="/api/classrooms", tags=["Classrooms"])


@router.post("", response_model=ClassroomSummary, status_code=status.HTTP_201_CREATED)
def create_classroom(
    payload: ClassroomCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return classroom_service.create_classroom(db, current_user, payload)


@router.get("", response_model=list[ClassroomSummary])
def list_classrooms(
    q: str = Query(default="", max_length=120),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return classroom_service.list_classrooms(db, current_user, search=q)


@router.get("/{classroom_id}", response_model=ClassroomSummary)
def get_classroom(
    classroom_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return classroom_service.get_classroom_detail(db, classroom_id, current_user)


@router.post("/{classroom_id}/join", response_model=MembershipResponse)
def request_join(
    classroom_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return classroom_service.request_join_classroom(db, classroom_id, current_user)


@router.get("/{classroom_id}/requests", response_model=list[MembershipResponse])
def list_join_requests(
    classroom_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return classroom_service.list_memberships(db, classroom_id, current_user)


@router.patch("/{classroom_id}/requests/{membership_id}", response_model=MembershipResponse)
def decide_join_request(
    classroom_id: int,
    membership_id: int,
    payload: MembershipDecisionRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return classroom_service.decide_membership(
        db, classroom_id, membership_id, current_user, payload
    )


@router.get("/{classroom_id}/reviews", response_model=TeacherReviewSummary)
def list_reviews(
    classroom_id: int,
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
):
    return classroom_service.list_reviews(db, classroom_id)


@router.post("/{classroom_id}/reviews", response_model=ReviewResponse)
def upsert_review(
    classroom_id: int,
    payload: ReviewCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return classroom_service.upsert_review(db, classroom_id, current_user, payload)


@router.get("/{classroom_id}/folders", response_model=list[MaterialFolderResponse])
def list_folders(
    classroom_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return classroom_service.list_material_folders(db, classroom_id, current_user)


@router.post(
    "/{classroom_id}/folders",
    response_model=MaterialFolderResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_folder(
    classroom_id: int,
    payload: MaterialFolderCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return classroom_service.create_material_folder(db, classroom_id, current_user, payload)


@router.post(
    "/{classroom_id}/folders/{folder_id}/files",
    response_model=MaterialFileResponse,
    status_code=status.HTTP_201_CREATED,
)
def upload_material(
    classroom_id: int,
    folder_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return classroom_service.upload_material_file(
        db, classroom_id, folder_id, current_user, file
    )


@router.get("/{classroom_id}/files/{file_id}/download")
def download_material(
    classroom_id: int,
    file_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    file_record = classroom_service.get_material_file(
        db, classroom_id, file_id, current_user
    )
    file_path = resolve_stored_file(file_record.stored_path)
    return FileResponse(
        path=file_path,
        media_type=file_record.content_type,
        filename=file_record.original_filename,
    )


@router.get("/{classroom_id}/discussions", response_model=list[DiscussionPostResponse])
def list_discussions(
    classroom_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return classroom_service.list_discussion_posts(db, classroom_id, current_user)


@router.post(
    "/{classroom_id}/discussions",
    response_model=DiscussionPostResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_discussion(
    classroom_id: int,
    payload: DiscussionPostCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return classroom_service.create_discussion_post(db, classroom_id, current_user, payload)


@router.post(
    "/{classroom_id}/discussions/{post_id}/comments",
    response_model=DiscussionCommentResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_comment(
    classroom_id: int,
    post_id: int,
    payload: DiscussionCommentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return classroom_service.create_discussion_comment(
        db, classroom_id, post_id, current_user, payload
    )


@router.get("/{classroom_id}/assignments", response_model=list[AssignmentFolderResponse])
def list_assignments(
    classroom_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return classroom_service.list_assignment_folders(db, classroom_id, current_user)


@router.post(
    "/{classroom_id}/assignments",
    response_model=AssignmentFolderResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_assignment_folder(
    classroom_id: int,
    payload: AssignmentFolderCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return classroom_service.create_assignment_folder(
        db, classroom_id, current_user, payload
    )


@router.post(
    "/{classroom_id}/assignments/{assignment_id}/submit",
    response_model=AssignmentSubmissionResponse,
)
def submit_assignment(
    classroom_id: int,
    assignment_id: int,
    note: str = Form(default=""),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return classroom_service.submit_assignment(
        db, classroom_id, assignment_id, current_user, note, file
    )


@router.get("/{classroom_id}/submissions/{submission_id}/download")
def download_submission(
    classroom_id: int,
    submission_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    submission = classroom_service.get_assignment_submission_file(
        db, classroom_id, submission_id, current_user
    )
    file_path = resolve_stored_file(submission.stored_path)
    return FileResponse(
        path=file_path,
        media_type=submission.content_type,
        filename=submission.original_filename,
    )
