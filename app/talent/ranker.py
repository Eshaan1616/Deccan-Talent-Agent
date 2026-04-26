"""Candidate ranking helpers for the Talent Scouting MVP."""


def rank_candidates(matches: list[dict]) -> list[dict]:
    """Sort candidates by final score, highest first.

    Input:
        matches: List of match dictionaries.

    Output:
        Ranked list of match dictionaries.
    """
    return sorted(matches, key=lambda match: match.get("final_score", 0), reverse=True)
