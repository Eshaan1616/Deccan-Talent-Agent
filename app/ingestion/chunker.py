"""
Document chunking with overlap for better retrieval.
"""
import re
from typing import List, Dict

class DocumentChunker:
    """
    Chunk documents into retrievable pieces.
    
    Strategy: Sentence-based chunking with overlap
    - Preserves semantic coherence
    - Overlap ensures context not lost at boundaries
    """
    
    def __init__(self, chunk_size: int = 900, overlap: int = 1):
        self.chunk_size = chunk_size
        self.overlap = overlap

    def chunk_by_structure(self, text: str) -> List[str]:
        """Split text by paragraph-like blocks and keep short headings with their body."""
        normalized = text.replace("\r\n", "\n")
        raw_blocks = [
            block.strip()
            for block in re.split(r"\n\s*\n+", normalized)
            if block.strip()
        ]

        blocks: List[str] = []
        index = 0
        while index < len(raw_blocks):
            block = raw_blocks[index]
            if self._is_heading_like(block) and index + 1 < len(raw_blocks):
                block = f"{block}\n\n{raw_blocks[index + 1]}"
                index += 1
            blocks.append(block)
            index += 1

        chunks: List[str] = []
        current_blocks: List[str] = []
        current_length = 0

        for block in blocks:
            block_length = len(block)
            if current_blocks and current_length + block_length > self.chunk_size:
                chunks.append("\n\n".join(current_blocks).strip())
                current_blocks = self._tail_overlap(current_blocks)
                current_length = sum(len(item) for item in current_blocks)

            current_blocks.append(block)
            current_length += block_length

        if current_blocks:
            chunks.append("\n\n".join(current_blocks).strip())

        return chunks

    def _tail_overlap(self, blocks: List[str]) -> List[str]:
        if self.overlap <= 0:
            return []
        return list(blocks[-self.overlap :])

    def _is_heading_like(self, block: str) -> bool:
        if len(block) > 120:
            return False
        if "\n" in block:
            return False
        letters = re.sub(r"[^A-Za-z]+", "", block)
        if not letters:
            return False
        uppercase_ratio = sum(1 for ch in letters if ch.isupper()) / len(letters)
        title_like = bool(re.match(r"^[A-Z][A-Za-z0-9 .,'()/-]+$", block))
        return uppercase_ratio > 0.6 or title_like
    
    def chunk_document(self, doc: Dict) -> List[Dict]:
        """Chunk document into retrievable pieces with metadata"""
        chunks = self.chunk_by_structure(doc['content'])
        
        return [
            {
                'text': chunk,
                'source': doc['filename'],
                'chunk_id': idx,
                'total_chunks': len(chunks),
                'document_type': doc.get('file_type'),
                'section_title': self._extract_section_title(chunk),
            }
            for idx, chunk in enumerate(chunks)
        ]

    def _extract_section_title(self, chunk: str) -> str | None:
        for line in chunk.splitlines():
            stripped = line.strip()
            if not stripped:
                continue
            if self._is_heading_like(stripped):
                return stripped
            break
        return None
