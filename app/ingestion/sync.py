from pathlib import Path

from app.ingestion.chunker import DocumentChunker
from app.ingestion.extractors import DocumentExtractionError, UnsupportedDocumentTypeError
from app.ingestion.loader import DocumentLoader
from app.ingestion.store import VectorStore


def reindex_uploads(vector_store: VectorStore, loader: DocumentLoader | None = None):
    loader = loader or DocumentLoader()
    chunker = DocumentChunker()
    upload_paths = sorted(path for path in loader.upload_dir.glob("*") if path.is_file())

    vector_store.clear()
    for path in upload_paths:
        if path.suffix.lower() not in loader.supported_extensions:
            continue
        try:
            document = loader.load_file(str(path))
            chunks = chunker.chunk_document(document)
            vector_store.add_chunks(chunks)
        except (UnsupportedDocumentTypeError, DocumentExtractionError):
            continue
