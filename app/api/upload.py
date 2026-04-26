"""
Document upload and management endpoints.
"""
from pathlib import Path

from fastapi import APIRouter, UploadFile, File, HTTPException
from app.ingestion.extractors import DocumentExtractionError, UnsupportedDocumentTypeError
from app.ingestion.loader import DocumentLoader
from app.ingestion.chunker import DocumentChunker
from app.core import get_vector_store
from app.agent.schema import UploadResponse, StatsResponse

router = APIRouter()

loader = DocumentLoader()
chunker = DocumentChunker()

@router.post("/upload", response_model=UploadResponse)
async def upload_document(file: UploadFile = File(...)):
    """Upload and process document into chunks"""
    saved_path: str | None = None
    try:
        filename = Path(file.filename or "").name
        if Path(filename).suffix.lower() not in loader.supported_extensions:
            raise HTTPException(
                400,
                f"Unsupported file type. Supported types: {', '.join(loader.supported_extensions)}",
            )
        
        # Security: Check file size (max 10MB)
        content = await file.read()
        if len(content) > 10 * 1024 * 1024:
            raise HTTPException(400, "File too large. Maximum size is 10MB")
        
        saved_path = loader.save_upload(filename, content)
        
        doc = loader.load_file(saved_path)
        chunks = chunker.chunk_document(doc)
        
        vector_store = get_vector_store()
        vector_store.add_chunks(chunks)
        
        return UploadResponse(
            filename=filename,
            chunks_created=len(chunks),
            message=f"Successfully processed {filename}"
        )
    except (UnsupportedDocumentTypeError, DocumentExtractionError) as exc:
        if saved_path:
            path = Path(saved_path)
            if path.exists():
                path.unlink()
        raise HTTPException(400, str(exc))
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(500, str(e))

@router.get("/documents", response_model=StatsResponse)
async def get_documents():
    """Get knowledge base statistics"""
    vector_store = get_vector_store()
    stats = vector_store.get_stats()
    return StatsResponse(**stats)

@router.delete("/documents")
async def clear_documents():
    """Clear all documents"""
    vector_store = get_vector_store()
    vector_store.clear()
    loader.clear_uploads()
    return {"message": "All documents cleared"}


@router.delete("/documents/{filename}")
async def delete_document(filename: str):
    """Delete a single uploaded document and its indexed chunks."""
    normalized = Path(filename).name
    vector_store = get_vector_store()
    stats = vector_store.get_stats()
    if normalized not in stats["sources"]:
        raise HTTPException(404, "Document not found")

    vector_store.delete_source(normalized)
    loader.delete_upload(normalized)
    return {"message": f"Deleted {normalized}"}
