"""Authentication and user preference routes."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.security import create_access_token, hash_password, verify_password
from app.database.session import get_db
from app.models.models import User
from app.schemas.schemas import (
    LoginRequest,
    PreferencesUpdateRequest,
    RegisterRequest,
    TokenResponse,
    UserOut,
)

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.strip().lower()).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    token = create_access_token(user.id, user.email, user.role)
    return TokenResponse(access_token=token, user=UserOut.model_validate(user))


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )
    user = User(
        name=payload.name.strip(),
        email=email,
        password_hash=hash_password(payload.password),
        role="student",  # Public self-registration is strictly student; faculty accounts are provisioned
        preferred_language=payload.preferred_language,
        education_level=payload.education_level,
        preferred_subject=payload.preferred_subject,
        learning_preference=payload.learning_preference,
        onboarded=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    token = create_access_token(user.id, user.email, user.role)
    return TokenResponse(access_token=token, user=UserOut.model_validate(user))


@router.get("/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user)):
    return UserOut.model_validate(current_user)


@router.patch("/preferences", response_model=UserOut)
def update_preferences(
    payload: PreferencesUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.preferred_language is not None:
        current_user.preferred_language = payload.preferred_language
    if payload.education_level is not None:
        current_user.education_level = payload.education_level
    if payload.preferred_subject is not None:
        current_user.preferred_subject = payload.preferred_subject
    if payload.learning_preference is not None:
        current_user.learning_preference = payload.learning_preference
    if payload.onboarded is not None:
        current_user.onboarded = payload.onboarded
    db.commit()
    db.refresh(current_user)
    return UserOut.model_validate(current_user)
