"""FastAPI entry point for the AI Talent Scouting Agent MVP."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import candidates, jobs, matching, outreach


app = FastAPI(
    title="AI Talent Scouting Agent",
    description="Minimal MVP for job parsing, candidate parsing, matching, ranking, and outreach simulation.",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(jobs.router, tags=["Jobs"])
app.include_router(candidates.router, tags=["Candidates"])
app.include_router(matching.router, tags=["Matching"])
app.include_router(outreach.router, tags=["Outreach"])


@app.get("/")
async def root() -> dict:
    """Return basic API metadata.

    Input:
        None.

    Output:
        Dictionary describing the running MVP API.
    """
    return {
        "message": "AI Talent Scouting Agent MVP",
        "status": "running",
    }


@app.get("/health")
async def health() -> dict:
    """Return a basic health response.

    Input:
        None.

    Output:
        Dictionary with service health status.
    """
    return {
        "status": "healthy",
    }
