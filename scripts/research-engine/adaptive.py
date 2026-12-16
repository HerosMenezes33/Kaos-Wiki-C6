"""Respectful robots.txt enforcement and AIMD adaptive per-host concurrency controller."""
from __future__ import annotations

import asyncio
import email.utils
import random
import time
from collections import deque
from dataclasses import dataclass
from urllib.parse import urlsplit
from urllib.robotparser import RobotFileParser

import httpx


def parse_retry_after(header_val: str | None) -> float | None:
    if not header_val:
        return None
    raw = header_val.strip()
    if raw.isdigit():
        return max(1.0, float(int(raw)))
    try:
        dt = email.utils.parsedate_to_datetime(raw)
        return max(1.0, dt.timestamp() - time.time())
    except Exception:
        return None


@dataclass
class HostPolicy:
    origin: str
    robots: RobotFileParser
    robots_crawl_delay: float
    current_delay: float
    min_delay: float
    max_delay: float
    current_concurrency: int
    min_concurrency: int
    max_concurrency: int
    peak_concurrency: int
    next_slot_at: float
    blocked_until: float = 0.0
    consecutive_ok: int = 0
    consecutive_errors: int = 0
    consecutive_blocks: int = 0


class AdaptiveRateController:
    """Async per-host AIMD concurrency + robots.txt + Retry-After controller.

    Important: the per-host lock is held ONLY while reserving the next dispatch timestamp,
    never across the HTTP network I/O wait, enabling genuine bounded async concurrency
    while strictly respecting source crawl-delay and rate limits.
    """

    def __init__(
        self,
        *,
        user_agent: str,
        initial_workers: int = 2,
        max_workers: int = 4,
        min_delay: float = 0.25,
        initial_delay: float = 0.5,
        max_delay: float = 15.0,
        latency_threshold_s: float = 3.0,
        scale_up_streak: int = 16,
    ) -> None:
        self.user_agent = user_agent
        self.initial_workers = max(1, min(initial_workers, max_workers))
        self.max_workers = max(1, min(max_workers, 6))  # Hard respectful ceiling
        self.min_delay = max(0.05, min_delay)
        self.initial_delay = max(self.min_delay, initial_delay)
        self.max_delay = max(self.initial_delay, max_delay)
        self.latency_threshold_s = latency_threshold_s
        self.scale_up_streak = scale_up_streak

        self._policies: dict[str, HostPolicy] = {}
        self._locks: dict[str, asyncio.Lock] = {}
        self._inflight: dict[str, int] = {}
        self._conds: dict[str, asyncio.Condition] = {}
        self._latencies: deque[float] = deque(maxlen=200)

    def _get_lock(self, origin: str) -> asyncio.Lock:
        if origin not in self._locks:
            self._locks[origin] = asyncio.Lock()
        return self._locks[origin]

    def _get_cond(self, origin: str) -> asyncio.Condition:
        if origin not in self._conds:
            self._conds[origin] = asyncio.Condition()
        return self._conds[origin]

    async def ensure_robots(self, client: httpx.AsyncClient, url: str) -> HostPolicy:
        u = urlsplit(url)
        if u.scheme not in ("https", "http") or not u.hostname or u.username:
            raise ValueError(f"Invalid public URL: {url}")
        origin = f"{u.scheme}://{u.netloc}"
        if origin in self._policies:
            return self._policies[origin]

        lock = self._get_lock(origin)
        async with lock:
            if origin in self._policies:
                return self._policies[origin]

            rp = RobotFileParser()
            robots_url = f"{origin}/robots.txt"
            r = await client.get(robots_url, follow_redirects=True)
            if r.status_code == 404:
                rp.parse([])
            elif r.status_code == 200:
                rp.parse(r.text.splitlines())
            else:
                raise PermissionError(f"robots.txt unavailable ({r.status_code}) at {robots_url}")

            crawl_delay = float(rp.crawl_delay(self.user_agent) or rp.crawl_delay("*") or 0.0)
            req_rate = rp.request_rate(self.user_agent) or rp.request_rate("*")
            if req_rate and req_rate.requests > 0:
                crawl_delay = max(crawl_delay, req_rate.seconds / req_rate.requests)

            effective_min_delay = max(self.min_delay, crawl_delay)
            effective_initial_delay = max(self.initial_delay, crawl_delay)
            # If source explicitly sets crawl_delay >= 5s, keep max concurrency conservative (1-2)
            eff_max_workers = 1 if crawl_delay >= 5.0 else self.max_workers
            eff_init_workers = min(self.initial_workers, eff_max_workers)

            policy = HostPolicy(
                origin=origin,
                robots=rp,
                robots_crawl_delay=crawl_delay,
                current_delay=effective_initial_delay,
                min_delay=effective_min_delay,
                max_delay=max(self.max_delay, effective_min_delay * 4),
                current_concurrency=eff_init_workers,
                min_concurrency=1,
                max_concurrency=eff_max_workers,
                peak_concurrency=eff_init_workers,
                next_slot_at=time.monotonic(),
            )
            self._policies[origin] = policy
            self._inflight[origin] = 0
            return policy

    def can_fetch(self, policy: HostPolicy, url: str) -> bool:
        return policy.robots.can_fetch(self.user_agent, url)

    async def acquire(self, policy: HostPolicy) -> None:
        """Wait for both per-host adaptive concurrency slot and pacing slot."""
        cond = self._get_cond(policy.origin)
        async with cond:
            while self._inflight.get(policy.origin, 0) >= policy.current_concurrency:
                await cond.wait()
            self._inflight[policy.origin] = self._inflight.get(policy.origin, 0) + 1

        # Reserve dispatch timestamp under brief lock (released BEFORE network I/O)
        lock = self._get_lock(policy.origin)
        async with lock:
            now = time.monotonic()
            earliest = max(now, policy.next_slot_at, policy.blocked_until)
            wait_s = max(0.0, earliest - now)
            policy.next_slot_at = earliest + policy.current_delay
        if wait_s > 0:
            await asyncio.sleep(wait_s)

    async def release(self, policy: HostPolicy) -> None:
        cond = self._get_cond(policy.origin)
        async with cond:
            self._inflight[policy.origin] = max(0, self._inflight.get(policy.origin, 0) - 1)
            cond.notify(1)

    def record_success(self, policy: HostPolicy, latency_s: float) -> None:
        self._latencies.append(latency_s)
        policy.consecutive_errors = 0
        policy.consecutive_blocks = 0
        policy.consecutive_ok += 1

        if latency_s > self.latency_threshold_s:
            # Soft backoff on latency spike
            policy.consecutive_ok = 0
            policy.current_delay = min(policy.max_delay, max(policy.min_delay, policy.current_delay * 1.35))
            if policy.current_concurrency > policy.min_concurrency:
                policy.current_concurrency -= 1
            return

        if policy.consecutive_ok >= self.scale_up_streak:
            policy.consecutive_ok = 0
            if policy.current_concurrency < policy.max_concurrency:
                policy.current_concurrency += 1
                policy.peak_concurrency = max(policy.peak_concurrency, policy.current_concurrency)
            if policy.current_delay > policy.min_delay:
                policy.current_delay = max(policy.min_delay, round(policy.current_delay * 0.82, 3))

    def record_rate_limit(self, policy: HostPolicy, retry_after_header: str | None) -> float:
        """Multiplicative decrease + Retry-After honor."""
        policy.consecutive_ok = 0
        policy.consecutive_errors += 1
        policy.current_concurrency = max(policy.min_concurrency, policy.current_concurrency // 2)
        policy.current_delay = min(policy.max_delay, max(policy.current_delay * 2.0, 2.0))
        retry_after = parse_retry_after(retry_after_header)
        cooldown = retry_after if retry_after is not None else min(120.0, 15.0 * (2 ** min(policy.consecutive_errors - 1, 3)))
        cooldown += random.uniform(0.5, 2.5)
        policy.blocked_until = max(policy.blocked_until, time.monotonic() + cooldown)
        return cooldown

    def record_transient_error(self, policy: HostPolicy, attempt: int) -> float:
        policy.consecutive_ok = 0
        policy.consecutive_errors += 1
        policy.current_concurrency = max(policy.min_concurrency, policy.current_concurrency // 2)
        policy.current_delay = min(policy.max_delay, max(policy.current_delay * 1.5, 1.0))
        backoff = min(180.0, (2.0 ** min(attempt, 6)) + random.uniform(0.3, 1.8))
        return backoff

    def record_access_denied(self, policy: HostPolicy) -> bool:
        """Returns True if repeated access denial warrants pausing the host."""
        policy.consecutive_ok = 0
        policy.consecutive_blocks += 1
        policy.current_concurrency = 1
        return policy.consecutive_blocks >= 3

    def latency_stats(self) -> dict[str, float]:
        if not self._latencies:
            return {"avg_ms": 0.0, "p50_ms": 0.0, "p95_ms": 0.0}
        vals = sorted(self._latencies)
        n = len(vals)
        avg = sum(vals) / n
        p50 = vals[n // 2]
        p95 = vals[min(n - 1, int(n * 0.95))]
        return {
            "avg_ms": round(avg * 1000.0, 1),
            "p50_ms": round(p50 * 1000.0, 1),
            "p95_ms": round(p95 * 1000.0, 1),
        }

    def snapshot(self) -> dict[str, dict[str, float | int]]:
        return {
            origin: {
                "current_concurrency": p.current_concurrency,
                "peak_concurrency": p.peak_concurrency,
                "max_concurrency": p.max_concurrency,
                "current_delay_s": round(p.current_delay, 3),
                "robots_crawl_delay_s": round(p.robots_crawl_delay, 3),
                "inflight": self._inflight.get(origin, 0),
                "consecutive_errors": p.consecutive_errors,
            }
            for origin, p in self._policies.items()
        }
