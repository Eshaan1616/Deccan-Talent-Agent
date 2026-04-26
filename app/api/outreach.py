"""FastAPI routes for simulated candidate outreach."""

from fastapi import APIRouter
from pydantic import BaseModel

from app.talent.outreach import simulate_outreach


router = APIRouter()


class OutreachSimulateRequest(BaseModel):
    """Request body for simulating outreach to a candidate."""

    job: dict
    candidate: dict


@router.post("/outreach/simulate")
async def simulate_candidate_outreach(request: OutreachSimulateRequest) -> dict:
    """Simulate outreach for one job and one candidate.

    Input:
        JSON body containing job and candidate dictionaries.

    Output:
        Simulated outreach response dictionary.
    """
    return simulate_outreach(request.job, request.candidate)
