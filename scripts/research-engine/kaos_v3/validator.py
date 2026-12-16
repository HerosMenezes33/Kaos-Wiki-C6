"""Validation & Recovery Engine — implements KAOS Universal Extraction & Validation Standard (16 stages, 8 statuses)."""
from __future__ import annotations

import sqlite3
from pathlib import Path
from typing import Any

from .adapters import AssetAdapter, WarcArchiveAdapter, compute_file_hashes
from .models import VALIDATION_STAGES_16, StageValidationResult, ValidationStatus


def validate_sqlite_integrity(db_path: Path) -> dict[str, Any]:
    if not db_path.is_file():
        return {"ok": False, "error": "sqlite_not_found", "path": str(db_path)}
    header = db_path.read_bytes()[:16]
    if header != b"SQLite format 3\x00":
        return {"ok": False, "error": "invalid_sqlite_magic_header", "path": str(db_path)}
    conn = sqlite3.connect(str(db_path))
    try:
        res = conn.execute("PRAGMA integrity_check").fetchone()
        fk_rows = conn.execute("PRAGMA foreign_key_check").fetchall()
        integrity = res[0] if res else "unknown"
        return {
            "ok": integrity == "ok" and len(fk_rows) == 0,
            "integrity": integrity,
            "fk_errors": len(fk_rows),
            "path": str(db_path),
        }
    finally:
        conn.close()


def validate_project_workspace(project_dir: Path) -> dict[str, Any]:
    """Validate an extracted KAOS Research project against physical integrity, structure, SQLite, assets & WARC."""
    project_dir = Path(project_dir)
    db_path = project_dir / "database" / "research.sqlite"
    if not db_path.is_file():
        db_path = project_dir / "research.sqlite"

    sqlite_res = validate_sqlite_integrity(db_path) if db_path.is_file() else {"ok": False, "error": "missing_db"}
    corrupted_files: list[str] = []
    missing_files: list[str] = []
    verified_files = 0
    images_checked = 0
    images_invalid: list[str] = []
    queue_by_state: dict[str, int] = {}

    if sqlite_res.get("ok"):
        conn = sqlite3.connect(str(db_path))
        conn.row_factory = sqlite3.Row
        try:
            for r in conn.execute("SELECT state, COUNT(*) AS c FROM queue GROUP BY state").fetchall():
                queue_by_state[r["state"]] = int(r["c"])

            rows = conn.execute(
                "SELECT url, kind, sha256, local_path FROM queue WHERE state='success'"
            ).fetchall()
            for r in rows:
                lp = Path(r["local_path"]) if r["local_path"] else None
                if lp is None or not lp.is_file():
                    missing_files.append(r["url"])
                    continue
                hashes = compute_file_hashes(lp)
                if r["sha256"] and hashes["sha256"] != r["sha256"]:
                    corrupted_files.append(str(lp))
                    continue
                verified_files += 1
                if lp.suffix.lower() in {".png", ".jpg", ".jpeg", ".webp", ".gif", ".ico", ".svg"}:
                    images_checked += 1
                    img_check = AssetAdapter.inspect_image(lp)
                    if not img_check.get("valid"):
                        images_invalid.append(str(lp))
        finally:
            conn.close()

    warc_path = project_dir / "archive" / "capture.warc.gz"
    warc_res = WarcArchiveAdapter.verify_warc(warc_path) if warc_path.is_file() else {"ok": None, "status": "not_present"}

    has_failures = bool(corrupted_files or missing_files or images_invalid or not sqlite_res.get("ok"))
    has_blocked = queue_by_state.get("blocked", 0) > 0
    has_pending = queue_by_state.get("pending", 0) + queue_by_state.get("retry", 0) > 0

    if has_failures:
        overall = ValidationStatus.INCORRETO
    elif has_blocked or has_pending:
        overall = ValidationStatus.PARCIALMENTE_VALIDADO
    elif verified_files > 0:
        overall = ValidationStatus.VALIDADO
    else:
        overall = ValidationStatus.NAO_TESTADO

    return {
        "project_dir": str(project_dir),
        "overall_status": overall.value,
        "sqlite": sqlite_res,
        "queue_by_state": queue_by_state,
        "verified_files": verified_files,
        "missing_files": missing_files[:50],
        "corrupted_files": corrupted_files[:50],
        "images_checked": images_checked,
        "images_invalid": images_invalid[:50],
        "warc": warc_res,
    }


def recover_project_workspace(project_dir: Path) -> dict[str, Any]:
    """Re-enqueue stale 'running', missing, or corrupted items back to 'pending' for deterministic recovery."""
    project_dir = Path(project_dir)
    db_path = project_dir / "database" / "research.sqlite"
    if not db_path.is_file():
        db_path = project_dir / "research.sqlite"
    if not db_path.is_file():
        return {"ok": False, "error": "research.sqlite not found"}

    conn = sqlite3.connect(str(db_path))
    conn.row_factory = sqlite3.Row
    requeued_stale = 0
    requeued_missing = 0
    requeued_corrupt = 0
    try:
        cur = conn.execute("UPDATE queue SET state='pending' WHERE state='running'")
        requeued_stale = cur.rowcount

        rows = conn.execute("SELECT canonical_key, sha256, local_path FROM queue WHERE state='success'").fetchall()
        for r in rows:
            lp = Path(r["local_path"]) if r["local_path"] else None
            if lp is None or not lp.is_file():
                conn.execute(
                    "UPDATE queue SET state='pending', error='recovered_missing_file' WHERE canonical_key=?",
                    (r["canonical_key"],),
                )
                requeued_missing += 1
                continue
            if r["sha256"]:
                actual = compute_file_hashes(lp)["sha256"]
                if actual != r["sha256"]:
                    conn.execute(
                        "UPDATE queue SET state='pending', error='recovered_corrupted_file' WHERE canonical_key=?",
                        (r["canonical_key"],),
                    )
                    requeued_corrupt += 1
        conn.commit()
    finally:
        conn.close()

    return {
        "ok": True,
        "db_path": str(db_path),
        "requeued_stale_running": requeued_stale,
        "requeued_missing_files": requeued_missing,
        "requeued_corrupted_files": requeued_corrupt,
        "total_requeued": requeued_stale + requeued_missing + requeued_corrupt,
    }


def build_16_stage_matrix(stage_overrides: dict[int, tuple[ValidationStatus, str]]) -> list[dict[str, Any]]:
    """Build the standardized 16-stage KAOS Universal Extraction & Validation report matrix."""
    out: list[dict[str, Any]] = []
    for idx, label in enumerate(VALIDATION_STAGES_16, start=1):
        st, ev = stage_overrides.get(idx, (ValidationStatus.NAO_APLICAVEL, "Não aplicável a esta execução."))
        out.append(StageValidationResult(stage=label, status=st, evidence=ev).to_dict())
    return out
