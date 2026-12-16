"""KAOS Research Engine V3.3 — Universal 3D Asset & Runtime Dependency Recovery Pipeline.

Resumable, SQLite-backed, integrity-verified (GLB magic bytes, glTF JSON + external buffer/image
parsing, Pillow image verification, SHA-256) recovery engine for Three.js / WebGL / Next.js mirrors.
Respects public-only access (never bypasses auth/CAPTCHA/WAF/403).
"""
from __future__ import annotations

import asyncio
import hashlib
import io
import json
import mimetypes
import re
import sqlite3
import struct
import sys
import time
from datetime import UTC, datetime
from pathlib import Path
from typing import Any
from urllib.parse import urljoin, urlsplit

import httpx
from PIL import Image

ENGINE_DIR = Path(__file__).resolve().parent.parent
if str(ENGINE_DIR) not in sys.path:
    sys.path.insert(0, str(ENGINE_DIR))

from storage import atomic_write_text  # noqa: E402

MIME_OVERRIDES: dict[str, str] = {
    ".glb": "model/gltf-binary",
    ".gltf": "model/gltf+json",
    ".bin": "application/octet-stream",
    ".ktx2": "image/ktx2",
    ".webp": "image/webp",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".svg": "image/svg+xml",
    ".js": "application/javascript; charset=utf-8",
    ".mjs": "application/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".html": "text/html; charset=utf-8",
    ".woff2": "font/woff2",
}

HTML_DEP_RE = re.compile(r'(?:src|href)=["\']([^"\'#]+)["\']', re.I)


def guess_mime(path_str: str, header_ct: str = "") -> str:
    ext = Path(urlsplit(path_str).path).suffix.lower()
    if ext in MIME_OVERRIDES:
        return MIME_OVERRIDES[ext]
    if header_ct:
        return header_ct.split(";")[0].strip()
    guessed, _ = mimetypes.guess_type(path_str)
    return guessed or "application/octet-stream"


def validate_glb_deep(data: bytes) -> dict[str, Any]:
    """Deep physical validation of binary GLB 2.0 container & JSON chunk (meshes, vertices, skins, animations)."""
    if not data:
        return {"valid": False, "error": "empty_bytes"}
    if data[:15].lstrip().lower().startswith((b"<!doctype", b"<html")):
        return {"valid": False, "error": "html_saved_as_glb"}
    if len(data) < 20 or data[:4] != b"glTF":
        return {"valid": False, "error": "invalid_glb_magic"}
    version, declared_len = struct.unpack_from("<II", data, 4)
    if version != 2 or declared_len > len(data):
        return {"valid": False, "error": f"invalid_or_truncated_glb:v={version},declared={declared_len},actual={len(data)}"}
    chunk_len, chunk_type = struct.unpack_from("<II", data, 12)
    if chunk_type != 0x4E4F534A:
        return {"valid": False, "error": "first_chunk_not_json"}
    try:
        gltf = json.loads(data[20 : 20 + chunk_len].decode("utf-8"))
    except Exception as exc:
        return {"valid": False, "error": f"glb_json_error:{exc}"}
    if not isinstance(gltf, dict) or "asset" not in gltf:
        return {"valid": False, "error": "missing_asset_header"}
    accessors = gltf.get("accessors") or []
    meshes = gltf.get("meshes") or []
    vertices = 0
    for mesh in meshes:
        for prim in mesh.get("primitives") or []:
            pos = (prim.get("attributes") or {}).get("POSITION")
            if isinstance(pos, int) and 0 <= pos < len(accessors):
                vertices += int(accessors[pos].get("count") or 0)
    skins = gltf.get("skins") or []
    anims = gltf.get("animations") or []
    return {
        "valid": True,
        "version": version,
        "meshes": len(meshes),
        "vertices": vertices,
        "skins": len(skins),
        "joints": sum(len(s.get("joints") or []) for s in skins if isinstance(s, dict)),
        "animations": len(anims),
    }


def validate_asset_bytes(path_str: str, data: bytes) -> tuple[bool, str, list[str]]:
    """Validates physical integrity of recovered bytes and extracts nested dependencies."""
    if not data:
        return False, "empty_bytes", []
    ext = Path(urlsplit(path_str).path).suffix.lower()
    nested: list[str] = []

    if ext == ".glb":
        res = validate_glb_deep(data)
        if not res.get("valid"):
            return False, str(res.get("error", "invalid_glb")), []
        return True, f"glb_ok:m={res['meshes']},v={res['vertices']},a={res['animations']}", []

    if ext == ".gltf":
        try:
            obj = json.loads(data.decode("utf-8"))
            if not isinstance(obj, dict) or "asset" not in obj:
                return False, "invalid_gltf_json", []
            base_dir = path_str.rsplit("/", 1)[0] + "/"
            for buf in obj.get("buffers") or []:
                uri = buf.get("uri") if isinstance(buf, dict) else None
                if isinstance(uri, str) and uri and not uri.startswith("data:"):
                    nested.append(urljoin(base_dir, uri))
            for img in obj.get("images") or []:
                uri = img.get("uri") if isinstance(img, dict) else None
                if isinstance(uri, str) and uri and not uri.startswith("data:"):
                    nested.append(urljoin(base_dir, uri))
            return True, "gltf_ok", nested
        except Exception as exc:
            return False, f"gltf_parse_error:{exc}", []

    if ext in {".webp", ".png", ".jpg", ".jpeg"}:
        try:
            with Image.open(io.BytesIO(data)) as im:
                im.verify()
            return True, "image_ok", []
        except Exception as exc:
            return False, f"image_corrupt:{exc}", []

    if ext == ".json":
        try:
            json.loads(data.decode("utf-8"))
            return True, "json_ok", []
        except Exception as exc:
            return False, f"json_corrupt:{exc}", []

    if ext == ".html":
        txt = data.decode("utf-8", errors="replace")
        base_dir = path_str.rsplit("/", 1)[0] + "/"
        for m in HTML_DEP_RE.findall(txt):
            if m.startswith(("http://", "https://", "data:", "mailto:", "javascript:")):
                continue
            dep = m if m.startswith("/") else urljoin(base_dir, m)
            nested.append(urlsplit(dep).path)
        return True, "html_ok", nested

    return True, "binary_ok", []


class Asset3DRecoveryQueue:
    """Persistent SQLite queue for resumable 3D asset & dependency recovery."""

    def __init__(self, db_path: Path) -> None:
        self.db_path = db_path
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self.conn = sqlite3.connect(db_path, timeout=30.0)
        self.conn.row_factory = sqlite3.Row
        self.conn.execute("PRAGMA journal_mode=WAL")
        self.conn.execute("PRAGMA synchronous=NORMAL")
        self.conn.execute(
            """CREATE TABLE IF NOT EXISTS recovery_queue (
                rel_path TEXT PRIMARY KEY,
                category TEXT NOT NULL,
                priority INTEGER NOT NULL DEFAULT 50,
                state TEXT NOT NULL DEFAULT 'pending',
                http_status INTEGER DEFAULT 0,
                content_type TEXT DEFAULT '',
                bytes INTEGER DEFAULT 0,
                sha256 TEXT DEFAULT '',
                validation_note TEXT DEFAULT '',
                local_rel_file TEXT DEFAULT '',
                attempts INTEGER DEFAULT 0,
                updated_at TEXT DEFAULT ''
            )"""
        )
        self.conn.execute("CREATE INDEX IF NOT EXISTS idx_rq_state_prio ON recovery_queue(state, priority)")
        self.conn.commit()

    def enqueue_many(self, items: list[tuple[str, str, int]]) -> int:
        now = datetime.now(UTC).isoformat()
        cur = self.conn.executemany(
            "INSERT OR IGNORE INTO recovery_queue (rel_path, category, priority, state, updated_at) VALUES (?, ?, ?, 'pending', ?)",
            [(p, c, pr, now) for p, c, pr in items],
        )
        self.conn.commit()
        return cur.rowcount

    def fetch_pending(self, limit: int = 200) -> list[dict[str, Any]]:
        rows = self.conn.execute(
            "SELECT rel_path, category, priority, attempts FROM recovery_queue WHERE state='pending' ORDER BY priority ASC, rel_path ASC LIMIT ?",
            (limit,),
        ).fetchall()
        return [dict(r) for r in rows]

    def mark_result(
        self,
        rel_path: str,
        *,
        state: str,
        http_status: int = 0,
        content_type: str = "",
        n_bytes: int = 0,
        sha256: str = "",
        validation_note: str = "",
        local_rel_file: str = "",
    ) -> None:
        self.conn.execute(
            """UPDATE recovery_queue
               SET state=?, http_status=?, content_type=?, bytes=?, sha256=?,
                   validation_note=?, local_rel_file=?, attempts=attempts+1, updated_at=?
               WHERE rel_path=?""",
            (
                state,
                http_status,
                content_type,
                n_bytes,
                sha256,
                validation_note,
                local_rel_file,
                datetime.now(UTC).isoformat(),
                rel_path,
            ),
        )

    def commit(self) -> None:
        self.conn.commit()

    def summary(self) -> dict[str, Any]:
        by_state = {
            r["state"]: r["cnt"]
            for r in self.conn.execute("SELECT state, COUNT(*) AS cnt FROM recovery_queue GROUP BY state").fetchall()
        }
        by_cat: dict[str, dict[str, int]] = {}
        for r in self.conn.execute(
            "SELECT category, state, COUNT(*) AS cnt, COALESCE(SUM(bytes),0) AS b FROM recovery_queue GROUP BY category, state"
        ).fetchall():
            d = by_cat.setdefault(r["category"], {"total": 0, "success": 0, "pending": 0, "not_found": 0, "failed": 0, "bytes": 0})
            d[r["state"]] = d.get(r["state"], 0) + r["cnt"]
            d["total"] += r["cnt"]
            if r["state"] == "success":
                d["bytes"] += r["b"]
        return {"by_state": by_state, "by_category": by_cat}

    def iter_success(self) -> list[dict[str, Any]]:
        return [
            dict(r)
            for r in self.conn.execute(
                "SELECT rel_path, category, content_type, bytes, sha256, local_rel_file FROM recovery_queue WHERE state='success'"
            ).fetchall()
        ]

    def close(self) -> None:
        self.conn.close()


def _safe_rel_target(local_dir: Path, rel_path: str) -> tuple[Path, str]:
    clean = rel_path.lstrip("/")
    if not clean or ".." in Path(clean).parts:
        clean = hashlib.sha256(rel_path.encode("utf-8")).hexdigest()[:20]
    target = local_dir / "recovered-assets" / clean
    return target, str(Path("recovered-assets") / clean).replace("\\", "/")


async def run_resumable_3d_recovery(
    local_dir: Path,
    origin: str,
    seed_items: list[tuple[str, str, int]],
    *,
    concurrency: int = 10,
    batch_size: int = 250,
    max_items: int = 0,
) -> dict[str, Any]:
    """Runs resumable, integrity-verified async recovery and syncs recovered-manifest.json."""
    db_path = local_dir / "logs" / "recovery-3d.sqlite"
    q = Asset3DRecoveryQueue(db_path)
    q.enqueue_many(seed_items)

    # Pre-mark files that already exist physically & pass validation
    existing_checked = 0
    for row in q.fetch_pending(limit=20000):
        fp, rel_f = _safe_rel_target(local_dir, row["rel_path"])
        if fp.is_file() and fp.stat().st_size > 0:
            raw = fp.read_bytes()
            ok, note, nested = validate_asset_bytes(row["rel_path"], raw)
            if ok:
                q.mark_result(
                    row["rel_path"],
                    state="success",
                    http_status=200,
                    content_type=guess_mime(row["rel_path"]),
                    n_bytes=len(raw),
                    sha256=hashlib.sha256(raw).hexdigest(),
                    validation_note=note,
                    local_rel_file=rel_f,
                )
                if nested:
                    q.enqueue_many([(n, row["category"], row["priority"]) for n in nested])
                existing_checked += 1
    if existing_checked:
        q.commit()

    started = time.monotonic()
    processed_session = 0
    sem = asyncio.Semaphore(concurrency)
    limits = httpx.Limits(max_connections=concurrency + 4, max_keepalive_connections=concurrency)

    async with httpx.AsyncClient(
        headers={"User-Agent": "KAOS-Research/3.3 (+https://kaos.local)"},
        timeout=25.0,
        follow_redirects=True,
        limits=limits,
    ) as client:
        while True:
            if max_items > 0 and processed_session >= max_items:
                break
            take = batch_size if max_items <= 0 else min(batch_size, max_items - processed_session)
            batch = q.fetch_pending(limit=take)
            if not batch:
                break

            nested_to_add: list[tuple[str, str, int]] = []

            async def _fetch_one(item: dict[str, Any]) -> None:
                rel_p = item["rel_path"]
                url = origin.rstrip("/") + rel_p
                async with sem:
                    for attempt in range(3):
                        try:
                            resp = await client.get(url)
                            st = resp.status_code
                            if st == 200:
                                raw = resp.content
                                ok, note, nested = validate_asset_bytes(rel_p, raw)
                                if not ok:
                                    q.mark_result(rel_p, state="failed", http_status=st, validation_note=note)
                                    return
                                fp, rel_f = _safe_rel_target(local_dir, rel_p)
                                fp.parent.mkdir(parents=True, exist_ok=True)
                                fp.write_bytes(raw)
                                mime = guess_mime(rel_p, resp.headers.get("content-type", ""))
                                q.mark_result(
                                    rel_p,
                                    state="success",
                                    http_status=200,
                                    content_type=mime,
                                    n_bytes=len(raw),
                                    sha256=hashlib.sha256(raw).hexdigest(),
                                    validation_note=note,
                                    local_rel_file=rel_f,
                                )
                                for n in nested:
                                    nested_to_add.append((n, item["category"], item["priority"]))
                                return
                            if st in (404, 410):
                                q.mark_result(rel_p, state="not_found", http_status=st, validation_note=f"http_{st}")
                                return
                            if st in (401, 403):
                                # Never bypass access controls
                                q.mark_result(rel_p, state="failed", http_status=st, validation_note=f"access_denied_{st}")
                                return
                            if st in (429, 500, 502, 503, 504) and attempt < 2:
                                await asyncio.sleep(1.5 * (attempt + 1))
                                continue
                            q.mark_result(rel_p, state="failed", http_status=st, validation_note=f"http_{st}")
                            return
                        except Exception as exc:
                            if attempt < 2:
                                await asyncio.sleep(1.0 * (attempt + 1))
                                continue
                            q.mark_result(rel_p, state="failed", http_status=0, validation_note=f"exc:{type(exc).__name__}")
                            return

            await asyncio.gather(*(_fetch_one(it) for it in batch))
            q.commit()
            if nested_to_add:
                q.enqueue_many(nested_to_add)
            processed_session += len(batch)
            elapsed = max(0.1, time.monotonic() - started)
            rate = processed_session / elapsed
            snap = q.summary()
            rem = snap["by_state"].get("pending", 0)
            ok_cnt = snap["by_state"].get("success", 0)
            nf_cnt = snap["by_state"].get("not_found", 0)
            fail_cnt = snap["by_state"].get("failed", 0)
            print(
                f"[3D-RECOVERY] ok={ok_cnt} rem={rem} 404={nf_cnt} fail={fail_cnt} rate={rate:.1f}/s",
                flush=True,
            )

    # Sync all recovered assets into recovered-manifest.json (preserving existing API cache entries!)
    man_p = local_dir / "recovered-manifest.json"
    manifest: dict[str, Any] = {"assets": {}, "apis": {}}
    if man_p.is_file():
        try:
            manifest = json.loads(man_p.read_text(encoding="utf-8"))
        except Exception:
            manifest = {"assets": {}, "apis": {}}
    manifest.setdefault("assets", {})
    manifest.setdefault("apis", {})

    for r in q.iter_success():
        manifest["assets"][r["rel_path"]] = {
            "file": r["local_rel_file"],
            "content_type": r["content_type"] or guess_mime(r["rel_path"]),
            "bytes": r["bytes"],
            "sha256": r["sha256"],
            "category": r["category"],
        }
    atomic_write_text(man_p, json.dumps(manifest, ensure_ascii=False, indent=2))

    final_summary = q.summary()
    q.close()
    return {
        "completed_at_utc": datetime.now(UTC).isoformat(),
        "elapsed_s": round(time.monotonic() - started, 2),
        "processed_session": processed_session,
        "manifest_total_assets": len(manifest["assets"]),
        "summary": final_summary,
    }
