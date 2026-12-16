"""Live progress, throughput, error breakdown, ETA, and legacy benchmark monitor."""
from __future__ import annotations

import json
import time
from collections import deque
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from storage import ResearchStorage, atomic_write_text

# Observed legacy recover_all.py baseline (D:\KAOS-Research\L2Servera-Local\original\*_full.html)
LEGACY_BASELINE = {
    "source": "recover_all.py (urllib.request synchronous, sleep>=1s, no keep-alive)",
    "overall_pages_per_min": 12.84,
    "steady_state_pages_per_min": 20.71,
    "sample_files": 4001,
    "sample_minutes": 311.59,
}


def format_eta(seconds: float | None) -> str:
    if seconds is None or seconds < 0:
        return "unknown (insufficient measured rate)"
    if seconds == 0:
        return "0s (completed)"
    s = int(round(seconds))
    h, rem = divmod(s, 3600)
    m, sec = divmod(rem, 60)
    if h > 0:
        return f"{h}h {m:02d}m {sec:02d}s"
    if m > 0:
        return f"{m}m {sec:02d}s"
    return f"{sec}s"


class ResearchMonitor:
    """Tracks rolling rates and writes JSON + Markdown progress reports atomically."""

    def __init__(self, reports_dir: Path, mode: str, pid: int) -> None:
        self.reports_dir = Path(reports_dir)
        self.reports_dir.mkdir(parents=True, exist_ok=True)
        self.mode = mode
        self.pid = pid
        self.started_at = time.time()
        self.started_mono = time.monotonic()
        self.window: deque[tuple[float, str, int]] = deque()  # (mono_ts, kind, bytes)
        self.session_pages = 0
        self.session_assets = 0
        self.session_errors = 0
        self.session_retries = 0
        self.session_cache_hits = 0
        self.session_dedup_hits = 0
        self.session_bytes = 0

    def record_event(
        self,
        *,
        kind: str,
        size_bytes: int = 0,
        cache_hit: bool = False,
        dedup_hit: bool = False,
        error: bool = False,
        retry: bool = False,
    ) -> None:
        now = time.monotonic()
        if error:
            self.session_errors += 1
            return
        if retry:
            self.session_retries += 1
            return
        if cache_hit:
            self.session_cache_hits += 1
        if dedup_hit:
            self.session_dedup_hits += 1
        if kind == "asset":
            self.session_assets += 1
        else:
            self.session_pages += 1
        self.session_bytes += size_bytes
        self.window.append((now, kind, size_bytes))
        cutoff = now - 120.0
        while self.window and self.window[0][0] < cutoff:
            self.window.popleft()

    def build_snapshot(
        self,
        storage: ResearchStorage,
        controller_stats: dict[str, Any] | None = None,
        latency_stats: dict[str, float] | None = None,
        status: str = "running",
        mirror_health: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        now_mono = time.monotonic()
        elapsed_s = max(0.01, now_mono - self.started_mono)
        elapsed_min = elapsed_s / 60.0

        # Rolling window (up to last 120s)
        cutoff = now_mono - 120.0
        while self.window and self.window[0][0] < cutoff:
            self.window.popleft()

        win_span_s = max(1.0, min(elapsed_s, 120.0))
        if len(self.window) >= 2:
            win_span_s = max(1.0, now_mono - self.window[0][0])
        win_min = win_span_s / 60.0

        win_pages = sum(1 for _, k, _ in self.window if k != "asset")
        win_assets = sum(1 for _, k, _ in self.window if k == "asset")
        win_total = len(self.window)
        win_bytes = sum(b for _, _, b in self.window)

        summary = storage.queue_summary()
        by_state = summary["by_state"]
        remaining = by_state.get("pending", 0) + by_state.get("retry", 0) + by_state.get("running", 0)
        completed_total = by_state.get("success", 0)
        total_items = summary["total"]
        progress_pct = round((completed_total / total_items) * 100.0, 2) if total_items else 100.0

        rolling_items_per_min = round(win_total / win_min, 2) if win_total else 0.0
        session_items = self.session_pages + self.session_assets
        session_items_per_min = round(session_items / elapsed_min, 2) if session_items else 0.0
        effective_rate = rolling_items_per_min if win_total >= 5 else session_items_per_min

        eta_seconds: float | None = None
        if remaining == 0:
            eta_seconds = 0.0
        elif effective_rate > 0:
            eta_seconds = (remaining / effective_rate) * 60.0

        rolling_pages_per_min = round(win_pages / win_min, 2) if win_pages else 0.0
        session_pages_per_min = round(self.session_pages / elapsed_min, 2) if self.session_pages else 0.0
        measured_pages_rate = rolling_pages_per_min if win_pages >= 5 else session_pages_per_min

        speedup_vs_overall = (
            round(measured_pages_rate / LEGACY_BASELINE["overall_pages_per_min"], 2)
            if measured_pages_rate > 0
            else None
        )
        speedup_vs_steady = (
            round(measured_pages_rate / LEGACY_BASELINE["steady_state_pages_per_min"], 2)
            if measured_pages_rate > 0
            else None
        )

        return {
            "generated_at": datetime.now(timezone.utc).isoformat(),
            "pid": self.pid,
            "mode": self.mode,
            "status": status,
            "elapsed_seconds": round(elapsed_s, 1),
            "progress_pct": progress_pct,
            "remaining_work": remaining,
            "eta_seconds": round(eta_seconds, 1) if eta_seconds is not None else None,
            "eta_human": format_eta(eta_seconds),
            "rates": {
                "rolling_items_per_min": rolling_items_per_min,
                "session_items_per_min": session_items_per_min,
                "rolling_pages_per_min": rolling_pages_per_min,
                "session_pages_per_min": session_pages_per_min,
                "rolling_assets_per_min": round(win_assets / win_min, 2) if win_assets else 0.0,
                "session_assets_per_min": round(self.session_assets / elapsed_min, 2) if self.session_assets else 0.0,
                "rolling_mb_per_min": round((win_bytes / (1024 * 1024)) / win_min, 2) if win_bytes else 0.0,
            },
            "session": {
                "pages": self.session_pages,
                "assets": self.session_assets,
                "errors": self.session_errors,
                "retries": self.session_retries,
                "cache_hits": self.session_cache_hits,
                "dedup_hits": self.session_dedup_hits,
                "bytes_downloaded": self.session_bytes,
                "mb_downloaded": round(self.session_bytes / (1024 * 1024), 2),
            },
            "latency": latency_stats or {},
            "adaptive_hosts": controller_stats or {},
            "queue": summary,
            "mirror_8094": mirror_health or {},
            "benchmark_vs_legacy": {
                **LEGACY_BASELINE,
                "engine_measured_pages_per_min": measured_pages_rate,
                "speedup_vs_legacy_overall": speedup_vs_overall,
                "speedup_vs_legacy_steady": speedup_vs_steady,
            },
        }

    def write_reports(self, snapshot: dict[str, Any]) -> tuple[Path, Path]:
        json_path = self.reports_dir / "research-engine-progress.json"
        md_path = self.reports_dir / "research-engine-progress.md"
        atomic_write_text(json_path, json.dumps(snapshot, ensure_ascii=False, indent=2))

        q = snapshot["queue"]
        by_state = q["by_state"]
        rates = snapshot["rates"]
        sess = snapshot["session"]
        lat = snapshot["latency"]
        bench = snapshot["benchmark_vs_legacy"]

        lines = [
            "# KAOS Research Engine — Live Progress & Benchmark",
            "",
            f"- **Updated (UTC):** `{snapshot['generated_at']}`",
            f"- **Status:** `{snapshot['status']}` (PID `{snapshot['pid']}` | Mode `{snapshot['mode']}`)",
            f"- **Progress:** `{snapshot['progress_pct']}%` (`{by_state.get('success', 0):,}` / `{q['total']:,}` done | `{snapshot['remaining_work']:,}` remaining)",
            f"- **ETA (measured):** `{snapshot['eta_human']}`",
            "",
            "## Throughput & Latency",
            "",
            "| Metric | Value |",
            "|---|---:|",
            f"| Rolling items/min (2m) | `{rates['rolling_items_per_min']}` |",
            f"| Session items/min | `{rates['session_items_per_min']}` |",
            f"| Rolling pages/min | `{rates['rolling_pages_per_min']}` |",
            f"| Rolling assets/min | `{rates['rolling_assets_per_min']}` |",
            f"| Rolling MB/min | `{rates['rolling_mb_per_min']}` |",
            f"| Latency avg / p50 / p95 | `{lat.get('avg_ms', 0)} / {lat.get('p50_ms', 0)} / {lat.get('p95_ms', 0)} ms` |",
            f"| Session pages / assets | `{sess['pages']}` / `{sess['assets']}` |",
            f"| Session cache hits / SHA-256 dedup | `{sess['cache_hits']}` / `{sess['dedup_hits']}` |",
            f"| Session retries / errors | `{sess['retries']}` / `{sess['errors']}` |",
            "",
            "## Benchmark vs Legacy (`recover_all.py`)",
            "",
            f"- Legacy overall: `{bench['overall_pages_per_min']} pages/min` | steady-state: `{bench['steady_state_pages_per_min']} pages/min`",
            f"- KAOS Research Engine measured: `{bench['engine_measured_pages_per_min']} pages/min`",
            f"- Speedup vs overall: `{bench['speedup_vs_legacy_overall']}x` | vs steady-state: `{bench['speedup_vs_legacy_steady']}x`",
            "",
            "## Queue Breakdown by Kind & State",
            "",
            "| Kind | Pending | Running | Retry | Success | Failed | Blocked |",
            "|---|---:|---:|---:|---:|---:|---:|",
        ]
        for kind, states in sorted(q["by_kind_state"].items()):
            lines.append(
                f"| `{kind}` | {states.get('pending', 0)} | {states.get('running', 0)} | "
                f"{states.get('retry', 0)} | {states.get('success', 0)} | "
                f"{states.get('failed', 0)} | {states.get('blocked', 0)} |"
            )

        if snapshot.get("adaptive_hosts"):
            lines.extend(["", "## Adaptive Host Concurrency", ""])
            for host, st in snapshot["adaptive_hosts"].items():
                lines.append(
                    f"- `{host}`: workers=`{st['current_concurrency']}/{st['max_concurrency']}` "
                    f"(peak `{st['peak_concurrency']}`), delay=`{st['current_delay_s']}s`, "
                    f"robots_delay=`{st['robots_crawl_delay_s']}s`, inflight=`{st['inflight']}`"
                )

        if q.get("top_errors"):
            lines.extend(["", "## Top Errors / Failures", ""])
            for err in q["top_errors"]:
                lines.append(f"- `{err['count']}x` (HTTP `{err['http_status']}`): `{err['error']}`")

        atomic_write_text(md_path, "\n".join(lines) + "\n")
        return json_path, md_path
