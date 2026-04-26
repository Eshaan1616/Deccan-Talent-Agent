"""FastAPI routes for running candidate matching."""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.api.candidates import load_candidates
from app.api.jobs import load_jobs
from app.talent.matcher import match_candidates
from app.talent.ranker import rank_candidates


router = APIRouter()


class MatchingRunRequest(BaseModel):
    """Request body for running matching against a stored job."""

    job_id: str


def _status_label(final_score: float) -> str:
    if final_score > 0.8:
        return "Highly Recommended"
    if final_score >= 0.5:
        return "Consider"
    return "Not Suitable"


def _rejection_reason(candidate: dict) -> str | None:
    if candidate.get("final_score", 0) >= 0.5:
        return None

    missing_skills = candidate.get("missing_skills", [])
    explanation = candidate.get("explanation", "").lower()

    if missing_skills:
        return f"Missing required skills: {', '.join(missing_skills)}."
    if "requires" in explanation:
        return "Experience is lower than required."
    return "Overall match score is too low."


def _format_candidate(candidate: dict) -> dict:
    result = {
        **candidate,
        "status": _status_label(candidate.get("final_score", 0)),
    }
    reason = _rejection_reason(candidate)
    if reason:
        result["reason"] = reason
    return result


@router.post("/matching/run")
async def run_matching(request: MatchingRunRequest) -> dict:
    """Run matching and ranking for a stored job.

    Input:
        JSON body containing job_id.

    Output:
        Dictionary containing the job and ranked matches.
    """
    jobs = load_jobs()
    job = next((item for item in jobs if item.get("id") == request.job_id), None)
    if job is None:
        raise HTTPException(status_code=404, detail="Job not found")

    candidates = load_candidates()
    matches = match_candidates(job, candidates)
    ranked_matches = rank_candidates(matches)
    top_candidates = [_format_candidate(candidate) for candidate in ranked_matches]

    return {
        "job_summary": {
            "id": job.get("id"),
            "role": job.get("role", "Unknown Role"),
            "skills": job.get("skills", []),
            "experience_required": job.get("experience_required", 0),
        },
        "top_candidates": top_candidates,
    }
