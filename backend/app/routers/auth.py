import jwt
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User
from app.schemas.auth import (
    LoginRequest,
    MessageResponse,
    OTPResendRequest,
    OTPVerifyRequest,
    SignupRequest,
    TokenResponse,
    UserResponse,
)
from app.services import auth as auth_service
from app.services.security import decode_access_token

router = APIRouter(prefix="/api/auth", tags=["Authentication"])
bearer_scheme = HTTPBearer()


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    """Dependency that validates the Bearer JWT and loads the current user."""
    try:
        payload = decode_access_token(credentials.credentials)
        user_id = int(payload["sub"])
    except (jwt.PyJWTError, KeyError, ValueError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired access token.",
        )

    user = db.get(User, user_id)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User no longer exists.",
        )
    return user


@router.post("/signup", response_model=MessageResponse, status_code=status.HTTP_201_CREATED)
def signup(payload: SignupRequest, db: Session = Depends(get_db)):
    user = auth_service.register_user(db, payload)
    return MessageResponse(
        message="Account created. Enter the 6-digit OTP sent to your email to verify.",
        email=user.email,
    )


@router.post("/verify-otp", response_model=TokenResponse)
def verify_otp(payload: OTPVerifyRequest, db: Session = Depends(get_db)):
    return auth_service.verify_user_otp(db, payload)


@router.post("/resend-otp", response_model=MessageResponse)
def resend_otp(payload: OTPResendRequest, db: Session = Depends(get_db)):
    email = auth_service.resend_otp(db, payload)
    return MessageResponse(
        message="A new 6-digit OTP has been sent to your email.",
        email=email,
    )


@router.post("/login", response_model=MessageResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    email = auth_service.authenticate_user(db, payload)
    return MessageResponse(
        message="Credentials verified. Enter the 6-digit OTP sent to your email to log in.",
        email=email,
    )


@router.get("/me", response_model=UserResponse)
def read_current_user(current_user: User = Depends(get_current_user)):
    return current_user
