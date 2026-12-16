"""KAOS Universal Persistent Mission Registry & Process Identity Verification (V3.1).

Provides durable SQLite WAL storage for all research/extraction missions,
strictly separating user-requested `desired_state` from supervisor-observed
`actual_state`, and verifying process identity (PID + create_time + cmdline)
to eliminate Windows PID-reuse false positives.
"""
from __future__ import annotations

import json
import os
import sqlite3
import time
from datetime import UTC, datetime
from enum import StrEnum
from pathlib import Path
from typing import Any

import psutil

DEFAULT_MISSIONS_DIR = Path(r"D:\KAOS-Research\missions")
DEFAULT_MISSIONS_DB = DEFAULT_MISSIONS_DIR / "kaos-missions.sqlite"


class MissionState(StrEnum):
    QUEUED = "QUEUED"
    RUNNING = "RUNNING"
    PAUSED = "PAUSED"
    INTERRUPTED = "INTERRUPTED"
    RECOVERING = "RECOVERING"
    RETRYING = "RETRYING"
    VALIDATING = "VALIDATING"
    COMPLETED = "COMPLETED"
    PARTIAL = "PARTIAL"
    FAILED = "FAILED"
    BLOCKED = "BLOCKED"
    CANCELLED = "CANCELLED"


class DesiredState(StrEnum):
    RUN = "RUN"
    PAUSE = "PAUSE"
    CANCEL = "CANCEL"


DEFAULT_RECOVERY_POLICY: dict[str, Any] = {
    "heartbeat_interval_s": 15.0,
    "check_interval_s": 30.0,
    "stale_heartbeat_s": 90.0,
    "no_progress_s": 300.0,
    "backoff_schedule_s": [30, 60, 120, 300, 900],
    "max_consecutive_failures": 5,
    "min_disk_free_gb": 2.0,
}


def utc_now_iso() -> str:
    return datetime.now(UTC).isoformat()


def get_process_identity(pid: int | None = None) -> dict[str, Any]:
    """Capture verifiable process identity (PID, creation timestamp, cmdline)."""
    target_pid = int(pid if pid is not None else os.getpid())
    try:
        proc = psutil.Process(target_pid)
        return {
            "pid": target_pid,
            "create_time": round(float(proc.create_time()), 3),
            "name": proc.name(),
            "cmdline": " ".join(proc.cmdline()),
        }
    except (psutil.NoSuchProcess, psutil.AccessDenied, psutil.ZombieProcess, OSError):
        return {"pid": target_pid, "create_time": None, "name": None, "cmdline": ""}


def verify_process_identity(
    pid: int | None,
    *,
    expected_create_time: float | None = None,
    expected_cmdline_contains: str | None = None,
) -> dict[str, Any]:
    """Verify whether a recorded PID still belongs to the exact same live process.

    Prevents Windows PID reuse bugs by checking create_time tolerance (2s) and
    optional command-line signature match.
    """
    if not pid or int(pid) <= 0:
        return {"alive": False, "pid_reused": False, "reason": "no_pid"}
    try:
        proc = psutil.Process(int(pid))
        if not proc.is_running() or proc.status() == psutil.STATUS_ZOMBIE:
            return {"alive": False, "pid_reused": False, "reason": "not_running"}
        actual_ct = round(float(proc.create_time()), 3)
        try:
            actual_cmd = " ".join(proc.cmdline())
        except (psutil.AccessDenied, psutil.ZombieProcess):
            actual_cmd = ""
        if expected_create_time is not None and abs(actual_ct - float(expected_create_time)) > 2.5:
            return {
                "alive": False,
                "pid_reused": True,
                "reason": f"pid_reused_create_time_mismatch (expected={expected_create_time}, actual={actual_ct})",
                "actual_create_time": actual_ct,
                "actual_cmdline": actual_cmd,
            }
        if expected_cmdline_contains and actual_cmd:
            if expected_cmdline_contains.lower() not in actual_cmd.lower():
                return {
                    "alive": False,
                    "pid_reused": True,
                    "reason": "pid_reused_cmdline_mismatch",
                    "actual_create_time": actual_ct,
                    "actual_cmdline": actual_cmd,
                }
        return {
            "alive": True,
            "pid_reused": False,
            "reason": "verified_alive",
            "actual_create_time": actual_ct,
            "actual_cmdline": actual_cmd,
        }
    except (psutil.NoSuchProcess, psutil.ZombieProcess):
        return {"alive": False, "pid_reused": False, "reason": "process_not_found"}
    except psutil.AccessDenied:
        return {"alive": False, "pid_reused": True, "reason": "access_denied_different_owner"}


def _atomic_write_json(path: Path, payload: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + f".tmp.{os.getpid()}")
    tmp.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    os.replace(tmp, path)


class MissionRegistry:
    """Durable SQLite WAL registry for all KAOS Research Engine missions."""

    def __init__(self, db_path: Path = DEFAULT_MISSIONS_DB) -> None:
        self.db_path = Path(db_path)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self.snapshot_json = self.db_path.with_suffix(".json")
        self.conn = sqlite3.connect(str(self.db_path), timeout=30.0)
        self.conn.row_factory = sqlite3.Row
        self._init_schema()

    def _init_schema(self) -> None:
        self.conn.executescript(
            """
            PRAGMA journal_mode = WAL;
            PRAGMA synchronous = NORMAL;
            PRAGMA busy_timeout = 15000;

            CREATE TABLE IF NOT EXISTS missions (
                mission_id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                source_url TEXT NOT NULL,
                output_dir TEXT NOT NULL,
                mission_type TEXT NOT NULL DEFAULT 'night_run',
                config_json TEXT NOT NULL DEFAULT '{}',
                desired_state TEXT NOT NULL DEFAULT 'RUN',
                actual_state TEXT NOT NULL DEFAULT 'QUEUED',
                pid INTEGER,
                proc_create_time REAL,
                proc_cmdline TEXT,
                heartbeat_at REAL,
                last_progress_at REAL,
                progress_pct REAL NOT NULL DEFAULT 0.0,
                discovered_count INTEGER NOT NULL DEFAULT 0,
                processed_count INTEGER NOT NULL DEFAULT 0,
                validated_count INTEGER NOT NULL DEFAULT 0,
                pending_count INTEGER NOT NULL DEFAULT 0,
                failed_count INTEGER NOT NULL DEFAULT 0,
                blocked_count INTEGER NOT NULL DEFAULT 0,
                recovery_attempts INTEGER NOT NULL DEFAULT 0,
                consecutive_failures INTEGER NOT NULL DEFAULT 0,
                next_retry_at REAL,
                last_error TEXT,
                last_failure_class TEXT,
                last_interruption_at TEXT,
                last_interruption_reason TEXT,
                last_recovery_result TEXT,
                checkpoint_json TEXT NOT NULL DEFAULT '{}',
                recovery_policy_json TEXT NOT NULL DEFAULT '{}',
                final_report_path TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS mission_events (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                mission_id TEXT NOT NULL,
                event_type TEXT NOT NULL,
                state_before TEXT,
                state_after TEXT,
                detail TEXT,
                created_at TEXT NOT NULL
            );

            CREATE INDEX IF NOT EXISTS idx_mission_events_mid
                ON mission_events(mission_id, id DESC);
            """
        )
        self.conn.commit()

    def close(self) -> None:
        try:
            self.conn.commit()
        finally:
            self.conn.close()

    def integrity_check(self) -> tuple[bool, str]:
        row = self.conn.execute("PRAGMA quick_check;").fetchone()
        val = str(row[0]) if row else "unknown"
        return (val == "ok", val)

    def _row_to_dict(self, row: sqlite3.Row | None) -> dict[str, Any] | None:
        if row is None:
            return None
        d = dict(row)
        for jcol in ("config_json", "checkpoint_json", "recovery_policy_json"):
            try:
                d[jcol.replace("_json", "")] = json.loads(d.get(jcol) or "{}")
            except Exception:
                d[jcol.replace("_json", "")] = {}
        return d

    def register_mission(
        self,
        *,
        mission_id: str,
        name: str,
        source_url: str,
        output_dir: str | Path,
        mission_type: str = "night_run",
        config: dict[str, Any] | None = None,
        recovery_policy: dict[str, Any] | None = None,
        desired_state: str = DesiredState.RUN.value,
        actual_state: str = MissionState.QUEUED.value,
    ) -> dict[str, Any]:
        now = utc_now_iso()
        merged_policy = {**DEFAULT_RECOVERY_POLICY, **(recovery_policy or {})}
        existing = self.get_mission(mission_id)
        if existing:
            self.conn.execute(
                """
                UPDATE missions
                SET name=?, source_url=?, output_dir=?, mission_type=?,
                    config_json=?, recovery_policy_json=?, updated_at=?
                WHERE mission_id=?
                """,
                (
                    name,
                    source_url,
                    str(output_dir),
                    mission_type,
                    json.dumps(config or existing.get("config") or {}, ensure_ascii=False),
                    json.dumps(merged_policy, ensure_ascii=False),
                    now,
                    mission_id,
                ),
            )
            self.log_event(mission_id, "mission_updated", existing["actual_state"], existing["actual_state"], "Configuration synced")
        else:
            self.conn.execute(
                """
                INSERT INTO missions (
                    mission_id, name, source_url, output_dir, mission_type,
                    config_json, desired_state, actual_state, recovery_policy_json,
                    created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    mission_id,
                    name,
                    source_url,
                    str(output_dir),
                    mission_type,
                    json.dumps(config or {}, ensure_ascii=False),
                    desired_state,
                    actual_state,
                    json.dumps(merged_policy, ensure_ascii=False),
                    now,
                    now,
                ),
            )
            self.log_event(mission_id, "mission_registered", None, actual_state, f"Registered {source_url} -> {output_dir}")
        self.conn.commit()
        self.export_snapshot()
        return self.get_mission(mission_id) or {}

    def get_mission(self, mission_id: str) -> dict[str, Any] | None:
        row = self.conn.execute("SELECT * FROM missions WHERE mission_id=?", (mission_id,)).fetchone()
        return self._row_to_dict(row)

    def find_by_output_dir(self, output_dir: str | Path) -> dict[str, Any] | None:
        norm = str(Path(output_dir).resolve()).lower()
        for m in self.list_missions():
            try:
                if str(Path(m["output_dir"]).resolve()).lower() == norm:
                    return m
            except Exception:
                continue
        return None

    def list_missions(self) -> list[dict[str, Any]]:
        rows = self.conn.execute("SELECT * FROM missions ORDER BY updated_at DESC").fetchall()
        return [self._row_to_dict(r) for r in rows if r is not None]  # type: ignore[misc]

    def log_event(
        self,
        mission_id: str,
        event_type: str,
        state_before: str | None,
        state_after: str | None,
        detail: str = "",
    ) -> None:
        self.conn.execute(
            """
            INSERT INTO mission_events (mission_id, event_type, state_before, state_after, detail, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (mission_id, event_type, state_before, state_after, detail[:1000], utc_now_iso()),
        )

    def recent_events(self, mission_id: str, limit: int = 20) -> list[dict[str, Any]]:
        rows = self.conn.execute(
            "SELECT * FROM mission_events WHERE mission_id=? ORDER BY id DESC LIMIT ?",
            (mission_id, limit),
        ).fetchall()
        return [dict(r) for r in rows]

    def set_desired_state(self, mission_id: str, desired_state: str, reason: str = "") -> dict[str, Any] | None:
        m = self.get_mission(mission_id)
        if not m:
            return None
        new_actual = m["actual_state"]
        if desired_state == DesiredState.PAUSE.value:
            new_actual = MissionState.PAUSED.value
        elif desired_state == DesiredState.CANCEL.value:
            new_actual = MissionState.CANCELLED.value
        elif desired_state == DesiredState.RUN.value and m["actual_state"] in (
            MissionState.PAUSED.value,
            MissionState.INTERRUPTED.value,
            MissionState.FAILED.value,
        ):
            new_actual = MissionState.QUEUED.value

        self.conn.execute(
            """
            UPDATE missions
            SET desired_state=?, actual_state=?, next_retry_at=NULL,
                consecutive_failures=CASE WHEN ?='RUN' THEN 0 ELSE consecutive_failures END,
                updated_at=?
            WHERE mission_id=?
            """,
            (desired_state, new_actual, desired_state, utc_now_iso(), mission_id),
        )
        self.log_event(mission_id, f"desired_{desired_state.lower()}", m["actual_state"], new_actual, reason)
        self.conn.commit()
        self.export_snapshot()
        return self.get_mission(mission_id)

    def record_heartbeat(
        self,
        mission_id: str,
        *,
        pid: int,
        proc_create_time: float | None,
        proc_cmdline: str,
        actual_state: str = MissionState.RUNNING.value,
        progress_pct: float | None = None,
        discovered_count: int | None = None,
        processed_count: int | None = None,
        validated_count: int | None = None,
        pending_count: int | None = None,
        failed_count: int | None = None,
        blocked_count: int | None = None,
        checkpoint: dict[str, Any] | None = None,
    ) -> None:
        now_ts = time.time()
        m = self.get_mission(mission_id)
        if not m:
            return
        prev_proc = int(m.get("processed_count") or 0)
        new_proc = processed_count if processed_count is not None else prev_proc
        last_prog_at = now_ts if (new_proc > prev_proc or not m.get("last_progress_at")) else m["last_progress_at"]
        self.conn.execute(
            """
            UPDATE missions
            SET pid=?, proc_create_time=?, proc_cmdline=?, actual_state=?,
                heartbeat_at=?, last_progress_at=?,
                progress_pct=COALESCE(?, progress_pct),
                discovered_count=COALESCE(?, discovered_count),
                processed_count=COALESCE(?, processed_count),
                validated_count=COALESCE(?, validated_count),
                pending_count=COALESCE(?, pending_count),
                failed_count=COALESCE(?, failed_count),
                blocked_count=COALESCE(?, blocked_count),
                checkpoint_json=COALESCE(?, checkpoint_json),
                consecutive_failures=CASE WHEN ? > ? THEN 0 ELSE consecutive_failures END,
                updated_at=?
            WHERE mission_id=?
            """,
            (
                pid,
                proc_create_time,
                proc_cmdline[:1500],
                actual_state,
                now_ts,
                last_prog_at,
                progress_pct,
                discovered_count,
                processed_count,
                validated_count,
                pending_count,
                failed_count,
                blocked_count,
                json.dumps(checkpoint, ensure_ascii=False) if checkpoint is not None else None,
                new_proc,
                prev_proc,
                utc_now_iso(),
                mission_id,
            ),
        )
        self.conn.commit()

    def update_state(
        self,
        mission_id: str,
        *,
        actual_state: str,
        event_type: str,
        detail: str = "",
        last_error: str | None = None,
        last_failure_class: str | None = None,
        interruption_reason: str | None = None,
        recovery_result: str | None = None,
        increment_recovery: bool = False,
        increment_failures: bool = False,
        reset_failures: bool = False,
        next_retry_at: float | None = None,
        pid: int | None = None,
        proc_create_time: float | None = None,
        proc_cmdline: str | None = None,
        final_report_path: str | None = None,
    ) -> dict[str, Any] | None:
        m = self.get_mission(mission_id)
        if not m:
            return None
        now_iso = utc_now_iso()
        rec_attempts = int(m.get("recovery_attempts") or 0) + (1 if increment_recovery else 0)
        consec_fail = 0 if reset_failures else (int(m.get("consecutive_failures") or 0) + (1 if increment_failures else 0))
        self.conn.execute(
            """
            UPDATE missions
            SET actual_state=?,
                recovery_attempts=?,
                consecutive_failures=?,
                next_retry_at=?,
                last_error=COALESCE(?, last_error),
                last_failure_class=COALESCE(?, last_failure_class),
                last_interruption_at=CASE WHEN ? IS NOT NULL THEN ? ELSE last_interruption_at END,
                last_interruption_reason=COALESCE(?, last_interruption_reason),
                last_recovery_result=COALESCE(?, last_recovery_result),
                pid=COALESCE(?, pid),
                proc_create_time=COALESCE(?, proc_create_time),
                proc_cmdline=COALESCE(?, proc_cmdline),
                final_report_path=COALESCE(?, final_report_path),
                updated_at=?
            WHERE mission_id=?
            """,
            (
                actual_state,
                rec_attempts,
                consec_fail,
                next_retry_at,
                last_error,
                last_failure_class,
                interruption_reason,
                now_iso,
                interruption_reason,
                recovery_result,
                pid,
                proc_create_time,
                proc_cmdline,
                final_report_path,
                now_iso,
                mission_id,
            ),
        )
        self.log_event(mission_id, event_type, m["actual_state"], actual_state, detail)
        self.conn.commit()
        self.export_snapshot()
        return self.get_mission(mission_id)

    def export_snapshot(self) -> Path:
        missions = self.list_missions()
        payload = {
            "updated_at_utc": utc_now_iso(),
            "db_path": str(self.db_path),
            "missions_count": len(missions),
            "missions": missions,
        }
        _atomic_write_json(self.snapshot_json, payload)
        return self.snapshot_json
