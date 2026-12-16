"""Benchmark Engine — measurable local benchmarks for parsers, hashing, and HTTP engines."""
from __future__ import annotations

import asyncio
import hashlib
import threading
import time
import urllib.request
from datetime import UTC, datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any

import httpx

try:
    from selectolax.lexbor import LexborHTMLParser as SelectolaxParser
except ImportError:
    try:
        from selectolax.parser import HTMLParser as SelectolaxParser
    except ImportError:
        SelectolaxParser = None  # type: ignore[assignment]

try:
    from bs4 import BeautifulSoup
except ImportError:
    BeautifulSoup = None  # type: ignore[assignment]

try:
    from lxml import html as lxml_html
except ImportError:
    lxml_html = None  # type: ignore[assignment]

try:
    import blake3
except ImportError:
    blake3 = None  # type: ignore[assignment]

try:
    import xxhash
except ImportError:
    xxhash = None  # type: ignore[assignment]


def _make_sample_html(rows: int = 250) -> str:
    items = [
        f'<tr data-id="{i}"><td><a href="/item/{i}">Item {i}</a></td><td><img src="/img/{i}.png" srcset="/img/{i}@2x.png 2x"></td><td>{i * 125}</td></tr>'
        for i in range(rows)
    ]
    return f"<!doctype html><html><head><title>Bench</title></head><body><table>{''.join(items)}</table></body></html>"


def benchmark_parsers(iterations: int = 30) -> dict[str, Any]:
    sample = _make_sample_html(250)
    results: dict[str, Any] = {}

    if SelectolaxParser is not None:
        t0 = time.perf_counter()
        count = 0
        for _ in range(iterations):
            tree = SelectolaxParser(sample)
            count += len(tree.css("a[href]"))
        dt = time.perf_counter() - t0
        results["selectolax"] = {
            "iterations": iterations,
            "links_parsed": count,
            "elapsed_ms": round(dt * 1000, 2),
            "docs_per_sec": round(iterations / max(dt, 1e-6), 1),
        }

    if lxml_html is not None:
        t0 = time.perf_counter()
        count = 0
        for _ in range(iterations):
            doc = lxml_html.fromstring(sample)
            count += len(doc.xpath("//a[@href]"))
        dt = time.perf_counter() - t0
        results["lxml"] = {
            "iterations": iterations,
            "links_parsed": count,
            "elapsed_ms": round(dt * 1000, 2),
            "docs_per_sec": round(iterations / max(dt, 1e-6), 1),
        }

    if BeautifulSoup is not None:
        t0 = time.perf_counter()
        count = 0
        for _ in range(iterations):
            soup = BeautifulSoup(sample, "html.parser")
            count += len(soup.select("a[href]"))
        dt = time.perf_counter() - t0
        results["beautifulsoup4"] = {
            "iterations": iterations,
            "links_parsed": count,
            "elapsed_ms": round(dt * 1000, 2),
            "docs_per_sec": round(iterations / max(dt, 1e-6), 1),
        }

    if "selectolax" in results and "beautifulsoup4" in results:
        results["selectolax_vs_bs4_speedup"] = round(
            results["selectolax"]["docs_per_sec"] / max(results["beautifulsoup4"]["docs_per_sec"], 0.1), 2
        )
    return results


def benchmark_hashing(payload_mb: int = 8) -> dict[str, Any]:
    data = (b"KAOS-RESEARCH-ENGINE-V3-HASH-BENCHMARK" * 28000)[: payload_mb * 1024 * 1024]
    mb = len(data) / (1024 * 1024)
    results: dict[str, Any] = {"payload_mb": round(mb, 2)}

    t0 = time.perf_counter()
    h = hashlib.sha256(data).hexdigest()
    dt = time.perf_counter() - t0
    results["sha256"] = {"elapsed_ms": round(dt * 1000, 2), "mb_per_sec": round(mb / max(dt, 1e-6), 1), "digest_prefix": h[:12]}

    if blake3 is not None:
        t0 = time.perf_counter()
        h3 = blake3.blake3(data).hexdigest()
        dt = time.perf_counter() - t0
        results["blake3"] = {"elapsed_ms": round(dt * 1000, 2), "mb_per_sec": round(mb / max(dt, 1e-6), 1), "digest_prefix": h3[:12]}

    if xxhash is not None:
        t0 = time.perf_counter()
        hx = xxhash.xxh3_128_hexdigest(data)
        dt = time.perf_counter() - t0
        results["xxhash_xxh3_128"] = {"elapsed_ms": round(dt * 1000, 2), "mb_per_sec": round(mb / max(dt, 1e-6), 1), "digest_prefix": hx[:12]}

    return results


def benchmark_http_local(num_requests: int = 24) -> dict[str, Any]:
    """Safe local loopback HTTP benchmark (zero external network traffic)."""
    body = _make_sample_html(40).encode("utf-8")

    class _BenchHandler(BaseHTTPRequestHandler):
        protocol_version = "HTTP/1.1"

        def log_message(self, _fmt, *_args):
            pass

        def do_GET(self):
            time.sleep(0.04)  # Simulated 40ms server RTT
            self.send_response(200)
            self.send_header("Content-Type", "text/html")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Connection", "close")
            self.end_headers()
            self.wfile.write(body)

    srv = ThreadingHTTPServer(("127.0.0.1", 0), _BenchHandler)
    port = srv.server_address[1]
    t = threading.Thread(target=srv.serve_forever, daemon=True)
    t.start()
    urls = [f"http://127.0.0.1:{port}/p/{i}" for i in range(num_requests)]

    try:
        # 1. Sync urllib baseline
        t0 = time.perf_counter()
        for u in urls:
            with urllib.request.urlopen(u, timeout=5) as r:
                _ = r.read()
        dt_sync = time.perf_counter() - t0

        # 2. Async HTTPX (bounded 4 workers)
        async def _run_async() -> float:
            sem = asyncio.Semaphore(4)
            t1 = time.perf_counter()
            async with httpx.AsyncClient(timeout=5.0) as client:
                async def fetch(u: str) -> None:
                    async with sem:
                        resp = await client.get(u)
                        _ = resp.content
                await asyncio.gather(*(fetch(u) for u in urls))
            return time.perf_counter() - t1

        dt_async = asyncio.run(_run_async())
    finally:
        srv.shutdown()
        srv.server_close()

    return {
        "requests": num_requests,
        "sync_urllib_ms": round(dt_sync * 1000, 1),
        "sync_req_per_sec": round(num_requests / max(dt_sync, 1e-6), 1),
        "async_httpx_4w_ms": round(dt_async * 1000, 1),
        "async_req_per_sec": round(num_requests / max(dt_async, 1e-6), 1),
        "speedup_async_vs_sync": round(dt_sync / max(dt_async, 1e-6), 2),
    }


def run_all_benchmarks() -> dict[str, Any]:
    return {
        "generated_at": datetime.now(UTC).isoformat(),
        "parsers": benchmark_parsers(),
        "hashing": benchmark_hashing(),
        "http_local": benchmark_http_local(),
    }
