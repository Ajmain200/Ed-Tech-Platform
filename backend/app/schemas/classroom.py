from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.models.classroom import MembershipStatus


class ClassroomCreate(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    description: str = Field(default="", max_length=1000)


class ClassroomSummary(BaseModel):
    id: int
    name: str
    description: str
    teacher_id: int
    teacher_name: str
    created_at: datetime
    membership_status: Literal["owner", "none", "pending", "accepted", "rejected"]
    pending_requests_count: int = 0
    accepted_students_count: int = 0
    average_rating: float | None = None
    review_count: int = 0


class MembershipDecisionRequest(BaseModel):
    status: Literal["accepted", "rejected"]


class MembershipResponse(BaseModel):
    id: int
    classroom_id: int
    student_id: int
    student_name: str
    student_email: str
    status: MembershipStatus
    created_at: datetime
    updated_at: datetime


class ReviewCreateRequest(BaseModel):
    rating: int = Field(ge=1, le=5)
    comment: str = Field(default="", max_length=1000)


class ReviewResponse(BaseModel):
    id: int
    classroom_id: int
    teacher_id: int
    student_id: int
    student_name: str
    rating: int
    comment: str
    created_at: datetime
    updated_at: datetime


class TeacherReviewSummary(BaseModel):
    teacher_name: str
    average_rating: float | None
    review_count: int
    reviews: list[ReviewResponse]


class MaterialFolderCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)


class MaterialFileResponse(BaseModel):
    id: int
    folder_id: int
    original_filename: str
    content_type: str
    size_bytes: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class MaterialFolderResponse(BaseModel):
    id: int
    classroom_id: int
    name: str
    created_at: datetime
    files: list[MaterialFileResponse]


class DiscussionPostCreate(BaseModel):
    title: str = Field(min_length=2, max_length=200)
    body: str = Field(default="", max_length=5000)


class DiscussionCommentCreate(BaseModel):
    body: str = Field(min_length=1, max_length=3000)
    parent_id: int | None = None


class DiscussionCommentResponse(BaseModel):
    id: int
    post_id: int
    author_id: int
    author_name: str
    author_role: str
    parent_id: int | None
    body: str
    created_at: datetime
    replies: list["DiscussionCommentResponse"] = Field(default_factory=list)


class DiscussionPostResponse(BaseModel):
    id: int
    classroom_id: int
    author_id: int
    author_name: str
    author_role: str
    title: str
    body: str
    created_at: datetime
    comments: list[DiscussionCommentResponse] = Field(default_factory=list)


class AssignmentFolderCreate(BaseModel):
    title: str = Field(min_length=2, max_length=160)
    instructions: str = Field(default="", max_length=3000)
    due_date: datetime | None = None


class AssignmentSubmissionResponse(BaseModel):
    id: int
    assignment_id: int
    student_id: int
    student_name: str
    student_email: str
    note: str
    original_filename: str
    content_type: str
    size_bytes: int
    submitted_at: datetime


class AssignmentFolderResponse(BaseModel):
    id: int
    classroom_id: int
    title: str
    instructions: str
    due_date: datetime | None
    created_at: datetime
    submission_count: int = 0
    submissions: list[AssignmentSubmissionResponse] = Field(default_factory=list)
