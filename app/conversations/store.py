"""
Lightweight persisted conversation storage.
"""
from __future__ import annotations

import json
import threading
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4

from app.agent.schema import ConversationMessage, ConversationRecord


class ConversationStore:
    def __init__(self, storage_path: str):
        self.storage_path = Path(storage_path)
        self.storage_path.parent.mkdir(parents=True, exist_ok=True)
        self._lock = threading.Lock()
        if not self.storage_path.exists():
            self.storage_path.write_text("{}", encoding="utf-8")

    def get_or_create(self, conversation_id: str | None = None, user_id: str | None = None) -> ConversationRecord:
        with self._lock:
            records = self._read_all()
            if conversation_id and conversation_id in records:
                conversation = ConversationRecord.model_validate(records[conversation_id])
                if conversation.user_id and user_id and conversation.user_id != user_id:
                    raise PermissionError("Conversation does not belong to this user.")
                return conversation

            conversation = ConversationRecord(
                id=conversation_id or str(uuid4()),
                user_id=user_id,
                created_at=self._timestamp(),
                updated_at=self._timestamp(),
                messages=[],
            )
            records[conversation.id] = conversation.model_dump()
            self._write_all(records)
            return conversation

    def get(self, conversation_id: str, user_id: str | None = None) -> ConversationRecord | None:
        with self._lock:
            records = self._read_all()
            payload = records.get(conversation_id)
            if payload is None:
                return None
            conversation = ConversationRecord.model_validate(payload)
            if conversation.user_id and user_id and conversation.user_id != user_id:
                return None
            return conversation

    def append_messages(
        self,
        conversation_id: str,
        messages: list[ConversationMessage],
        user_id: str | None = None,
    ) -> ConversationRecord:
        with self._lock:
            records = self._read_all()
            payload = records.get(conversation_id)
            if payload is None:
                raise KeyError(conversation_id)

            conversation = ConversationRecord.model_validate(payload)
            if conversation.user_id and user_id and conversation.user_id != user_id:
                raise PermissionError("Conversation does not belong to this user.")
            conversation.messages.extend(messages)
            conversation.updated_at = self._timestamp()
            records[conversation_id] = conversation.model_dump()
            self._write_all(records)
            return conversation

    def delete(self, conversation_id: str, user_id: str | None = None) -> bool:
        with self._lock:
            records = self._read_all()
            payload = records.get(conversation_id)
            if payload is None:
                return False

            conversation = ConversationRecord.model_validate(payload)
            if conversation.user_id and user_id and conversation.user_id != user_id:
                raise PermissionError("Conversation does not belong to this user.")

            records.pop(conversation_id, None)
            self._write_all(records)
            return True

    def list_for_user(self, user_id: str | None = None) -> list[ConversationRecord]:
        with self._lock:
            records = self._read_all()
            conversations = [
                ConversationRecord.model_validate(payload)
                for payload in records.values()
                if not user_id or payload.get("user_id") == user_id
            ]
            conversations.sort(key=lambda conversation: conversation.updated_at, reverse=True)
            return conversations

    def _read_all(self) -> dict:
        try:
            return json.loads(self.storage_path.read_text(encoding="utf-8"))
        except json.JSONDecodeError:
            return {}

    def _write_all(self, records: dict):
        self.storage_path.write_text(
            json.dumps(records, indent=2, ensure_ascii=False),
            encoding="utf-8",
        )

    def _timestamp(self) -> str:
        return datetime.now(timezone.utc).isoformat()
