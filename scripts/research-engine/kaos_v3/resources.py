"""Resource Manager — live CPU, RAM, disk, and bandwidth pacing guardrails."""
from __future__ import annotations

import asyncio
import time
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any

import psutil


@dataclass
class ResourceSnapshot:
    cpu_percent: float
    ram_percent: float
    ram_available_mb: float
    disk_free_gb: float
    disk_percent: float
    throttle_recommended: bool
    reason: str = ""

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


class ResourceManager:
    """Monitors host CPU/RAM/disk and applies optional bandwidth throttling."""

    def __init__(
        self,
        work_path: Path,
        *,
        max_cpu_pct: float = 85.0,
        max_ram_pct: float = 88.0,
        min_disk_free_gb: float = 2.0,
        max_bytes_per_sec: int = 0,
    ) -> None:
        self.work_path = Path(work_path)
        self.max_cpu_pct = max_cpu_pct
        self.max_ram_pct = max_ram_pct
        self.min_disk_free_gb = min_disk_free_gb
        self.max_bytes_per_sec = max(0, max_bytes_per_sec)
        self._window_bytes = 0
        self._window_start = time.monotonic()

    def snapshot(self) -> ResourceSnapshot:
        cpu = float(psutil.cpu_percent(interval=0.05))
        vm = psutil.virtual_memory()
        anchor = self.work_path if self.work_path.exists() else self.work_path.parent
        if not anchor.exists():
            anchor = Path(anchor.drive + "\\") if anchor.drive else Path(".")
        du = psutil.disk_usage(str(anchor))
        free_gb = round(du.free / (1024**3), 2)

        reasons: list[str] = []
        if cpu >= self.max_cpu_pct:
            reasons.append(f"CPU {cpu:.1f}% >= {self.max_cpu_pct}%")
        if vm.percent >= self.max_ram_pct:
            reasons.append(f"RAM {vm.percent:.1f}% >= {self.max_ram_pct}%")
        if free_gb < self.min_disk_free_gb:
            reasons.append(f"Disk free {free_gb}GB < {self.min_disk_free_gb}GB")

        return ResourceSnapshot(
            cpu_percent=round(cpu, 1),
            ram_percent=round(float(vm.percent), 1),
            ram_available_mb=round(vm.available / (1024**2), 1),
            disk_free_gb=free_gb,
            disk_percent=round(float(du.percent), 1),
            throttle_recommended=bool(reasons),
            reason="; ".join(reasons),
        )

    async def pace_bandwidth(self, nbytes: int) -> None:
        if self.max_bytes_per_sec <= 0 or nbytes <= 0:
            return
        now = time.monotonic()
        elapsed = now - self._window_start
        if elapsed >= 1.0:
            self._window_bytes = 0
            self._window_start = now
        self._window_bytes += nbytes
        if self._window_bytes > self.max_bytes_per_sec:
            sleep_s = (self._window_bytes / self.max_bytes_per_sec) - max(0.0, time.monotonic() - self._window_start)
            if sleep_s > 0:
                await asyncio.sleep(min(sleep_s, 5.0))
