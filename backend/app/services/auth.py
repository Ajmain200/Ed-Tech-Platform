from datetime import datetime, timedelta, timezone

from fastapi import HTTPException, status
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.config import settings
from app.models.user import EmailOTP, User
from app.schemas.auth import (
    LoginRequest,
    OTPResendRequest,
    OTPVerifyRequest,
    SignupRequest,
    TokenResponse,
    UserResponse,
)
from app.services.email import send_otp_email
from app.services.security import (
    create_access_token,
    generate_otp_code,
    hash_secret,
    verify_secret,
)


def _normalize_email(email: str) -> str:
    return email.strip().lower()


def _create_and_send_otp(db: Session, user: User) -> None:
    """Invalidate any unused OTPs for this user, save a new hashed OTP, and email it."""
    db.execute(
        update(EmailOTP)
        .where(EmailOTP.user_id == user.id, EmailOTP.is_used.is_(False))
        .values(is_used=True)
    )

    otp_code = generate_otp_code()
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=settings.otp_expire_minutes)

    otp_record = EmailOTP(
        user_id=user.id,
        code_hash=hash_secret(otp_code),
        expires_at=expires_at,
    )
    db.add(otp_record)
    db.flush()

    send_otp_email(user.email, user.full_name, otp_code)
    db.commit()


def register_user(db: Session, payload: SignupRequest) -> User:
    """Create an unverified student/teacher account and dispatch an email OTP."""
    email = _normalize_email(payload.email)
    existing_user = db.scalar(select(User).where(User.email == email))

    if existing_user:
        if existing_user.is_verified:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this email already exists.",
            )
        # Allow completing registration if the previous signup was never OTP-verified.
        existing_user.full_name = payload.full_name.strip()
        existing_user.hashed_password = hash_secret(payload.password)
        existing_user.role = payload.role
        db.commit()
        db.refresh(existing_user)
        _create_and_send_otp(db, existing_user)
        return existing_user

    user = User(
        full_name=payload.full_name.strip(),
        email=email,
        hashed_password=hash_secret(payload.password),
        role=payload.role,
        is_verified=False,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    _create_and_send_otp(db, user)
    return user


def verify_user_otp(db: Session, payload: OTPVerifyRequest) -> TokenResponse:
    """Verify the user's 6-digit OTP, mark the user verified, and return a JWT token."""
    email = _normalize_email(payload.email)
    user = db.scalar(select(User).where(User.email == email))
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Account not found.",
        )

    otp_record = db.scalar(
        select(EmailOTP)
        .where(EmailOTP.user_id == user.id, EmailOTP.is_used.is_(False))
        .order_by(EmailOTP.created_at.desc())
    )
    if not otp_record:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No active OTP found. Please request a new code.",
        )

    if otp_record.expires_at < datetime.now(timezone.utc):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="OTP has expired. Please request a new code.",
        )

    if not verify_secret(payload.otp, otp_record.code_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid OTP code.",
        )

    otp_record.is_used = True
    user.is_verified = True
    db.commit()
    db.refresh(user)

    token = create_access_token(user_id=user.id, role=user.role.value)
    return TokenResponse(
        access_token=token,
        user=UserResponse.model_validate(user),
    )


def resend_otp(db: Session, payload: OTPResendRequest) -> str:
    """Issue a fresh email OTP for signup or login verification."""
    email = _normalize_email(payload.email)
    user = db.scalar(select(User).where(User.email == email))
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Account not found.",
        )

    _create_and_send_otp(db, user)
    return user.email


def authenticate_user(db: Session, payload: LoginRequest) -> str:
    """Verify credentials and role, then email a 6-digit OTP to complete login."""
    email = _normalize_email(payload.email)
    user = db.scalar(select(User).where(User.email == email))

    if not user or not verify_secret(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    if payload.role is not None and user.role != payload.role:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"This email is registered as a {user.role.value}, not a {payload.role.value}.",
        )

    _create_and_send_otp(db, user)
    return user.email
