"""
Document extractors for different uploaded file types.
"""
from __future__ import annotations

import csv
import json
import re
from abc import ABC, abstractmethod
from html.parser import HTMLParser
from io import StringIO
from pathlib import Path

from docx import Document as DocxDocument
from pypdf import PdfReader


class UnsupportedDocumentTypeError(Exception):
    """Raised when no extractor exists for the uploaded file type."""


class DocumentExtractionError(Exception):
    """Raised when a document cannot be parsed into clean text."""


class BaseExtractor(ABC):
    supported_extensions: tuple[str, ...] = ()

    @abstractmethod
    def extract(self, file_path: Path) -> str:
        raise NotImplementedError


class PlainTextExtractor(BaseExtractor):
    supported_extensions = (".txt", ".md", ".rst")

    def extract(self, file_path: Path) -> str:
        try:
            return file_path.read_text(encoding="utf-8")
        except UnicodeDecodeError:
            try:
                return file_path.read_text(encoding="utf-8-sig")
            except Exception as exc:
                raise DocumentExtractionError(f"Could not decode {file_path.name} as text.") from exc
        except Exception as exc:
            raise DocumentExtractionError(f"Could not read {file_path.name}.") from exc


class PdfExtractor(BaseExtractor):
    supported_extensions = (".pdf",)

    def extract(self, file_path: Path) -> str:
        try:
            reader = PdfReader(str(file_path))
            pages = [page.extract_text() or "" for page in reader.pages]
        except Exception as exc:
            raise DocumentExtractionError(f"Could not extract text from {file_path.name}.") from exc

        text = "\n\n".join(page.strip() for page in pages if page.strip())
        if not text:
            raise DocumentExtractionError(f"No extractable text found in {file_path.name}.")
        return text


class DocxExtractor(BaseExtractor):
    supported_extensions = (".docx",)

    def extract(self, file_path: Path) -> str:
        try:
            document = DocxDocument(str(file_path))
        except Exception as exc:
            raise DocumentExtractionError(f"Could not open {file_path.name}.") from exc

        paragraphs = [paragraph.text.strip() for paragraph in document.paragraphs if paragraph.text.strip()]
        table_rows: list[str] = []
        for table in document.tables:
            for row in table.rows:
                cells = [cell.text.strip() for cell in row.cells if cell.text.strip()]
                if cells:
                    table_rows.append(" | ".join(cells))

        text = "\n\n".join(paragraphs + table_rows).strip()
        if not text:
            raise DocumentExtractionError(f"No extractable text found in {file_path.name}.")
        return text


class JsonExtractor(BaseExtractor):
    supported_extensions = (".json",)

    def extract(self, file_path: Path) -> str:
        try:
            data = json.loads(file_path.read_text(encoding="utf-8"))
        except Exception as exc:
            raise DocumentExtractionError(f"Could not parse {file_path.name} as JSON.") from exc

        return json.dumps(data, indent=2, ensure_ascii=False)


class CsvExtractor(BaseExtractor):
    supported_extensions = (".csv", ".tsv")

    def extract(self, file_path: Path) -> str:
        delimiter = "\t" if file_path.suffix.lower() == ".tsv" else ","
        try:
            with file_path.open("r", encoding="utf-8-sig", newline="") as handle:
                reader = csv.reader(handle, delimiter=delimiter)
                rows = [" | ".join(cell.strip() for cell in row if cell.strip()) for row in reader]
        except Exception as exc:
            raise DocumentExtractionError(f"Could not parse {file_path.name} as tabular text.") from exc

        text = "\n".join(row for row in rows if row.strip())
        if not text:
            raise DocumentExtractionError(f"No extractable text found in {file_path.name}.")
        return text


class HTMLTextExtractor(BaseExtractor):
    supported_extensions = (".html", ".htm")

    def extract(self, file_path: Path) -> str:
        try:
            html = file_path.read_text(encoding="utf-8")
        except UnicodeDecodeError:
            try:
                html = file_path.read_text(encoding="utf-8-sig")
            except Exception as exc:
                raise DocumentExtractionError(f"Could not decode {file_path.name} as HTML.") from exc
        except Exception as exc:
            raise DocumentExtractionError(f"Could not read {file_path.name}.") from exc

        parser = _HTMLToTextParser()
        parser.feed(html)
        parser.close()
        text = parser.get_text()
        if not text:
            raise DocumentExtractionError(f"No extractable text found in {file_path.name}.")
        return text


class ExtractorRegistry:
    def __init__(self):
        self._extractors: dict[str, BaseExtractor] = {}
        for extractor in (
            PlainTextExtractor(),
            PdfExtractor(),
            DocxExtractor(),
            JsonExtractor(),
            CsvExtractor(),
            HTMLTextExtractor(),
        ):
            for extension in extractor.supported_extensions:
                self._extractors[extension] = extractor

    @property
    def supported_extensions(self) -> tuple[str, ...]:
        return tuple(sorted(self._extractors.keys()))

    def extract(self, file_path: str | Path) -> str:
        path = Path(file_path)
        extractor = self._extractors.get(path.suffix.lower())
        if extractor is None:
            raise UnsupportedDocumentTypeError(
                f"Unsupported file type: {path.suffix or 'unknown'}. Supported types: {', '.join(self.supported_extensions)}"
            )
        return _normalize_extracted_text(extractor.extract(path))


def _normalize_extracted_text(text: str) -> str:
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    text = text.replace("\u0000", "")
    text = re.sub(r"[^\S\n]+", " ", text)
    text = re.sub(r"(\w)-\n(\w)", r"\1\2", text)
    text = re.sub(r"[ \t]+\n", "\n", text)
    text = _merge_soft_wrapped_lines(text)
    text = _normalize_paragraph_breaks(text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def _merge_soft_wrapped_lines(text: str) -> str:
    lines = [line.rstrip() for line in text.split("\n")]
    merged: list[str] = []

    for line in lines:
        stripped = line.strip()
        if not stripped:
            merged.append("")
            continue

        if not merged:
            merged.append(stripped)
            continue

        previous = merged[-1]
        if not previous:
            merged.append(stripped)
            continue

        if _should_join_lines(previous, stripped):
            merged[-1] = f"{previous} {stripped}".strip()
        else:
            merged.append(stripped)

    return "\n".join(merged)


def _should_join_lines(previous: str, current: str) -> bool:
    if _is_heading_like(current) or _is_bullet_like(current) or _is_table_like(current):
        return False
    if _is_heading_like(previous) or _is_bullet_like(previous) or _is_table_like(previous):
        return False
    if previous.endswith((".", ":", ";", "?", "!")):
        return False
    if len(previous) < 45:
        return False
    return True


def _normalize_paragraph_breaks(text: str) -> str:
    paragraphs = [
        _clean_paragraph(paragraph)
        for paragraph in re.split(r"\n\s*\n+", text)
        if paragraph.strip()
    ]
    return "\n\n".join(paragraph for paragraph in paragraphs if paragraph)


def _clean_paragraph(paragraph: str) -> str:
    lines = [line.strip() for line in paragraph.split("\n") if line.strip()]
    if not lines:
        return ""
    if len(lines) == 1:
        return lines[0]
    if any(_is_bullet_like(line) or _is_table_like(line) for line in lines):
        return "\n".join(lines)
    return " ".join(lines)


def _is_bullet_like(line: str) -> bool:
    return bool(re.match(r"^(?:[-*•]|\d+[.)])\s+", line))


def _is_table_like(line: str) -> bool:
    return "|" in line or "\t" in line


def _is_heading_like(line: str) -> bool:
    if len(line) > 120:
        return False
    letters = re.sub(r"[^A-Za-z]+", "", line)
    if not letters:
        return False
    uppercase_ratio = sum(1 for ch in letters if ch.isupper()) / len(letters)
    title_like = bool(re.match(r"^[A-Z][A-Za-z0-9 .,'()/_:-]+$", line))
    return uppercase_ratio > 0.6 or title_like


class _HTMLToTextParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self._buffer = StringIO()
        self._skip_depth = 0

    def handle_starttag(self, tag, attrs):
        if tag in {"script", "style"}:
            self._skip_depth += 1
        elif tag in {"p", "div", "section", "article", "br", "li", "tr", "h1", "h2", "h3", "h4", "h5", "h6"}:
            self._buffer.write("\n")

    def handle_endtag(self, tag):
        if tag in {"script", "style"} and self._skip_depth > 0:
            self._skip_depth -= 1
        elif tag in {"p", "div", "section", "article", "li", "tr", "h1", "h2", "h3", "h4", "h5", "h6"}:
            self._buffer.write("\n")

    def handle_data(self, data):
        if self._skip_depth == 0 and data.strip():
            self._buffer.write(data)
            self._buffer.write(" ")

    def get_text(self) -> str:
        return self._buffer.getvalue()
