"""Automated verification suite for KAOS Research Engine v2."""
from __future__ import annotations

import asyncio
import json
import sys
import tempfile
import threading
import time
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ENGINE_DIR = Path(__file__).resolve().parent
if str(ENGINE_DIR) not in sys.path:
    sys.path.insert(0, str(ENGINE_DIR))

from engine import KaosResearchEngine, SingleInstanceGuard, extract_same_host_asset_deps
from legacy_adapter import LegacyL2ServeraAdapter
from storage import ResearchStorage


class _MockState:
    def __init__(self) -> None:
        self.hits: dict[str, int] = {}
        self.rate_limit_once = True


def _make_handler(state: _MockState):
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, _fmt, *_args):
            pass

        def do_GET(self):
            state.hits[self.path] = state.hits.get(self.path, 0) + 1
            if self.path == "/robots.txt":
                body = b"User-agent: *\nDisallow: /private/\nAllow: /\n"
                self.send_response(200)
                self.send_header("Content-Type", "text/plain")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)
                return

            if self.path == "/page1":
                if self.headers.get("If-None-Match") == '"v1-etag"':
                    self.send_response(304)
                    self.send_header("ETag", '"v1-etag"')
                    self.end_headers()
                    return
                body = b'<!doctype html><html><head><link rel="stylesheet" href="/static/app.css?ver=1"></head><body>Page 1 <img src="/static/icon.png"></body></html>'
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("ETag", '"v1-etag"')
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)
                return

            if self.path in ("/dup-a", "/dup-b"):
                body = b"<!doctype html><html><head><title>Same</title></head><body>Identical Payload</body></html>"
                self.send_response(200)
                self.send_header("Content-Type", "text/html")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)
                return

            if self.path.startswith("/static/app.css"):
                body = b"body { background: url('/static/bg.webp'); }"
                self.send_response(200)
                self.send_header("Content-Type", "text/css")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)
                return

            if self.path in ("/static/icon.png", "/static/bg.webp"):
                body = b"\x89PNG\r\n\x1a\nMOCKIMAGEBYTES"
                self.send_response(200)
                self.send_header("Content-Type", "image/png")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)
                return

            if self.path == "/flaky-429":
                if state.rate_limit_once:
                    state.rate_limit_once = False
                    self.send_response(429)
                    self.send_header("Retry-After", "1")
                    self.end_headers()
                    return
                body = b"<!doctype html><html><head></head><body>Recovered after 429</body></html>"
                self.send_response(200)
                self.send_header("Content-Type", "text/html")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)
                return

            if self.path == "/missing-404":
                self.send_response(404)
                self.end_headers()
                return

            if self.path.startswith("/blocked-403"):
                self.send_response(403)
                self.end_headers()
                return

            self.send_response(404)
            self.end_headers()

    return Handler


class TestKaosResearchEngine(unittest.TestCase):
    def setUp(self) -> None:
        self.state = _MockState()
        self.server = ThreadingHTTPServer(("127.0.0.1", 0), _make_handler(self.state))
        self.port = self.server.server_address[1]
        self.base = f"http://127.0.0.1:{self.port}"
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)

    def tearDown(self) -> None:
        self.server.shutdown()
        self.server.server_close()
        self.tmp.cleanup()

    def test_async_crawl_dedup_robots_retry_cache_and_deps(self) -> None:
        engine = KaosResearchEngine(
            mode="generic",
            root=self.root,
            db_path=self.root / "research.sqlite",
            reports_dir=self.root / "reports",
            initial_workers=2,
            max_workers=4,
            min_delay=0.05,
            initial_delay=0.05,
            scan_deps=True,
        )
        try:
            for u, kind in [
                (f"{self.base}/page1", "page"),
                (f"{self.base}/dup-a", "page"),
                (f"{self.base}/dup-b", "page"),
                (f"{self.base}/private/secret", "page"),
                (f"{self.base}/flaky-429", "page"),
                (f"{self.base}/missing-404", "page"),
            ]:
                engine.storage.enqueue(url=u, kind=kind, priority=10, source_origin="test")
            engine.storage.commit()

            snap = asyncio.run(engine.run(continuous=True, report_interval_s=0.5))
            by_state = snap["queue"]["by_state"]

            # page1 + dup-a + dup-b + flaky-429 + 3 discovered assets (app.css, icon.png, bg.webp) = 7 success
            self.assertEqual(by_state.get("success"), 7)
            # /private/secret blocked by robots.txt
            self.assertEqual(by_state.get("blocked"), 1)
            # /missing-404 permanently failed without retrying
            self.assertEqual(by_state.get("failed"), 1)
            self.assertEqual(self.state.hits.get("/missing-404"), 1)
            # /flaky-429 retried and succeeded on second try
            self.assertEqual(self.state.hits.get("/flaky-429"), 2)
            self.assertGreaterEqual(snap["session"]["retries"], 1)
            # /dup-a and /dup-b + icon.png/bg.webp deduplicated by SHA-256
            self.assertGreaterEqual(snap["session"]["dedup_hits"], 2)
            # Monitor JSON & Markdown written
            self.assertTrue((self.root / "reports" / "research-engine-progress.json").is_file())
            self.assertTrue((self.root / "reports" / "research-engine-progress.md").is_file())

            # Test ETag conditional 304 cache hit on re-check of /page1
            engine.storage.conn.execute(
                "UPDATE queue SET state='pending' WHERE url=?", (f"{self.base}/page1",)
            )
            engine.storage.commit()
            snap2 = asyncio.run(engine.run(continuous=False))
            self.assertGreaterEqual(snap2["session"]["cache_hits"], 1)
        finally:
            engine.close()

    def test_access_denial_stops_cleanly_without_bypass(self) -> None:
        engine = KaosResearchEngine(
            mode="generic",
            root=self.root,
            db_path=self.root / "research_403.sqlite",
            reports_dir=self.root / "reports_403",
            initial_workers=1,
            max_workers=1,
            min_delay=0.05,
            initial_delay=0.05,
        )
        try:
            for i in range(5):
                engine.storage.enqueue(url=f"{self.base}/blocked-403-{i}", kind="page", priority=10)
            engine.storage.commit()
            snap = asyncio.run(engine.run(continuous=False))
            self.assertEqual(snap["status"], "stopped")
            self.assertGreaterEqual(snap["queue"]["by_state"].get("blocked", 0), 3)
        finally:
            engine.close()

    def test_single_instance_guard_prevents_duplicates(self) -> None:
        lock_p = self.root / "engine.lock"
        pid_p = self.root / "engine.pid"
        g1 = SingleInstanceGuard(lock_p, pid_p)
        g2 = SingleInstanceGuard(lock_p, pid_p)
        self.assertTrue(g1.acquire())
        try:
            self.assertFalse(g2.acquire())
            self.assertIsNotNone(g2.existing_pid())
        finally:
            g1.release()
        self.assertTrue(g2.acquire())
        g2.release()

    def test_legacy_adapter_imports_and_deduplicates_without_redownload(self) -> None:
        research = self.root / "research"
        mirror = research / "L2Servera-Local"
        orig = mirror / "original"
        manifests = research / "manifests"
        raw_html_dir = research / "extraction" / "raw" / "html"
        (mirror / "browser-audit").mkdir(parents=True)
        orig.mkdir(parents=True)
        manifests.mkdir(parents=True)
        raw_html_dir.mkdir(parents=True)

        # Create validated full HTML file + validated asset file
        (orig / "abc_full.html").write_text("<html><head></head><body>OK</body></html>", encoding="utf-8")
        (orig / "existing.css").write_text("body{}", encoding="utf-8")
        raw_doc_1 = raw_html_dir / "doc1.html"
        raw_doc_2 = raw_html_dir / "doc2.html"
        raw_doc_1.write_text("<main>Doc 1</main>", encoding="utf-8")
        raw_doc_2.write_text("<main>Doc 2</main>", encoding="utf-8")

        (orig / "full-pages.jsonl").write_text(
            json.dumps({"url": "https://l2-servera.com/en/doc1/", "file": "abc_full.html", "bytes": 41}) + "\n",
            encoding="utf-8",
        )
        (orig / "extra-assets.jsonl").write_text(
            json.dumps({"url": "https://l2-servera.com/wp-content/existing.css", "file": "existing.css", "type": "text/css", "bytes": 6}) + "\n"
            + json.dumps({"url": "https://l2-servera.com/wp-content/dead.png", "error": "HTTP Error 404: Not Found"}) + "\n",
            encoding="utf-8",
        )
        (manifests / "documents-manifest.jsonl").write_text(
            json.dumps({"url": "https://l2-servera.com/en/doc1/", "lang": "en", "section": "quests", "raw_html_path": str(raw_doc_1)}) + "\n"
            + json.dumps({"url": "https://l2-servera.com/en/doc2/", "lang": "en", "section": "quests", "raw_html_path": str(raw_doc_2)}) + "\n",
            encoding="utf-8",
        )
        (mirror / "audit-all.jsonl").write_text(
            json.dumps({
                "route": "/en/doc1",
                "status": 200,
                "missing": [
                    {"url": "/missing?url=https%3A%2F%2Fl2-servera.com%2Fwp-content%2Fskills.css%3Fver%3D111"},
                    {"url": "/missing?url=https%3A%2F%2Fl2-servera.com%2Fwp-content%2Fskills.css%3Fver%3D222"},
                    {"url": "/missing?url=https%3A%2F%2Fl2-servera.com%2Fwp-content%2Fexisting.css%3Fver%3D999"},
                    {"url": "/missing?url=https%3A%2F%2Fl2-servera.com%2Fen%2Fout%2Fad%2F123"},
                    {"url": "/missing?url=https%3A%2F%2Ft.me%2Fl2servera"},
                ],
            }) + "\n",
            encoding="utf-8",
        )

        st = ResearchStorage(mirror / "research-engine.sqlite")
        try:
            adapter = LegacyL2ServeraAdapter(research, mirror)
            s1 = adapter.import_all(st, include_live_audit_url=None)
            self.assertEqual(s1["full_pages_validated"], 1)
            self.assertEqual(s1["documents_already_full"], 1)
            self.assertEqual(s1["documents_enqueued_full"], 1)
            # Two ?ver= variants of skills.css collapsed to 1; existing.css skipped; /out & t.me skipped
            self.assertEqual(s1["audit_all_assets_enqueued"], 1)
            self.assertEqual(s1["extra_assets_permanent_404"], 1)

            # Second import must be 100% idempotent (0 new inserts)
            s2 = adapter.import_all(st, include_live_audit_url=None)
            self.assertEqual(s2["documents_enqueued_full"], 0)
            self.assertEqual(s2["audit_all_assets_enqueued"], 0)
        finally:
            st.close()

    def test_dep_scanner_filters_external_and_disallowed(self) -> None:
        html = """
        <link rel="stylesheet" href="/wp-content/a.css?ver=1">
        <img src="https://external.example/x.png" srcset="/wp-content/b.webp 1x, /wp-content/c.jpg 2x">
        <a href="/en/out/123.png">ad</a>
        """
        deps = extract_same_host_asset_deps(html, "https://l2-servera.com/en/test/")
        self.assertEqual(
            deps,
            {
                "https://l2-servera.com/wp-content/a.css?ver=1",
                "https://l2-servera.com/wp-content/b.webp",
                "https://l2-servera.com/wp-content/c.jpg",
            },
        )


if __name__ == "__main__":
    unittest.main(verbosity=2)
