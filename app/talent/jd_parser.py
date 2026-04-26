"""Job description parsing helpers for the Talent Scouting MVP."""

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


def _extract_role(text: str) -> str:
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    role_patterns = [
        r"(?:role|position|title)\s*[:\-]\s*(.+)",
        r"hiring\s+(?:a|an)?\s*(.+)",
        r"looking\s+for\s+(?:a|an)?\s*(.+)",
    ]

    for line in lines:
        for pattern in role_patterns:
            match = re.search(pattern, line, re.IGNORECASE)
            if match:
                return match.group(1).strip(" .")

    return lines[0] if lines else "Unknown Role"


def parse_jd(jd_text: str) -> dict:
    """Parse raw job description text into a minimal structured job dictionary.

    Input:
        jd_text: Raw job description text.

    Output:
        {
            "role": str,
            "skills": list[str],
            "experience_required": int,
        }
    """
    return {
        "role": _extract_role(jd_text),
        "skills": _extract_skills(jd_text),
        "experience_required": _extract_experience(jd_text),
    }
