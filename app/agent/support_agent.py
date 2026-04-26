import os
import re

from pydantic_ai import Agent

from app.agent.schema import ChatMessage, SupportAnswer
from app.ingestion.store import VectorStore


class SupportAgentRunner:
    def __init__(self, vector_store: VectorStore):
        self.vector_store = vector_store
        self.agent = Agent(
            model=os.getenv("LLM_MODEL", "openrouter:meta-llama/llama-3.1-8b-instruct"),
            system_prompt=(
                "You are a grounded customer support agent.\n"
                "Answer only from the provided documentation excerpts.\n"
                "If the context is insufficient, say that the documentation does not contain the answer.\n"
                "Do not invent steps, policies, or product behavior.\n"
                "Provide a clear, complete answer using the retrieved context. Do not give partial or vague responses.\n"
                "Always answer the user's full question explicitly in complete, informative sentences.\n"
                "When multiple retrieved chunks are relevant, combine them into one grounded answer.\n"
                "When multiple items or licenses are mentioned in the context, list them clearly.\n"
                "If the context names only one item, say that explicitly.\n"
                "Return plain text only."
            ),
        )

    async def answer_question(self, question: str, conversation_history: list[ChatMessage] | None = None):
        chunks = self.vector_store.search(question, top_k=8)
        top_score = max((chunk.score for chunk in chunks), default=0.0)
        history = conversation_history or []

        if not chunks:
            return self._build_response(
                answer="I couldn't find this in the uploaded documentation.",
                chunks=[],
                top_score=0.0,
                question=question,
            )

        context = "\n\n".join(
            self._format_chunk_context(chunk)
            for chunk in chunks
        )
        history_block = self._format_conversation_history(history)

        result = await self.agent.run(
            "Use all relevant excerpts below to answer the question fully and explicitly.\n\n"
            f"{history_block}"
            f"Context:\n{context}\n\n"
            f"Question:\n{question}\n\n"
            "Answer requirements:\n"
            "- Give a direct answer to the exact question.\n"
            "- Use complete sentences.\n"
            "- Combine relevant details across excerpts when needed.\n"
            "- If multiple licenses or named items are present, list each one clearly.\n"
            "- If the retrieved context does not fully answer the question, say so plainly.\n"
        )
        answer_text = self._coerce_answer(result.output, question, chunks)
        return self._build_response(
            answer=answer_text,
            chunks=chunks,
            top_score=top_score,
            question=question,
        )

    def _score_confidence(self, top_score: float, chunks, question: str) -> tuple[str, str]:
        chunk_count = len(chunks)
        if chunk_count == 0:
            return "none", "No supporting chunks were retrieved."

        scores = [chunk.score for chunk in chunks[:4]]
        average_score = sum(scores) / len(scores)
        entity_count = len(self._extract_named_licenses(chunks)) if "license" in question.lower() else 0
        support_bonus = min(chunk_count, 4) * 0.04
        entity_bonus = min(entity_count, 3) * 0.06
        calibrated = max(top_score, average_score + support_bonus + entity_bonus)
        strong_support = chunk_count >= 3 and average_score >= 0.45
        moderate_support = chunk_count >= 2 and average_score >= 0.32

        if calibrated >= 0.78:
            return "high", "Strong match with multiple supporting chunks."
        if calibrated >= 0.58:
            if strong_support:
                return "medium", "Moderate similarity with support from several chunks."
            return "medium", "Moderate match with partial multi-chunk support."
        if calibrated >= 0.38:
            if moderate_support:
                return "low", "Evidence is relevant, but similarity is still limited."
            return "low", "Weak match or only limited supporting evidence."
        return "none", "Very weak similarity or inconsistent evidence."

    def _coerce_answer(self, output, question: str, chunks) -> str:
        if isinstance(output, str):
            answer = output.strip()
        else:
            answer = str(output).strip()

        answer = self._normalize_answer(answer)
        structured_answer = self._build_grounded_entity_answer(question, chunks)
        if structured_answer:
            return structured_answer
        if answer:
            return answer

        return f"I found relevant documentation in {chunks[0].source}, but I could not generate a clean answer."

    def _build_response(self, answer: str, chunks, top_score: float, question: str):
        confidence, confidence_reason = self._score_confidence(top_score, chunks, question)
        structured = SupportAnswer(
            answer=answer,
            confidence=confidence,
            sources=sorted({chunk.source for chunk in chunks}),
            requires_escalation=top_score < 0.45,
        )

        return (
            {
                "answer": structured.answer,
                "confidence": structured.confidence.value,
                "confidence_reason": confidence_reason,
                "sources": structured.sources,
                "requires_escalation": structured.requires_escalation,
                "retrieval_score": round(top_score, 4),
            },
            chunks,
        )

    def _normalize_answer(self, answer: str) -> str:
        cleaned = re.sub(r"\s+", " ", answer).strip()
        return cleaned

    def _extract_named_licenses(self, chunks) -> list[str]:
        normalized = []
        seen = set()
        for chunk in chunks:
            candidates = self._extract_license_headings(chunk.text)
            for label in candidates:
                key = label.lower()
                if key not in seen:
                    normalized.append(label)
                    seen.add(key)

        return normalized

    def _extract_license_headings(self, text: str) -> list[str]:
        candidates = []
        lines = [line.strip(" -*\t") for line in text.splitlines() if line.strip()]
        inline_matches = re.findall(
            r"\b([A-Z][A-Za-z0-9&().,'\"/-]*(?:\s+[A-Z0-9][A-Za-z0-9&().,'\"/-]*){0,8}\s+"
            r"(?:License|Public License|License Agreement))\b",
            text,
        )

        for line in lines[:12]:
            if len(line) > 180:
                continue
            if not re.search(r"license|agreement|licensing requirements", line, flags=re.IGNORECASE):
                continue
            if re.search(r"section \d|copyright|permission is hereby granted", line, flags=re.IGNORECASE):
                continue

            match = re.search(
                r"([A-Z0-9][A-Za-z0-9&().,'\"/-]*(?:\s+[A-Z0-9][A-Za-z0-9&().,'\"/-]*){0,12}\s+"
                r"(?:License|Public License|License Agreement|Licensing Requirements))",
                line,
            )
            if not match:
                continue

            label = re.sub(r"\s+", " ", match.group(1)).strip(" .,;:\"'")
            label = re.sub(r"\blicense\b", "License", label, flags=re.IGNORECASE)
            label = re.sub(r"\bpublic license\b", "Public License", label, flags=re.IGNORECASE)
            label = re.sub(r"\blicense agreement\b", "License Agreement", label, flags=re.IGNORECASE)
            label = re.sub(r"\blicensing requirements\b", "Licensing Requirements", label, flags=re.IGNORECASE)

            if len(label.split()) < 2:
                continue

            candidates.append(label)

        candidates.extend(inline_matches)
        return self._clean_license_candidates(candidates)

    def _format_chunk_context(self, chunk) -> str:
        headings = self._extract_license_headings(chunk.text)
        heading_line = f"Headings: {', '.join(headings)}\n" if headings else ""
        return f"[Source: {chunk.source} | Score: {chunk.score:.2f}]\n{heading_line}{chunk.text}"

    def _build_grounded_entity_answer(self, question: str, chunks) -> str:
        question_tokens = set(re.findall(r"[a-z0-9]+", question.lower()))
        if "license" not in question_tokens and "licenses" not in question_tokens:
            return ""

        licenses = self._extract_named_licenses(chunks)
        if not licenses:
            return ""

        if len(licenses) == 1:
            return f"License mentioned: {licenses[0]}"

        return "Licenses mentioned:\n- " + "\n- ".join(licenses)

    def _clean_license_candidates(self, candidates: list[str]) -> list[str]:
        cleaned = []
        generic_titles = {
            "public license",
            "this public license",
            "adapter's license",
            "adapters license",
            "license agreement",
        }

        for candidate in candidates:
            label = re.sub(r"\s+", " ", candidate).strip(" .,;:\"'")
            label = re.sub(r"^provided for informational purposes only\s+", "", label, flags=re.IGNORECASE)
            label = re.sub(r"^available\. see also the related\s+", "", label, flags=re.IGNORECASE)
            label = re.sub(r':\s*Attribution 4\.0 International$', "", label, flags=re.IGNORECASE)
            label = re.sub(r"\blicense\b", "License", label, flags=re.IGNORECASE)
            label = re.sub(r"\bpublic license\b", "Public License", label, flags=re.IGNORECASE)
            label = re.sub(r"\blicense agreement\b", "License Agreement", label, flags=re.IGNORECASE)

            lowered = label.lower()
            if lowered in generic_titles:
                continue
            if len(label.split()) < 2:
                continue
            if re.search(r"\b(section|warranty|rights|conditions|grant)\b", lowered):
                continue
            cleaned.append(label)

        return self._dedupe_license_labels(cleaned)

    def _dedupe_license_labels(self, labels: list[str]) -> list[str]:
        deduped: list[str] = []

        def signature(value: str) -> set[str]:
            return {
                token
                for token in re.findall(r"[a-z0-9]+", value.lower())
                if token not in {"license", "public", "agreement"}
            }

        for label in labels:
            label = self._normalize_license_label(label)
            label_signature = signature(label)
            replaced = False

            for index, existing in enumerate(deduped):
                existing_signature = signature(existing)
                if not label_signature or not existing_signature:
                    continue

                overlap = len(label_signature & existing_signature)
                min_size = min(len(label_signature), len(existing_signature))
                subset_match = overlap >= max(1, min_size - 1)
                if subset_match:
                    preferred = self._prefer_license_label(existing, label)
                    deduped[index] = preferred
                    replaced = True
                    break

            if not replaced:
                deduped.append(label)

        return deduped

    def _normalize_license_label(self, label: str) -> str:
        normalized = re.sub(r"\s+", " ", label).strip()
        trailing_title = re.search(
            r"([A-Z][A-Za-z0-9&().,'\"/-]*(?:\s+[A-Z0-9][A-Za-z0-9&().,'\"/-]*){0,8}\s+"
            r"(?:License|Public License|License Agreement))$",
            normalized,
        )
        if trailing_title:
            normalized = trailing_title.group(1)
        normalized = re.sub(
            r"^(?:provided for informational purposes only|for informational purposes only)\s+",
            "",
            normalized,
            flags=re.IGNORECASE,
        )
        normalized = re.sub(
            r"\bprovided for informational purposes only\b\s*",
            "",
            normalized,
            flags=re.IGNORECASE,
        )
        normalized = re.sub(
            r"Creative Commons Attribution ([0-9.]+) International License",
            r"Creative Commons Attribution \1 International Public License",
            normalized,
            flags=re.IGNORECASE,
        )
        normalized = re.sub(r"\bContributor License Agreement\b", "Contributor License Agreement", normalized)
        normalized = re.sub(r"\bLicense\b", "License", normalized)
        return normalized

    def _format_conversation_history(self, conversation_history: list[ChatMessage]) -> str:
        if not conversation_history:
            return ""

        recent_history = conversation_history[-8:]
        lines = []
        for message in recent_history:
            role = "User" if message.role == "user" else "Assistant"
            content = re.sub(r"\s+", " ", message.content).strip()
            if content:
                lines.append(f"{role}: {content}")

        if not lines:
            return ""

        return "Conversation so far:\n" + "\n".join(lines) + "\n\n"

    def _prefer_license_label(self, left: str, right: str) -> str:
        left_score = self._license_specificity(left)
        right_score = self._license_specificity(right)
        if right_score > left_score:
            return right
        return left

    def _license_specificity(self, label: str) -> int:
        tokens = re.findall(r"[a-z0-9]+", label.lower())
        score = len(tokens)
        if "public" in tokens:
            score += 2
        if "international" in tokens:
            score += 1
        if "agreement" in tokens:
            score += 1
        return score
