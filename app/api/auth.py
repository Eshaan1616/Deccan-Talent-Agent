from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.auth.dependencies import get_current_user
from app.auth.schema import AuthResponse, LoginRequest, SignupRequest, UserResponse
from app.core import get_auth_store

router = APIRouter()
bearer_scheme = HTTPBearer(auto_error=False)


@router.post("/auth/signup", response_model=AuthResponse)
async def signup(payload: SignupRequest):
    try:
        auth_store = get_auth_store()
        user = auth_store.create_user(payload.email, payload.password)
        token, logged_in_user = auth_store.login(payload.email, payload.password)
        return AuthResponse(token=token, user=logged_in_user)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.post("/auth/login", response_model=AuthResponse)
async def login(payload: LoginRequest):
    try:
        token, user = get_auth_store().login(payload.email, payload.password)
        return AuthResponse(token=token, user=user)
    except ValueError as exc:
        raise HTTPException(status_code=401, detail=str(exc))


@router.get("/auth/me", response_model=UserResponse)
async def me(current_user: UserResponse = Depends(get_current_user)):
    return current_user


@router.post("/auth/logout")
async def logout(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    current_user: UserResponse = Depends(get_current_user),
):
    if credentials is not None:
        get_auth_store().revoke(credentials.credentials)
    return {"message": f"Logged out {current_user.email}"}
