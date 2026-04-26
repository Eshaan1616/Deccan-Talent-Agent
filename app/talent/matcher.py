"""Candidate matching helpers for the Talent Scouting MVP."""

from app.talent.outreach import calculate_interest_score


def _build_explanation(
    matched_skills: list[str],
    missing_skills: list[str],
    candidate_experience: int,
    required_experience: int,
) -> str:
    matched_text = ", ".join(matched_skills) if matched_skills else "none"
    missing_text = ", ".join(missing_skills) if missing_skills else "none"

    if required_experience:
        experience_text = (
            f"Candidate has {candidate_experience} years; "
            f"role requires {required_experience} years."
        )
    else:
        experience_text = "No required experience was specified."

    return (
        f"Matched skills: {matched_text}. "
        f"Missing skills: {missing_text}. "
        f"{experience_text}"
    )


def match_candidates(job: dict, candidates: list[dict]) -> list[dict]:
    """Match candidates against a job using simple skill and experience overlap.

    Input:
        job: Parsed job dictionary.
        candidates: List of parsed candidate dictionaries.

    Output:
        List of match dictionaries with scores and skill details.
    """
    required_skills = set(job.get("skills", []))
    required_experience = job.get("experience_required", 0) or 0
    matches = []

    for candidate in candidates:
        candidate_skills = set(candidate.get("skills", []))
        candidate_experience = candidate.get("experience", 0) or 0
        matched_skills = sorted(required_skills & candidate_skills)
        missing_skills = sorted(required_skills - candidate_skills)

        if required_skills:
            skill_overlap = len(matched_skills) / len(required_skills)
        else:
            skill_overlap = 1

        if required_experience > 0:
            experience_match = min(candidate_experience / required_experience, 1)
        else:
            experience_match = 1

        match_score = round((0.6 * skill_overlap) + (0.4 * experience_match), 2)
        candidate_for_interest = {
            **candidate,
            "match_score": match_score,
            "missing_skills": missing_skills,
        }
        interest_score = calculate_interest_score(job, candidate_for_interest)
        final_score = round((0.7 * match_score) + (0.3 * interest_score), 2)

        matches.append(
            {
                "name": candidate.get("name", "Unknown Candidate"),
                "match_score": match_score,
                "interest_score": interest_score,
                "final_score": final_score,
                "matched_skills": matched_skills,
                "missing_skills": missing_skills,
                "explanation": _build_explanation(
                    matched_skills,
                    missing_skills,
                    candidate_experience,
                    required_experience,
                ),
            }
        )

    return matches
