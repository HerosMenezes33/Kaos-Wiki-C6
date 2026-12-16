"""Modular V3 Adapters — HTML, Streaming Download, Assets, Docs, APIs, Media, Maps/3D, WARC, Search/Graph, Diff."""
from __future__ import annotations

import hashlib
import io
import json
import os
import sqlite3
from pathlib import Path
from typing import Any

import httpx
import networkx as nx
from PIL import Image

try:
    import blake3
except ImportError:
    blake3 = None  # type: ignore[assignment]

try:
    from selectolax.lexbor import LexborHTMLParser as SelectolaxParser
except ImportError:
    try:
        from selectolax.parser import HTMLParser as SelectolaxParser
    except ImportError:
        SelectolaxParser = None  # type: ignore[assignment]

try:
    import trafilatura
except ImportError:
    trafilatura = None  # type: ignore[assignment]

try:
    import extruct
except ImportError:
    extruct = None  # type: ignore[assignment]

try:
    import pdfplumber
except ImportError:
    pdfplumber = None  # type: ignore[assignment]

try:
    from pypdf import PdfReader
except ImportError:
    PdfReader = None  # type: ignore[assignment]

try:
    import docx as python_docx
except ImportError:
    python_docx = None  # type: ignore[assignment]

try:
    import duckdb
except ImportError:
    duckdb = None  # type: ignore[assignment]

try:
    import polars as pl
except ImportError:
    pl = None  # type: ignore[assignment]

try:
    from deepdiff import DeepDiff
except ImportError:
    DeepDiff = None  # type: ignore[assignment]

try:
    from warcio.archiveiterator import ArchiveIterator
    from warcio.statusandheaders import StatusAndHeaders
    from warcio.warcwriter import WARCWriter
except ImportError:
    WARCWriter = None  # type: ignore[assignment]
    ArchiveIterator = None  # type: ignore[assignment]
    StatusAndHeaders = None  # type: ignore[assignment]

try:
    import trimesh
except ImportError:
    trimesh = None  # type: ignore[assignment]

try:
    import yt_dlp
except ImportError:
    yt_dlp = None  # type: ignore[assignment]


def compute_hashes(data: bytes) -> dict[str, str]:
    out = {"sha256": hashlib.sha256(data).hexdigest()}
    if blake3 is not None:
        out["blake3"] = blake3.blake3(data).hexdigest()
    return out


def compute_file_hashes(path: Path) -> dict[str, str]:
    h_sha = hashlib.sha256()
    h_b3 = blake3.blake3() if blake3 is not None else None
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h_sha.update(chunk)
            if h_b3 is not None:
                h_b3.update(chunk)
    out = {"sha256": h_sha.hexdigest()}
    if h_b3 is not None:
        out["blake3"] = h_b3.hexdigest()
    return out


class StaticHtmlAdapter:
    """Fast local HTML extraction using Selectolax + Trafilatura + Extruct."""

    @staticmethod
    def parse(html: str, url: str) -> dict[str, Any]:
        title = ""
        headings: list[str] = []
        tables_count = 0
        links_count = 0
        images_count = 0

        if SelectolaxParser is not None:
            tree = SelectolaxParser(html)
            tnode = tree.css_first("title")
            title = tnode.text(strip=True) if tnode else ""
            headings = [h.text(strip=True) for h in tree.css("h1, h2, h3") if h.text(strip=True)][:40]
            tables_count = len(tree.css("table"))
            links_count = len(tree.css("a[href]"))
            images_count = len(tree.css("img"))

        markdown = ""
        if trafilatura is not None:
            try:
                markdown = trafilatura.extract(
                    html,
                    url=url,
                    output_format="markdown",
                    include_tables=True,
                    include_links=True,
                ) or ""
            except Exception:
                markdown = ""

        structured: dict[str, Any] = {}
        if extruct is not None:
            try:
                raw = extruct.extract(html, base_url=url, syntaxes=["json-ld", "opengraph", "microdata"])
                structured = {k: v for k, v in raw.items() if v}
            except Exception:
                structured = {}

        return {
            "url": url,
            "title": title,
            "headings": headings,
            "tables_count": tables_count,
            "links_count": links_count,
            "images_count": images_count,
            "markdown": markdown,
            "structured_metadata": structured,
        }


class StreamingDownloadAdapter:
    """Streaming file downloader with HTTP Range resume, atomic finalize, and SHA-256+BLAKE3."""

    @staticmethod
    async def download_resumable(
        client: httpx.AsyncClient,
        url: str,
        dest: Path,
        *,
        chunk_size: int = 128 * 1024,
        max_bytes: int = 250 * 1024 * 1024,
    ) -> dict[str, Any]:
        dest.parent.mkdir(parents=True, exist_ok=True)
        part = dest.with_name(f"{dest.name}.part")
        existing_size = part.stat().st_size if part.is_file() else 0
        headers: dict[str, str] = {}
        if existing_size > 0:
            headers["Range"] = f"bytes={existing_size}-"

        resumed = False
        async with client.stream("GET", url, headers=headers, follow_redirects=True) as resp:
            if resp.status_code == 206 and existing_size > 0:
                resumed = True
                mode = "ab"
            elif resp.status_code == 200:
                existing_size = 0
                mode = "wb"
            elif resp.status_code == 416 and existing_size > 0:
                os.replace(part, dest)
                hashes = compute_file_hashes(dest)
                return {
                    "url": url,
                    "local_path": str(dest),
                    "bytes": dest.stat().st_size,
                    "resumed": True,
                    "http_status": 206,
                    **hashes,
                }
            else:
                raise httpx.HTTPStatusError(f"HTTP {resp.status_code}", request=resp.request, response=resp)

            total = existing_size
            with part.open(mode) as fh:
                async for chunk in resp.aiter_bytes(chunk_size):
                    total += len(chunk)
                    if total > max_bytes:
                        raise ValueError(f"Download exceeded safety cap ({max_bytes} bytes)")
                    fh.write(chunk)

        os.replace(part, dest)
        hashes = compute_file_hashes(dest)
        return {
            "url": url,
            "local_path": str(dest),
            "bytes": dest.stat().st_size,
            "resumed": resumed,
            "http_status": resp.status_code,
            **hashes,
        }


class AssetAdapter:
    """Validates original image assets physically via Pillow (zero destructive recompression)."""

    @staticmethod
    def inspect_image(path: Path) -> dict[str, Any]:
        if not path.is_file() or path.stat().st_size == 0:
            return {"valid": False, "path": str(path), "error": "empty_or_missing"}
        ext = path.suffix.lower()
        if ext == ".svg":
            head = path.read_bytes()[:512].lower()
            valid = b"<svg" in head
            return {"valid": valid, "path": str(path), "format": "SVG", "bytes": path.stat().st_size}
        try:
            with Image.open(path) as img:
                img.verify()
            with Image.open(path) as img2:
                w, h = img2.size
                return {
                    "valid": w > 0 and h > 0,
                    "path": str(path),
                    "format": img2.format,
                    "mode": img2.mode,
                    "width": w,
                    "height": h,
                    "bytes": path.stat().st_size,
                }
        except Exception as exc:
            return {"valid": False, "path": str(path), "error": str(exc), "bytes": path.stat().st_size}


class DocumentAdapter:
    """Extracts text, metadata, and tables from PDF, DOCX, and plain text documents."""

    @staticmethod
    def extract(path: Path) -> dict[str, Any]:
        if not path.is_file():
            return {"ok": False, "path": str(path), "error": "file_not_found"}
        ext = path.suffix.lower()
        hashes = compute_file_hashes(path)

        if ext == ".pdf":
            pages_text: list[str] = []
            tables: list[list[list[str | None]]] = []
            if pdfplumber is not None:
                with pdfplumber.open(path) as pdf:
                    for page in pdf.pages:
                        pages_text.append(page.extract_text() or "")
                        for tbl in page.extract_tables() or []:
                            tables.append(tbl)
            elif PdfReader is not None:
                reader = PdfReader(str(path))
                for page in reader.pages:
                    pages_text.append(page.extract_text() or "")
            else:
                return {"ok": False, "path": str(path), "error": "no_pdf_library"}
            return {
                "ok": True,
                "format": "pdf",
                "path": str(path),
                "pages": len(pages_text),
                "text": "\n\n".join(pages_text).strip(),
                "tables_count": len(tables),
                "tables": tables[:20],
                **hashes,
            }

        if ext == ".docx":
            if python_docx is None:
                return {"ok": False, "path": str(path), "error": "python-docx_missing"}
            doc = python_docx.Document(str(path))
            paras = [p.text.strip() for p in doc.paragraphs if p.text.strip()]
            tbls = [[[cell.text.strip() for cell in row.cells] for row in t.rows] for t in doc.tables]
            return {
                "ok": True,
                "format": "docx",
                "path": str(path),
                "paragraphs": len(paras),
                "text": "\n\n".join(paras),
                "tables_count": len(tbls),
                "tables": tbls[:20],
                **hashes,
            }

        text = path.read_text(encoding="utf-8", errors="replace")
        return {
            "ok": True,
            "format": ext.lstrip(".") or "text",
            "path": str(path),
            "text": text,
            "chars": len(text),
            **hashes,
        }


class ApiAdapter:
    """Public JSON API extractor with pagination support + DuckDB/Polars analytical export."""

    @staticmethod
    async def fetch_json(
        client: httpx.AsyncClient,
        url: str,
        *,
        max_pages: int = 5,
    ) -> dict[str, Any]:
        collected: list[Any] = []
        pages_fetched = 0
        next_url: str | None = url
        seen: set[str] = set()

        while next_url and pages_fetched < max_pages and next_url not in seen:
            seen.add(next_url)
            resp = await client.get(next_url, follow_redirects=True)
            if resp.status_code >= 400:
                return {
                    "ok": False,
                    "url": next_url,
                    "http_status": resp.status_code,
                    "pages_fetched": pages_fetched,
                    "records": collected,
                }
            payload = resp.json()
            pages_fetched += 1
            if isinstance(payload, list):
                collected.extend(payload)
                next_url = None
            elif isinstance(payload, dict):
                items = payload.get("items") or payload.get("results") or payload.get("data")
                if isinstance(items, list):
                    collected.extend(items)
                else:
                    collected.append(payload)
                nxt = payload.get("next") or payload.get("next_url")
                next_url = str(nxt) if isinstance(nxt, str) and nxt.startswith(("http://", "https://")) else None
            else:
                collected.append(payload)
                next_url = None

        return {
            "ok": True,
            "url": url,
            "pages_fetched": pages_fetched,
            "records_count": len(collected),
            "records": collected,
        }

    @staticmethod
    def export_analytical(records: list[dict[str, Any]], out_dir: Path, stem: str = "dataset") -> dict[str, str]:
        out_dir.mkdir(parents=True, exist_ok=True)
        artifacts: dict[str, str] = {}
        jsonl_path = out_dir / f"{stem}.jsonl"
        with jsonl_path.open("w", encoding="utf-8") as fh:
            for rec in records:
                fh.write(json.dumps(rec, ensure_ascii=False) + "\n")
        artifacts["jsonl"] = str(jsonl_path)

        if records and pl is not None:
            try:
                df = pl.DataFrame(records)
                pq = out_dir / f"{stem}.parquet"
                csv = out_dir / f"{stem}.csv"
                df.write_parquet(pq)
                df.write_csv(csv)
                artifacts["parquet"] = str(pq)
                artifacts["csv"] = str(csv)
            except Exception:
                pass
        elif records and duckdb is not None:
            try:
                pq = out_dir / f"{stem}.parquet"
                con = duckdb.connect(":memory:")
                con.execute(f"COPY (SELECT * FROM read_json_auto('{jsonl_path.as_posix()}')) TO '{pq.as_posix()}' (FORMAT PARQUET)")
                con.close()
                artifacts["parquet"] = str(pq)
            except Exception:
                pass
        return artifacts


class MediaAdapter:
    """Authorized public media metadata & optional download adapter via yt-dlp (never bypasses DRM/auth)."""

    @staticmethod
    def probe_url(url: str) -> dict[str, Any]:
        if yt_dlp is None:
            return {"ok": False, "url": url, "error": "yt_dlp_not_installed"}
        opts = {
            "quiet": True,
            "no_warnings": True,
            "skip_download": True,
            "noplaylist": True,
            "extract_flat": False,
        }
        try:
            with yt_dlp.YoutubeDL(opts) as ydl:
                info = ydl.extract_info(url, download=False)
            return {
                "ok": True,
                "url": url,
                "title": info.get("title"),
                "duration": info.get("duration"),
                "uploader": info.get("uploader"),
                "ext": info.get("ext"),
                "formats_count": len(info.get("formats") or []),
                "subtitles_langs": sorted((info.get("subtitles") or {}).keys()),
                "drm_protected": bool(info.get("_has_drm")),
            }
        except Exception as exc:
            return {"ok": False, "url": url, "error": str(exc)}


class Map3DAdapter:
    """Inspects 3D meshes (GLTF/GLB/OBJ/STL) via trimesh and spatial bounds via Shapely."""

    @staticmethod
    def inspect_mesh(path: Path) -> dict[str, Any]:
        if not path.is_file():
            return {"ok": False, "path": str(path), "error": "file_not_found"}
        if trimesh is None:
            return {"ok": False, "path": str(path), "error": "trimesh_not_installed"}
        try:
            loaded = trimesh.load(str(path), force="mesh")
            bounds = loaded.bounds.tolist() if getattr(loaded, "bounds", None) is not None else None
            return {
                "ok": True,
                "path": str(path),
                "format": path.suffix.lower().lstrip("."),
                "vertices": int(len(loaded.vertices)),
                "faces": int(len(loaded.faces)),
                "is_watertight": bool(getattr(loaded, "is_watertight", False)),
                "bounds": bounds,
                **compute_file_hashes(path),
            }
        except Exception as exc:
            return {"ok": False, "path": str(path), "error": str(exc)}


class WarcArchiveAdapter:
    """Writes and verifies ISO 28500 WARC (.warc.gz) archives via warcio."""

    @staticmethod
    def write_records(warc_path: Path, entries: list[dict[str, Any]]) -> dict[str, Any]:
        if WARCWriter is None or StatusAndHeaders is None:
            return {"ok": False, "error": "warcio_not_installed"}
        warc_path.parent.mkdir(parents=True, exist_ok=True)
        written = 0
        with warc_path.open("wb") as fh:
            writer = WARCWriter(fh, gzip=True)
            for entry in entries:
                payload = entry["body"] if isinstance(entry["body"], bytes) else str(entry["body"]).encode("utf-8")
                http_headers = StatusAndHeaders(
                    f"{entry.get('status', 200)} OK",
                    [("Content-Type", entry.get("content_type", "text/html; charset=utf-8")), ("Content-Length", str(len(payload)))],
                    protocol="HTTP/1.1",
                )
                rec = writer.create_warc_record(
                    entry["url"],
                    "response",
                    payload=io.BytesIO(payload),
                    http_headers=http_headers,
                )
                writer.write_record(rec)
                written += 1
        return {"ok": True, "path": str(warc_path), "records_written": written, **compute_file_hashes(warc_path)}

    @staticmethod
    def verify_warc(warc_path: Path) -> dict[str, Any]:
        if ArchiveIterator is None:
            return {"ok": False, "error": "warcio_not_installed"}
        if not warc_path.is_file():
            return {"ok": False, "error": "warc_not_found"}
        count = 0
        urls: list[str] = []
        with warc_path.open("rb") as fh:
            for rec in ArchiveIterator(fh):
                if rec.rec_type == "response":
                    count += 1
                    uri = rec.rec_headers.get_header("WARC-Target-URI")
                    if uri:
                        urls.append(uri)
        return {"ok": count > 0, "path": str(warc_path), "response_records": count, "sample_urls": urls[:10]}


class SearchAndGraphAdapter:
    """Local offline SQLite FTS5 full-text search index + NetworkX Knowledge Graph."""

    @staticmethod
    def build_search_index(db_path: Path, docs: list[dict[str, Any]]) -> dict[str, Any]:
        db_path.parent.mkdir(parents=True, exist_ok=True)
        conn = sqlite3.connect(str(db_path))
        try:
            conn.execute("PRAGMA journal_mode=WAL")
            conn.execute("CREATE VIRTUAL TABLE IF NOT EXISTS docs_fts USING fts5(url, title, body, kind)")
            conn.execute("DELETE FROM docs_fts")
            conn.executemany(
                "INSERT INTO docs_fts(url, title, body, kind) VALUES (?, ?, ?, ?)",
                [(d.get("url", ""), d.get("title", ""), d.get("body", ""), d.get("kind", "page")) for d in docs],
            )
            conn.commit()
            return {"ok": True, "db_path": str(db_path), "indexed_docs": len(docs)}
        finally:
            conn.close()

    @staticmethod
    def query_search_index(db_path: Path, query: str, limit: int = 10) -> list[dict[str, Any]]:
        if not db_path.is_file():
            return []
        conn = sqlite3.connect(str(db_path))
        conn.row_factory = sqlite3.Row
        try:
            rows = conn.execute(
                "SELECT url, title, kind, snippet(docs_fts, 2, '[', ']', '...', 16) AS snippet "
                "FROM docs_fts WHERE docs_fts MATCH ? ORDER BY rank LIMIT ?",
                (query, limit),
            ).fetchall()
            return [dict(r) for r in rows]
        finally:
            conn.close()

    @staticmethod
    def build_knowledge_graph(out_path: Path, edges: list[tuple[str, str, str]]) -> dict[str, Any]:
        g = nx.DiGraph()
        for src, dst, rel in edges:
            g.add_edge(src, dst, relation=rel)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        payload = {
            "nodes_count": g.number_of_nodes(),
            "edges_count": g.number_of_edges(),
            "nodes": [{"id": n, "in_degree": g.in_degree(n), "out_degree": g.out_degree(n)} for n in g.nodes()],
            "edges": [{"source": u, "target": v, "relation": d.get("relation", "link")} for u, v, d in g.edges(data=True)],
        }
        out_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
        return {"ok": True, "path": str(out_path), "nodes": payload["nodes_count"], "edges": payload["edges_count"]}


class DiffComparatorAdapter:
    """Compares two JSON/structured sources using DeepDiff."""

    @staticmethod
    def compare(left: Any, right: Any) -> dict[str, Any]:
        if DeepDiff is None:
            return {"equal": left == right, "summary": "fallback_equality"}
        dd = DeepDiff(left, right, ignore_order=True)
        raw = json.loads(dd.to_json()) if dd else {}
        return {"equal": not bool(raw), "changes_keys": sorted(raw.keys()), "diff": raw}
