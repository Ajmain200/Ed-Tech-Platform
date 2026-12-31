from fastapi import HTTPException, UploadFile, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.models.classroom import (
    AssignmentFolder,
    AssignmentSubmission,
    Classroom,
    ClassroomMembership,
    DiscussionComment,
    DiscussionPost,
    MaterialFile,
    MaterialFolder,
    MembershipStatus,
    TeacherReview,
)
from app.models.user import User, UserRole, utc_now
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
from app.services.storage import delete_stored_file, save_upload_file


def _get_classroom_or_404(db: Session, classroom_id: int) -> Classroom:
    classroom = db.scalar(
        select(Classroom)
        .options(joinedload(Classroom.teacher))
        .where(Classroom.id == classroom_id)
    )
    if not classroom:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Classroom not found.",
        )
    return classroom


def require_teacher_owner(db: Session, classroom_id: int, user: User) -> Classroom:
    classroom = _get_classroom_or_404(db, classroom_id)
    if user.role != UserRole.TEACHER or classroom.teacher_id != user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the teacher who created this classroom can perform this action.",
        )
    return classroom


def require_classroom_member(db: Session, classroom_id: int, user: User) -> tuple[Classroom, bool]:
    """Ensure the user is the classroom's teacher or an accepted student."""
    classroom = _get_classroom_or_404(db, classroom_id)
    if user.role == UserRole.TEACHER and classroom.teacher_id == user.id:
        return classroom, True

    if user.role == UserRole.STUDENT:
        membership = db.scalar(
            select(ClassroomMembership).where(
                ClassroomMembership.classroom_id == classroom_id,
                ClassroomMembership.student_id == user.id,
            )
        )
        if membership and membership.status == MembershipStatus.ACCEPTED:
            return classroom, False

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Access denied. You can enter this classroom only after the teacher accepts your request.",
    )


def _build_classroom_summary(db: Session, classroom: Classroom, user: User) -> ClassroomSummary:
    pending_count = db.scalar(
        select(func.count(ClassroomMembership.id)).where(
            ClassroomMembership.classroom_id == classroom.id,
            ClassroomMembership.status == MembershipStatus.PENDING,
        )
    ) or 0
    accepted_count = db.scalar(
        select(func.count(ClassroomMembership.id)).where(
            ClassroomMembership.classroom_id == classroom.id,
            ClassroomMembership.status == MembershipStatus.ACCEPTED,
        )
    ) or 0

    avg_rating, review_count = db.execute(
        select(func.avg(TeacherReview.rating), func.count(TeacherReview.id)).where(
            TeacherReview.classroom_id == classroom.id
        )
    ).one()

    if user.role == UserRole.TEACHER and classroom.teacher_id == user.id:
        membership_status = "owner"
    else:
        membership = db.scalar(
            select(ClassroomMembership).where(
                ClassroomMembership.classroom_id == classroom.id,
                ClassroomMembership.student_id == user.id,
            )
        )
        membership_status = membership.status.value if membership else "none"

    return ClassroomSummary(
        id=classroom.id,
        name=classroom.name,
        description=classroom.description,
        teacher_id=classroom.teacher_id,
        teacher_name=classroom.teacher.full_name,
        created_at=classroom.created_at,
        membership_status=membership_status,
        pending_requests_count=pending_count if membership_status == "owner" else 0,
        accepted_students_count=accepted_count,
        average_rating=round(float(avg_rating), 2) if avg_rating is not None else None,
        review_count=review_count or 0,
    )


def create_classroom(db: Session, teacher: User, payload: ClassroomCreate) -> ClassroomSummary:
    if teacher.role != UserRole.TEACHER:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only teachers can create classrooms.",
        )

    clean_name = payload.name.strip()
    existing = db.scalar(
        select(Classroom).where(func.lower(Classroom.name) == clean_name.lower())
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A classroom with this name already exists. Please choose a unique name.",
        )

    classroom = Classroom(
        name=clean_name,
        description=payload.description.strip(),
        teacher_id=teacher.id,
    )
    db.add(classroom)
    db.flush()

    # Create a starter folder so the teacher can upload materials immediately.
    db.add(MaterialFolder(classroom_id=classroom.id, name="General"))
    db.commit()

    fresh = _get_classroom_or_404(db, classroom.id)
    return _build_classroom_summary(db, fresh, teacher)


def list_classrooms(db: Session, user: User, search: str = "") -> list[ClassroomSummary]:
    stmt = (
        select(Classroom)
        .options(joinedload(Classroom.teacher))
        .order_by(Classroom.created_at.desc())
    )
    if user.role == UserRole.TEACHER:
        stmt = stmt.where(Classroom.teacher_id == user.id)

    if search.strip():
        pattern = f"%{search.strip()}%"
        stmt = stmt.join(Classroom.teacher).where(
            Classroom.name.ilike(pattern)
            | Classroom.description.ilike(pattern)
            | User.full_name.ilike(pattern)
        )

    classrooms = db.scalars(stmt).all()
    return [_build_classroom_summary(db, c, user) for c in classrooms]


def get_classroom_detail(db: Session, classroom_id: int, user: User) -> ClassroomSummary:
    classroom, _ = require_classroom_member(db, classroom_id, user)
    return _build_classroom_summary(db, classroom, user)


def request_join_classroom(db: Session, classroom_id: int, student: User) -> MembershipResponse:
    if student.role != UserRole.STUDENT:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only students can request to join a classroom.",
        )

    _get_classroom_or_404(db, classroom_id)
    membership = db.scalar(
        select(ClassroomMembership).where(
            ClassroomMembership.classroom_id == classroom_id,
            ClassroomMembership.student_id == student.id,
        )
    )

    if membership:
        if membership.status == MembershipStatus.ACCEPTED:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="You are already accepted in this classroom.",
            )
        if membership.status == MembershipStatus.PENDING:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Your join request is already pending teacher approval.",
            )
        membership.status = MembershipStatus.PENDING
        membership.updated_at = utc_now()
    else:
        membership = ClassroomMembership(
            classroom_id=classroom_id,
            student_id=student.id,
            status=MembershipStatus.PENDING,
        )
        db.add(membership)

    db.commit()
    db.refresh(membership)
    return MembershipResponse(
        id=membership.id,
        classroom_id=membership.classroom_id,
        student_id=membership.student_id,
        student_name=student.full_name,
        student_email=student.email,
        status=membership.status,
        created_at=membership.created_at,
        updated_at=membership.updated_at,
    )


def list_memberships(db: Session, classroom_id: int, teacher: User) -> list[MembershipResponse]:
    require_teacher_owner(db, classroom_id, teacher)
    rows = db.scalars(
        select(ClassroomMembership)
        .options(joinedload(ClassroomMembership.student))
        .where(ClassroomMembership.classroom_id == classroom_id)
        .order_by(ClassroomMembership.created_at.desc())
    ).all()

    return [
        MembershipResponse(
            id=m.id,
            classroom_id=m.classroom_id,
            student_id=m.student_id,
            student_name=m.student.full_name,
            student_email=m.student.email,
            status=m.status,
            created_at=m.created_at,
            updated_at=m.updated_at,
        )
        for m in rows
    ]


def decide_membership(
    db: Session,
    classroom_id: int,
    membership_id: int,
    teacher: User,
    payload: MembershipDecisionRequest,
) -> MembershipResponse:
    require_teacher_owner(db, classroom_id, teacher)
    membership = db.scalar(
        select(ClassroomMembership)
        .options(joinedload(ClassroomMembership.student))
        .where(
            ClassroomMembership.id == membership_id,
            ClassroomMembership.classroom_id == classroom_id,
        )
    )
    if not membership:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Join request not found.",
        )

    membership.status = MembershipStatus(payload.status)
    membership.updated_at = utc_now()
    db.commit()
    db.refresh(membership)

    return MembershipResponse(
        id=membership.id,
        classroom_id=membership.classroom_id,
        student_id=membership.student_id,
        student_name=membership.student.full_name,
        student_email=membership.student.email,
        status=membership.status,
        created_at=membership.created_at,
        updated_at=membership.updated_at,
    )


def list_reviews(db: Session, classroom_id: int) -> TeacherReviewSummary:
    classroom = _get_classroom_or_404(db, classroom_id)
    rows = db.scalars(
        select(TeacherReview)
        .options(joinedload(TeacherReview.student))
        .where(TeacherReview.classroom_id == classroom_id)
        .order_by(TeacherReview.updated_at.desc())
    ).all()

    avg_rating = (
        round(sum(r.rating for r in rows) / len(rows), 2) if rows else None
    )
    return TeacherReviewSummary(
        teacher_name=classroom.teacher.full_name,
        average_rating=avg_rating,
        review_count=len(rows),
        reviews=[
            ReviewResponse(
                id=r.id,
                classroom_id=r.classroom_id,
                teacher_id=r.teacher_id,
                student_id=r.student_id,
                student_name=r.student.full_name,
                rating=r.rating,
                comment=r.comment,
                created_at=r.created_at,
                updated_at=r.updated_at,
            )
            for r in rows
        ],
    )


def upsert_review(
    db: Session, classroom_id: int, student: User, payload: ReviewCreateRequest
) -> ReviewResponse:
    classroom, is_teacher = require_classroom_member(db, classroom_id, student)
    if is_teacher or student.role != UserRole.STUDENT:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only accepted students in this classroom can review the teacher.",
        )

    review = db.scalar(
        select(TeacherReview).where(
            TeacherReview.classroom_id == classroom_id,
            TeacherReview.student_id == student.id,
        )
    )
    if review:
        review.rating = payload.rating
        review.comment = payload.comment.strip()
        review.updated_at = utc_now()
    else:
        review = TeacherReview(
            classroom_id=classroom_id,
            teacher_id=classroom.teacher_id,
            student_id=student.id,
            rating=payload.rating,
            comment=payload.comment.strip(),
        )
        db.add(review)

    db.commit()
    db.refresh(review)
    return ReviewResponse(
        id=review.id,
        classroom_id=review.classroom_id,
        teacher_id=review.teacher_id,
        student_id=review.student_id,
        student_name=student.full_name,
        rating=review.rating,
        comment=review.comment,
        created_at=review.created_at,
        updated_at=review.updated_at,
    )


def list_material_folders(
    db: Session, classroom_id: int, user: User
) -> list[MaterialFolderResponse]:
    require_classroom_member(db, classroom_id, user)
    folders = db.scalars(
        select(MaterialFolder)
        .options(joinedload(MaterialFolder.files))
        .where(MaterialFolder.classroom_id == classroom_id)
        .order_by(MaterialFolder.created_at.asc())
    ).unique().all()

    return [
        MaterialFolderResponse(
            id=f.id,
            classroom_id=f.classroom_id,
            name=f.name,
            created_at=f.created_at,
            files=[
                MaterialFileResponse.model_validate(item)
                for item in sorted(f.files, key=lambda x: x.created_at, reverse=True)
            ],
        )
        for f in folders
    ]


def create_material_folder(
    db: Session, classroom_id: int, teacher: User, payload: MaterialFolderCreate
) -> MaterialFolderResponse:
    require_teacher_owner(db, classroom_id, teacher)
    clean_name = payload.name.strip()
    existing = db.scalar(
        select(MaterialFolder).where(
            MaterialFolder.classroom_id == classroom_id,
            func.lower(MaterialFolder.name) == clean_name.lower(),
        )
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A folder with this name already exists in the classroom.",
        )

    folder = MaterialFolder(classroom_id=classroom_id, name=clean_name)
    db.add(folder)
    db.commit()
    db.refresh(folder)
    return MaterialFolderResponse(
        id=folder.id,
        classroom_id=folder.classroom_id,
        name=folder.name,
        created_at=folder.created_at,
        files=[],
    )


def upload_material_file(
    db: Session, classroom_id: int, folder_id: int, teacher: User, upload: UploadFile
) -> MaterialFileResponse:
    require_teacher_owner(db, classroom_id, teacher)
    folder = db.scalar(
        select(MaterialFolder).where(
            MaterialFolder.id == folder_id,
            MaterialFolder.classroom_id == classroom_id,
        )
    )
    if not folder:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Material folder not found.",
        )

    original_name, rel_path, content_type, size_bytes = save_upload_file(
        upload, "materials", str(classroom_id)
    )
    file_record = MaterialFile(
        folder_id=folder.id,
        classroom_id=classroom_id,
        uploaded_by=teacher.id,
        original_filename=original_name,
        stored_path=rel_path,
        content_type=content_type,
        size_bytes=size_bytes,
    )
    db.add(file_record)
    db.commit()
    db.refresh(file_record)
    return MaterialFileResponse.model_validate(file_record)


def get_material_file(
    db: Session, classroom_id: int, file_id: int, user: User
) -> MaterialFile:
    require_classroom_member(db, classroom_id, user)
    file_record = db.scalar(
        select(MaterialFile).where(
            MaterialFile.id == file_id,
            MaterialFile.classroom_id == classroom_id,
        )
    )
    if not file_record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Material file not found.",
        )
    return file_record


def _build_comment_tree(comments: list[DiscussionComment]) -> list[DiscussionCommentResponse]:
    nodes: dict[int, DiscussionCommentResponse] = {}
    roots: list[DiscussionCommentResponse] = []

    for c in sorted(comments, key=lambda x: x.created_at):
        nodes[c.id] = DiscussionCommentResponse(
            id=c.id,
            post_id=c.post_id,
            author_id=c.author_id,
            author_name=c.author.full_name,
            author_role=c.author.role.value,
            parent_id=c.parent_id,
            body=c.body,
            created_at=c.created_at,
            replies=[],
        )

    for c in sorted(comments, key=lambda x: x.created_at):
        node = nodes[c.id]
        if c.parent_id and c.parent_id in nodes:
            nodes[c.parent_id].replies.append(node)
        else:
            roots.append(node)

    return roots


def list_discussion_posts(
    db: Session, classroom_id: int, user: User
) -> list[DiscussionPostResponse]:
    require_classroom_member(db, classroom_id, user)
    posts = db.scalars(
        select(DiscussionPost)
        .options(
            joinedload(DiscussionPost.author),
            joinedload(DiscussionPost.comments).joinedload(DiscussionComment.author),
        )
        .where(DiscussionPost.classroom_id == classroom_id)
        .order_by(DiscussionPost.created_at.desc())
    ).unique().all()

    return [
        DiscussionPostResponse(
            id=p.id,
            classroom_id=p.classroom_id,
            author_id=p.author_id,
            author_name=p.author.full_name,
            author_role=p.author.role.value,
            title=p.title,
            body=p.body,
            created_at=p.created_at,
            comments=_build_comment_tree(p.comments),
        )
        for p in posts
    ]


def create_discussion_post(
    db: Session, classroom_id: int, teacher: User, payload: DiscussionPostCreate
) -> DiscussionPostResponse:
    require_teacher_owner(db, classroom_id, teacher)
    post = DiscussionPost(
        classroom_id=classroom_id,
        author_id=teacher.id,
        title=payload.title.strip(),
        body=payload.body.strip(),
    )
    db.add(post)
    db.commit()
    db.refresh(post)
    return DiscussionPostResponse(
        id=post.id,
        classroom_id=post.classroom_id,
        author_id=post.author_id,
        author_name=teacher.full_name,
        author_role=teacher.role.value,
        title=post.title,
        body=post.body,
        created_at=post.created_at,
        comments=[],
    )


def create_discussion_comment(
    db: Session,
    classroom_id: int,
    post_id: int,
    user: User,
    payload: DiscussionCommentCreate,
) -> DiscussionCommentResponse:
    require_classroom_member(db, classroom_id, user)
    post = db.scalar(
        select(DiscussionPost).where(
            DiscussionPost.id == post_id,
            DiscussionPost.classroom_id == classroom_id,
        )
    )
    if not post:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Discussion post not found.",
        )

    if payload.parent_id is not None:
        parent = db.scalar(
            select(DiscussionComment).where(
                DiscussionComment.id == payload.parent_id,
                DiscussionComment.post_id == post_id,
            )
        )
        if not parent:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Parent comment not found on this post.",
            )

    comment = DiscussionComment(
        post_id=post_id,
        author_id=user.id,
        parent_id=payload.parent_id,
        body=payload.body.strip(),
    )
    db.add(comment)
    db.commit()
    db.refresh(comment)
    return DiscussionCommentResponse(
        id=comment.id,
        post_id=comment.post_id,
        author_id=comment.author_id,
        author_name=user.full_name,
        author_role=user.role.value,
        parent_id=comment.parent_id,
        body=comment.body,
        created_at=comment.created_at,
        replies=[],
    )


def _to_submission_response(s: AssignmentSubmission) -> AssignmentSubmissionResponse:
    return AssignmentSubmissionResponse(
        id=s.id,
        assignment_id=s.assignment_id,
        student_id=s.student_id,
        student_name=s.student.full_name,
        student_email=s.student.email,
        note=s.note,
        original_filename=s.original_filename,
        content_type=s.content_type,
        size_bytes=s.size_bytes,
        submitted_at=s.submitted_at,
    )


def list_assignment_folders(
    db: Session, classroom_id: int, user: User
) -> list[AssignmentFolderResponse]:
    _, is_teacher = require_classroom_member(db, classroom_id, user)
    folders = db.scalars(
        select(AssignmentFolder)
        .options(
            joinedload(AssignmentFolder.submissions).joinedload(AssignmentSubmission.student)
        )
        .where(AssignmentFolder.classroom_id == classroom_id)
        .order_by(AssignmentFolder.created_at.desc())
    ).unique().all()

    results: list[AssignmentFolderResponse] = []
    for folder in folders:
        all_subs = sorted(folder.submissions, key=lambda x: x.submitted_at, reverse=True)
        visible_subs = (
            all_subs
            if is_teacher
            else [s for s in all_subs if s.student_id == user.id]
        )
        results.append(
            AssignmentFolderResponse(
                id=folder.id,
                classroom_id=folder.classroom_id,
                title=folder.title,
                instructions=folder.instructions,
                due_date=folder.due_date,
                created_at=folder.created_at,
                submission_count=len(all_subs) if is_teacher else len(visible_subs),
                submissions=[_to_submission_response(s) for s in visible_subs],
            )
        )
    return results


def create_assignment_folder(
    db: Session, classroom_id: int, teacher: User, payload: AssignmentFolderCreate
) -> AssignmentFolderResponse:
    require_teacher_owner(db, classroom_id, teacher)
    folder = AssignmentFolder(
        classroom_id=classroom_id,
        title=payload.title.strip(),
        instructions=payload.instructions.strip(),
        due_date=payload.due_date,
    )
    db.add(folder)
    db.commit()
    db.refresh(folder)
    return AssignmentFolderResponse(
        id=folder.id,
        classroom_id=folder.classroom_id,
        title=folder.title,
        instructions=folder.instructions,
        due_date=folder.due_date,
        created_at=folder.created_at,
        submission_count=0,
        submissions=[],
    )


def submit_assignment(
    db: Session,
    classroom_id: int,
    assignment_id: int,
    student: User,
    note: str,
    upload: UploadFile,
) -> AssignmentSubmissionResponse:
    _, is_teacher = require_classroom_member(db, classroom_id, student)
    if is_teacher or student.role != UserRole.STUDENT:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only accepted students can submit assignments.",
        )

    folder = db.scalar(
        select(AssignmentFolder).where(
            AssignmentFolder.id == assignment_id,
            AssignmentFolder.classroom_id == classroom_id,
        )
    )
    if not folder:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Assignment folder not found.",
        )

    original_name, rel_path, content_type, size_bytes = save_upload_file(
        upload, "assignments", str(assignment_id), str(student.id)
    )

    existing = db.scalar(
        select(AssignmentSubmission).where(
            AssignmentSubmission.assignment_id == assignment_id,
            AssignmentSubmission.student_id == student.id,
        )
    )
    old_path = None
    if existing:
        old_path = existing.stored_path
        existing.note = note.strip()
        existing.original_filename = original_name
        existing.stored_path = rel_path
        existing.content_type = content_type
        existing.size_bytes = size_bytes
        existing.submitted_at = utc_now()
        submission = existing
    else:
        submission = AssignmentSubmission(
            assignment_id=assignment_id,
            student_id=student.id,
            note=note.strip(),
            original_filename=original_name,
            stored_path=rel_path,
            content_type=content_type,
            size_bytes=size_bytes,
        )
        db.add(submission)

    db.commit()
    db.refresh(submission)
    if old_path:
        delete_stored_file(old_path)

    return AssignmentSubmissionResponse(
        id=submission.id,
        assignment_id=submission.assignment_id,
        student_id=submission.student_id,
        student_name=student.full_name,
        student_email=student.email,
        note=submission.note,
        original_filename=submission.original_filename,
        content_type=submission.content_type,
        size_bytes=submission.size_bytes,
        submitted_at=submission.submitted_at,
    )


def get_assignment_submission_file(
    db: Session, classroom_id: int, submission_id: int, user: User
) -> AssignmentSubmission:
    _, is_teacher = require_classroom_member(db, classroom_id, user)
    submission = db.scalar(
        select(AssignmentSubmission)
        .join(AssignmentSubmission.assignment)
        .where(
            AssignmentSubmission.id == submission_id,
            AssignmentFolder.classroom_id == classroom_id,
        )
    )
    if not submission:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Assignment submission not found.",
        )

    if not is_teacher and submission.student_id != user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only view your own assignment submission.",
        )
    return submission
