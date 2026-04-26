"""
Persistent vector store backed by ChromaDB.
"""
import math
import re
from collections import defaultdict
from typing import Dict, List

import chromadb
from chromadb.config import Settings

from app.agent.schema import DocumentChunk, RetrievedChunk
from app.config import get_vector_db_path
from app.ingestion.embeddings import EmbeddingService


class VectorStore:
    """Store document chunks in Chroma and retrieve them semantically."""

    def __init__(self, persist_path: str | None = None, collection_name: str = "aidbot_docs"):
        self.persist_path = persist_path or get_vector_db_path()
        self.collection_name = collection_name
        self.embedding_service = EmbeddingService()
        self.client = chromadb.PersistentClient(
            path=self.persist_path,
            settings=Settings(anonymized_telemetry=False),
        )
        self.collection = self.client.get_or_create_collection(
            name=self.collection_name,
            metadata={"hnsw:space": "cosine"},
        )

    def add_chunks(self, chunks: List[Dict]):
        if not chunks:
            return

        chunk_objects = [DocumentChunk(**chunk) for chunk in chunks]
        sources = sorted({chunk.source for chunk in chunk_objects})
        for source in sources:
            self.collection.delete(where={"source": source})
        embeddings = self.embedding_service.embed_texts([chunk.text for chunk in chunk_objects])

        self.collection.upsert(
            ids=[self._build_id(chunk) for chunk in chunk_objects],
            documents=[chunk.text for chunk in chunk_objects],
            embeddings=embeddings,
            metadatas=[
                {
                    "source": chunk.source,
                    "chunk_id": chunk.chunk_id,
                    "total_chunks": chunk.total_chunks or len(chunk_objects),
                    "document_type": chunk.document_type or "",
                    "section_title": chunk.section_title or "",
                }
                for chunk in chunk_objects
            ],
        )

    def search(self, query: str, top_k: int = 4) -> List[RetrievedChunk]:
        if self.collection.count() == 0:
            return []

        query_embedding = self.embedding_service.embed_text(query)
        payload = self.collection.get(include=["documents", "metadatas", "embeddings"])
        documents = payload.get("documents", [])
        metadatas = payload.get("metadatas", [])
        embeddings = payload.get("embeddings", [])
        query_tokens = self._tokenize(query)

        candidates: List[RetrievedChunk] = []
        for document, metadata, embedding in zip(documents, metadatas, embeddings):
            semantic_score = self._cosine_similarity(query_embedding, embedding)
            lexical_score = self._bm25_score(query_tokens, document, documents)
            combined_score = (0.65 * semantic_score) + (0.35 * lexical_score)

            candidates.append(
                RetrievedChunk(
                    text=document,
                    source=metadata["source"],
                    chunk_id=int(metadata["chunk_id"]),
                    total_chunks=int(metadata.get("total_chunks") or 0) or None,
                    document_type=metadata.get("document_type") or None,
                    section_title=metadata.get("section_title") or None,
                    embedding=list(embedding),
                    score=round(combined_score, 4),
                )
            )

        source_scores = self._score_sources(candidates)
        ranked_sources = self._select_relevant_sources(source_scores, top_k)

        rescored_candidates: List[RetrievedChunk] = []
        for candidate in candidates:
            source_score = source_scores.get(candidate.source, 0.0)
            if candidate.source not in ranked_sources:
                continue
            candidate.score = round((0.72 * candidate.score) + (0.28 * source_score), 4)
            rescored_candidates.append(candidate)

        rescored_candidates.sort(key=lambda chunk: chunk.score, reverse=True)
        candidate_pool = rescored_candidates[: min(len(rescored_candidates), max(top_k * 8, 24))]
        return self._mmr_select(candidate_pool, top_k)

    def clear(self):
        self.client.delete_collection(self.collection_name)
        self.collection = self.client.get_or_create_collection(
            name=self.collection_name,
            metadata={"hnsw:space": "cosine"},
        )

    def delete_source(self, source: str):
        if not source:
            return
        self.collection.delete(where={"source": source})

    def get_stats(self) -> Dict:
        payload = self.collection.get(include=["metadatas"])
        metadatas = payload.get("metadatas", [])
        sources = sorted({metadata["source"] for metadata in metadatas})

        return {
            "total_chunks": self.collection.count(),
            "total_documents": len(sources),
            "sources": sources,
            "vector_backend": "chroma",
            "embedding_model": self.embedding_service.model,
            "vector_db_path": self.persist_path,
        }

    def _build_id(self, chunk: DocumentChunk) -> str:
        return f"{chunk.source}:{chunk.chunk_id}"

    def _cosine_similarity(self, left: List[float], right: List[float]) -> float:
        if left is None or right is None:
            return 0.0
        if len(left) == 0 or len(right) == 0:
            return 0.0
        return max(0.0, sum(a * b for a, b in zip(left, right)))

    def _tokenize(self, text: str) -> List[str]:
        return [
            token
            for token in re.findall(r"[a-z0-9]+", text.lower())
            if len(token) > 2
        ]

    def _bm25_score(self, query_tokens: List[str], document: str, all_documents: List[str]) -> float:
        if not query_tokens:
            return 0.0

        doc_tokens = self._tokenize(document)
        if not doc_tokens:
            return 0.0

        average_doc_length = sum(len(self._tokenize(doc)) for doc in all_documents) / max(len(all_documents), 1)
        term_frequencies: Dict[str, int] = {}
        for token in doc_tokens:
            term_frequencies[token] = term_frequencies.get(token, 0) + 1

        score = 0.0
        k1 = 1.5
        b = 0.75
        corpus_size = len(all_documents)

        for token in set(query_tokens):
            tf = term_frequencies.get(token, 0)
            if tf == 0:
                continue

            document_frequency = sum(
                1 for doc in all_documents if token in self._tokenize(doc)
            )
            idf = math.log(1 + ((corpus_size - document_frequency + 0.5) / (document_frequency + 0.5)))
            numerator = tf * (k1 + 1)
            denominator = tf + k1 * (1 - b + b * (len(doc_tokens) / max(average_doc_length, 1)))
            score += idf * (numerator / denominator)

        max_reasonable = 12.0
        return min(score / max_reasonable, 1.0)

    def _mmr_select(self, candidates: List[RetrievedChunk], top_k: int) -> List[RetrievedChunk]:
        if not candidates:
            return []

        selected: List[RetrievedChunk] = []
        remaining = candidates[:]
        lambda_param = 0.55

        while remaining and len(selected) < top_k:
            if not selected:
                selected.append(remaining.pop(0))
                continue

            best_index = 0
            best_value = float("-inf")

            for index, candidate in enumerate(remaining):
                redundancy = max(
                    self._cosine_similarity(candidate.embedding or [], chosen.embedding or [])
                    for chosen in selected
                )
                mmr_score = lambda_param * candidate.score - (1 - lambda_param) * redundancy
                if mmr_score > best_value:
                    best_value = mmr_score
                    best_index = index

            selected.append(remaining.pop(best_index))

        filtered = [chunk for chunk in selected if chunk.score >= 0.15]
        if not filtered and selected and selected[0].score > 0:
            return [selected[0]]
        return filtered

    def _score_sources(self, candidates: List[RetrievedChunk]) -> Dict[str, float]:
        grouped: Dict[str, List[RetrievedChunk]] = defaultdict(list)
        for candidate in candidates:
            grouped[candidate.source].append(candidate)

        source_scores: Dict[str, float] = {}
        for source, chunks in grouped.items():
            ranked = sorted(chunks, key=lambda chunk: chunk.score, reverse=True)
            top_scores = [chunk.score for chunk in ranked[:4]]
            max_score = top_scores[0]
            average_top = sum(top_scores) / len(top_scores)
            supportive_hits = sum(1 for score in top_scores if score >= 0.24)
            support_score = supportive_hits / max(len(top_scores), 1)
            source_scores[source] = round(
                (0.5 * max_score) + (0.35 * average_top) + (0.15 * support_score),
                4,
            )

        return source_scores

    def _select_relevant_sources(self, source_scores: Dict[str, float], top_k: int) -> set[str]:
        if not source_scores:
            return set()

        ranked = sorted(source_scores.items(), key=lambda item: item[1], reverse=True)
        best_score = ranked[0][1]
        max_sources = min(len(ranked), max(2, top_k // 2 + 2))
        threshold = max(0.18, best_score * 0.62)

        selected = {
            source
            for source, score in ranked[:max_sources]
            if score >= threshold
        }

        if not selected:
            return {ranked[0][0]}
        return selected
