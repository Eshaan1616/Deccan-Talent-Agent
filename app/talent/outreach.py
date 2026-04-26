"""Outreach simulation helpers for the Talent Scouting MVP."""


def _get_matched_skills(job: dict, candidate: dict) -> list[str]:
    if candidate.get("matched_skills"):
        return candidate["matched_skills"]

    required_skills = set(job.get("skills", []))
    candidate_skills = set(candidate.get("skills", []))
    return sorted(required_skills & candidate_skills)


def _build_message(job: dict, candidate: dict) -> str:
    name = candidate.get("name", "there")
    role = job.get("role", "open role")
    matched_skills = _get_matched_skills(job, candidate)
    top_skills = matched_skills[:3]

    if top_skills:
        skills_text = ", ".join(top_skills)
        opener = f"Hi {name}, I came across your experience in {skills_text}."
    else:
        opener = f"Hi {name}, I came across your profile."

    return (
        f"{opener} We have a {role} role that aligns with your background. "
        "Would you be open to exploring this opportunity?"
    )


def calculate_interest_score(job: dict, candidate: dict) -> float:
    """Calculate simple outreach interest from match quality and fit gaps."""
    required_skills = set(job.get("skills", []))
    candidate_skills = set(candidate.get("skills", []))
    missing_skills = candidate.get("missing_skills")
    required_experience = job.get("experience_required", 0) or 0
    candidate_experience = candidate.get("experience", 0) or 0

    if missing_skills is None:
        missing_skills = sorted(required_skills - candidate_skills)

    match_score = candidate.get("match_score")
    if match_score is None:
        skill_overlap = len(required_skills - set(missing_skills)) / len(required_skills) if required_skills else 1
        experience_match = min(candidate_experience / required_experience, 1) if required_experience else 1
        match_score = (0.6 * skill_overlap) + (0.4 * experience_match)

    if match_score > 0.8:
        interest_score = 0.9
    elif match_score >= 0.5:
        interest_score = 0.5
    else:
        interest_score = 0.1

    if missing_skills:
        interest_score -= 0.1

    if required_experience and "experience" in candidate and candidate_experience < required_experience:
        interest_score -= 0.1

    return round(max(0.1, interest_score), 2)


def simulate_outreach(job: dict, candidate: dict) -> dict:
    """Simulate a candidate outreach response.

    Input:
        job: Parsed job dictionary.
        candidate: Parsed candidate dictionary.

    Output:
        {
            "message": str,
            "response": str,
            "interest_level": "interested | maybe | not_interested",
            "interest_score": float,
        }
    """
    interest_score = calculate_interest_score(job, candidate)
    message = _build_message(job, candidate)

    if interest_score >= 0.8:
        return {
            "message": message,
            "response": "This looks interesting, I'd love to know more.",
            "interest_level": "interested",
            "interest_score": interest_score,
        }

    if interest_score >= 0.4:
        return {
            "message": message,
            "response": "Sounds good, but I'd need more details before deciding.",
            "interest_level": "maybe",
            "interest_score": interest_score,
        }

    return {
        "message": message,
        "response": "Thanks for reaching out, but this doesn't seem like the right fit.",
        "interest_level": "not_interested",
        "interest_score": interest_score,
    }
