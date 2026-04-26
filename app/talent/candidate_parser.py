"""Candidate profile parsing helpers for the Talent Scouting MVP."""

import re


SKILL_KEYWORDS = [
    "python",
    "java",
    "javascript",
    "typescript",
    "react",
    "node",
    "node.js",
    "fastapi",
    "django",
    "flask",
    "sql",
    "postgresql",
    "mysql",
    "mongodb",
    "aws",
    "azure",
    "gcp",
    "docker",
    "kubernetes",
    "machine learning",
    "ml",
    "nlp",
    "llm",
    "rag",
]


def _extract_name(text: str) -> str:
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    if not lines:
        return "Unknown Candidate"

    first_line = lines[0]
    match = re.search(r"name\s*[:\-]\s*(.+)", first_line, re.IGNORECASE)
    if match:
        return match.group(1).strip()

    return first_line


def _extract_skills(text: str) -> list[str]:
    return [
        skill
        for skill in SKILL_KEYWORDS
        if re.search(rf"\b{re.escape(skill)}\b", text, re.IGNORECASE)
    ]


def _extract_experience(text: str) -> int:
    matches = re.findall(r"(\d+)\s*\+?\s*(?:years|year|yrs|yr)", text.lower())
    if not matches:
        return 0
    return max(int(match) for match in matches)


def parse_candidate(text: str) -> dict:
    """Parse raw candidate text into a minimal structured candidate dictionary.

    Input:
        text: Raw candidate profile or resume text.

    Output:
        {
            "name": str,
            "skills": list[str],
            "experience": int,
        }
    """
    return {
        "name": _extract_name(text),
        "skills": _extract_skills(text),
        "experience": _extract_experience(text),
    }
