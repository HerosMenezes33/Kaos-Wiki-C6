"""Isolated tests for KAOS Functional Reconstruction Engine V3.2."""
from __future__ import annotations

import asyncio
import json
import socket
import sqlite3
import sys
from pathlib import Path

import httpx

ENGINE_DIR = Path(__file__).resolve().parent
if str(ENGINE_DIR) not in sys.path:
    sys.path.insert(0, str(ENGINE_DIR))

from kaos_v3.cli import build_parser  # noqa: E402
from kaos_v3.intent_router import IntentRouter  # noqa: E402
from kaos_v3.reconstructor import (  # noqa: E402
    CertificationState,
    ExtractionMode,
    MultiStageProgress,
    ReconstructionConfig,
    create_local_server_bundle,
    detect_architecture,
    start_local_server_process,
    validate_reconstructed_site,
)


def _free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return int(s.getsockname()[1])


def _make_synthetic_workspace(tmp_path: Path) -> tuple[Path, Path]:
    ws = tmp_path / "demo-site"
    (ws / "database").mkdir(parents=True)
    (ws / "raw" / "pages").mkdir(parents=True)
    (ws / "raw" / "assets").mkdir(parents=True)
    (ws / "frontend").mkdir(parents=True)

    # Create a tiny valid 1x1 PNG
    png_bytes = (
        b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
        b"\x08\x02\x00\x00\x00\x90wS\xde\x00\x00\x00\x0cIDATx\x9cc\xf8\xcf\xc0"
        b"\x00\x00\x03\x01\x01\x00\x18\xdd\x8d\xb0\x00\x00\x00\x00IEND\xaeB`\x82"
    )
    icon_p = ws / "raw" / "assets" / "icon.png"
    icon_p.write_bytes(png_bytes)

    css_p = ws / "raw" / "assets" / "app.css"
    css_p.write_text("body { background: #111; color: #eee; font-family: sans-serif; }\n", encoding="utf-8")

    html_p = ws / "raw" / "pages" / "interlude.html"
    html_p.write_text(
        """<!doctype html>
<html>
<head>
  <title>Demo Interlude Tool</title>
  <link rel="stylesheet" href="/_next/static/chunks/app.css">
</head>
<body>
  <main>
    <h1>Demo Interlude Calculator</h1>
    <p>Offline functional reconstruction verification page with plenty of readable content for DOM checks and interactive inputs.</p>
    <img src="/_next/image?url=%2Fitem-icons%2Ficon.png&w=64&q=75" alt="Icon">
    <input id="lvl" type="number" value="40" />
    <button id="calc" type="button" onclick="document.getElementById('out').textContent='XP:' + document.getElementById('lvl').value">Calculate</button>
    <div id="out">Ready</div>
    <a href="/interlude">Home</a>
  </main>
  <script>self.__next_f = self.__next_f || [];</script>
</body>
</html>""",
        encoding="utf-8",
    )

    (ws / "frontend" / "index.html").write_text("<h1>Admin Catalog</h1>", encoding="utf-8")

    db = ws / "database" / "research.sqlite"
    con = sqlite3.connect(db)
    con.execute(
        """CREATE TABLE queue (
            canonical_key TEXT PRIMARY KEY,
            url TEXT,
            kind TEXT,
            state TEXT,
            http_status INTEGER,
            content_type TEXT,
            sha256 TEXT,
            bytes INTEGER,
            local_path TEXT
        )"""
    )
    con.executemany(
        "INSERT INTO queue VALUES (?, ?, ?, 'success', 200, ?, 'abc', ?, ?)",
        [
            ("k1", "https://example.test/interlude", "page", "text/html; charset=utf-8", html_p.stat().st_size, str(html_p)),
            ("k2", "https://example.test/_next/static/chunks/app.css", "asset", "text/css", css_p.stat().st_size, str(css_p)),
            ("k3", "https://example.test/item-icons/icon.png", "asset", "image/png", icon_p.stat().st_size, str(icon_p)),
        ],
    )
    con.commit()
    con.close()
    return ws, tmp_path / "demo-site-local"


def test_modes_and_certification_states() -> None:
    assert [m.value for m in ExtractionMode] == ["DATA", "MEDIA", "ARCHIVE", "MIRROR", "FUNCTIONAL", "FULL"]
    assert len(list(CertificationState)) == 12
    p = MultiStageProgress(discovery_pct=100.0, extraction_pct=100.0, integrity_pct=100.0)
    assert p.to_dict()["certification"] == "DISCOVERED"


def test_intent_router_reconstruction_commands() -> None:
    router = IntentRouter()
    assert router.classify_intent("Reconstrua este site") == "functional_reconstruct"
    assert router.classify_intent("Extraia e reconstrua") == "functional_reconstruct"
    assert router.classify_intent("Levante este site localmente") == "functional_reconstruct"
    assert router.classify_intent("Abra a versão local") == "serve_local"
    assert router.classify_intent("Mostre o IP e a porta") == "serve_local"
    assert router.classify_intent("Teste offline") == "certify_offline"
    assert router.classify_intent("Certifique esta extração") == "certify_offline"
    assert router.classify_intent("Valide todas as ferramentas") == "certify_offline"


def test_cli_parser_v32_commands() -> None:
    parser = build_parser()
    args_full = parser.parse_args(["full", "https://example.test", "--out", "D:\\tmp"])
    assert args_full.mode == "FULL"
    args_rec = parser.parse_args(["reconstruct", "D:\\tmp", "--origin", "https://example.test", "--entry", "/interlude"])
    assert args_rec.command == "reconstruct"
    assert args_rec.mode == "FULL"
    args_srv = parser.parse_args(["serve-local", "D:\\tmp-local", "--port", "8085"])
    assert args_srv.command == "serve-local"
    args_cert = parser.parse_args(["certify", "http://127.0.0.1:8085", "D:\\tmp-local"])
    assert args_cert.command == "certify"


def test_end_to_end_local_server_and_offline_certification(tmp_path: Path) -> None:
    ws, local_dir = _make_synthetic_workspace(tmp_path)
    arch = detect_architecture(ws)
    assert arch["architecture"] == "nextjs_app_router"
    assert arch["pages"] == 1
    assert arch["assets"] == 2

    port = _free_port()
    cfg = ReconstructionConfig(
        source_workspace=ws,
        local_dir=local_dir,
        origin="https://example.test",
        default_entry_path="/interlude",
        port=port,
        mode=ExtractionMode.FULL,
    )
    bundle = create_local_server_bundle(cfg)
    assert Path(bundle["server_py"]).is_file()
    assert Path(bundle["start_ps1"]).is_file()
    assert Path(bundle["stop_ps1"]).is_file()
    assert Path(bundle["health_ps1"]).is_file()

    proc = start_local_server_process(local_dir, port)
    try:
        base = f"http://127.0.0.1:{port}"
        with httpx.Client(timeout=5.0, follow_redirects=False) as c:
            h = c.get(f"{base}/_kaos-health")
            assert h.status_code == 200
            assert h.json()["ok"] is True

            cat = c.get(f"{base}/_kaos-catalog")
            assert cat.status_code == 200
            assert "Admin Catalog" in cat.text

            root_r = c.get(f"{base}/")
            assert root_r.status_code == 302
            assert root_r.headers["location"] == "/interlude"

            img_r = c.get(f"{base}/_next/image?url=%2Fitem-icons%2Ficon.png&w=64&q=75")
            assert img_r.status_code == 200
            assert img_r.content.startswith(b"\x89PNG")

            rsc_r = c.get(f"{base}/interlude?_rsc=abc123")
            assert rsc_r.status_code == 204

            ai_r = c.get(f"{base}/api/ai-chat")
            assert ai_r.status_code == 200
            assert json.loads(ai_r.text)["offline"] is True

            aud_r = c.get(f"{base}/_kaos-audit")
            assert aud_r.status_code == 200
            assert aud_r.json()["version"] == "V3.4"

            share_r = c.post(f"{base}/api/build/forge-share", json={"seed": "demo-seed-123", "og": {}})
            assert share_r.status_code == 200
            assert share_r.json()["local_mirror"] is True
            assert share_r.json()["slug"].startswith("local-")

        val = asyncio.run(
            validate_reconstructed_site(
                base,
                local_dir,
                ["/interlude"],
                capture_screenshots=True,
                test_offline=True,
            )
        )
        assert val["routes_passed_visual"] == 1
        assert val["routes_interacted"] == 1
        assert val["offline_routes_passed"] == 1
        assert val["certification"] == CertificationState.CERTIFIED.value
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except Exception:
            proc.kill()


def test_validate_glb_deep_valid_and_rejections() -> None:
    import struct
    from kaos_v3.asset3d_recovery import validate_glb_deep

    # Reject HTML saved as GLB
    assert validate_glb_deep(b"<!DOCTYPE html><html>404</html>")["valid"] is False
    assert validate_glb_deep(b"<!DOCTYPE html><html>404</html>")["error"] == "html_saved_as_glb"

    # Reject truncated GLB
    assert validate_glb_deep(b"glTF" + struct.pack("<II", 2, 9999))["valid"] is False

    # Accept valid minimal GLB 2.0
    gltf_json = json.dumps({
        "asset": {"version": "2.0"},
        "accessors": [{"count": 42}],
        "meshes": [{"primitives": [{"attributes": {"POSITION": 0}}]}],
        "skins": [{"joints": [0, 1, 2]}],
        "animations": [{"name": "Idle"}],
    }).encode("utf-8")
    while len(gltf_json) % 4 != 0:
        gltf_json += b" "
    total_len = 12 + 8 + len(gltf_json)
    glb = b"glTF" + struct.pack("<II", 2, total_len) + struct.pack("<II", len(gltf_json), 0x4E4F534A) + gltf_json
    res = validate_glb_deep(glb)
    assert res["valid"] is True
    assert res["meshes"] == 1
    assert res["vertices"] == 42
    assert res["joints"] == 3
    assert res["animations"] == 1
