from functools import lru_cache

from app.agent.support_agent import SupportAgentRunner
from app.auth.store import AuthStore
from app.config import get_conversation_store_path
from app.config import get_auth_sessions_path, get_auth_users_path
from app.conversations.store import ConversationStore
from app.ingestion.store import VectorStore


@lru_cache
def get_vector_store() -> VectorStore:
    return VectorStore()


@lru_cache
def get_agent_runner() -> SupportAgentRunner:
    return SupportAgentRunner(get_vector_store())


@lru_cache
def get_conversation_store() -> ConversationStore:
    return ConversationStore(get_conversation_store_path())


@lru_cache
def get_auth_store() -> AuthStore:
    return AuthStore(get_auth_users_path(), get_auth_sessions_path())
