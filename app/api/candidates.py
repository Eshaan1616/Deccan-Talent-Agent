"""FastAPI routes and JSON storage helpers for candidates."""

from pathlib import Path
from uuid import uuid4
import json

from fastapi import APIRouter
from pydantic import BaseModel

from app.talent.candidate_parser import parse_candidate


router = APIRouter()
CANDIDATES_PATH = Path(__file__).resolve().parents[1] / "data" / "candidates.json"


class CandidateCreateRequest(BaseModel):
    """Request body for creating a candidate from raw candidate text."""

    text: str


def load_candidates() -> list[dict]:
    """Load all stored candidates from app/data/candidates.json.

    Input:
        None.

    Output:
        List of candidate dictionaries.
    """
    if not CANDIDATES_PATH.exists():
        return []
    return json.loads(CANDIDATES_PATH.read_text(encoding="utf-8"))


def save_candidate(candidate: dict) -> dict:
    """Persist one parsed candidate to app/data/candidates.json.

    Input:
        candidate: Parsed candidate dictionary.

    Output:
        Saved candidate dictionary with an id.
    """
    candidates = load_candidates()
    saved_candidate = {"id": str(uuid4()), **candidate}
    candidates.append(saved_candidate)
    CANDIDATES_PATH.write_text(json.dumps(candidates, indent=2), encoding="utf-8")
    return saved_candidate


@router.post("/candidates")
async def create_candidate(request: CandidateCreateRequest) -> dict:
    """Parse and store a candidate profile.

    Input:
        JSON body with raw candidate text.

    Output:
        Parsed and saved candidate dictionary.
    """
    candidate = parse_candidate(request.text)
    return save_candidate(candidate)
