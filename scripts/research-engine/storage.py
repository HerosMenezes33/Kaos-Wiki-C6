"""Durable SQLite WAL storage, SHA-256 blob deduplication, and atomic mirror sync."""
from __future__ import annotations

import hashlib
import json
import os
import sqlite3
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Iterable
from urllib.parse import urlsplit, urldefrag

ASSET_EXTENSIONS = {
    ".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg", ".avif", ".ico",
    ".css", ".woff", ".woff2", ".ttf", ".eot", ".webmanifest", ".js",
}


def canonical_path_key(url: str) -> str:
    """Matches mirror_v2/server.py key(u): normalized path without trailing slash."""
    clean = urldefrag(url.strip())[0]
    p = urlsplit(clean)
    return p.path.rstrip("/") or "/"


def canonical_queue_key(url: str, kind: str) -> str:
    """Stable deduplication key for queue items.

    - For full_page/page: scheme://host + normalized path (plus meaningful non-cache query).
    - For asset: scheme://host + normalized path (strips WordPress ?ver= / ?v= cache busters so
      identical CSS/image assets referenced with different ?ver= timestamps are downloaded once).
    """
    clean = urldefrag(url.strip())[0]
    p = urlsplit(clean)
    host = (p.hostname or "").lower()
    scheme = (p.scheme or "https").lower()
    path = p.path.rstrip("/") or "/"
    if kind == "asset":
        return f"asset:{scheme}://{host}{path}"
    if p.query:
        return f"{kind}:{scheme}://{host}{path}?{p.query}"
    return f"{kind}:{scheme}://{host}{path}"


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def atomic_write_bytes(dest: Path, data: bytes) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    tmp = dest.with_name(f"{dest.name}.{os.getpid()}.tmp")
    tmp.write_bytes(data)
    os.replace(tmp, dest)


def atomic_write_text(dest: Path, text: str) -> None:
    atomic_write_bytes(dest, text.encode("utf-8"))


@dataclass
class QueueItem:
    canonical_key: str
    url: str
    kind: str
    priority: int
    attempts: int
    etag: str | None
    last_modified: str | None
    source_origin: str | None


class ResearchStorage:
    """Single-writer SQLite WAL store for KAOS Research Engine."""

    def __init__(self, db_path: Path) -> None:
        self.db_path = Path(db_path)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self.conn = sqlite3.connect(str(self.db_path), timeout=30.0)
        self.conn.row_factory = sqlite3.Row
        self.conn.execute("PRAGMA journal_mode=WAL")
        self.conn.execute("PRAGMA synchronous=NORMAL")
        self.conn.execute("PRAGMA busy_timeout=30000")
        self.conn.execute("PRAGMA foreign_keys=ON")
        self._init_schema()

    def _init_schema(self) -> None:
        self.conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS queue (
                canonical_key TEXT PRIMARY KEY,
                url TEXT NOT NULL,
                path_key TEXT NOT NULL,
                kind TEXT NOT NULL DEFAULT 'page',
                priority INTEGER NOT NULL DEFAULT 50,
                state TEXT NOT NULL DEFAULT 'pending',
                attempts INTEGER NOT NULL DEFAULT 0,
                next_retry_at REAL NOT NULL DEFAULT 0,
                http_status INTEGER,
                content_type TEXT,
                etag TEXT,
                last_modified TEXT,
                sha256 TEXT,
                bytes INTEGER NOT NULL DEFAULT 0,
                local_path TEXT,
                source_origin TEXT,
                error TEXT,
                created_at REAL NOT NULL,
                updated_at REAL NOT NULL
            );

            CREATE INDEX IF NOT EXISTS idx_queue_fetch
                ON queue(state, next_retry_at, priority, canonical_key);
            CREATE INDEX IF NOT EXISTS idx_queue_path_kind
                ON queue(path_key, kind);
            CREATE INDEX IF NOT EXISTS idx_queue_sha256
                ON queue(sha256);

            CREATE TABLE IF NOT EXISTS blobs (
                sha256 TEXT PRIMARY KEY,
                local_path TEXT NOT NULL,
                bytes INTEGER NOT NULL,
                content_type TEXT,
                ref_count INTEGER NOT NULL DEFAULT 1,
                verified_at REAL NOT NULL
            );

            CREATE TABLE IF NOT EXISTS runs (
                run_id INTEGER PRIMARY KEY AUTOINCREMENT,
                pid INTEGER NOT NULL,
                mode TEXT NOT NULL,
                started_at REAL NOT NULL,
                ended_at REAL,
                completed INTEGER NOT NULL DEFAULT 0,
                failed INTEGER NOT NULL DEFAULT 0,
                cache_hits INTEGER NOT NULL DEFAULT 0,
                dedup_hits INTEGER NOT NULL DEFAULT 0,
                bytes_downloaded INTEGER NOT NULL DEFAULT 0,
                peak_concurrency INTEGER NOT NULL DEFAULT 1,
                status TEXT NOT NULL DEFAULT 'running',
                notes TEXT
            );

            CREATE TABLE IF NOT EXISTS meta (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL,
                updated_at REAL NOT NULL
            );
            """
        )
        self.conn.commit()

    def close(self) -> None:
        try:
            self.conn.commit()
        finally:
            self.conn.close()

    def set_meta(self, key: str, value: Any) -> None:
        now = time.time()
        payload = json.dumps(value, ensure_ascii=False)
        self.conn.execute(
            "INSERT INTO meta(key, value, updated_at) VALUES (?, ?, ?) "
            "ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at",
            (key, payload, now),
        )
        self.conn.commit()

    def get_meta(self, key: str, default: Any = None) -> Any:
        row = self.conn.execute("SELECT value FROM meta WHERE key=?", (key,)).fetchone()
        if not row:
            return default
        try:
            return json.loads(row["value"])
        except ValueError:
            return default

    def recover_stale_running(self) -> int:
        now = time.time()
        cur = self.conn.execute(
            "UPDATE queue SET state='pending', updated_at=? WHERE state='running'",
            (now,),
        )
        self.conn.commit()
        return cur.rowcount

    def register_blob(
        self, sha256: str, local_path: str, size_bytes: int, content_type: str | None = None
    ) -> None:
        now = time.time()
        self.conn.execute(
            """
            INSERT INTO blobs(sha256, local_path, bytes, content_type, ref_count, verified_at)
            VALUES (?, ?, ?, ?, 1, ?)
            ON CONFLICT(sha256) DO UPDATE SET
                ref_count = blobs.ref_count + 1,
                verified_at = excluded.verified_at
            """,
            (sha256, local_path, size_bytes, content_type, now),
        )

    def find_blob(self, sha256: str) -> sqlite3.Row | None:
        row = self.conn.execute(
            "SELECT sha256, local_path, bytes, content_type FROM blobs WHERE sha256=?",
            (sha256,),
        ).fetchone()
        if row and Path(row["local_path"]).is_file():
            return row
        return None

    def upsert_validated_item(
        self,
        *,
        url: str,
        kind: str,
        local_path: str,
        size_bytes: int,
        sha256: str | None,
        content_type: str | None,
        source_origin: str,
        priority: int = 50,
    ) -> bool:
        """Register an already validated local resource as state='success' without overwriting existing success."""
        ck = canonical_queue_key(url, kind)
        pk = canonical_path_key(url)
        now = time.time()
        existing = self.conn.execute(
            "SELECT state, local_path FROM queue WHERE canonical_key=?", (ck,)
        ).fetchone()
        if existing and existing["state"] == "success" and existing["local_path"] and Path(existing["local_path"]).is_file():
            return False
        self.conn.execute(
            """
            INSERT INTO queue(
                canonical_key, url, path_key, kind, priority, state, attempts,
                http_status, content_type, sha256, bytes, local_path, source_origin,
                error, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, 'success', 1, 200, ?, ?, ?, ?, ?, NULL, ?, ?)
            ON CONFLICT(canonical_key) DO UPDATE SET
                state='success',
                http_status=200,
                content_type=COALESCE(excluded.content_type, queue.content_type),
                sha256=COALESCE(excluded.sha256, queue.sha256),
                bytes=excluded.bytes,
                local_path=excluded.local_path,
                source_origin=excluded.source_origin,
                error=NULL,
                updated_at=excluded.updated_at
            """,
            (ck, url, pk, kind, priority, content_type, sha256, size_bytes, local_path, source_origin, now, now),
        )
        if sha256:
            self.register_blob(sha256, local_path, size_bytes, content_type)
        return True

    def enqueue(
        self,
        *,
        url: str,
        kind: str = "page",
        priority: int = 50,
        source_origin: str = "cli",
        state: str = "pending",
        error: str | None = None,
        http_status: int | None = None,
    ) -> bool:
        """Insert a URL if not already present. Never downgrades a validated 'success' item."""
        clean = urldefrag(url.strip())[0]
        if not clean:
            return False
        ck = canonical_queue_key(clean, kind)
        pk = canonical_path_key(clean)
        now = time.time()
        existing = self.conn.execute(
            "SELECT state, priority FROM queue WHERE canonical_key=?", (ck,)
        ).fetchone()
        if existing:
            if existing["state"] == "success":
                return False
            # Upgrade priority if newly discovered with higher urgency
            if priority < existing["priority"] and existing["state"] in ("pending", "retry"):
                self.conn.execute(
                    "UPDATE queue SET priority=?, updated_at=? WHERE canonical_key=?",
                    (priority, now, ck),
                )
            return False
        self.conn.execute(
            """
            INSERT INTO queue(
                canonical_key, url, path_key, kind, priority, state, attempts,
                next_retry_at, http_status, source_origin, error, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?, ?, ?)
            """,
            (ck, clean, pk, kind, priority, state, http_status, source_origin, error, now, now),
        )
        return True

    def has_path_success(self, path_key: str, kinds: tuple[str, ...] = ("asset", "full_page")) -> bool:
        placeholders = ",".join("?" for _ in kinds)
        row = self.conn.execute(
            f"SELECT 1 FROM queue WHERE path_key=? AND kind IN ({placeholders}) AND state='success' LIMIT 1",
            (path_key, *kinds),
        ).fetchone()
        return row is not None

    def commit(self) -> None:
        self.conn.commit()

    def claim_batch(self, limit: int, kinds: Iterable[str] | None = None) -> list[QueueItem]:
        now = time.time()
        kind_list = list(kinds) if kinds else []
        if kind_list:
            placeholders = ",".join("?" for _ in kind_list)
            rows = self.conn.execute(
                f"""
                SELECT canonical_key, url, kind, priority, attempts, etag, last_modified, source_origin
                FROM queue
                WHERE (state='pending' OR (state='retry' AND next_retry_at <= ?))
                  AND kind IN ({placeholders})
                ORDER BY priority ASC, next_retry_at ASC, canonical_key ASC
                LIMIT ?
                """,
                (now, *kind_list, limit),
            ).fetchall()
        else:
            rows = self.conn.execute(
                """
                SELECT canonical_key, url, kind, priority, attempts, etag, last_modified, source_origin
                FROM queue
                WHERE state='pending' OR (state='retry' AND next_retry_at <= ?)
                ORDER BY priority ASC, next_retry_at ASC, canonical_key ASC
                LIMIT ?
                """,
                (now, limit),
            ).fetchall()

        items: list[QueueItem] = []
        for r in rows:
            self.conn.execute(
                "UPDATE queue SET state='running', attempts=attempts+1, updated_at=? WHERE canonical_key=?",
                (now, r["canonical_key"]),
            )
            items.append(
                QueueItem(
                    canonical_key=r["canonical_key"],
                    url=r["url"],
                    kind=r["kind"],
                    priority=r["priority"],
                    attempts=r["attempts"] + 1,
                    etag=r["etag"],
                    last_modified=r["last_modified"],
                    source_origin=r["source_origin"],
                )
            )
        if items:
            self.conn.commit()
        return items

    def mark_success(
        self,
        canonical_key: str,
        *,
        http_status: int,
        content_type: str | None,
        etag: str | None,
        last_modified: str | None,
        sha256: str | None,
        size_bytes: int,
        local_path: str | None,
    ) -> None:
        now = time.time()
        self.conn.execute(
            """
            UPDATE queue
            SET state='success',
                http_status=?,
                content_type=COALESCE(?, content_type),
                etag=COALESCE(?, etag),
                last_modified=COALESCE(?, last_modified),
                sha256=COALESCE(?, sha256),
                bytes=CASE WHEN ? > 0 THEN ? ELSE bytes END,
                local_path=COALESCE(?, local_path),
                error=NULL,
                updated_at=?
            WHERE canonical_key=?
            """,
            (http_status, content_type, etag, last_modified, sha256, size_bytes, size_bytes, local_path, now, canonical_key),
        )
        if sha256 and local_path:
            self.register_blob(sha256, local_path, size_bytes, content_type)

    def mark_retry(self, canonical_key: str, *, next_retry_at: float, error: str, http_status: int | None = None) -> None:
        now = time.time()
        self.conn.execute(
            """
            UPDATE queue
            SET state='retry', next_retry_at=?, http_status=?, error=?, updated_at=?
            WHERE canonical_key=?
            """,
            (next_retry_at, http_status, error[:500], now, canonical_key),
        )

    def mark_failed(self, canonical_key: str, *, error: str, http_status: int | None = None) -> None:
        now = time.time()
        self.conn.execute(
            """
            UPDATE queue
            SET state='failed', http_status=?, error=?, updated_at=?
            WHERE canonical_key=?
            """,
            (http_status, error[:500], now, canonical_key),
        )

    def mark_blocked(self, canonical_key: str, *, error: str, http_status: int | None = None) -> None:
        now = time.time()
        self.conn.execute(
            """
            UPDATE queue
            SET state='blocked', http_status=?, error=?, updated_at=?
            WHERE canonical_key=?
            """,
            (http_status, error[:500], now, canonical_key),
        )

    def start_run(self, pid: int, mode: str, notes: str = "") -> int:
        cur = self.conn.execute(
            "INSERT INTO runs(pid, mode, started_at, status, notes) VALUES (?, ?, ?, 'running', ?)",
            (pid, mode, time.time(), notes),
        )
        self.conn.commit()
        return int(cur.lastrowid)

    def update_run(
        self,
        run_id: int,
        *,
        completed: int,
        failed: int,
        cache_hits: int,
        dedup_hits: int,
        bytes_downloaded: int,
        peak_concurrency: int,
        status: str = "running",
        ended: bool = False,
        notes: str | None = None,
    ) -> None:
        ended_at = time.time() if ended else None
        self.conn.execute(
            """
            UPDATE runs
            SET completed=?, failed=?, cache_hits=?, dedup_hits=?,
                bytes_downloaded=?, peak_concurrency=?, status=?,
                ended_at=COALESCE(?, ended_at),
                notes=COALESCE(?, notes)
            WHERE run_id=?
            """,
            (completed, failed, cache_hits, dedup_hits, bytes_downloaded, peak_concurrency, status, ended_at, notes, run_id),
        )
        self.conn.commit()

    def queue_summary(self) -> dict[str, Any]:
        by_state = {
            r["state"]: r["c"]
            for r in self.conn.execute("SELECT state, COUNT(*) AS c FROM queue GROUP BY state").fetchall()
        }
        by_kind_state: dict[str, dict[str, int]] = {}
        for r in self.conn.execute("SELECT kind, state, COUNT(*) AS c FROM queue GROUP BY kind, state").fetchall():
            by_kind_state.setdefault(r["kind"], {})[r["state"]] = r["c"]
        top_errors = [
            {"error": r["error"], "http_status": r["http_status"], "count": r["c"]}
            for r in self.conn.execute(
                """
                SELECT error, http_status, COUNT(*) AS c
                FROM queue
                WHERE state IN ('failed', 'retry', 'blocked') AND error IS NOT NULL
                GROUP BY error, http_status
                ORDER BY c DESC
                LIMIT 10
                """
            ).fetchall()
        ]
        blobs_row = self.conn.execute(
            "SELECT COUNT(*) AS uniq, COALESCE(SUM(bytes), 0) AS uniq_bytes, COALESCE(SUM(ref_count), 0) AS refs FROM blobs"
        ).fetchone()
        next_retry_row = self.conn.execute(
            "SELECT MIN(next_retry_at) AS t FROM queue WHERE state='retry'"
        ).fetchone()
        return {
            "total": sum(by_state.values()),
            "by_state": by_state,
            "by_kind_state": by_kind_state,
            "top_errors": top_errors,
            "unique_blobs": blobs_row["uniq"] if blobs_row else 0,
            "unique_blob_bytes": blobs_row["uniq_bytes"] if blobs_row else 0,
            "blob_refs": blobs_row["refs"] if blobs_row else 0,
            "next_retry_at": next_retry_row["t"] if next_retry_row else None,
        }
