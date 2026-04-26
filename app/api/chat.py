from fastapi import APIRouter, Depends, HTTPException
from app.auth.dependencies import get_current_user
from app.auth.schema import UserResponse
from app.agent.schema import (
    ChatMessage,
    ChatRequest,
    ChatResponse,
    ConversationMessage,
    ConversationRecord,
    ConversationSummary,
    EvidenceChunk,
)
from app.core import get_agent_runner, get_conversation_store
import re

router = APIRouter()


@router.post("/chat", response_model=ChatResponse)
async def chat(request: ChatRequest, current_user: UserResponse = Depends(get_current_user)):
    try:
        agent_runner = get_agent_runner()
        conversation_store = get_conversation_store()
        conversation = conversation_store.get_or_create(request.conversation_id, current_user.id)
        persisted_history = [
            ChatMessage(role=message.role, content=message.content or message.answer or "")
            for message in conversation.messages
            if (message.content or message.answer)
        ]
        result, chunks_used = await agent_runner.answer_question(
            request.message,
            persisted_history or request.conversation_history or [],
        )

        assistant_message = ConversationMessage(
            role="assistant",
            content=result["answer"],
            question=request.message,
            answer=result["answer"],
            confidence=result["confidence"],
            confidence_reason=result["confidence_reason"],
            sources=result["sources"],
            requires_escalation=result["requires_escalation"],
            retrieval_score=result["retrieval_score"],
            evidence_chunks=[
                EvidenceChunk(
                    text=chunk.text,
                    snippet=_build_snippet(chunk.text, request.message),
                    source=chunk.source,
                    chunk_id=chunk.chunk_id,
                    total_chunks=chunk.total_chunks,
                    document_type=chunk.document_type,
                    section_title=chunk.section_title,
                    score=chunk.score,
                )
                for chunk in chunks_used[:3]
            ],
        )
        conversation_store.append_messages(
            conversation.id,
            [
                ConversationMessage(role="user", content=request.message),
                assistant_message,
            ],
            current_user.id,
        )

        return ChatResponse(
            conversation_id=conversation.id,
            answer=result["answer"],
            confidence=result["confidence"],
            confidence_reason=result["confidence_reason"],
            sources=result["sources"],
            requires_escalation=result["requires_escalation"],
            retrieved_chunks=len(chunks_used),
            retrieval_score=result["retrieval_score"],
            evidence_chunks=assistant_message.evidence_chunks,
        )

    except HTTPException:
        raise
    except PermissionError as e:
        raise HTTPException(status_code=403, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Agent error: {str(e)}")


@router.get("/conversations/{conversation_id}", response_model=ConversationRecord)
async def get_conversation(
    conversation_id: str,
    current_user: UserResponse = Depends(get_current_user),
):
    try:
        conversation = get_conversation_store().get(conversation_id, current_user.id)
    except PermissionError as e:
        raise HTTPException(status_code=403, detail=str(e))
    if conversation is None:
        raise HTTPException(status_code=404, detail="Conversation not found")
    return conversation


@router.get("/conversations", response_model=list[ConversationSummary])
async def list_conversations(current_user: UserResponse = Depends(get_current_user)):
    conversations = get_conversation_store().list_for_user(current_user.id)
    summaries: list[ConversationSummary] = []

    for conversation in conversations:
        first_user_message = next(
            (
                message.content.strip()
                for message in conversation.messages
                if message.role == "user" and message.content.strip()
            ),
            "",
        )
        title = first_user_message[:72] or "New chat"
        summaries.append(
            ConversationSummary(
                id=conversation.id,
                title=title,
                message_count=len(conversation.messages),
                updated_at=conversation.updated_at,
            )
        )

    return summaries


@router.delete("/conversations/{conversation_id}")
async def delete_conversation(
    conversation_id: str,
    current_user: UserResponse = Depends(get_current_user),
):
    try:
        deleted = get_conversation_store().delete(conversation_id, current_user.id)
    except PermissionError as e:
        raise HTTPException(status_code=403, detail=str(e))
    if not deleted:
        raise HTTPException(status_code=404, detail="Conversation not found")
    return {"message": "Conversation deleted"}


def _build_snippet(text: str, query: str, max_length: int = 260) -> str:
    compact = re.sub(r"\s+", " ", text).strip()
    if not compact:
        return ""

    title_match = re.search(
        r"([A-Z][A-Za-z0-9&().,'\"/-]*(?:\s+[A-Z0-9][A-Za-z0-9&().,'\"/-]*){0,8}\s+"
        r"(?:License|Public License|License Agreement))",
        text,
    )
    if title_match:
        title = re.sub(r"\s+", " ", title_match.group(1)).strip()
        start = max(0, compact.find(title) - 20)
        snippet = compact[start : start + max_length].strip()
        if start > 0:
            snippet = f"...{snippet}"
        if start + max_length < len(compact):
            snippet = f"{snippet}..."
        return snippet

    terms = [
        token
        for token in re.findall(r"[a-z0-9]+", query.lower())
        if len(token) > 2
    ]

    best_start = 0
    best_score = -1
    lowered = compact.lower()

    for term in terms[:8]:
        position = lowered.find(term)
        if position == -1:
            continue
        start = max(0, position - 70)
        end = min(len(compact), position + 160)
        window = compact[start:end]
        score = sum(window.lower().count(candidate) for candidate in terms[:8])
        if score > best_score:
            best_score = score
            best_start = start

    snippet = compact[best_start : best_start + max_length].strip()
    if best_start > 0:
        snippet = f"...{snippet}"
    if best_start + max_length < len(compact):
        snippet = f"{snippet}..."
    return snippet
