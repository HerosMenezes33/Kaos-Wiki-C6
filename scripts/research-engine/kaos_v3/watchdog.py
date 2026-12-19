"""KAOS Watchdog — Autonomous Universal Supervisor & Self-Healing Recovery Engine (V3.1).

Operates completely independently of AI sessions (ChatGPT, Codex, Gemini, Orca)
and original terminals. Monitors all registered missions via process identity
(PID + create_time + cmdline), 15s heartbeats, queue progress, SQLite health,
disk/RAM/CPU headroom, and applies exponential backoff + jitter + circuit breaker.
"""
from __future__ import annotations

import json
import logging
import os
import random
import signal
import socket
import sqlite3
import subprocess
import sys
import time
from collections.abc import Callable
from datetime import datetime
from logging.handlers import RotatingFileHandler
from pathlib import Path
from typing import Any

import psutil
from filelock import FileLock
from filelock import Timeout as FileLockTimeout

ENGINE_DIR = Path(__file__).resolve().parent.parent
if str(ENGINE_DIR) not in sys.path:
    sys.path.insert(0, str(ENGINE_DIR))

from storage import ResearchStorage, atomic_write_text  # noqa: E402

from .missions import (  # noqa: E402
    DEFAULT_MISSIONS_DB,
    DEFAULT_RECOVERY_POLICY,
    DesiredState,
    MissionRegistry,
    MissionState,
    get_process_identity,
    utc_now_iso,
    verify_process_identity,
)
from .resources import ResourceManager  # noqa: E402

DEFAULT_WATCHDOG_DIR = Path(r"D:\KAOS-Research\watchdog")
DEFAULT_PYTHON_EXE = Path(r"D:\KAOS-Research\.venv\Scripts\python.exe")


def compute_backoff_seconds(
    attempt: int,
    *,
    schedule: list[int] | None = None,
    jitter_ratio: float = 0.15,
    rng: random.Random | None = None,
) -> float:
    """Compute bounded exponential backoff with ±jitter respecting schedule [30,60,120,300,900]."""
    sched = schedule or [30, 60, 120, 300, 900]
    idx = max(0, min(attempt - 1, len(sched) - 1))
    base = float(sched[idx])
    r = rng or random
    jitter = r.uniform(-jitter_ratio, jitter_ratio) * base
    return round(max(1.0, base + jitter), 2)


def classify_failure(reason: str, *, http_status: int | None = None) -> str:
    """Differentiate temporary, rate-limit, infrastructure, code, blocked, or manual causes."""
    low = (reason or "").lower()
    if "manual_pause" in low or "paused" in low:
        return "manual_pause"
    if "manual_cancel" in low or "cancelled" in low:
        return "manual_cancel"
    if http_status in (429, 503) or "429" in low or "503" in low or "retry-after" in low:
        return "rate_limited"
    if http_status in (401, 403) or any(k in low for k in ("robots", "captcha", "waf", "drm", "paywall", "blocked")):
        return "blocked_access"
    if any(k in low for k in ("disk", "no space", "storage", "sqlite", "database is locked", "corrupt")):
        return "infrastructure"
    if any(k in low for k in ("timeout", "dns", "network", "connection", "unreachable", "offline")):
        return "temporary_network"
    if any(k in low for k in ("traceback", "syntaxerror", "importerror", "typeerror", "attributeerror")):
        return "code_error"
    if any(k in low for k in ("stale", "heartbeat", "no_progress")):
        return "stale_or_hung"
    return "process_interrupted"


def check_network_available(host: str = "l2tools.org", port: int = 443, timeout_s: float = 3.0) -> bool:
    """Lightweight passive TCP/DNS reachability probe (no auth bypass, zero load)."""
    try:
        with socket.create_connection((host, port), timeout=timeout_s):
            return True
    except OSError:
        return False


def evaluate_monitor_truth(project_dir: Path, *, stale_heartbeat_s: float = 90.0) -> dict[str, Any]:
    """Evaluate truthful live status of a mission workspace — NEVER reports a dead worker as active."""
    project_dir = Path(project_dir)
    pid_path = project_dir / "database" / "night-run.pid"
    mon_path = project_dir / "reports" / "night-run-monitor.json"
    ctrl_path = project_dir / "database" / "control.json"
    db_path = project_dir / "database" / "research.sqlite"

    pid_meta: dict[str, Any] = {}
    if pid_path.is_file():
        raw = pid_path.read_text(encoding="utf-8", errors="replace").strip()
        if raw.startswith("{"):
            try:
                pid_meta = json.loads(raw)
            except Exception:
                pid_meta = {}
        elif raw.isdigit():
            pid_meta = {"pid": int(raw)}

    monitor_data: dict[str, Any] = {}
    if mon_path.is_file():
        try:
            monitor_data = json.loads(mon_path.read_text(encoding="utf-8"))
        except Exception:
            monitor_data = {}

    ctrl_data: dict[str, Any] = {}
    if ctrl_path.is_file():
        try:
            ctrl_data = json.loads(ctrl_path.read_text(encoding="utf-8"))
        except Exception:
            ctrl_data = {}

    pid = pid_meta.get("pid") or monitor_data.get("pid") or ctrl_data.get("pid")
    proc_check = verify_process_identity(
        pid,
        expected_create_time=pid_meta.get("create_time"),
        expected_cmdline_contains=pid_meta.get("cmdline_sig") or "kaos.py",
    )

    hb_ts = monitor_data.get("heartbeat_epoch")
    hb_age_s: float | None = None
    if hb_ts is not None:
        hb_age_s = round(max(0.0, time.time() - float(hb_ts)), 1)
    elif monitor_data.get("updated_at_utc"):
        try:
            dt = datetime.fromisoformat(str(monitor_data["updated_at_utc"]).replace("Z", "+00:00"))
            hb_age_s = round(max(0.0, time.time() - dt.timestamp()), 1)
        except Exception:
            hb_age_s = None

    reported_phase = str(monitor_data.get("phase") or ctrl_data.get("state") or "unknown").lower()
    ctrl_state = str(ctrl_data.get("state") or "").lower()

    queue_summary: dict[str, Any] = {}
    sqlite_ok = True
    sqlite_msg = "missing"
    if db_path.is_file():
        try:
            con = sqlite3.connect(f"file:{db_path}?mode=ro", uri=True, timeout=5.0)
            qc = con.execute("PRAGMA quick_check;").fetchone()
            sqlite_msg = str(qc[0]) if qc else "unknown"
            sqlite_ok = sqlite_msg == "ok"
            rows = con.execute("SELECT state, count(*) FROM queue GROUP BY state").fetchall()
            by_state = {str(r[0]): int(r[1]) for r in rows}
            total = sum(by_state.values())
            queue_summary = {
                "total": total,
                "success": by_state.get("success", 0),
                "pending": by_state.get("pending", 0),
                "running": by_state.get("running", 0),
                "retry": by_state.get("retry", 0),
                "failed": by_state.get("failed", 0),
                "blocked": by_state.get("blocked", 0),
                "remaining": by_state.get("pending", 0) + by_state.get("retry", 0) + by_state.get("running", 0),
            }
            con.close()
        except Exception as exc:
            sqlite_ok = False
            sqlite_msg = str(exc)

    if ctrl_state in ("paused", "pause"):
        real_state = MissionState.PAUSED.value
    elif ctrl_state in ("cancelled", "canceled"):
        real_state = MissionState.CANCELLED.value
    elif reported_phase == "completed" and queue_summary.get("remaining", 0) == 0:
        real_state = MissionState.COMPLETED.value
    elif proc_check["alive"]:
        if hb_age_s is not None and hb_age_s > stale_heartbeat_s:
            real_state = "STALE"
        else:
            real_state = MissionState.RUNNING.value
    else:
        if reported_phase in ("extracting", "discovery", "inspecting_tools", "validating", "running") or queue_summary.get("remaining", 0) > 0:
            real_state = MissionState.INTERRUPTED.value
        elif reported_phase == "completed":
            real_state = MissionState.COMPLETED.value
        else:
            real_state = MissionState.QUEUED.value

    return {
        "checked_at_utc": utc_now_iso(),
        "project_dir": str(project_dir),
        "pid": pid,
        "process_alive": proc_check["alive"],
        "pid_reused": proc_check["pid_reused"],
        "process_reason": proc_check["reason"],
        "reported_phase": reported_phase,
        "real_state": real_state,
        "heartbeat_age_s": hb_age_s,
        "stale": real_state == "STALE",
        "sqlite_ok": sqlite_ok,
        "sqlite_check": sqlite_msg,
        "queue": queue_summary,
    }


def _setup_watchdog_logger(log_path: Path) -> logging.Logger:
    log_path.parent.mkdir(parents=True, exist_ok=True)
    logger = logging.getLogger(f"kaos_watchdog_{os.getpid()}")
    logger.setLevel(logging.INFO)
    logger.handlers.clear()
    fmt = logging.Formatter("%(asctime)s [%(levelname)s] %(message)s", "%Y-%m-%d %H:%M:%S")
    fh = RotatingFileHandler(str(log_path), maxBytes=10 * 1024 * 1024, backupCount=5, encoding="utf-8")
    fh.setFormatter(fmt)
    logger.addHandler(fh)
    sh = logging.StreamHandler(sys.stdout)
    sh.setFormatter(fmt)
    logger.addHandler(sh)
    return logger


class WatchdogInstanceGuard:
    """Prevents duplicate Watchdog instances using FileLock + verifiable PID identity."""

    def __init__(self, lock_path: Path, pid_path: Path) -> None:
        self.lock_path = Path(lock_path)
        self.pid_path = Path(pid_path)
        self.lock_path.parent.mkdir(parents=True, exist_ok=True)
        self._lock = FileLock(str(self.lock_path))

    def acquire(self) -> bool:
        try:
            self._lock.acquire(timeout=0.1)
        except FileLockTimeout:
            return False
        ident = get_process_identity()
        ident["cmdline_sig"] = "watchdog"
        self.pid_path.write_text(json.dumps(ident, indent=2), encoding="utf-8")
        return True

    def release(self) -> None:
        try:
            if self.pid_path.exists():
                self.pid_path.unlink()
        except OSError:
            pass
        try:
            self._lock.release()
        except Exception:
            pass

    def existing_identity(self) -> dict[str, Any] | None:
        if not self.pid_path.is_file():
            return None
        try:
            data = json.loads(self.pid_path.read_text(encoding="utf-8"))
            chk = verify_process_identity(
                data.get("pid"),
                expected_create_time=data.get("create_time"),
                expected_cmdline_contains="watchdog",
            )
            return {**data, **chk}
        except Exception:
            return None


def default_spawn_worker(mission: dict[str, Any]) -> dict[str, Any]:
    """Launch an independent detached Windows worker for a mission (survives terminal/AI exit)."""
    python_exe = str(DEFAULT_PYTHON_EXE if DEFAULT_PYTHON_EXE.is_file() else Path(sys.executable))
    kaos_py = str(ENGINE_DIR / "kaos.py")
    out_dir = Path(mission["output_dir"])
    cfg = mission.get("config") or {}
    logs_dir = out_dir / "logs"
    logs_dir.mkdir(parents=True, exist_ok=True)

    cmd = [
        python_exe,
        kaos_py,
        "night-run",
        mission["source_url"],
        "--out",
        str(out_dir),
        "--path-prefix",
        str(cfg.get("path_prefix", "")),
        "--workers",
        str(cfg.get("workers", 3)),
        "--delay",
        str(cfg.get("delay", 0.35)),
        "--max-pages",
        str(cfg.get("max_pages", 0)),
        "--max-assets",
        str(cfg.get("max_assets", 0)),
        "--max-tools",
        str(cfg.get("max_tools", 20)),
        "--mission-id",
        str(mission["mission_id"]),
    ]
    if cfg.get("no_obsidian"):
        cmd.append("--no-obsidian")
    if cfg.get("no_backup"):
        cmd.append("--no-backup")

    stdout_path = logs_dir / "night-run-stdout.log"
    stderr_path = logs_dir / "night-run-stderr.log"

    creationflags = 0
    if os.name == "nt":
        creationflags = (
            getattr(subprocess, "DETACHED_PROCESS", 0x00000008)
            | getattr(subprocess, "CREATE_NEW_PROCESS_GROUP", 0x00000200)
            | getattr(subprocess, "CREATE_NO_WINDOW", 0x08000000)
        )

    env = os.environ.copy()
    env["PYTHONUTF8"] = "1"
    env["PYTHONIOENCODING"] = "utf-8"

    with open(stdout_path, "ab") as out_f, open(stderr_path, "ab") as err_f:
        proc = subprocess.Popen(
            cmd,
            cwd=str(ENGINE_DIR),
            stdout=out_f,
            stderr=err_f,
            stdin=subprocess.DEVNULL,
            creationflags=creationflags,
            close_fds=True,
            env=env,
        )
    time.sleep(0.4)
    ident = get_process_identity(proc.pid)
    return {
        "ok": proc.poll() is None,
        "pid": proc.pid,
        "create_time": ident.get("create_time"),
        "cmdline": " ".join(cmd),
    }


class KaosWatchdog:
    """Universal autonomous supervisor for all KAOS Research Engine missions."""

    def __init__(
        self,
        *,
        missions_db: Path = DEFAULT_MISSIONS_DB,
        watchdog_dir: Path = DEFAULT_WATCHDOG_DIR,
        check_interval_s: float = 30.0,
        spawn_fn: Callable[[dict[str, Any]], dict[str, Any]] | None = None,
        network_probe_fn: Callable[[], bool] | None = None,
        disk_free_fn: Callable[[Path], float] | None = None,
    ) -> None:
        self.missions_db = Path(missions_db)
        self.watchdog_dir = Path(watchdog_dir)
        self.watchdog_dir.mkdir(parents=True, exist_ok=True)
        self.check_interval_s = check_interval_s
        self.spawn_fn = spawn_fn or default_spawn_worker
        self.network_probe_fn = network_probe_fn or check_network_available
        self.disk_free_fn = disk_free_fn
        self.logger = _setup_watchdog_logger(self.watchdog_dir / "watchdog.log")
        self.registry = MissionRegistry(self.missions_db)
        self.guard = WatchdogInstanceGuard(
            self.watchdog_dir / "watchdog.lock",
            self.watchdog_dir / "watchdog.pid",
        )
        self.status_json = self.watchdog_dir / "watchdog-status.json"
        self.status_md = self.watchdog_dir / "watchdog-status.md"
        self._stop = False

    def close(self) -> None:
        self.registry.close()

    def _get_disk_free_gb(self, path: Path) -> float:
        if self.disk_free_fn is not None:
            return float(self.disk_free_fn(path))
        return ResourceManager(path).snapshot().disk_free_gb

    def _safe_reconcile_workspace(self, project_dir: Path) -> dict[str, Any]:
        """Verify SQLite health, clear abandoned locks/pids, and requeue stale 'running' rows."""
        db_path = project_dir / "database" / "research.sqlite"
        pid_path = project_dir / "database" / "night-run.pid"
        lock_path = project_dir / "database" / "night-run.lock"
        result: dict[str, Any] = {
            "sqlite_ok": True,
            "sqlite_check": "no_db_yet",
            "stale_running_requeued": 0,
            "abandoned_pid_removed": False,
        }

        if pid_path.is_file():
            try:
                pid_path.unlink()
                result["abandoned_pid_removed"] = True
            except OSError:
                pass
        if lock_path.is_file():
            try:
                # Only unlink if lock is NOT actively held
                fl = FileLock(str(lock_path))
                fl.acquire(timeout=0.05)
                fl.release()
                lock_path.unlink(missing_ok=True)
            except Exception:
                pass

        if db_path.is_file():
            try:
                st = ResearchStorage(db_path)
                qc = st.conn.execute("PRAGMA quick_check;").fetchone()
                result["sqlite_check"] = str(qc[0]) if qc else "unknown"
                result["sqlite_ok"] = result["sqlite_check"] == "ok"
                if result["sqlite_ok"]:
                    requeued = st.recover_stale_running()
                    result["stale_running_requeued"] = int(requeued)
                st.close()
            except Exception as exc:
                result["sqlite_ok"] = False
                result["sqlite_check"] = str(exc)
        return result

    def _update_workspace_monitor_state(
        self,
        project_dir: Path,
        *,
        real_state: str,
        interruption_reason: str | None = None,
        recovery_result: str | None = None,
        recovery_attempts: int = 0,
    ) -> None:
        mon_json = project_dir / "reports" / "night-run-monitor.json"
        mon_md = project_dir / "reports" / "night-run-monitor.md"
        if not mon_json.is_file():
            return
        try:
            data = json.loads(mon_json.read_text(encoding="utf-8"))
        except Exception:
            return
        data["real_state"] = real_state
        data["watchdog_checked_at_utc"] = utc_now_iso()
        data["recovery_attempts"] = recovery_attempts
        if interruption_reason:
            data["last_interruption_reason"] = interruption_reason
        if recovery_result:
            data["last_recovery_result"] = recovery_result
        if real_state in (MissionState.INTERRUPTED.value, "STALE", MissionState.FAILED.value, MissionState.PAUSED.value, MissionState.CANCELLED.value):
            data["phase"] = real_state.lower()
            data["process_alive"] = False
        atomic_write_text(mon_json, json.dumps(data, ensure_ascii=False, indent=2))
        md_lines = [
            f"# KAOS Research Engine — Monitor Real (`{real_state}`)",
            "",
            f"- **Alvo:** `{data.get('target', 'unknown')}`",
            f"- **Estado Real (Watchdog):** `{real_state}` | **PID:** `{data.get('pid', 'none')}` | **Processo Ativo:** `{data.get('process_alive', False)}`",
            f"- **Última verificação Watchdog (UTC):** `{data['watchdog_checked_at_utc']}`",
            f"- **Progresso:** `{data.get('progress_pct', 0)}%` (`{data.get('queue', {}).get('success', 0):,}`/`{data.get('queue', {}).get('total', 0):,}`)",
            f"- **Tentativas de recuperação:** `{recovery_attempts}`",
            f"- **Última interrupção:** `{interruption_reason or data.get('last_interruption_reason') or 'nenhuma'}`",
            f"- **Resultado da recuperação:** `{recovery_result or data.get('last_recovery_result') or 'n/a'}`",
        ]
        atomic_write_text(mon_md, "\n".join(md_lines) + "\n")

    def inspect_and_recover_mission(self, mission: dict[str, Any], *, now_ts: float | None = None) -> dict[str, Any]:
        """Run one complete supervision & recovery evaluation cycle on a single mission."""
        now = now_ts if now_ts is not None else time.time()
        mid = mission["mission_id"]
        desired = str(mission.get("desired_state") or DesiredState.RUN.value)
        policy = {**DEFAULT_RECOVERY_POLICY, **(mission.get("recovery_policy") or {})}
        out_dir = Path(mission["output_dir"])
        truth = evaluate_monitor_truth(out_dir, stale_heartbeat_s=float(policy["stale_heartbeat_s"]))

        # 1. Strictly honor manual PAUSE or CANCEL — NEVER auto-restart!
        if desired == DesiredState.PAUSE.value:
            if mission["actual_state"] != MissionState.PAUSED.value:
                self.registry.update_state(mid, actual_state=MissionState.PAUSED.value, event_type="honored_pause", detail="Manual pause respected")
            self._update_workspace_monitor_state(out_dir, real_state=MissionState.PAUSED.value, recovery_attempts=int(mission.get("recovery_attempts") or 0))
            return {"mission_id": mid, "action": "respected_pause", "state": MissionState.PAUSED.value}

        if desired == DesiredState.CANCEL.value:
            if mission["actual_state"] != MissionState.CANCELLED.value:
                self.registry.update_state(mid, actual_state=MissionState.CANCELLED.value, event_type="honored_cancel", detail="Manual cancel respected")
            self._update_workspace_monitor_state(out_dir, real_state=MissionState.CANCELLED.value, recovery_attempts=int(mission.get("recovery_attempts") or 0))
            return {"mission_id": mid, "action": "respected_cancel", "state": MissionState.CANCELLED.value}

        # 2. Already completed / blocked / circuit-breaker failed?
        if truth["real_state"] == MissionState.COMPLETED.value or mission["actual_state"] == MissionState.COMPLETED.value:
            if mission["actual_state"] != MissionState.COMPLETED.value:
                self.registry.update_state(mid, actual_state=MissionState.COMPLETED.value, event_type="detected_completed", detail="Queue drained & completed")
            return {"mission_id": mid, "action": "completed", "state": MissionState.COMPLETED.value}

        if mission["actual_state"] == MissionState.BLOCKED.value:
            return {"mission_id": mid, "action": "blocked_no_bypass", "state": MissionState.BLOCKED.value}

        # 3. Check process identity directly from registry OR workspace
        reg_proc = verify_process_identity(
            mission.get("pid"),
            expected_create_time=mission.get("proc_create_time"),
            expected_cmdline_contains="kaos.py" if mission.get("proc_create_time") else None,
        )
        worker_alive = reg_proc["alive"] or truth["process_alive"]

        # Heartbeat staleness & no-progress check when worker is alive
        hb_ts = mission.get("heartbeat_at")
        hb_age = (now - float(hb_ts)) if hb_ts else truth.get("heartbeat_age_s")
        stale_limit = float(policy["stale_heartbeat_s"])
        no_prog_limit = float(policy["no_progress_s"])
        last_prog_ts = mission.get("last_progress_at")
        no_prog_age = (now - float(last_prog_ts)) if last_prog_ts else 0.0

        if worker_alive:
            if hb_age is not None and hb_age > stale_limit:
                reason = f"stale_heartbeat ({round(hb_age, 1)}s > {stale_limit}s)"
                self.logger.warning("Mission %s has %s — investigating/terminating hung worker PID=%s", mid, reason, mission.get("pid") or truth.get("pid"))
                self._update_workspace_monitor_state(out_dir, real_state="STALE", interruption_reason=reason, recovery_attempts=int(mission.get("recovery_attempts") or 0))
                # Terminate hung worker cleanly before recovery
                hung_pid = mission.get("pid") or truth.get("pid")
                if hung_pid:
                    try:
                        p = psutil.Process(int(hung_pid))
                        p.terminate()
                        p.wait(timeout=5)
                    except Exception:
                        pass
                worker_alive = False
                interruption_reason = reason
            else:
                if no_prog_age > no_prog_limit:
                    self.logger.info("Mission %s alive (hb=%ss) but no queue delta for %ss — monitoring without killing long-running op.", mid, round(hb_age or 0, 1), round(no_prog_age, 1))
                q = truth.get("queue") or {}
                if q.get("total"):
                    pct = round((q.get("success", 0) / max(1, q.get("total", 1))) * 100.0, 2)
                    self.registry.record_heartbeat(
                        mid,
                        pid=int(mission.get("pid") or truth.get("pid") or 0),
                        proc_create_time=mission.get("proc_create_time") or reg_proc.get("actual_create_time"),
                        proc_cmdline=mission.get("proc_cmdline") or reg_proc.get("actual_cmdline") or "",
                        actual_state=MissionState.RUNNING.value,
                        progress_pct=pct,
                        processed_count=q.get("success", 0),
                        pending_count=q.get("remaining", 0),
                        failed_count=q.get("failed", 0),
                        blocked_count=q.get("blocked", 0),
                    )
                return {"mission_id": mid, "action": "healthy_running", "state": MissionState.RUNNING.value, "pid": mission.get("pid") or truth.get("pid")}
        else:
            interruption_reason = (
                f"pid_reused ({reg_proc['reason']})"
                if reg_proc["pid_reused"] or truth["pid_reused"]
                else f"worker_not_running ({reg_proc['reason']})"
            )

        # 4. Worker is dead or hung -> check Circuit Breaker & Backoff window!
        consec_failures = int(mission.get("consecutive_failures") or 0)
        max_failures = int(policy["max_consecutive_failures"])
        if consec_failures >= max_failures:
            self.registry.update_state(
                mid,
                actual_state=MissionState.FAILED.value,
                event_type="circuit_breaker_tripped",
                detail=f"Circuit breaker tripped after {consec_failures} consecutive failures; manual diagnosis required.",
                last_error=interruption_reason,
                last_failure_class=classify_failure(interruption_reason),
            )
            self._update_workspace_monitor_state(
                out_dir,
                real_state=MissionState.FAILED.value,
                interruption_reason=interruption_reason,
                recovery_result="circuit_breaker_tripped",
                recovery_attempts=int(mission.get("recovery_attempts") or 0),
            )
            return {"mission_id": mid, "action": "circuit_breaker_tripped", "state": MissionState.FAILED.value}

        next_retry_at = mission.get("next_retry_at")
        if next_retry_at is not None and now < float(next_retry_at):
            wait_left = round(float(next_retry_at) - now, 1)
            self._update_workspace_monitor_state(
                out_dir,
                real_state=MissionState.RETRYING.value,
                interruption_reason=interruption_reason,
                recovery_result=f"backoff_waiting_{wait_left}s",
                recovery_attempts=int(mission.get("recovery_attempts") or 0),
            )
            return {"mission_id": mid, "action": "backoff_waiting", "wait_s": wait_left, "state": MissionState.RETRYING.value}

        # 5. Pre-recovery infrastructure checks: disk space & network
        disk_free = self._get_disk_free_gb(out_dir if out_dir.exists() else out_dir.parent)
        min_disk = float(policy["min_disk_free_gb"])
        if disk_free < min_disk:
            backoff_s = compute_backoff_seconds(consec_failures + 1, schedule=policy.get("backoff_schedule_s"))
            err_msg = f"insufficient_disk_space ({disk_free:.2f} GB < {min_disk} GB)"
            self.registry.update_state(
                mid,
                actual_state=MissionState.RETRYING.value,
                event_type="recovery_deferred_disk",
                detail=err_msg,
                last_error=err_msg,
                last_failure_class="infrastructure",
                interruption_reason=interruption_reason,
                recovery_result=f"deferred_disk_backoff_{backoff_s}s",
                increment_failures=True,
                next_retry_at=now + backoff_s,
            )
            return {"mission_id": mid, "action": "deferred_low_disk", "state": MissionState.RETRYING.value, "disk_free_gb": disk_free}

        if not self.network_probe_fn():
            backoff_s = compute_backoff_seconds(consec_failures + 1, schedule=policy.get("backoff_schedule_s"))
            err_msg = "network_unavailable"
            self.registry.update_state(
                mid,
                actual_state=MissionState.RETRYING.value,
                event_type="recovery_deferred_network",
                detail=f"Network offline — retrying in {backoff_s}s",
                last_error=err_msg,
                last_failure_class="temporary_network",
                interruption_reason=interruption_reason,
                recovery_result=f"deferred_network_backoff_{backoff_s}s",
                increment_failures=True,
                next_retry_at=now + backoff_s,
            )
            return {"mission_id": mid, "action": "deferred_offline", "state": MissionState.RETRYING.value}

        # 6. Execute Safe 12-Step Auto-Recovery
        self.registry.update_state(
            mid,
            actual_state=MissionState.RECOVERING.value,
            event_type="recovery_started",
            detail=f"Detected {interruption_reason}; reconciling SQLite & abandoned locks",
            interruption_reason=interruption_reason,
            last_failure_class=classify_failure(interruption_reason),
            increment_recovery=True,
        )
        reconcile = self._safe_reconcile_workspace(out_dir)
        if not reconcile["sqlite_ok"]:
            backoff_s = compute_backoff_seconds(consec_failures + 1, schedule=policy.get("backoff_schedule_s"))
            err_msg = f"sqlite_integrity_failed: {reconcile['sqlite_check']}"
            self.registry.update_state(
                mid,
                actual_state=MissionState.FAILED.value,
                event_type="recovery_aborted_sqlite",
                detail=err_msg,
                last_error=err_msg,
                last_failure_class="infrastructure",
                recovery_result="aborted_sqlite_corrupt_preserved",
                increment_failures=True,
                next_retry_at=now + backoff_s,
            )
            return {"mission_id": mid, "action": "aborted_sqlite_error", "state": MissionState.FAILED.value, "reconcile": reconcile}

        # 7. Spawn detached worker resuming checkpoint
        spawn = self.spawn_fn(mission)
        if spawn.get("ok") and spawn.get("pid"):
            new_pid = int(spawn["pid"])
            self.registry.update_state(
                mid,
                actual_state=MissionState.RUNNING.value,
                event_type="recovery_succeeded",
                detail=f"Resumed checkpoint with PID={new_pid} (requeued {reconcile['stale_running_requeued']} stale rows)",
                recovery_result=f"resumed_pid_{new_pid}",
                pid=new_pid,
                proc_create_time=spawn.get("create_time"),
                proc_cmdline=spawn.get("cmdline"),
                next_retry_at=None,
            )
            # Refresh heartbeat immediately upon confirmed launch
            self.registry.record_heartbeat(
                mid,
                pid=new_pid,
                proc_create_time=spawn.get("create_time"),
                proc_cmdline=str(spawn.get("cmdline") or ""),
                actual_state=MissionState.RUNNING.value,
            )
            self._update_workspace_monitor_state(
                out_dir,
                real_state=MissionState.RUNNING.value,
                interruption_reason=interruption_reason,
                recovery_result=f"resumed_pid_{new_pid}",
                recovery_attempts=int(mission.get("recovery_attempts") or 0) + 1,
            )
            self.logger.info("Mission %s recovered successfully -> PID=%s (requeued=%d)", mid, new_pid, reconcile["stale_running_requeued"])
            return {"mission_id": mid, "action": "recovered_and_resumed", "state": MissionState.RUNNING.value, "pid": new_pid, "reconcile": reconcile}

        # Spawn failed -> exponential backoff
        backoff_s = compute_backoff_seconds(consec_failures + 1, schedule=policy.get("backoff_schedule_s"))
        err_msg = f"spawn_failed: {spawn}"
        self.registry.update_state(
            mid,
            actual_state=MissionState.RETRYING.value,
            event_type="recovery_spawn_failed",
            detail=f"{err_msg} | retry in {backoff_s}s",
            last_error=err_msg,
            last_failure_class=classify_failure(err_msg),
            recovery_result=f"spawn_failed_backoff_{backoff_s}s",
            increment_failures=True,
            next_retry_at=now + backoff_s,
        )
        return {"mission_id": mid, "action": "spawn_failed_backoff", "state": MissionState.RETRYING.value, "backoff_s": backoff_s}

    def _check_gamer_mode_guard(self) -> tuple[bool, str]:
        """Respect KAOS Gamer Mode state file and active dota2.exe process (never spawn workers during gaming)."""
        state_file = Path(r"D:\KAOS-Research\KaosControl\state.json")
        if state_file.exists():
            try:
                st = json.loads(state_file.read_text(encoding="utf-8-sig"))
                if str(st.get("mode", "")).lower() == "gamer":
                    return True, f"kaos_gamer_mode:{st.get('reason', 'manual')}"
            except Exception:
                pass
        try:
            import psutil  # type: ignore
            for p in psutil.process_iter(["name"]):
                nm = (p.info.get("name") or "").lower()
                if nm == "dota2.exe":
                    return True, "dota2_exe_detected"
        except Exception:
            pass
        return False, ""

    def run_once(self, *, now_ts: float | None = None) -> dict[str, Any]:
        """Run one supervision sweep across all registered missions and write live reports."""
        gamer_active, gamer_reason = self._check_gamer_mode_guard()
        if gamer_active:
            summary = {
                "checked_at_utc": utc_now_iso(),
                "watchdog_pid": os.getpid(),
                "paused_for_gamer_mode": True,
                "pause_reason": gamer_reason,
                "missions_checked": 0,
                "results": [],
            }
            atomic_write_text(self.status_json, json.dumps(summary, ensure_ascii=False, indent=2))
            self.logger.info("KAOS Watchdog standby (%s) — zero workers spawned.", gamer_reason)
            return summary

        missions = self.registry.list_missions()
        res_snap = ResourceManager(self.watchdog_dir).snapshot().to_dict()
        results: list[dict[str, Any]] = []
        for m in missions:
            results.append(self.inspect_and_recover_mission(m, now_ts=now_ts))
        summary = {
            "checked_at_utc": utc_now_iso(),
            "watchdog_pid": os.getpid(),
            "missions_checked": len(missions),
            "resources": res_snap,
            "results": results,
        }
        atomic_write_text(self.status_json, json.dumps(summary, ensure_ascii=False, indent=2))
        md_lines = [
            "# KAOS Watchdog — Status em Tempo Real",
            "",
            f"- **Atualizado (UTC):** `{summary['checked_at_utc']}` | **Watchdog PID:** `{os.getpid()}`",
            f"- **Missões monitoradas:** `{len(missions)}` | **CPU:** `{res_snap['cpu_percent']}%` | **RAM:** `{res_snap['ram_percent']}%` | **Disco Livre:** `{res_snap['disk_free_gb']} GB`",
            "",
            "| Missão | Ação Watchdog | Estado Real | PID |",
            "|---|---|---|---|",
        ]
        for r in results:
            md_lines.append(f"| `{r['mission_id']}` | `{r['action']}` | `{r['state']}` | `{r.get('pid', '-')}` |")
        atomic_write_text(self.status_md, "\n".join(md_lines) + "\n")
        return summary

    def run_daemon(self, *, max_cycles: int = 0) -> dict[str, Any]:
        """Run continuous autonomous supervision loop with single-instance lock."""
        if not self.guard.acquire():
            existing = self.guard.existing_identity()
            self.logger.warning("KAOS Watchdog already running: %s", existing)
            return {"ok": False, "error": "already_running", "existing": existing}

        def _on_sig(_signum: int, _frame: Any) -> None:
            self._stop = True
            self.logger.info("Watchdog received stop signal — exiting cleanly.")

        try:
            signal.signal(signal.SIGINT, _on_sig)
            signal.signal(signal.SIGTERM, _on_sig)
        except ValueError:
            pass

        cycles = 0
        last_summary: dict[str, Any] = {}
        try:
            self.logger.info("KAOS Watchdog started (PID=%d, interval=%.1fs)", os.getpid(), self.check_interval_s)
            while not self._stop:
                last_summary = self.run_once()
                cycles += 1
                if max_cycles > 0 and cycles >= max_cycles:
                    break
                slept = 0.0
                while slept < self.check_interval_s and not self._stop:
                    step = min(1.0, self.check_interval_s - slept)
                    time.sleep(step)
                    slept += step
            return {"ok": True, "cycles": cycles, "last_summary": last_summary}
        finally:
            self.guard.release()
            self.close()
