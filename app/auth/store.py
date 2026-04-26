from __future__ import annotations

import hashlib
import json
import secrets
import threading
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4

from app.auth.schema import UserResponse


class AuthStore:
    def __init__(self, users_path: str, sessions_path: str):
        self.users_path = Path(users_path)
        self.sessions_path = Path(sessions_path)
        self.users_path.parent.mkdir(parents=True, exist_ok=True)
        self.sessions_path.parent.mkdir(parents=True, exist_ok=True)
        self._lock = threading.Lock()
        if not self.users_path.exists():
            self.users_path.write_text("{}", encoding="utf-8")
        if not self.sessions_path.exists():
            self.sessions_path.write_text("{}", encoding="utf-8")

    def create_user(self, email: str, password: str) -> UserResponse:
        normalized_email = email.strip().lower()
        with self._lock:
            users = self._read_json(self.users_path)
            if normalized_email in users:
                raise ValueError("An account with this email already exists.")

            salt = secrets.token_bytes(16)
            user = {
                "id": str(uuid4()),
                "email": normalized_email,
                "password_hash": self._hash_password(password, salt),
                "salt": salt.hex(),
                "created_at": self._timestamp(),
            }
            users[normalized_email] = user
            self._write_json(self.users_path, users)
            return self._to_user_response(user)

    def login(self, email: str, password: str) -> tuple[str, UserResponse]:
        normalized_email = email.strip().lower()
        with self._lock:
            users = self._read_json(self.users_path)
            user = users.get(normalized_email)
            if user is None:
                raise ValueError("Invalid email or password.")

            salt = bytes.fromhex(user["salt"])
            if self._hash_password(password, salt) != user["password_hash"]:
                raise ValueError("Invalid email or password.")

            sessions = self._read_json(self.sessions_path)
            token = secrets.token_urlsafe(32)
            sessions[token] = {
                "user_id": user["id"],
                "email": normalized_email,
                "created_at": self._timestamp(),
            }
            self._write_json(self.sessions_path, sessions)
            return token, self._to_user_response(user)

    def get_user_for_token(self, token: str) -> UserResponse | None:
        with self._lock:
            sessions = self._read_json(self.sessions_path)
            session = sessions.get(token)
            if session is None:
                return None

            users = self._read_json(self.users_path)
            user = users.get(session["email"])
            if user is None:
                return None
            return self._to_user_response(user)

    def revoke(self, token: str):
        with self._lock:
            sessions = self._read_json(self.sessions_path)
            if token in sessions:
                sessions.pop(token, None)
                self._write_json(self.sessions_path, sessions)

    def _hash_password(self, password: str, salt: bytes) -> str:
        return hashlib.pbkdf2_hmac(
            "sha256",
            password.encode("utf-8"),
            salt,
            120_000,
        ).hex()

    def _to_user_response(self, user: dict) -> UserResponse:
        return UserResponse(
            id=user["id"],
            email=user["email"],
            created_at=user["created_at"],
        )

    def _read_json(self, path: Path) -> dict:
        try:
            return json.loads(path.read_text(encoding="utf-8"))
        except json.JSONDecodeError:
            return {}

    def _write_json(self, path: Path, payload: dict):
        path.write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")

    def _timestamp(self) -> str:
        return datetime.now(timezone.utc).isoformat()
