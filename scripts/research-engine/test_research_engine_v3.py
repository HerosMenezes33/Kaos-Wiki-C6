"""Comprehensive controlled local test suite for KAOS Research Engine V3 (Section 14).

Tests static sites, dynamic SPA/calculator (Playwright), public paginated APIs, redirects,
duplicates, robots.txt, HTTP errors, Range-resumed downloads, corrupted files, Pillow images,
PDF/DOCX documents, 3D OBJ meshes, WARC archiving, SQLite FTS5 search, NetworkX knowledge graph,
DeepDiff comparison, crash recovery, secret-free backup & isolated restore, benchmarks, and CLI.
"""
from __future__ import annotations

import asyncio
import io
import json
import sqlite3
import sys
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import docx as python_docx
import httpx
import pytest
from PIL import Image
from pypdf import PdfWriter

ENGINE_DIR = Path(__file__).resolve().parent
if str(ENGINE_DIR) not in sys.path:
    sys.path.insert(0, str(ENGINE_DIR))

from kaos_v3.adapters import (
    ApiAdapter,
    AssetAdapter,
    DiffComparatorAdapter,
    DocumentAdapter,
    Map3DAdapter,
    SearchAndGraphAdapter,
    StreamingDownloadAdapter,
    WarcArchiveAdapter,
)
from kaos_v3.backup_engine import create_ecosystem_backup, restore_and_validate_backup, scan_for_secrets
from kaos_v3.benchmark import run_all_benchmarks
from kaos_v3.cli import main as cli_main
from kaos_v3.discovery import discover_site
from kaos_v3.full_scraper import run_full_scraper
from kaos_v3.inspector import inspect_webpage_dynamic
from kaos_v3.intent_router import IntentRouter
from kaos_v3.night_run import run_autonomous_night_run
from kaos_v3.permissions import PermissionEngine
from kaos_v3.resources import ResourceManager
from kaos_v3.tool_registry import ToolRegistry
from kaos_v3.validator import recover_project_workspace, validate_project_workspace, validate_sqlite_integrity


def _make_png_bytes(width: int = 32, height: int = 32) -> bytes:
    buf = io.BytesIO()
    img = Image.new("RGB", (width, height), color=(24, 96, 180))
    img.save(buf, format="PNG")
    return buf.getvalue()


def _make_local_test_server():
    valid_png = _make_png_bytes(32, 32)
    large_blob = (b"KAOS-STREAM-BLOCK-0123456789ABCDEF" * 4096)  # ~139 KB

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, _fmt, *_args):
            pass

        def do_GET(self):
            if self.path == "/robots.txt":
                body = f"User-agent: *\nDisallow: /secret/\nSitemap: http://127.0.0.1:{self.server.server_port}/sitemap.xml\n".encode()
                self._send(200, "text/plain", body)
                return

            if self.path == "/sitemap.xml":
                base = f"http://127.0.0.1:{self.server.server_port}"
                body = (
                    '<?xml version="1.0" encoding="UTF-8"?>'
                    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
                    f"<url><loc>{base}/</loc></url>"
                    f"<url><loc>{base}/page-2</loc></url>"
                    "</urlset>"
                ).encode()
                self._send(200, "application/xml", body)
                return

            if self.path == "/":
                html = (
                    '<!doctype html><html><head><title>KAOS Test Home</title>'
                    '<meta property="og:title" content="KAOS Test Home">'
                    '<script type="application/ld+json">{"@context":"https://schema.org","@type":"WebSite","name":"KAOS Test"}</script>'
                    '</head><body><h1>KAOS Encyclopedia</h1>'
                    '<p>Interlude C6 test guide with Dragon Slayer Sword data.</p>'
                    '<a href="/page-2" rel="next">Next Page</a>'
                    '<a href="/old-redirect">Redirect</a>'
                    '<a href="/secret/admin">Disallowed</a>'
                    '<img src="/img/sword.png" srcset="/img/sword.png 1x, /img/dup-sword.png 2x">'
                    '<script>fetch("/api/items?page=1")</script>'
                    '</body></html>'
                ).encode()
                self._send(200, "text/html; charset=utf-8", html)
                return

            if self.path == "/page-2":
                html = b"<!doctype html><html><head><title>Page 2</title></head><body><h2>Weapons</h2><p>Arcana Mace and Draconic Bow details.</p></body></html>"
                self._send(200, "text/html; charset=utf-8", html)
                return

            if self.path == "/old-redirect":
                self.send_response(302)
                self.send_header("Location", "/page-2")
                self.end_headers()
                return

            if self.path in ("/img/sword.png", "/img/dup-sword.png"):
                self._send(200, "image/png", valid_png)
                return

            if self.path == "/api/items?page=1":
                base = f"http://127.0.0.1:{self.server.server_port}"
                payload = json.dumps({
                    "items": [{"id": 1, "name": "Forgotten Blade", "grade": "S"}],
                    "next": f"{base}/api/items?page=2",
                }).encode()
                self._send(200, "application/json", payload)
                return

            if self.path == "/api/items?page=2":
                payload = json.dumps({
                    "items": [{"id": 2, "name": "Arcana Mace", "grade": "S"}],
                    "next": None,
                }).encode()
                self._send(200, "application/json", payload)
                return

            if self.path == "/calc":
                html = (
                    "<!doctype html><html><head><title>Damage Calculator</title>"
                    "<style>body{background:#101826;color:#eef5ff;font-family:sans-serif;}</style></head>"
                    "<body><h1>KAOS Calculator</h1>"
                    "<form><input id='patk' type='number' value='500'><button type='button' id='go'>Calc</button></form>"
                    "<div id='out'>0</div>"
                    "<script>"
                    "function calcDamage(patk, mult){ return Math.floor(patk * mult + 10); }"
                    "document.getElementById('out').textContent = String(calcDamage(500, 1.5));"
                    "fetch('/api/items?page=2');"
                    "</script></body></html>"
                ).encode()
                self._send(200, "text/html; charset=utf-8", html)
                return

            if self.path == "/large-file.bin":
                rng = self.headers.get("Range")
                if rng and rng.startswith("bytes="):
                    start = int(rng.split("=")[1].split("-")[0])
                    if start >= len(large_blob):
                        self.send_response(416)
                        self.end_headers()
                        return
                    chunk = large_blob[start:]
                    self.send_response(206)
                    self.send_header("Content-Type", "application/octet-stream")
                    self.send_header("Content-Range", f"bytes {start}-{len(large_blob) - 1}/{len(large_blob)}")
                    self.send_header("Content-Length", str(len(chunk)))
                    self.end_headers()
                    self.wfile.write(chunk)
                    return
                self._send(200, "application/octet-stream", large_blob)
                return

            if self.path == "/secret/admin":
                self._send(403, "text/plain", b"Forbidden")
                return

            self._send(404, "text/plain", b"Not Found")

        def _send(self, code: int, ctype: str, body: bytes):
            self.send_response(code)
            self.send_header("Content-Type", ctype)
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

    srv = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    th = threading.Thread(target=srv.serve_forever, daemon=True)
    th.start()
    return srv, large_blob


@pytest.fixture(scope="module")
def local_srv():
    srv, large_blob = _make_local_test_server()
    base = f"http://127.0.0.1:{srv.server_address[1]}"
    yield base, large_blob
    srv.shutdown()
    srv.server_close()


def test_tool_registry_and_intent_router() -> None:
    reg = ToolRegistry().inspect_all()
    assert reg["summary"]["total_evaluated"] >= 35
    assert reg["summary"]["missing_core"] == [], f"Missing core tools: {reg['summary']['missing_core']}"

    router = IntentRouter()
    cases = [
        ("Extraia este site inteiro", "https://example.org", "full_scraper"),
        ("Extraia este vídeo", "https://youtube.com/watch?v=abc", "video_media"),
        ("Extraia todas as imagens originais", "https://example.org", "images_assets"),
        ("Extraia todos os documentos", "manual.pdf", "documents_ocr"),
        ("Extraia os mapas e modelos 3D", "castle.glb", "maps_3d"),
        ("Pesquise como esta calculadora funciona", "https://example.org/calc", "formula_calc"),
        ("Extraia os dados desta API pública", "https://example.org/api/v1/items", "api_data"),
        ("Compare duas fontes", "", "compare_sources"),
    ]
    for prompt, target, expected in cases:
        decision = router.route(prompt, target)
        assert decision.intent == expected
        assert decision.allow_bypass is False


def test_permissions_and_non_bypass(local_srv) -> None:
    base, _ = local_srv
    pe = PermissionEngine()

    async def _check():
        async with httpx.AsyncClient(timeout=10.0) as client:
            ok = await pe.check_url(client, f"{base}/")
            blocked = await pe.check_url(client, f"{base}/secret/admin")
            creds = await pe.check_url(client, "https://user:pass@example.org/")
            return ok, blocked, creds

    ok, blocked, creds = asyncio.run(_check())
    assert ok.allowed is True
    assert blocked.allowed is False and blocked.blocked_reason == "robots_disallowed"
    assert creds.allowed is False and creds.blocked_reason == "credentials_in_url"
    assert pe.detect_block_payload(403, b"") is not None
    assert pe.detect_block_payload(200, b"<div class='g-recaptcha'></div>") is not None


def test_discovery_full_scraper_warc_fts5_graph_and_recovery(local_srv, tmp_path: Path) -> None:
    base, _ = local_srv
    ws = tmp_path / "demo-site"

    # Discovery check
    async def _disc():
        async with httpx.AsyncClient(timeout=10.0) as client:
            return await discover_site(client, f"{base}/")

    inv = asyncio.run(_disc())
    assert len(inv.sitemaps) == 1
    assert f"{base}/page-2" in inv.pages
    assert f"{base}/img/sword.png" in inv.images
    assert any("/api/items" in a for a in inv.api_endpoints)
    assert "json-ld" in inv.structured_metadata or "opengraph" in inv.structured_metadata

    # Full Scraper end-to-end
    rep = asyncio.run(run_full_scraper(f"{base}/", ws, max_pages=10, max_workers=2, min_delay=0.05))
    assert rep["overall_status"] in ("VALIDADO", "PARCIALMENTE VALIDADO")
    assert rep["metrics"]["api_records"] == 2
    assert rep["metrics"]["valid_images"] >= 1
    assert (ws / "archive" / "capture.warc.gz").is_file()
    assert WarcArchiveAdapter.verify_warc(ws / "archive" / "capture.warc.gz")["response_records"] >= 3

    # FTS5 local search works offline
    hits = SearchAndGraphAdapter.query_search_index(ws / "database" / "search-fts5.sqlite", "Arcana")
    assert len(hits) >= 1

    # Knowledge Graph created
    graph_data = json.loads((ws / "database" / "knowledge-graph.json").read_text(encoding="utf-8"))
    assert graph_data["nodes_count"] >= 2 and graph_data["edges_count"] >= 1

    # SQLite integrity
    sq = validate_sqlite_integrity(ws / "database" / "research.sqlite")
    assert sq["ok"] is True and sq["integrity"] == "ok"

    # Simulate corruption + crashed 'running' row -> validate catches it -> recover requeues it
    conn = sqlite3.connect(str(ws / "database" / "research.sqlite"))
    row = conn.execute("SELECT canonical_key, local_path FROM queue WHERE state='success' LIMIT 1").fetchone()
    assert row is not None
    Path(row[1]).write_bytes(b"CORRUPTED_BYTES")
    conn.execute(
        "UPDATE queue SET state='running' WHERE canonical_key = (SELECT canonical_key FROM queue WHERE canonical_key!=? AND state='success' LIMIT 1)",
        (row[0],),
    )
    conn.commit()
    conn.close()

    val_bad = validate_project_workspace(ws)
    assert val_bad["overall_status"] == "INCORRETO"
    assert len(val_bad["corrupted_files"]) >= 1

    rec = recover_project_workspace(ws)
    assert rec["ok"] is True
    assert rec["requeued_corrupted_files"] >= 1
    assert rec["requeued_stale_running"] >= 1


def test_resumable_range_download(local_srv, tmp_path: Path) -> None:
    base, expected_blob = local_srv
    dest = tmp_path / "large-file.bin"
    part = tmp_path / "large-file.bin.part"
    # Pre-seed first 40 KB to simulate an interrupted download
    part.write_bytes(expected_blob[:40960])

    async def _dl():
        async with httpx.AsyncClient(timeout=10.0) as client:
            return await StreamingDownloadAdapter.download_resumable(client, f"{base}/large-file.bin", dest)

    res = asyncio.run(_dl())
    assert res["resumed"] is True
    assert res["bytes"] == len(expected_blob)
    assert dest.read_bytes() == expected_blob
    assert "sha256" in res and "blake3" in res


def test_documents_3d_images_and_diff(tmp_path: Path) -> None:
    # 1. Valid vs corrupt image
    good_img = tmp_path / "good.png"
    good_img.write_bytes(_make_png_bytes(48, 24))
    bad_img = tmp_path / "bad.png"
    bad_img.write_bytes(b"not a real png")
    assert AssetAdapter.inspect_image(good_img)["valid"] is True
    assert AssetAdapter.inspect_image(good_img)["width"] == 48
    assert AssetAdapter.inspect_image(bad_img)["valid"] is False

    # 2. Synthetic DOCX
    docx_p = tmp_path / "sample.docx"
    d = python_docx.Document()
    d.add_paragraph("KAOS Research Engine V3 Document Extraction Test")
    t = d.add_table(rows=2, cols=2)
    t.cell(0, 0).text = "Item"
    t.cell(0, 1).text = "Grade"
    t.cell(1, 0).text = "Arcana Mace"
    t.cell(1, 1).text = "S"
    d.save(str(docx_p))
    docx_res = DocumentAdapter.extract(docx_p)
    assert docx_res["ok"] is True
    assert "KAOS Research Engine V3" in docx_res["text"]
    assert docx_res["tables_count"] == 1

    # 3. Synthetic PDF
    pdf_p = tmp_path / "sample.pdf"
    writer = PdfWriter()
    writer.add_blank_page(width=200, height=200)
    with pdf_p.open("wb") as fh:
        writer.write(fh)
    pdf_res = DocumentAdapter.extract(pdf_p)
    assert pdf_res["ok"] is True and pdf_res["pages"] == 1

    # 4. Synthetic 3D OBJ triangle mesh
    obj_p = tmp_path / "tri.obj"
    obj_p.write_text("v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3\n", encoding="utf-8")
    mesh_res = Map3DAdapter.inspect_mesh(obj_p)
    assert mesh_res["ok"] is True and mesh_res["vertices"] == 3 and mesh_res["faces"] == 1

    # 5. DeepDiff comparison
    diff = DiffComparatorAdapter.compare({"a": 1, "b": 2}, {"a": 1, "b": 3})
    assert diff["equal"] is False and "values_changed" in diff["changes_keys"]

    # 6. Analytical export (JSONL + Parquet + CSV)
    exp = ApiAdapter.export_analytical([{"id": 1, "name": "A"}, {"id": 2, "name": "B"}], tmp_path / "exp")
    assert Path(exp["jsonl"]).is_file()
    assert "parquet" in exp and Path(exp["parquet"]).is_file()


def test_dynamic_browser_calculator_inspector(local_srv, tmp_path: Path) -> None:
    base, _ = local_srv
    res = asyncio.run(inspect_webpage_dynamic(f"{base}/calc", screenshots_dir=tmp_path / "shots"))
    assert res["ok"] is True
    assert res["dom"]["inputs_count"] >= 1
    assert res["dom"]["buttons_count"] >= 1
    assert any("calcDamage" in f or "Math.floor" in f for f in res["detected_formula_patterns"])
    assert len(res["public_api_calls"]) >= 1
    assert Path(res["screenshots"]["desktop_1440"]).is_file()
    assert Path(res["screenshots"]["mobile_390"]).is_file()
    assert res["console_errors"] == []


def test_backup_secret_scanner_and_isolated_restore(tmp_path: Path) -> None:
    assert scan_for_secrets("clean config KAOS_PORT=4173") == []
    synthetic_secret = "token=" + "ghp" + "_" + ("a1b2c3d4e5" * 4)
    assert len(scan_for_secrets(synthetic_secret)) >= 1

    bak = create_ecosystem_backup(
        backup_dir=tmp_path / "zips",
        obsidian_ecosystem=tmp_path / "obsidian-eco",
        label="V3-Test",
    )
    assert bak["ok"] is True
    assert Path(bak["zip_path"]).is_file()
    assert bak["files_count"] >= 15

    rst = restore_and_validate_backup(Path(bak["zip_path"]), isolated_test=True)
    assert rst["ok"] is True
    assert rst["missing_count"] == 0
    assert rst["hash_mismatch_count"] == 0
    assert rst["compile_errors"] == []


def test_benchmarks_resources_and_cli(tmp_path: Path) -> None:
    snap = ResourceManager(tmp_path).snapshot()
    assert snap.disk_free_gb > 0

    bench = run_all_benchmarks()
    assert bench["parsers"]["selectolax"]["docs_per_sec"] > 0
    assert bench["hashing"]["blake3"]["mb_per_sec"] > 0
    assert bench["http_local"]["speedup_async_vs_sync"] >= 1.5

    assert cli_main(["doctor"]) == 0
    assert cli_main(["pause", str(tmp_path / "ws")]) == 0
    assert cli_main(["stop", str(tmp_path / "ws")]) == 0
    assert cli_main(["status", str(tmp_path / "ws")]) == 0


def test_autonomous_night_run_end_to_end_local(local_srv, tmp_path: Path) -> None:
    base, _ = local_srv
    ws = tmp_path / "night-run-demo"
    obs = tmp_path / "obs-vault"
    res = asyncio.run(
        run_autonomous_night_run(
            f"{base}/",
            ws,
            path_prefix="/",
            max_pages=10,
            max_assets=10,
            workers=2,
            min_delay=0.05,
            inspect_tools=True,
            max_tools_inspect=2,
            sync_obsidian=True,
            run_backup=False,
            obsidian_root=obs,
            missions_db=tmp_path / "test-missions.sqlite",
        )
    )
    assert res["ok"] is True
    assert Path(res["morning_report"]).is_file()
    assert Path(res["local_library_html"]).is_file()
    assert (ws / "reports" / "night-run-monitor.json").is_file()
    assert (ws / "reports" / "night-run-monitor.md").is_file()
    assert (obs / "KAOS Ecosystem" / "Reports" / "night-run-demo-Morning-Report.md").is_file()
    assert (obs / "KAOS Ecosystem" / "Skills" / "KAOS Research Engine" / "Research Engine.canvas").is_file()
