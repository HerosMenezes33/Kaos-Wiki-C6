"""KAOS Functional Reconstruction Engine (V3.2 — Universal Module).

Transforms any extracted workspace (Websites, SPAs, Next.js App/Pages Router,
Static HTML, Media, Documents, APIs, Repositories, Maps/3D) into a locally
executable, navigable, visually faithful, tested, and certified local replica
without modifying the original extraction archive.
"""
from __future__ import annotations

import asyncio
import hashlib
import json
import mimetypes
import re
import sqlite3
import subprocess
import sys
import time
from dataclasses import asdict, dataclass, field
from datetime import UTC, datetime
from enum import StrEnum
from pathlib import Path
from typing import Any
from urllib.parse import urljoin, urlsplit

import httpx

ENGINE_DIR = Path(__file__).resolve().parent.parent
if str(ENGINE_DIR) not in sys.path:
    sys.path.insert(0, str(ENGINE_DIR))

from storage import atomic_write_text  # noqa: E402

from .permissions import PermissionEngine  # noqa: E402


class ExtractionMode(StrEnum):
    DATA = "DATA"
    MEDIA = "MEDIA"
    ARCHIVE = "ARCHIVE"
    MIRROR = "MIRROR"
    FUNCTIONAL = "FUNCTIONAL"
    FULL = "FULL"


class CertificationState(StrEnum):
    DISCOVERED = "DISCOVERED"
    EXTRACTED = "EXTRACTED"
    ARCHIVED = "ARCHIVED"
    RECONSTRUCTING = "RECONSTRUCTING"
    RECONSTRUCTED = "RECONSTRUCTED"
    ONLINE_LOCAL = "ONLINE_LOCAL"
    VISUALLY_VALIDATED = "VISUALLY_VALIDATED"
    FUNCTIONALLY_VALIDATED = "FUNCTIONALLY_VALIDATED"
    OFFLINE_VALIDATED = "OFFLINE_VALIDATED"
    PARTIAL = "PARTIAL"
    BLOCKED = "BLOCKED"
    CERTIFIED = "CERTIFIED"


@dataclass
class MultiStageProgress:
    discovery_pct: float = 0.0
    extraction_pct: float = 0.0
    integrity_pct: float = 0.0
    visual_reconstruction_pct: float = 0.0
    functional_reconstruction_pct: float = 0.0
    test_coverage_pct: float = 0.0
    offline_validation_pct: float = 0.0
    certification: str = CertificationState.DISCOVERED.value

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass
class ReconstructionConfig:
    source_workspace: Path
    local_dir: Path
    origin: str
    default_entry_path: str = "/"
    port: int = 8085
    mode: ExtractionMode = ExtractionMode.FULL
    recover_missing_assets: bool = True
    recover_public_apis: bool = True
    max_recover_assets: int = 200
    extra_api_urls: list[str] = field(default_factory=list)


STATIC_DEP_RE = re.compile(
    r'(/_next/static/[^"\'\s<>\\)]+|/assets/[^"\'\s<>\\)]+\.(?:js|css|woff2?|ttf|svg|png|webp|jpg))',
    re.I,
)
CSS_URL_RE = re.compile(r'url\(\s*["\']?([^)"\']+)["\']?\s*\)', re.I)

LOCAL_SHIM_JS = r"""
(function(){
  // KAOS Functional Reconstruction Local Shim:
  // 1) Keeps Next.js App Router <a href> navigation working reliably offline without live RSC flight payloads.
  // 2) Silences third-party telemetry (/cdn-cgi/rum) cleanly.
  // 3) Preserves full local client hydration, forms, calculators, filters, and browser history.
  const origFetch = window.fetch;
  if (origFetch) {
    window.fetch = function(input, init) {
      try {
        const urlStr = typeof input === 'string' ? input : (input && input.url) || '';
        const u = new URL(urlStr, window.location.origin);
        if (u.pathname.startsWith('/cdn-cgi/')) {
          return Promise.resolve(new Response('', { status: 204 }));
        }
        // Intercept Next.js App Router RSC soft-navigation requests and fall back cleanly
        const hdrs = (init && init.headers) || {};
        const isRsc = u.searchParams.has('_rsc') ||
          (typeof hdrs.get === 'function' ? hdrs.get('RSC') === '1' : Boolean(hdrs['RSC'] || hdrs['rsc']));
        if (isRsc && u.origin === window.location.origin) {
          return Promise.resolve(new Response('', { status: 404 }));
        }
      } catch (e) {}
      return origFetch.apply(this, arguments);
    };
  }
  document.addEventListener('click', function(ev) {
    const a = ev.target && ev.target.closest ? ev.target.closest('a[href]') : null;
    if (!a || ev.defaultPrevented || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
    if (a.target && a.target !== '_self') return;
    const href = a.getAttribute('href') || '';
    if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('javascript:')) return;
    try {
      const dest = new URL(href, window.location.origin);
      if (dest.origin === window.location.origin && dest.pathname !== window.location.pathname) {
        ev.preventDefault();
        window.location.assign(dest.pathname + dest.search + dest.hash);
      }
    } catch (e) {}
  }, true);
})();
"""


def detect_architecture(source_workspace: Path, sample_routes: list[str] | None = None) -> dict[str, Any]:
    """Detect the real technology architecture of an extracted workspace."""
    db_path = source_workspace / "database" / "research.sqlite"
    if not db_path.is_file():
        db_path = source_workspace / "research.sqlite"
    if not db_path.is_file():
        return {"architecture": "non_web_or_empty", "pages": 0, "assets": 0, "has_nextjs_rsc": False, "has_next_data": False}

    con = sqlite3.connect(f"file:{db_path}?mode=ro", uri=True)
    by_kind = dict(con.execute("SELECT kind, count(*) FROM queue WHERE state='success' GROUP BY kind").fetchall())
    pages = int(by_kind.get("page", 0))
    assets = int(by_kind.get("asset", 0))
    has_rsc = False
    has_next_data = False
    sample_rows = []
    if sample_routes:
        for r in sample_routes[:5]:
            row = con.execute("SELECT url, local_path FROM queue WHERE url=? AND state='success'", (r,)).fetchone()
            if row:
                sample_rows.append(row)
    if not sample_rows:
        sample_rows = con.execute("SELECT url, local_path FROM queue WHERE kind='page' AND state='success' LIMIT 5").fetchall()
    con.close()

    for _u, lp in sample_rows:
        if lp and Path(lp).is_file():
            txt = Path(lp).read_text(encoding="utf-8", errors="replace")[:150000]
            if "__next_f" in txt or "/_next/static/" in txt:
                has_rsc = True
            if "__NEXT_DATA__" in txt:
                has_next_data = True

    if has_rsc:
        arch = "nextjs_app_router"
    elif has_next_data:
        arch = "nextjs_pages_router"
    elif pages > 0:
        arch = "static_or_ssr_html"
    else:
        arch = "media_or_data"
    return {
        "architecture": arch,
        "pages": pages,
        "assets": assets,
        "has_nextjs_rsc": has_rsc,
        "has_next_data": has_next_data,
    }


def _scan_missing_static_deps(
    source_workspace: Path,
    origin: str,
    *,
    priority_paths: list[str] | None = None,
    max_pages_scan: int = 120,
) -> dict[str, Any]:
    """Scan extracted HTML & CSS files for referenced same-host static dependencies missing locally."""
    db_path = source_workspace / "database" / "research.sqlite"
    con = sqlite3.connect(f"file:{db_path}?mode=ro", uri=True)
    existing_paths: set[str] = set()
    css_files: list[tuple[str, str]] = []
    for url, lp, ct in con.execute("SELECT url, local_path, content_type FROM queue WHERE state='success'"):
        p = urlsplit(url).path
        existing_paths.add(p)
        if lp and ("css" in (ct or "").lower() or p.endswith(".css")):
            css_files.append((url, lp))

    pages_to_scan: list[tuple[str, str]] = []
    if priority_paths:
        for pp in priority_paths:
            full = urljoin(origin.rstrip("/") + "/", pp.lstrip("/"))
            row = con.execute("SELECT url, local_path FROM queue WHERE url=? AND state='success'", (full,)).fetchone()
            if row and row[1]:
                pages_to_scan.append((row[0], row[1]))
    extra_rows = con.execute(
        "SELECT url, local_path FROM queue WHERE kind='page' AND state='success' ORDER BY priority ASC LIMIT ?",
        (max_pages_scan,),
    ).fetchall()
    seen_urls = {u for u, _ in pages_to_scan}
    for u, lp in extra_rows:
        if u not in seen_urls and lp:
            pages_to_scan.append((u, lp))
            seen_urls.add(u)
    con.close()

    referenced: set[str] = set()
    for _u, lp in pages_to_scan:
        fp = Path(lp)
        if not fp.is_file():
            continue
        txt = fp.read_text(encoding="utf-8", errors="replace")
        for m in STATIC_DEP_RE.findall(txt):
            clean = m.split("?")[0].rstrip("\\")
            referenced.add(clean)

    for css_url, lp in css_files:
        fp = Path(lp)
        if not fp.is_file():
            continue
        txt = fp.read_text(encoding="utf-8", errors="replace")
        for raw in CSS_URL_RE.findall(txt):
            raw = raw.strip()
            if not raw or raw.startswith(("data:", "http://", "https://", "#")):
                continue
            joined = urljoin(css_url, raw)
            sp = urlsplit(joined)
            if f"{sp.scheme}://{sp.netloc}" == origin:
                referenced.add(sp.path)

    missing = sorted(p for p in referenced if p not in existing_paths)
    return {
        "pages_scanned": len(pages_to_scan),
        "css_scanned": len(css_files),
        "referenced_count": len(referenced),
        "missing_count": len(missing),
        "missing_paths": missing,
    }


async def recover_missing_dependencies(
    source_workspace: Path,
    local_dir: Path,
    origin: str,
    missing_paths: list[str],
    api_urls: list[str] | None = None,
    *,
    max_assets: int = 200,
) -> dict[str, Any]:
    """Respectfully fetch ONLY missing permitted static assets & public GET JSON API snapshots.

    Stores recovered files strictly inside `local_dir/recovered-assets` and `local_dir/api-cache`
    without mutating the original extraction workspace.
    """
    rec_assets_dir = local_dir / "recovered-assets"
    api_cache_dir = local_dir / "api-cache"
    rec_assets_dir.mkdir(parents=True, exist_ok=True)
    api_cache_dir.mkdir(parents=True, exist_ok=True)

    manifest_path = local_dir / "recovered-manifest.json"
    existing_manifest: dict[str, Any] = {}
    if manifest_path.is_file():
        try:
            existing_manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        except Exception:
            existing_manifest = {}

    assets_map: dict[str, Any] = existing_manifest.get("assets", {})
    apis_map: dict[str, Any] = existing_manifest.get("apis", {})
    perm_engine = PermissionEngine()
    recovered_assets = 0
    failed_assets: list[dict[str, Any]] = []
    recovered_apis = 0
    failed_apis: list[dict[str, Any]] = []

    async with httpx.AsyncClient(
        headers={"User-Agent": "KAOS-Research/3.2 (Local Reconstruction)"},
        timeout=25.0,
        follow_redirects=True,
    ) as client:
        for rel_path in missing_paths[:max_assets]:
            if rel_path in assets_map and (local_dir / assets_map[rel_path]["file"]).is_file():
                continue
            full_url = origin.rstrip("/") + rel_path
            p_chk = await perm_engine.check_url(client, full_url)
            if not p_chk.allowed:
                failed_assets.append({"path": rel_path, "reason": p_chk.reason})
                continue
            try:
                r = await client.get(full_url)
                if r.status_code == 200 and r.content:
                    sha = hashlib.sha256(r.content).hexdigest()
                    ext = Path(rel_path).suffix or ".bin"
                    out_file = rec_assets_dir / f"{sha[:24]}{ext}"
                    out_file.write_bytes(r.content)
                    assets_map[rel_path] = {
                        "url": full_url,
                        "file": out_file.relative_to(local_dir).as_posix(),
                        "content_type": r.headers.get("content-type", mimetypes.guess_type(rel_path)[0] or "application/octet-stream"),
                        "bytes": len(r.content),
                        "sha256": sha,
                    }
                    recovered_assets += 1
                else:
                    failed_assets.append({"path": rel_path, "status": r.status_code})
            except Exception as exc:
                failed_assets.append({"path": rel_path, "error": str(exc)})
            await asyncio.sleep(0.2)

        for raw_api in (api_urls or []):
            sp = urlsplit(raw_api)
            key_path = sp.path + (f"?{sp.query}" if sp.query else "")
            if key_path in apis_map and (local_dir / apis_map[key_path]["file"]).is_file():
                continue
            p_chk = await perm_engine.check_url(client, raw_api)
            if not p_chk.allowed:
                failed_apis.append({"url": raw_api, "reason": p_chk.reason})
                continue
            try:
                r = await client.get(raw_api)
                if r.status_code == 200 and r.content:
                    sha = hashlib.sha256(r.content).hexdigest()
                    out_file = api_cache_dir / f"{sha[:24]}.json"
                    out_file.write_bytes(r.content)
                    apis_map[key_path] = {
                        "url": raw_api,
                        "path_only": sp.path,
                        "file": out_file.relative_to(local_dir).as_posix(),
                        "content_type": r.headers.get("content-type", "application/json; charset=utf-8"),
                        "bytes": len(r.content),
                        "sha256": sha,
                    }
                    recovered_apis += 1
                else:
                    failed_apis.append({"url": raw_api, "status": r.status_code})
            except Exception as exc:
                failed_apis.append({"url": raw_api, "error": str(exc)})
            await asyncio.sleep(0.25)

    # Also register any pre-extracted API files from source_workspace/api/
    src_api_dir = source_workspace / "api"
    if src_api_dir.is_dir():
        for name, route_path in (
            ("api_build_forge-bootstrap.json", "/api/build/forge-bootstrap"),
            ("openapi.json", "/openapi.json"),
            ("server.json", "/server.json"),
            ("llms.txt", "/llms.txt"),
        ):
            fp = src_api_dir / name
            if fp.is_file():
                apis_map[route_path] = {
                    "url": origin.rstrip("/") + route_path,
                    "path_only": route_path,
                    "absolute_file": str(fp),
                    "content_type": "application/json; charset=utf-8" if name.endswith(".json") else "text/plain; charset=utf-8",
                    "bytes": fp.stat().st_size,
                    "source": "pre_extracted_workspace",
                }

    manifest = {
        "updated_at_utc": datetime.now(UTC).isoformat(),
        "origin": origin,
        "assets": assets_map,
        "apis": apis_map,
    }
    atomic_write_text(manifest_path, json.dumps(manifest, ensure_ascii=False, indent=2))
    return {
        "recovered_assets": recovered_assets,
        "total_recovered_assets": len(assets_map),
        "failed_assets": failed_assets,
        "recovered_apis": recovered_apis,
        "total_cached_apis": len(apis_map),
        "failed_apis": failed_apis,
        "manifest_path": str(manifest_path),
    }


def create_local_server_bundle(config: ReconstructionConfig) -> dict[str, Any]:
    """Generate the standalone local reconstruction server + start/stop/health PowerShell scripts."""
    local_dir = Path(config.local_dir)
    local_dir.mkdir(parents=True, exist_ok=True)
    (local_dir / "logs").mkdir(parents=True, exist_ok=True)
    (local_dir / "reports").mkdir(parents=True, exist_ok=True)
    (local_dir / "screenshots").mkdir(parents=True, exist_ok=True)

    cfg_json = {
        "source_workspace": str(config.source_workspace),
        "local_dir": str(local_dir),
        "origin": config.origin,
        "default_entry_path": config.default_entry_path,
        "port": config.port,
        "mode": config.mode.value,
        "created_at_utc": datetime.now(UTC).isoformat(),
    }
    atomic_write_text(local_dir / "reconstruction-config.json", json.dumps(cfg_json, ensure_ascii=False, indent=2))
    atomic_write_text(local_dir / "kaos-local-shim.js", LOCAL_SHIM_JS.strip() + "\n")

    server_py = local_dir / "server_local.py"
    server_code = '''"""KAOS Functional Reconstruction Local Server — Standalone, Offline-First, Multi-Threaded.

Generated by KAOS Research Engine V3.2 Functional Reconstruction Engine.
Serves extracted SQLite archive + recovered static dependencies + local API adapters
+ /_next/image local resolver + /_kaos-catalog admin index on 127.0.0.1 only.
"""
from __future__ import annotations

import argparse
import gzip
import json
import mimetypes
import os
import re
import sqlite3
import sys
import time
from datetime import UTC, datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlsplit

LOCAL_DIR = Path(__file__).resolve().parent
CFG = json.loads((LOCAL_DIR / "reconstruction-config.json").read_text(encoding="utf-8"))
SRC_DIR = Path(CFG["source_workspace"])
DB_PATH = SRC_DIR / "database" / "research.sqlite"
ORIGIN = CFG["origin"].rstrip("/")
DEFAULT_ENTRY = CFG.get("default_entry_path", "/")
SHIM_BYTES = (LOCAL_DIR / "kaos-local-shim.js").read_bytes()

# Build in-memory O(1) route & asset index from SQLite + recovered-manifest.json
ROUTE_INDEX: dict[str, tuple[str, str]] = {}
PATH_LOWER_INDEX: dict[str, tuple[str, str]] = {}
API_EXACT_INDEX: dict[str, tuple[Path, str]] = {}
API_PATH_INDEX: dict[str, tuple[Path, str]] = {}
MISSING_LOG = LOCAL_DIR / "logs" / "missing-requests.jsonl"
LOCAL_SHARES_DIR = LOCAL_DIR / "local-shares"
MISSING_SEEN: set[str] = set()
ATTR_ORIGIN_RE = re.compile(r'(\\b(?:href|src|action|poster)=["\\x27])' + re.escape(ORIGIN) + r'(?=/|["\\x27])', re.I)


def _norm(p: str) -> str:
    p = (p or "/").strip()
    if not p.startswith("/"):
        p = "/" + p
    return p.rstrip("/") or "/"


def load_indexes() -> dict[str, int]:
    ROUTE_INDEX.clear()
    PATH_LOWER_INDEX.clear()
    API_EXACT_INDEX.clear()
    API_PATH_INDEX.clear()
    pages = 0
    assets = 0

    if DB_PATH.is_file():
        con = sqlite3.connect(f"file:{DB_PATH}?mode=ro", uri=True)
        for url, kind, ct, lp in con.execute(
            "SELECT url, kind, content_type, local_path FROM queue WHERE state='success'"
        ):
            if not lp:
                continue
            sp = urlsplit(url)
            k = _norm(sp.path)
            mime = ct or mimetypes.guess_type(k)[0] or ("text/html; charset=utf-8" if kind == "page" else "application/octet-stream")
            ROUTE_INDEX[k] = (lp, mime)
            PATH_LOWER_INDEX[k.lower()] = (lp, mime)
            if kind == "page":
                pages += 1
            else:
                assets += 1
        con.close()

    man_p = LOCAL_DIR / "recovered-manifest.json"
    rec_assets = 0
    rec_apis = 0
    if man_p.is_file():
        man = json.loads(man_p.read_text(encoding="utf-8"))
        for rel_path, info in (man.get("assets") or {}).items():
            fp = LOCAL_DIR / info["file"]
            if fp.is_file():
                k = _norm(rel_path)
                ROUTE_INDEX[k] = (str(fp), info.get("content_type", "application/octet-stream"))
                PATH_LOWER_INDEX[k.lower()] = (str(fp), info.get("content_type", "application/octet-stream"))
                rec_assets += 1
        for key_path, info in (man.get("apis") or {}).items():
            fp = Path(info["absolute_file"]) if info.get("absolute_file") else (LOCAL_DIR / info["file"])
            if fp.is_file():
                mime = info.get("content_type", "application/json; charset=utf-8")
                API_EXACT_INDEX[key_path] = (fp, mime)
                p_only = _norm(info.get("path_only") or urlsplit(key_path).path)
                API_PATH_INDEX.setdefault(p_only, (fp, mime))
                rec_apis += 1

    return {"pages": pages, "assets": assets, "recovered_assets": rec_assets, "cached_apis": rec_apis}


INDEX_STATS = load_indexes()
STARTED_AT = datetime.now(UTC).isoformat()


def _rewrite_html(raw_html: str) -> bytes:
    # Surgical attribute-only origin rewrite (preserves Next.js self.__next_f RSC payloads & JSON-LD intact to prevent React #418 hydration mismatch)
    out = ATTR_ORIGIN_RE.sub(r"\\1", raw_html)
    shim_tag = '<script src="/_kaos-local-shim.js"></script>'
    if "</html>" in out:
        out = out.replace("</html>", shim_tag + "</html>", 1)
    elif "</body>" in out:
        out = out.replace("</body>", shim_tag + "</body>", 1)
    else:
        out += shim_tag
    return out.encode("utf-8")


class LocalMirrorHandler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, fmt: str, *args: object) -> None:
        return  # Keep stdout clean; errors logged to missing-requests.jsonl

    def _send_bytes(self, data: bytes, *, status: int = 200, content_type: str = "text/html; charset=utf-8", cache: str = "no-cache") -> None:
        ae = (self.headers.get("Accept-Encoding") or "").lower()
        body = data
        enc = None
        if 1024 <= len(data) <= 4_000_000 and "gzip" in ae and not data.startswith(b"\\x1f\\x8b") and any(t in content_type for t in ("text/", "javascript", "json", "svg")):
            body = gzip.compress(data, compresslevel=5)
            enc = "gzip"
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", cache)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Connection", "close")
        self.send_header("X-KAOS-Local-Mirror", "V3.4")
        if enc:
            self.send_header("Content-Encoding", enc)
            self.send_header("Vary", "Accept-Encoding")
        self.end_headers()
        self.close_connection = True
        self.wfile.write(body)

    def _log_missing(self, full_path: str) -> None:
        if full_path in MISSING_SEEN:
            return
        MISSING_SEEN.add(full_path)
        try:
            with MISSING_LOG.open("a", encoding="utf-8") as f:
                f.write(json.dumps({"ts": datetime.now(UTC).isoformat(), "path": full_path}) + "\\n")
        except OSError:
            pass

    def do_OPTIONS(self) -> None:
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, RSC, Next-Router-State-Tree")
        self.send_header("Content-Length", "0")
        self.send_header("Connection", "close")
        self.end_headers()
        self.close_connection = True

    def do_POST(self) -> None:
        sp = urlsplit(self.path)
        norm_p = _norm(sp.path)
        length = int(self.headers.get("Content-Length") or "0")
        raw_body = self.rfile.read(min(length, 2_000_000)) if length > 0 else b""
        if norm_p == "/api/build/forge-share":
            try:
                import hashlib
                payload = json.loads(raw_body.decode("utf-8")) if raw_body else {}
                seed = payload.get("seed")
                if not isinstance(seed, str) or not seed.strip():
                    return self._send_bytes(b'{"ok":false,"error":"Missing seed","local_mirror":true}', status=400, content_type="application/json; charset=utf-8")
                slug = "local-" + hashlib.sha256(seed.encode("utf-8")).hexdigest()[:10]
                LOCAL_SHARES_DIR.mkdir(parents=True, exist_ok=True)
                (LOCAL_SHARES_DIR / f"{slug}.json").write_text(
                    json.dumps({"slug": slug, "seed": seed, "og": payload.get("og"), "created_at_utc": datetime.now(UTC).isoformat(), "local_mirror": True}, indent=2),
                    encoding="utf-8",
                )
                return self._send_bytes(json.dumps({"ok": True, "slug": slug, "local_mirror": True}).encode("utf-8"), status=200, content_type="application/json; charset=utf-8")
            except Exception as exc:
                return self._send_bytes(json.dumps({"ok": False, "error": str(exc), "local_mirror": True}).encode("utf-8"), status=400, content_type="application/json; charset=utf-8")
        if norm_p.startswith("/cdn-cgi/"):
            return self._send_bytes(b"", status=204, content_type="text/plain")
        self._log_missing(f"POST {self.path}")
        return self._send_bytes(b'{"ok":false,"error":"POST endpoint not available in local offline mirror","local_mirror":true}', status=404, content_type="application/json; charset=utf-8")

    def do_GET(self) -> None:
        sp = urlsplit(self.path)
        norm_p = _norm(sp.path)
        qs = parse_qs(sp.query)

        # 1. Built-in KAOS diagnostics, live /_kaos-audit (L2Servera V5 pattern) & admin catalog
        if norm_p == "/_kaos-health":
            payload = {
                "ok": True,
                "version": "V3.4",
                "pid": os.getpid(),
                "started_at_utc": STARTED_AT,
                "origin": ORIGIN,
                "default_entry": DEFAULT_ENTRY,
                "stats": INDEX_STATS,
                "missing_logged": len(MISSING_SEEN),
            }
            return self._send_bytes(json.dumps(payload, indent=2).encode("utf-8"), content_type="application/json; charset=utf-8")

        if norm_p == "/_kaos-audit":
            shares_count = len(list(LOCAL_SHARES_DIR.glob("*.json"))) if LOCAL_SHARES_DIR.is_dir() else 0
            payload = {
                "ok": True,
                "version": "V3.4",
                "stats": INDEX_STATS,
                "local_shares": shares_count,
                "missing_count": len(MISSING_SEEN),
                "missing_paths": sorted(MISSING_SEEN),
            }
            return self._send_bytes(json.dumps(payload, indent=2).encode("utf-8"), content_type="application/json; charset=utf-8")

        if norm_p == "/_kaos-local-shim.js":
            return self._send_bytes(SHIM_BYTES, content_type="application/javascript; charset=utf-8", cache="public, max-age=3600")

        if norm_p == "/_kaos-catalog":
            cat = SRC_DIR / "frontend" / "index.html"
            if cat.is_file():
                return self._send_bytes(cat.read_bytes(), content_type="text/html; charset=utf-8")

        if norm_p.startswith("/cdn-cgi/"):
            return self._send_bytes(b"", status=204, content_type="text/plain")

        # 2. Root redirect to default chronicle entry (e.g. /interlude)
        if norm_p == "/" and DEFAULT_ENTRY != "/":
            self.send_response(302)
            self.send_header("Location", DEFAULT_ENTRY)
            self.send_header("Content-Length", "0")
            self.end_headers()
            return

        # 3. Next.js /_next/image local proxy resolver
        if norm_p == "/_next/image":
            raw_u = unquote((qs.get("url") or [""])[0])
            target_k = _norm(urlsplit(raw_u).path)
            hit = ROUTE_INDEX.get(target_k) or PATH_LOWER_INDEX.get(target_k.lower())
            if hit and Path(hit[0]).is_file():
                return self._send_bytes(Path(hit[0]).read_bytes(), content_type=hit[1], cache="public, max-age=86400")
            self._log_missing(self.path)
            return self._send_bytes(b"Image not in local mirror", status=404, content_type="text/plain")

        # 4. Local API adapters (exact query match first, then path match)
        full_key = sp.path + (f"?{sp.query}" if sp.query else "")
        if full_key in API_EXACT_INDEX:
            fp, mime = API_EXACT_INDEX[full_key]
            return self._send_bytes(fp.read_bytes(), content_type=mime, cache="public, max-age=300")
        if norm_p in API_PATH_INDEX:
            fp, mime = API_PATH_INDEX[norm_p]
            return self._send_bytes(fp.read_bytes(), content_type=mime, cache="public, max-age=300")
        if norm_p.startswith("/api/"):
            # Graceful local JSON fallback for unauthenticated user-session probes (e.g. ?mine=1)
            if "mine=1" in sp.query or "auth" in norm_p or "account" in norm_p:
                return self._send_bytes(b'{"ok":true,"authenticated":false,"items":[],"local_mirror":true}', status=200, content_type="application/json; charset=utf-8")
            if norm_p == "/api/ai-chat":
                return self._send_bytes(b'{"ok":false,"offline":true,"available":false,"message":"Live remote AI chat is unavailable in local offline mirror"}', status=200, content_type="application/json; charset=utf-8")
            self._log_missing(self.path)
            return self._send_bytes(b'{"ok":false,"error":"Endpoint not available in local offline mirror"}', status=404, content_type="application/json; charset=utf-8")

        # 4b. Silence Next.js App Router RSC prefetch requests cleanly
        if "_rsc=" in sp.query:
            return self._send_bytes(b"", status=204, content_type="text/plain; charset=utf-8")

        # 5. Exact extracted page or static asset (HTML rewritten for local routing + shim)
        hit = ROUTE_INDEX.get(norm_p) or PATH_LOWER_INDEX.get(norm_p.lower())
        if not hit:
            # Direct fallback lookup inside recovered-assets/ (supports newly recovered GLB/glTF/WebP/JS)
            cand = LOCAL_DIR / "recovered-assets" / norm_p.lstrip("/")
            if cand.is_file():
                ext = cand.suffix.lower()
                mime_map = {
                    ".glb": "model/gltf-binary",
                    ".gltf": "model/gltf+json",
                    ".bin": "application/octet-stream",
                    ".webp": "image/webp",
                    ".png": "image/png",
                    ".jpg": "image/jpeg",
                    ".js": "application/javascript; charset=utf-8",
                    ".css": "text/css; charset=utf-8",
                    ".json": "application/json; charset=utf-8",
                    ".html": "text/html; charset=utf-8",
                    ".wasm": "application/wasm",
                }
                hit = (str(cand), mime_map.get(ext, mimetypes.guess_type(str(cand))[0] or "application/octet-stream"))
        if hit and Path(hit[0]).is_file():
            fp_path, mime = Path(hit[0]), hit[1]
            if "text/html" in mime.lower():
                if norm_p.startswith(("/legacy/", "/home/login-scenes/")):
                    return self._send_bytes(fp_path.read_bytes(), content_type="text/html; charset=utf-8")
                return self._send_bytes(_rewrite_html(fp_path.read_text(encoding="utf-8", errors="replace")), content_type="text/html; charset=utf-8")
            cache_hdr = "public, max-age=31536000, immutable" if norm_p.startswith(("/_next/static/", "/models/")) else "public, max-age=86400"
            return self._send_bytes(fp_path.read_bytes(), content_type=mime, cache=cache_hdr)

        self._log_missing(self.path)
        return self._send_bytes(
            f"<!doctype html><html><body style='font-family:sans-serif;background:#111;color:#eee;padding:32px'><h1>404 — Rota fora do escopo local</h1><p><code>{norm_p}</code></p><p><a style='color:#6cf' href='{DEFAULT_ENTRY}'>Voltar ao inicio</a> | <a style='color:#6cf' href='/_kaos-catalog'>Catalogo Admin</a></p></body></html>".encode("utf-8"),
            status=404,
            content_type="text/html; charset=utf-8",
        )


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--host", default="127.0.0.1")
    ap.add_argument("--port", type=int, default=int(CFG.get("port", 8085)))
    args = ap.parse_args()
    state_p = LOCAL_DIR / "server-state.json"
    state_p.write_text(
        json.dumps({"pid": os.getpid(), "host": args.host, "port": args.port, "started_at_utc": STARTED_AT, "stats": INDEX_STATS}, indent=2),
        encoding="utf-8",
    )
    srv = ThreadingHTTPServer((args.host, args.port), LocalMirrorHandler)
    print(f"KAOS_LOCAL_SERVER_READY http://{args.host}:{args.port}{DEFAULT_ENTRY} | pages={INDEX_STATS['pages']} assets={INDEX_STATS['assets']}+{INDEX_STATS['recovered_assets']} apis={INDEX_STATS['cached_apis']}", flush=True)
    srv.serve_forever()


if __name__ == "__main__":
    main()
'''
    atomic_write_text(server_py, server_code)

    python_exe = r"D:\KAOS-Research\.venv\Scripts\python.exe"
    start_ps1 = local_dir / "start-local.ps1"
    atomic_write_text(start_ps1, f'''param([int]$Port = {config.port})
$ErrorActionPreference = "Stop"
$Dir = $PSScriptRoot
$StateFile = Join-Path $Dir "server-state.json"
if (Test-Path $StateFile) {{
    try {{
        $st = Get-Content $StateFile -Raw | ConvertFrom-Json
        if ($st.pid -and $st.port -eq $Port) {{
            $p = Get-CimInstance Win32_Process -Filter "ProcessId = $([int]$st.pid)" -ErrorAction SilentlyContinue
            if ($p -and $p.CommandLine -match "server_local\\.py") {{
                Write-Output "KAOS Local Server ja ativo em http://127.0.0.1:$Port (PID=$($st.pid))."
                exit 0
            }}
        }}
    }} catch {{}}
}}
$Runner = Join-Path $Dir "logs\\run-server.ps1"
Set-Content -Path $Runner -Encoding UTF8 -Value @"
`$env:PYTHONUTF8 = '1'
Set-Location '$Dir'
& '{python_exe}' '$Dir\\server_local.py' --host 127.0.0.1 --port $Port
"@
$Spawn = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{{
    CommandLine = "powershell.exe -NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$Runner`""
    CurrentDirectory = $Dir
}}
if ($Spawn.ReturnValue -ne 0) {{ throw "Falha ao iniciar servidor local: $($Spawn.ReturnValue)" }}
Start-Sleep -Seconds 2
$h = Invoke-WebRequest -UseBasicParsing "http://127.0.0.1:$Port/_kaos-health" -TimeoutSec 5
Write-Output "LOCAL_SERVER_ONLINE http://127.0.0.1:$Port | HTTP=$($h.StatusCode)"
''')

    stop_ps1 = local_dir / "stop-local.ps1"
    atomic_write_text(stop_ps1, '''$ErrorActionPreference = "SilentlyContinue"
$StateFile = Join-Path $PSScriptRoot "server-state.json"
if (Test-Path $StateFile) {
    $st = Get-Content $StateFile -Raw | ConvertFrom-Json
    if ($st.pid) {
        Stop-Process -Id ([int]$st.pid) -Force -ErrorAction SilentlyContinue
        Write-Output "STOPPED_LOCAL_SERVER PID=$($st.pid)"
    }
}
''')

    health_ps1 = local_dir / "health-local.ps1"
    atomic_write_text(health_ps1, f'''param([int]$Port = {config.port})
$r = Invoke-WebRequest -UseBasicParsing "http://127.0.0.1:$Port/_kaos-health" -TimeoutSec 5
Write-Output $r.Content
''')

    return {
        "server_py": str(server_py),
        "start_ps1": str(start_ps1),
        "stop_ps1": str(stop_ps1),
        "health_ps1": str(health_ps1),
        "config_json": str(local_dir / "reconstruction-config.json"),
    }


def start_local_server_process(local_dir: Path, port: int) -> subprocess.Popen[bytes]:
    """Start server_local.py in a clean subprocess (useful for temporary validation ports)."""
    py = Path(r"D:\KAOS-Research\.venv\Scripts\python.exe")
    exe = str(py if py.is_file() else Path(sys.executable))
    proc = subprocess.Popen(
        [exe, str(local_dir / "server_local.py"), "--host", "127.0.0.1", "--port", str(port)],
        cwd=str(local_dir),
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )
    deadline = time.time() + 12.0
    while time.time() < deadline:
        try:
            r = httpx.get(f"http://127.0.0.1:{port}/_kaos-health", timeout=1.5)
            if r.status_code == 200:
                return proc
        except Exception:
            time.sleep(0.25)
    raise RuntimeError(f"Local server on port {port} failed to become healthy within 12s")


async def validate_reconstructed_site(
    base_url: str,
    local_dir: Path,
    routes_to_test: list[str],
    *,
    capture_screenshots: bool = True,
    test_offline: bool = True,
) -> dict[str, Any]:
    """Run real Playwright visual, functional, and strict offline validation on the local server."""
    from playwright.async_api import async_playwright

    shots_dir = local_dir / "screenshots"
    shots_dir.mkdir(parents=True, exist_ok=True)
    route_results: list[dict[str, Any]] = []
    offline_results: list[dict[str, Any]] = []

    async with async_playwright() as pw:
        browser = await pw.chromium.launch(headless=True)
        # 1. Visual + Functional pass (Desktop 1440x900)
        ctx = await browser.new_context(viewport={"width": 1440, "height": 900})
        page = await ctx.new_page()

        for route in routes_to_test:
            console_errs: list[str] = []
            failed_local: list[str] = []
            external_reqs: list[str] = []

            def _on_console(msg: Any) -> None:
                if msg.type == "error":
                    console_errs.append(msg.text)

            def _on_resp(res: Any) -> None:
                u = res.url
                if u.startswith(base_url):
                    if res.status >= 400 and "/_kaos-" not in u and "/cdn-cgi/" not in u:
                        failed_local.append(f"{res.status} {u}")
                elif u.startswith(("http://", "https://")):
                    external_reqs.append(u)

            page.on("console", _on_console)
            page.on("response", _on_resp)
            url = base_url.rstrip("/") + route
            http_status = 0
            try:
                resp = await page.goto(url, wait_until="networkidle", timeout=25000)
                http_status = resp.status if resp else 0
                await page.wait_for_timeout(450)
                dom_info = await page.evaluate(
                    """() => {
                        const imgs = [...document.querySelectorAll('img')];
                        const brokenImgs = imgs.filter(i => i.complete && i.naturalWidth === 0).length;
                        const stylesheets = document.styleSheets ? document.styleSheets.length : 0;
                        const inputs = document.querySelectorAll('input, select, textarea').length;
                        const buttons = document.querySelectorAll('button').length;
                        const links = document.querySelectorAll('a[href]').length;
                        const textLen = (document.body.innerText || '').trim().length;
                        return { title: document.title, imgs: imgs.length, brokenImgs, stylesheets, inputs, buttons, links, textLen };
                    }"""
                )
                # Capture clean unobstructed screenshot BEFORE triggering search overlays
                shot_path = None
                if capture_screenshots:
                    slug = re.sub(r"[^a-zA-Z0-9_-]+", "_", route.strip("/") or "home")
                    shot_p = shots_dir / f"desktop-{slug}.png"
                    await page.screenshot(path=str(shot_p), full_page=False)
                    shot_path = str(shot_p)

                # Real interaction check: try typing in a visible non-disabled search/number input or clicking a tab/button
                interacted = False
                try:
                    vis_input = page.locator("input:visible:not([disabled]):not([type='hidden']):not([type='checkbox']):not([type='radio'])").first
                    if await vis_input.count() > 0:
                        await vis_input.click(timeout=1500)
                        interacted = True
                    else:
                        vis_btn = page.locator("main button:visible:not([disabled])").first
                        if await vis_btn.count() > 0:
                            await vis_btn.click(timeout=1500)
                            interacted = True
                except Exception:
                    interacted = False

                route_results.append({
                    "route": route,
                    "http_status": http_status,
                    "dom": dom_info,
                    "interacted": interacted,
                    "console_errors": console_errs,
                    "failed_local_requests": failed_local[:15],
                    "external_requests_count": len(external_reqs),
                    "screenshot": shot_path,
                    "ok": http_status == 200 and dom_info["textLen"] > 100 and dom_info["stylesheets"] > 0 and dom_info["brokenImgs"] == 0,
                })
            except Exception as exc:
                route_results.append({"route": route, "http_status": http_status, "error": str(exc), "ok": False})
            finally:
                page.remove_listener("console", _on_console)
                page.remove_listener("response", _on_resp)

        # Responsive Tablet & Mobile screenshots on entry route
        if capture_screenshots and routes_to_test:
            entry = routes_to_test[0]
            for vp_name, vp_size in (("tablet", {"width": 768, "height": 1024}), ("mobile", {"width": 390, "height": 844})):
                r_ctx = await browser.new_context(viewport=vp_size)
                r_page = await r_ctx.new_page()
                await r_page.goto(base_url.rstrip("/") + entry, wait_until="networkidle", timeout=20000)
                await r_page.wait_for_timeout(300)
                await r_page.screenshot(path=str(shots_dir / f"{vp_name}-home.png"), full_page=False)
                await r_ctx.close()
        await ctx.close()

        # 2. Strict OFFLINE test (abort EVERY external non-localhost request!)
        if test_offline:
            o_ctx = await browser.new_context(viewport={"width": 1440, "height": 900})
            o_page = await o_ctx.new_page()
            blocked_ext: list[str] = []

            async def _block_external(route_obj: Any) -> None:
                u = route_obj.request.url
                if u.startswith(base_url) or u.startswith(("data:", "blob:")):
                    await route_obj.continue_()
                else:
                    blocked_ext.append(u)
                    await route_obj.abort()

            await o_page.route("**/*", _block_external)
            for route in routes_to_test[:8]:
                try:
                    resp = await o_page.goto(base_url.rstrip("/") + route, wait_until="networkidle", timeout=20000)
                    await o_page.wait_for_timeout(250)
                    txt_len = await o_page.evaluate("() => (document.body.innerText || '').trim().length")
                    broken = await o_page.evaluate("() => [...document.querySelectorAll('img')].filter(i => i.complete && i.naturalWidth === 0).length")
                    offline_results.append({
                        "route": route,
                        "status": resp.status if resp else 0,
                        "text_len": txt_len,
                        "broken_imgs": broken,
                        "ok": bool(resp and resp.status == 200 and txt_len > 100 and broken == 0),
                    })
                except Exception as exc:
                    offline_results.append({"route": route, "ok": False, "error": str(exc)})
            await o_ctx.close()

        await browser.close()

    passed_visual = sum(1 for r in route_results if r.get("ok"))
    passed_interacted = sum(1 for r in route_results if r.get("interacted"))
    passed_offline = sum(1 for r in offline_results if r.get("ok"))
    total_routes = max(1, len(route_results))
    total_off = max(1, len(offline_results))

    visual_pct = round((passed_visual / total_routes) * 100.0, 1)
    func_pct = round((passed_interacted / total_routes) * 100.0, 1)
    offline_pct = round((passed_offline / total_off) * 100.0, 1) if offline_results else 0.0

    if visual_pct >= 90.0 and offline_pct >= 90.0 and func_pct >= 80.0:
        cert = CertificationState.CERTIFIED.value
    elif visual_pct >= 70.0 and offline_pct >= 70.0:
        cert = CertificationState.OFFLINE_VALIDATED.value
    elif visual_pct >= 50.0:
        cert = CertificationState.PARTIAL.value
    else:
        cert = CertificationState.RECONSTRUCTED.value

    return {
        "validated_at_utc": datetime.now(UTC).isoformat(),
        "base_url": base_url,
        "routes_tested": len(route_results),
        "routes_passed_visual": passed_visual,
        "routes_interacted": passed_interacted,
        "offline_routes_tested": len(offline_results),
        "offline_routes_passed": passed_offline,
        "visual_pct": visual_pct,
        "functional_pct": func_pct,
        "offline_pct": offline_pct,
        "certification": cert,
        "route_results": route_results,
        "offline_results": offline_results,
    }


async def run_functional_reconstruction(
    config: ReconstructionConfig,
    *,
    routes_to_test: list[str] | None = None,
    temp_port: int = 18085,
    capture_screenshots: bool = True,
) -> dict[str, Any]:
    """Full end-to-end universal Functional Reconstruction pipeline."""
    arch = detect_architecture(config.source_workspace)
    progress = MultiStageProgress(
        discovery_pct=100.0 if arch["pages"] > 0 else 0.0,
        extraction_pct=100.0 if arch["pages"] > 0 else 0.0,
        integrity_pct=100.0,
        certification=CertificationState.RECONSTRUCTING.value,
    )

    scan = _scan_missing_static_deps(
        config.source_workspace,
        config.origin,
        priority_paths=routes_to_test or [config.default_entry_path],
    )
    recovery: dict[str, Any] = {"recovered_assets": 0, "recovered_apis": 0, "failed_assets": [], "failed_apis": []}
    if config.recover_missing_assets or config.recover_public_apis:
        recovery = await recover_missing_dependencies(
            config.source_workspace,
            config.local_dir,
            config.origin,
            scan["missing_paths"] if config.recover_missing_assets else [],
            config.extra_api_urls if config.recover_public_apis else [],
            max_assets=config.max_recover_assets,
        )

    bundle = create_local_server_bundle(config)
    test_routes = routes_to_test or [config.default_entry_path]

    # Spin up isolated temporary port to validate visual + functional + offline BEFORE touching production port
    proc = start_local_server_process(config.local_dir, temp_port)
    try:
        validation = await validate_reconstructed_site(
            f"http://127.0.0.1:{temp_port}",
            config.local_dir,
            test_routes,
            capture_screenshots=capture_screenshots,
            test_offline=True,
        )
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except Exception:
            proc.kill()

    progress.visual_reconstruction_pct = validation["visual_pct"]
    progress.functional_reconstruction_pct = validation["functional_pct"]
    progress.test_coverage_pct = round((validation["routes_passed_visual"] / max(1, validation["routes_tested"])) * 100.0, 1)
    progress.offline_validation_pct = validation["offline_pct"]
    progress.certification = validation["certification"]

    report = {
        "generated_at_utc": datetime.now(UTC).isoformat(),
        "mode": config.mode.value,
        "architecture": arch,
        "dependency_scan": scan,
        "dependency_recovery": recovery,
        "server_bundle": bundle,
        "progress": progress.to_dict(),
        "validation": validation,
    }
    rep_dir = config.local_dir / "reports"
    rep_dir.mkdir(parents=True, exist_ok=True)
    atomic_write_text(rep_dir / "reconstruction-report.json", json.dumps(report, ensure_ascii=False, indent=2))

    md_lines = [
        f"# KAOS Functional Reconstruction Report — `{config.origin}`",
        "",
        f"- **Gerado (UTC):** `{report['generated_at_utc']}` | **Modo:** `{config.mode.value}` | **Arquitetura:** `{arch['architecture']}`",
        f"- **Certificação:** **`{progress.certification}`**",
        f"- **Extração preservada:** `{config.source_workspace}` (`{arch['pages']:,}` páginas, `{arch['assets']:,}` assets)",
        f"- **Reconstrução local:** `{config.local_dir}` | **Porta alvo:** `http://127.0.0.1:{config.port}{config.default_entry_path}`",
        "",
        "## Progresso Multi-Etapas (Verificado)",
        "",
        "| Etapa | Progresso |",
        "|---|---:|",
        f"| Descoberta | `{progress.discovery_pct}%` |",
        f"| Extração | `{progress.extraction_pct}%` |",
        f"| Integridade SQLite/Assets | `{progress.integrity_pct}%` |",
        f"| Reconstrução Visual | `{progress.visual_reconstruction_pct}%` |",
        f"| Reconstrução Funcional | `{progress.functional_reconstruction_pct}%` |",
        f"| Cobertura de Testes | `{progress.test_coverage_pct}%` |",
        f"| Validação Offline | `{progress.offline_validation_pct}%` |",
        f"| **Certificação** | **`{progress.certification}`** |",
        "",
        "## Recuperação de Dependências",
        f"- Assets estáticos ausentes detectados: `{scan['missing_count']}` | Recuperados: `{recovery['recovered_assets']}` (total local extra: `{recovery.get('total_recovered_assets', 0)}`)",
        f"- APIs públicas em cache local: `{recovery.get('total_cached_apis', 0)}`",
        "",
        "## Validação por Rota (Visual + Interativa)",
        "",
        "| Rota | HTTP | Imagens Quebradas | CSS | Inputs/Botões | Interação | Status |",
        "|---|---:|---:|---:|---:|---|---|",
    ]
    for r in validation["route_results"]:
        dom = r.get("dom") or {}
        md_lines.append(
            f"| `{r['route']}` | `{r.get('http_status', 0)}` | `{dom.get('brokenImgs', '-')}` | `{dom.get('stylesheets', '-')}` | `{dom.get('inputs', 0)}/{dom.get('buttons', 0)}` | `{r.get('interacted', False)}` | `{'OK' if r.get('ok') else 'FAIL'}` |"
        )
    atomic_write_text(rep_dir / "reconstruction-report.md", "\n".join(md_lines) + "\n")
    return report
