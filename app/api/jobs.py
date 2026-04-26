"""FastAPI routes and JSON storage helpers for job descriptions."""

from pathlib import Path
from uuid import uuid4
import json

from fastapi import APIRouter
from pydantic import BaseModel

from app.talent.jd_parser import parse_jd


router = APIRouter()
JOBS_PATH = Path(__file__).resolve().parents[1] / "data" / "jobs.json"


class JobCreateRequest(BaseModel):
    """Request body for creating a job from raw JD text."""

    text: str


def load_jobs() -> list[dict]:
    """Load all stored jobs from app/data/jobs.json.

    Input:
        None.

    Output:
        List of job dictionaries.
    """
    if not JOBS_PATH.exists():
        return []
    return json.loads(JOBS_PATH.read_text(encoding="utf-8"))


def save_job(job: dict) -> dict:
    """Persist one parsed job to app/data/jobs.json.

    Input:
        job: Parsed job dictionary.

    Output:
        Saved job dictionary with an id.
    """
    jobs = load_jobs()
    saved_job = {"id": str(uuid4()), **job}
    jobs.append(saved_job)
    JOBS_PATH.write_text(json.dumps(jobs, indent=2), encoding="utf-8")
    return saved_job


@router.post("/jobs")
async def create_job(request: JobCreateRequest) -> dict:
    """Parse and store a job description.

    Input:
        JSON body with raw JD text.

    Output:
        Parsed and saved job dictionary.
    """
    job = parse_jd(request.text)
    return save_job(job)
