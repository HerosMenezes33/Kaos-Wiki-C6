"""KAOS Research Engine v2 — Async, adaptive, cached, deduplicated, resumable crawler & recovery engine.

Supports:
- Generic research mode (`--root <dir> [urls...]`) compatible with KAOS Research Engine CLI.
- L2Servera recovery mode (`--mode l2servera`) with legacy manifest/checkpoint adapter,
  live compatibility with L2Servera-Local mirror on port 8094, local HTML/CSS asset dependency
  scanning, HTTP caching (ETag/Last-Modified/304), SHA-256 content deduplication, AIMD adaptive
  per-host concurrency, bounded retries with exponential backoff + jitter, single-instance lock,
  and live JSON/Markdown monitoring with ETA and legacy benchmark comparison.
"""
from __future__ import annotations

import argparse
import asyncio
import hashlib
import json
import logging
import mimetypes
import os
import re
import signal
import sys
import time
import urllib.request
from logging.handlers import RotatingFileHandler
from pathlib import Path
from typing import Any
from urllib.parse import quote, urldefrag, urljoin, urlsplit

import httpx
import psutil
from filelock import FileLock, Timeout as FileLockTimeout

# Ensure sibling modules resolve cleanly regardless of CWD
ENGINE_DIR = Path(__file__).resolve().parent
if str(ENGINE_DIR) not in sys.path:
    sys.path.insert(0, str(ENGINE_DIR))

from adaptive import AdaptiveRateController
from legacy_adapter import LegacyL2ServeraAdapter, is_robots_disallowed_l2servera
from monitor import ResearchMonitor
from storage import (
    ASSET_EXTENSIONS,
    QueueItem,
    ResearchStorage,
    atomic_write_bytes,
    canonical_path_key,
)

UA = "KAOS-Research/2.0"
MAX_BYTES = 20 * 1024 * 1024
MAX_ATTEMPTS = 4

DEFAULT_RESEARCH_ROOT = Path(r"D:\KAOS-Research")
DEFAULT_MIRROR_ROOT = Path(r"D:\KAOS-Research\L2Servera-Local")
DEFAULT_MIRROR_URL = "http://127.0.0.1:8094"

CSS_URL_RE = re.compile(r'url\(\s*["\']?([^)"\']+)["\']?\s*\)', re.I)
HTML_ASSET_ATTR_RE = re.compile(
    r'\b(?:href|src|data-src|poster)\s*=\s*["\']([^"\']+)["\']', re.I
)
HTML_SRCSET_RE = re.compile(
    r'\b(?:srcset|data-srcset)\s*=\s*["\']([^"\']+)["\']', re.I
)
WAF_BLOCK_MARKERS = (
    b"cf-browser-verification",
    b"attention required! | cloudflare",
    b"checking your browser before accessing",
    b"g-recaptcha",
    b"h-captcha",
)


def setup_logger(log_path: Path | None) -> logging.Logger:
    logger = logging.getLogger("kaos_research_engine")
    logger.setLevel(logging.INFO)
    logger.handlers.clear()
    fmt = logging.Formatter("%(asctime)s [%(levelname)s] %(message)s", "%Y-%m-%d %H:%M:%S")
    sh = logging.StreamHandler(sys.stdout)
    sh.setFormatter(fmt)
    logger.addHandler(sh)
    if log_path is not None:
        log_path.parent.mkdir(parents=True, exist_ok=True)
        fh = RotatingFileHandler(str(log_path), maxBytes=10 * 1024 * 1024, backupCount=3, encoding="utf-8")
        fh.setFormatter(fmt)
        logger.addHandler(fh)
    return logger


def extract_same_host_asset_deps(text: str, base_url: str, *, is_css: bool = False) -> set[str]:
    """Locally scan HTML or CSS for same-host asset dependencies (zero network cost)."""
    base_host = (urlsplit(base_url).hostname or "").lower()
    found: set[str] = set()
    candidates: list[str] = []

    if is_css:
        candidates.extend(CSS_URL_RE.findall(text))
    else:
        candidates.extend(HTML_ASSET_ATTR_RE.findall(text))
        candidates.extend(CSS_URL_RE.findall(text))
        for raw_ss in HTML_SRCSET_RE.findall(text):
            for part in raw_ss.split(","):
                tok = part.strip().split()
                if tok:
                    candidates.append(tok[0])

    for raw in candidates:
        v = raw.strip()
        if not v or v.startswith(("#", "data:", "mailto:", "tel:", "javascript:")):
            continue
        joined = urldefrag(urljoin(base_url, v))[0]
        sp = urlsplit(joined)
        if sp.scheme not in ("http", "https") or (sp.hostname or "").lower() != base_host:
            continue
        ext = Path(sp.path).suffix.lower()
        if ext in ASSET_EXTENSIONS:
            if base_host == "l2-servera.com" and is_robots_disallowed_l2servera(joined):
                continue
            found.add(joined)
    return found


def query_mirror_health(mirror_url: str = DEFAULT_MIRROR_URL) -> dict[str, Any]:
    try:
        with urllib.request.urlopen(f"{mirror_url}/audit", timeout=6) as r:
            data = json.loads(r.read().decode("utf-8"))
        return {
            "online": True,
            "url": mirror_url,
            "full_pages": data.get("full_pages", 0),
            "archive_routes": data.get("archive_routes", 0),
            "resources": data.get("resources", 0),
            "missing_count": len(data.get("missing") or []),
        }
    except Exception as e:
        return {"online": False, "url": mirror_url, "error": str(e)}


class SingleInstanceGuard:
    """Prevents duplicate engine processes across manual runs and Windows scheduled tasks.

    Stores verifiable process identity (PID + create_time + cmdline) in pid_path so
    Windows PID reuse never produces false-positive locks.
    """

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
        try:
            proc = psutil.Process(os.getpid())
            payload = {
                "pid": os.getpid(),
                "create_time": round(float(proc.create_time()), 3),
                "cmdline": " ".join(proc.cmdline()),
                "cmdline_sig": "kaos.py",
            }
            self.pid_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
        except Exception:
            self.pid_path.write_text(str(os.getpid()), encoding="utf-8")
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

    def existing_pid(self) -> int | None:
        if not self.pid_path.is_file():
            return None
        try:
            raw = self.pid_path.read_text(encoding="utf-8").strip()
            if raw.startswith("{"):
                data = json.loads(raw)
                pid = int(data.get("pid") or 0)
                exp_ct = data.get("create_time")
                if pid <= 0 or not psutil.pid_exists(pid):
                    return None
                proc = psutil.Process(pid)
                if exp_ct is not None and abs(float(proc.create_time()) - float(exp_ct)) > 2.5:
                    return None  # PID was reused by another process
                return pid
            pid = int(raw)
            if psutil.pid_exists(pid):
                return pid
        except Exception:
            pass
        return None


class KaosResearchEngine:
    """Async adaptive crawler & recovery engine with caching, dedup, and mirror sync."""

    def __init__(
        self,
        *,
        mode: str,
        root: Path,
        db_path: Path,
        reports_dir: Path,
        mirror_root: Path | None = None,
        mirror_url: str = DEFAULT_MIRROR_URL,
        initial_workers: int = 2,
        max_workers: int = 4,
        min_delay: float = 0.25,
        initial_delay: float = 0.5,
        scan_deps: bool = True,
        logger: logging.Logger | None = None,
    ) -> None:
        self.mode = mode
        self.root = Path(root)
        self.root.mkdir(parents=True, exist_ok=True)
        self.raw_dir = self.root / "raw"
        self.raw_dir.mkdir(parents=True, exist_ok=True)
        self.mirror_root = Path(mirror_root) if mirror_root else None
        self.original_dir = (self.mirror_root / "original") if self.mirror_root else None
        if self.original_dir:
            self.original_dir.mkdir(parents=True, exist_ok=True)
        self.mirror_url = mirror_url
        self.scan_deps = scan_deps
        self.logger = logger or setup_logger(None)

        self.storage = ResearchStorage(db_path)
        self.controller = AdaptiveRateController(
            user_agent=UA,
            initial_workers=initial_workers,
            max_workers=max_workers,
            min_delay=min_delay,
            initial_delay=initial_delay,
        )
        self.monitor = ResearchMonitor(reports_dir=reports_dir, mode=mode, pid=os.getpid())
        self._write_lock = asyncio.Lock()
        self._stop_event = asyncio.Event()
        self._run_id: int | None = None
        self._last_report_mono = 0.0

    def request_stop(self) -> None:
        self._stop_event.set()

    def _append_mirror_jsonl(self, log_name: str, record: dict[str, Any]) -> None:
        if not self.original_dir:
            return
        log_path = self.original_dir / log_name
        line = json.dumps(record, ensure_ascii=False) + "\n"
        with log_path.open("a", encoding="utf-8") as f:
            f.write(line)
            f.flush()

    def _choose_output_path(self, item: QueueItem, digest: str, content_type: str | None) -> tuple[Path, str | None]:
        """Return (absolute_path, mirror_relative_filename_or_None)."""
        if self.mode == "l2servera" and self.original_dir is not None:
            url_hash = hashlib.sha256(item.url.encode("utf-8")).hexdigest()[:24]
            if item.kind == "full_page":
                fname = f"{url_hash}_full.html"
                return self.original_dir / fname, fname
            ext = Path(urlsplit(item.url).path).suffix.lower()
            if not ext:
                guessed = mimetypes.guess_extension((content_type or "").split(";")[0].strip()) or ".bin"
                ext = guessed
            fname = f"{url_hash}{ext}"
            return self.original_dir / fname, fname
        return self.raw_dir / digest, None

    async def _process_item(self, client: httpx.AsyncClient, item: QueueItem) -> None:
        if self._stop_event.is_set():
            return

        try:
            policy = await self.controller.ensure_robots(client, item.url)
        except PermissionError as e:
            async with self._write_lock:
                self.storage.mark_blocked(item.canonical_key, error=str(e))
                self.storage.commit()
            self.monitor.record_event(kind=item.kind, error=True)
            self.logger.warning("robots unavailable for %s: %s", item.url, e)
            return
        except Exception as e:
            async with self._write_lock:
                self.storage.mark_failed(item.canonical_key, error=str(e))
                self.storage.commit()
            self.monitor.record_event(kind=item.kind, error=True)
            return

        if not self.controller.can_fetch(policy, item.url):
            async with self._write_lock:
                self.storage.mark_blocked(item.canonical_key, error="robots_disallowed")
                self.storage.commit()
            self.monitor.record_event(kind=item.kind, error=True)
            return

        await self.controller.acquire(policy)
        t0 = time.monotonic()
        try:
            headers: dict[str, str] = {"User-Agent": UA}
            if item.etag:
                headers["If-None-Match"] = item.etag
            if item.last_modified:
                headers["If-Modified-Since"] = item.last_modified

            async with client.stream("GET", item.url, headers=headers) as resp:
                status = resp.status_code
                ctype = (resp.headers.get("content-type") or "").split(";")[0].strip().lower()
                etag = resp.headers.get("etag")
                last_mod = resp.headers.get("last-modified")

                # 304 Not Modified — Cache hit!
                if status == 304:
                    latency = time.monotonic() - t0
                    self.controller.record_success(policy, latency)
                    async with self._write_lock:
                        self.storage.mark_success(
                            item.canonical_key,
                            http_status=304,
                            content_type=ctype or None,
                            etag=etag,
                            last_modified=last_mod,
                            sha256=None,
                            size_bytes=0,
                            local_path=None,
                        )
                        self.storage.commit()
                    self.monitor.record_event(kind=item.kind, size_bytes=0, cache_hit=True)
                    return

                # Rate limit / transient server overload -> adaptive backoff + retry
                if status in (429, 503, 502, 504):
                    cooldown = self.controller.record_rate_limit(policy, resp.headers.get("retry-after"))
                    err_msg = f"HTTP {status} (Retry-After={resp.headers.get('retry-after', '')}, cooldown={cooldown:.1f}s)"
                    async with self._write_lock:
                        if item.attempts < MAX_ATTEMPTS:
                            self.storage.mark_retry(
                                item.canonical_key,
                                next_retry_at=time.time() + cooldown,
                                error=err_msg,
                                http_status=status,
                            )
                            self.monitor.record_event(kind=item.kind, retry=True)
                        else:
                            self.storage.mark_failed(item.canonical_key, error=err_msg, http_status=status)
                            self.monitor.record_event(kind=item.kind, error=True)
                        self.storage.commit()
                    self.logger.warning("Backoff %s -> %s", item.url, err_msg)
                    return

                # Access denied / auth gate -> never bypass; mark blocked and stop if persistent
                if status in (401, 403):
                    should_stop = self.controller.record_access_denied(policy)
                    async with self._write_lock:
                        self.storage.mark_blocked(item.canonical_key, error=f"HTTP {status} access denied", http_status=status)
                        self.storage.commit()
                    self.monitor.record_event(kind=item.kind, error=True)
                    self.logger.error("Access denied HTTP %d for %s", status, item.url)
                    if should_stop:
                        self.logger.error("Stopping cleanly after 3 consecutive access denials on %s", policy.origin)
                        self._stop_event.set()
                    return

                # Permanent missing (404 / 410 / 400) -> do not retry
                if status in (400, 404, 410):
                    latency = time.monotonic() - t0
                    self.controller.record_success(policy, latency)
                    err_msg = f"HTTP {status}"
                    async with self._write_lock:
                        self.storage.mark_failed(item.canonical_key, error=err_msg, http_status=status)
                        self.storage.commit()
                        if self.mode == "l2servera" and item.kind == "asset":
                            self._append_mirror_jsonl("extra-assets.jsonl", {"url": item.url, "error": f"HTTP Error {status}"})
                    self.monitor.record_event(kind=item.kind, error=True)
                    return

                if status >= 400:
                    raise httpx.HTTPStatusError(f"HTTP {status}", request=resp.request, response=resp)

                data = bytearray()
                async for chunk in resp.aiter_bytes():
                    data.extend(chunk)
                    if len(data) > MAX_BYTES:
                        raise ValueError("Exceeded 20 MB safety limit")

            latency = time.monotonic() - t0
            raw_bytes = bytes(data)
            low_head = raw_bytes[:8192].lower()

            # Check for WAF / CAPTCHA block page
            if any(marker in low_head for marker in WAF_BLOCK_MARKERS):
                should_stop = self.controller.record_access_denied(policy)
                async with self._write_lock:
                    self.storage.mark_blocked(item.canonical_key, error="CAPTCHA/WAF challenge detected", http_status=status)
                    self.storage.commit()
                self.monitor.record_event(kind=item.kind, error=True)
                if should_stop:
                    self._stop_event.set()
                return

            # Validate payload semantics
            if item.kind == "full_page":
                if b"<head" not in low_head and b"<html" not in low_head:
                    raise ValueError(f"Invalid full HTML payload (ctype={ctype}, bytes={len(raw_bytes)})")
            elif item.kind == "asset":
                if len(raw_bytes) == 0 or ctype == "text/html":
                    raise ValueError(f"Invalid asset payload (ctype={ctype}, bytes={len(raw_bytes)})")

            digest = hashlib.sha256(raw_bytes).hexdigest()
            self.controller.record_success(policy, latency)

            # Local dependency scan (zero network cost)
            discovered_assets: set[str] = set()
            if self.scan_deps:
                if item.kind in ("full_page", "page") and ("html" in ctype or b"<html" in low_head):
                    discovered_assets = extract_same_host_asset_deps(
                        raw_bytes.decode("utf-8", errors="replace"), item.url, is_css=False
                    )
                elif item.kind == "asset" and (ctype == "text/css" or item.url.lower().endswith(".css")):
                    discovered_assets = extract_same_host_asset_deps(
                        raw_bytes.decode("utf-8", errors="replace"), item.url, is_css=True
                    )

            dedup_hit = False
            async with self._write_lock:
                existing_blob = self.storage.find_blob(digest)
                dest_path, mirror_fname = self._choose_output_path(item, digest, ctype)

                if self.mode == "l2servera" and self.original_dir is not None:
                    # Reuse an existing identical file inside original/ if present (true disk dedup)
                    if existing_blob and Path(existing_blob["local_path"]).parent == self.original_dir:
                        dest_path = Path(existing_blob["local_path"])
                        mirror_fname = dest_path.name
                        dedup_hit = True
                    else:
                        atomic_write_bytes(dest_path, raw_bytes)
                        if existing_blob:
                            dedup_hit = True

                    if item.kind == "full_page" and mirror_fname:
                        self._append_mirror_jsonl(
                            "full-pages.jsonl",
                            {"url": item.url, "file": mirror_fname, "bytes": len(raw_bytes), "sha256": digest},
                        )
                    elif item.kind == "asset" and mirror_fname:
                        self._append_mirror_jsonl(
                            "extra-assets.jsonl",
                            {
                                "url": item.url,
                                "file": mirror_fname,
                                "type": ctype or (mimetypes.guess_type(mirror_fname)[0] or "application/octet-stream"),
                                "bytes": len(raw_bytes),
                                "sha256": digest,
                            },
                        )
                else:
                    if existing_blob:
                        dest_path = Path(existing_blob["local_path"])
                        dedup_hit = True
                    elif not dest_path.exists():
                        atomic_write_bytes(dest_path, raw_bytes)

                self.storage.mark_success(
                    item.canonical_key,
                    http_status=status,
                    content_type=ctype or None,
                    etag=etag,
                    last_modified=last_mod,
                    sha256=digest,
                    size_bytes=len(raw_bytes),
                    local_path=str(dest_path),
                )

                # Enqueue newly discovered same-host assets if not already validated
                for dep_url in discovered_assets:
                    pk = canonical_path_key(dep_url)
                    if not self.storage.has_path_success(pk, ("asset",)):
                        self.storage.enqueue(
                            url=dep_url,
                            kind="asset",
                            priority=12,
                            source_origin="html_css_dep_scan",
                        )

                self.storage.commit()

            self.monitor.record_event(kind=item.kind, size_bytes=len(raw_bytes), dedup_hit=dedup_hit)

        except (httpx.TimeoutException, httpx.NetworkError, httpx.RemoteProtocolError) as e:
            backoff = self.controller.record_transient_error(policy, item.attempts)
            async with self._write_lock:
                if item.attempts < MAX_ATTEMPTS:
                    self.storage.mark_retry(
                        item.canonical_key,
                        next_retry_at=time.time() + backoff,
                        error=f"{type(e).__name__}: {e}",
                    )
                    self.monitor.record_event(kind=item.kind, retry=True)
                else:
                    self.storage.mark_failed(item.canonical_key, error=f"{type(e).__name__}: {e}")
                    self.monitor.record_event(kind=item.kind, error=True)
                self.storage.commit()
            self.logger.warning("Transient network error on %s (attempt %d): %s", item.url, item.attempts, e)
        except Exception as e:
            async with self._write_lock:
                self.storage.mark_failed(item.canonical_key, error=f"{type(e).__name__}: {e}")
                self.storage.commit()
            self.monitor.record_event(kind=item.kind, error=True)
            self.logger.warning("Failed %s: %s", item.url, e)
        finally:
            await self.controller.release(policy)

    def _flush_monitor(self, status: str = "running", check_mirror: bool = False) -> dict[str, Any]:
        mirror_health = query_mirror_health(self.mirror_url) if (check_mirror and self.mode == "l2servera") else None
        snap = self.monitor.build_snapshot(
            self.storage,
            controller_stats=self.controller.snapshot(),
            latency_stats=self.controller.latency_stats(),
            status=status,
            mirror_health=mirror_health,
        )
        self.monitor.write_reports(snap)
        if self._run_id is not None:
            peak_c = max(
                (int(v["peak_concurrency"]) for v in snap.get("adaptive_hosts", {}).values()),
                default=1,
            )
            self.storage.update_run(
                self._run_id,
                completed=snap["session"]["pages"] + snap["session"]["assets"],
                failed=snap["session"]["errors"],
                cache_hits=snap["session"]["cache_hits"],
                dedup_hits=snap["session"]["dedup_hits"],
                bytes_downloaded=snap["session"]["bytes_downloaded"],
                peak_concurrency=peak_c,
                status=status,
                ended=(status != "running"),
            )
        self._last_report_mono = time.monotonic()
        return snap

    async def run(
        self,
        *,
        limit: int = 0,
        kinds: list[str] | None = None,
        continuous: bool = False,
        report_interval_s: float = 8.0,
    ) -> dict[str, Any]:
        recovered = self.storage.recover_stale_running()
        if recovered:
            self.logger.info("Recovered %d stale 'running' items back to 'pending'", recovered)

        self._run_id = self.storage.start_run(os.getpid(), self.mode, notes=f"limit={limit} continuous={continuous}")
        processed = 0
        batch_size = max(4, self.controller.max_workers * 4)

        limits = httpx.Limits(
            max_keepalive_connections=max(8, self.controller.max_workers * 2),
            max_connections=max(12, self.controller.max_workers * 3),
            keepalive_expiry=45.0,
        )
        timeout = httpx.Timeout(connect=10.0, read=25.0, write=10.0, pool=15.0)

        # Write initial monitor snapshot
        self._flush_monitor(status="running", check_mirror=True)

        async with httpx.AsyncClient(
            headers={"User-Agent": UA},
            timeout=timeout,
            limits=limits,
            http2=True,
            follow_redirects=True,
        ) as client:
            while not self._stop_event.is_set():
                if limit > 0 and processed >= limit:
                    break
                take = batch_size if limit <= 0 else min(batch_size, limit - processed)
                batch = self.storage.claim_batch(take, kinds=kinds)
                if not batch:
                    # Check if retry items are waiting on cooldown
                    summary = self.storage.queue_summary()
                    next_retry = summary.get("next_retry_at")
                    if continuous and next_retry:
                        wait_s = max(0.5, min(15.0, next_retry - time.time()))
                        self.logger.info("Waiting %.1fs for scheduled retries...", wait_s)
                        self._flush_monitor(status="running", check_mirror=False)
                        await asyncio.sleep(wait_s)
                        continue
                    break

                await asyncio.gather(*(self._process_item(client, item) for item in batch))
                processed += len(batch)

                if (time.monotonic() - self._last_report_mono) >= report_interval_s:
                    snap = self._flush_monitor(status="running", check_mirror=False)
                    self.logger.info(
                        "Progress %.2f%% | done=%d rem=%d | rate=%.1f items/min (pages=%.1f/min) | err=%d retry=%d dedup=%d | ETA=%s",
                        snap["progress_pct"],
                        snap["queue"]["by_state"].get("success", 0),
                        snap["remaining_work"],
                        snap["rates"]["rolling_items_per_min"],
                        snap["rates"]["rolling_pages_per_min"],
                        snap["session"]["errors"],
                        snap["session"]["retries"],
                        snap["session"]["dedup_hits"],
                        snap["eta_human"],
                    )

        final_status = "stopped" if self._stop_event.is_set() else "completed"
        snap = self._flush_monitor(status=final_status, check_mirror=True)
        return snap

    def close(self) -> None:
        self.storage.close()


async def run_local_mirror_audit(mirror_url: str, routes: list[str], concurrency: int = 12) -> dict[str, Any]:
    """Fast async check of local mirror routes on port 8094 (zero external traffic)."""
    sem = asyncio.Semaphore(concurrency)
    ok = 0
    errors: list[dict[str, Any]] = []
    missing_refs = 0
    missing_re = re.compile(r'/missing\?url=([^"\'\s<>]+)')
    t0 = time.monotonic()

    async with httpx.AsyncClient(timeout=15.0, limits=httpx.Limits(max_connections=concurrency * 2)) as client:
        async def check_one(route: str) -> None:
            nonlocal ok, missing_refs
            async with sem:
                try:
                    r = await client.get(mirror_url + quote(route, safe="/%"))
                    if r.status_code == 200:
                        ok += 1
                        missing_refs += len(missing_re.findall(r.text))
                    else:
                        errors.append({"route": route, "status": r.status_code})
                except Exception as e:
                    errors.append({"route": route, "error": str(e)})

        await asyncio.gather(*(check_one(rt) for rt in routes))

    return {
        "mirror_url": mirror_url,
        "checked": len(routes),
        "ok": ok,
        "errors_count": len(errors),
        "errors": errors[:20],
        "missing_refs": missing_refs,
        "elapsed_s": round(time.monotonic() - t0, 2),
    }


def build_arg_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(description="KAOS Research Engine v2")
    p.add_argument("--mode", choices=["generic", "l2servera"], default="generic")
    p.add_argument("--root", default=None, help="Working root dir (default: D:\\KAOS-Research for l2servera)")
    p.add_argument("--mirror-root", default=str(DEFAULT_MIRROR_ROOT), help="L2Servera-Local mirror directory")
    p.add_argument("--mirror-url", default=DEFAULT_MIRROR_URL, help="Running mirror base URL (port 8094)")
    p.add_argument("--workers", type=int, default=4, help="Max adaptive workers per host (1..6, starts at 2)")
    p.add_argument("--initial-workers", type=int, default=2, help="Conservative starting workers (default 2)")
    p.add_argument("--delay", type=float, default=0.5, help="Initial per-host pacing delay in seconds")
    p.add_argument("--min-delay", type=float, default=0.25, help="Minimum adaptive delay in seconds")
    p.add_argument("--limit", type=int, default=0, help="Max items to process this run (0 = all)")
    p.add_argument("--kinds", nargs="*", choices=["asset", "full_page", "page"], default=None)
    p.add_argument("--import-legacy", action="store_true", help="Import previous L2Servera manifests & checkpoints")
    p.add_argument("--continuous", action="store_true", help="Keep draining queue + scheduled retries until empty")
    p.add_argument("--no-dep-scan", action="store_true", help="Disable local HTML/CSS asset dependency scanner")
    p.add_argument("--status", action="store_true", help="Print current queue & progress status and exit")
    p.add_argument("--audit-mirror", action="store_true", help="Validate live mirror health and re-check failed routes")
    p.add_argument("urls", nargs="*", help="Optional seed URLs to enqueue")
    return p


def main() -> int:
    args = build_arg_parser().parse_args()
    if args.mode == "generic" and not args.root:
        print("ERROR: --root is required in generic mode", file=sys.stderr)
        return 2

    root = Path(args.root) if args.root else DEFAULT_RESEARCH_ROOT
    if args.mode == "l2servera":
        mirror_root = Path(args.mirror_root)
        db_path = mirror_root / "research-engine.sqlite"
        reports_dir = root / "reports"
        log_path = root / "logs" / "research-engine.log"
        lock_path = mirror_root / "research-engine.lock"
        pid_path = mirror_root / "research-engine.pid"
    else:
        mirror_root = None
        db_path = root / "research.sqlite"
        reports_dir = root / "reports"
        log_path = root / "research-engine.log"
        lock_path = root / "research-engine.lock"
        pid_path = root / "research-engine.pid"

    # --status works read-only even while another instance is running
    if args.status:
        st = ResearchStorage(db_path)
        mon = ResearchMonitor(reports_dir=reports_dir, mode=args.mode, pid=os.getpid())
        snap = mon.build_snapshot(
            st,
            status="status-check",
            mirror_health=query_mirror_health(args.mirror_url) if args.mode == "l2servera" else None,
        )
        progress_file = reports_dir / "research-engine-progress.json"
        if progress_file.is_file():
            try:
                live = json.loads(progress_file.read_text(encoding="utf-8"))
                snap["last_live_run"] = {
                    "pid": live.get("pid"),
                    "pid_alive": bool(live.get("pid") and psutil.pid_exists(int(live["pid"]))),
                    "status": live.get("status"),
                    "generated_at": live.get("generated_at"),
                    "rates": live.get("rates"),
                    "eta_human": live.get("eta_human"),
                }
            except Exception:
                pass
        print(json.dumps(snap, ensure_ascii=False, indent=2))
        st.close()
        return 0

    if args.audit_mirror:
        health = query_mirror_health(args.mirror_url)
        # Re-check the 2 historically errored routes + key canonical routes
        check_routes = [
            "/en",
            "/en/kategorii/wiki",
            "/en/kategorii/quests",
            "/en/kategorii/ob-igre/all-sets-intelude",
            "/en/kategorii/ob-igre/mammon-merchant-shop",
            "/en/kategorii/wiki/items/recipe-tiphon-s-spear-60-8700",
            "/en/kategorii/wiki/items/sirra-s-blade-health-8789",
            "/en/kategorii/wiki/augments/augment-might",
            "/en/kategorii/wiki/castles/gludio-castle",
            "/en/kategorii/hroniki/best-chronicles-lineage-2",
            "/en/kategorii/clans/sozdat-klan",
        ]
        res = asyncio.run(run_local_mirror_audit(args.mirror_url, check_routes))
        print(json.dumps({"mirror_health": health, "route_audit": res}, ensure_ascii=False, indent=2))
        return 0 if health.get("online") and res["errors_count"] == 0 else 1

    guard = SingleInstanceGuard(lock_path, pid_path)
    if not guard.acquire():
        existing = guard.existing_pid()
        print(json.dumps({"skipped": True, "reason": "already_running", "existing_pid": existing}), flush=True)
        return 0

    logger = setup_logger(log_path)
    engine = KaosResearchEngine(
        mode=args.mode,
        root=root,
        db_path=db_path,
        reports_dir=reports_dir,
        mirror_root=mirror_root,
        mirror_url=args.mirror_url,
        initial_workers=max(1, min(args.initial_workers, args.workers)),
        max_workers=max(1, min(args.workers, 6)),
        min_delay=max(0.05, args.min_delay),
        initial_delay=max(0.05, args.delay),
        scan_deps=(not args.no_dep_scan),
        logger=logger,
    )

    def _handle_sig(_signum: int, _frame: Any) -> None:
        logger.info("Shutdown signal received; stopping gracefully after active requests...")
        engine.request_stop()

    signal.signal(signal.SIGINT, _handle_sig)
    signal.signal(signal.SIGTERM, _handle_sig)

    try:
        if args.import_legacy and args.mode == "l2servera":
            logger.info("Running legacy checkpoint & manifest adapter...")
            adapter = LegacyL2ServeraAdapter(root, Path(args.mirror_root))
            import_stats = adapter.import_all(engine.storage, include_live_audit_url=f"{args.mirror_url}/audit")
            logger.info("Legacy import completed: %s", json.dumps(import_stats))

        for u in args.urls:
            ext = Path(urlsplit(u).path).suffix.lower()
            kind = "asset" if ext in ASSET_EXTENSIONS else ("full_page" if args.mode == "l2servera" else "page")
            engine.storage.enqueue(url=u, kind=kind, priority=10, source_origin="cli")
        if args.urls:
            engine.storage.commit()

        # If ONLY --import-legacy was asked with --limit -1, don't fetch
        if args.limit < 0:
            snap = engine._flush_monitor(status="imported", check_mirror=True)
            print(json.dumps(snap, ensure_ascii=False, indent=2))
            return 0

        snap = asyncio.run(
            engine.run(
                limit=args.limit,
                kinds=args.kinds,
                continuous=args.continuous,
            )
        )
        print(json.dumps(snap, ensure_ascii=False, indent=2), flush=True)
        return 0
    finally:
        engine.close()
        guard.release()


if __name__ == "__main__":
    raise SystemExit(main())
