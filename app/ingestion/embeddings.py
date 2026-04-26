"""
Embedding generation for semantic search.
"""
from functools import lru_cache
from typing import List

from sentence_transformers import SentenceTransformer


@lru_cache
def get_embedding_model() -> SentenceTransformer:
    return SentenceTransformer("all-MiniLM-L6-v2")


class EmbeddingService:
    """Generate local embeddings with sentence-transformers."""

    def __init__(self):
        self.model = "all-MiniLM-L6-v2"
        self.client = get_embedding_model()

    def embed_text(self, text: str) -> List[float]:
        embedding = self.client.encode(text, convert_to_numpy=True, normalize_embeddings=True)
        return embedding.tolist()

    def embed_texts(self, texts: List[str]) -> List[List[float]]:
        embeddings = self.client.encode(texts, convert_to_numpy=True, normalize_embeddings=True)
        return embeddings.tolist()
