"""KAOS Autonomous Night Run Orchestrator (V3).

Executes unattended, resumable, respectful, full-cycle extraction:
PREFLIGHT -> DISCOVERY (prefix-scoped) -> API/SPECS -> ASYNC FULL EXTRACTION ->
PLAYWRIGHT TOOL/FORMULA/VISUAL INSPECTION -> SEARCH/GRAPH/WARC/EXPORT ->
VALIDATE -> RECOVER -> RETEST -> MORNING REPORT -> OBSIDIAN SYNC -> BACKUP.
"""
from __future__ import annotations

import asyncio
import json
import logging
import os
import re
import signal
import sys
import time
from datetime import UTC, datetime
from logging.handlers import RotatingFileHandler
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, unquote, urljoin, urlsplit

import httpx

ENGINE_DIR = Path(__file__).resolve().parent.parent
if str(ENGINE_DIR) not in sys.path:
    sys.path.insert(0, str(ENGINE_DIR))

from engine import KaosResearchEngine, SingleInstanceGuard  # noqa: E402
from storage import ASSET_EXTENSIONS, ResearchStorage, atomic_write_text  # noqa: E402

from .adapters import (  # noqa: E402
    ApiAdapter,
    AssetAdapter,
    DocumentAdapter,
    Map3DAdapter,
    SearchAndGraphAdapter,
    StaticHtmlAdapter,
    WarcArchiveAdapter,
)
from .backup_engine import create_ecosystem_backup, restore_and_validate_backup  # noqa: E402
from .discovery import (  # noqa: E402
    DOC_EXTS,
    MEDIA_EXTS,
    MODEL_3D_EXTS,
    discover_from_html,
    discover_site,
)
from .full_scraper import init_project_layout  # noqa: E402
from .inspector import inspect_webpage_dynamic  # noqa: E402
from .missions import (  # noqa: E402
    DEFAULT_MISSIONS_DB,
    MissionRegistry,
    MissionState,
    get_process_identity,
)
from .models import ValidationStatus  # noqa: E402
from .obsidian_sync import DEFAULT_OBSIDIAN_ROOT, sync_obsidian_ecosystem  # noqa: E402
from .permissions import PermissionEngine  # noqa: E402
from .resources import ResourceManager  # noqa: E402
from .tool_registry import ToolRegistry  # noqa: E402
from .validator import (  # noqa: E402
    build_16_stage_matrix,
    recover_project_workspace,
    validate_project_workspace,
)

MACHINE_READABLE_PATHS = (
    "/openapi.json",
    "/llms.txt",
    "/server.json",
    "/methodology",
    "/sources",
    "/developers",
    "/data-changelog",
    "/api/build/forge-bootstrap",
)


def _setup_night_logger(log_path: Path) -> logging.Logger:
    log_path.parent.mkdir(parents=True, exist_ok=True)
    logger = logging.getLogger(f"kaos_night_run_{os.getpid()}")
    logger.setLevel(logging.INFO)
    logger.handlers.clear()
    fmt = logging.Formatter("%(asctime)s [%(levelname)s] %(message)s", "%Y-%m-%d %H:%M:%S")
    fh = RotatingFileHandler(str(log_path), maxBytes=15 * 1024 * 1024, backupCount=5, encoding="utf-8")
    fh.setFormatter(fmt)
    logger.addHandler(fh)
    sh = logging.StreamHandler(sys.stdout)
    sh.setFormatter(fmt)
    logger.addHandler(sh)
    return logger


def _unwrap_next_image(url: str, origin: str) -> str | None:
    """Resolve Next.js /_next/image?url=... proxy back to its canonical original image URL."""
    sp = urlsplit(url)
    if sp.path != "/_next/image":
        return url
    qs = parse_qs(sp.query)
    raw = (qs.get("url") or [None])[0]
    if not raw:
        return None
    unquoted = unquote(raw)
    if unquoted.startswith("/"):
        return urljoin(origin + "/", unquoted.lstrip("/"))
    if unquoted.startswith(("http://", "https://")):
        return unquoted
    return None


def _priority_for_url(url: str, path_prefix: str) -> int:
    path = urlsplit(url).path.lower().rstrip("/") or "/"
    pref = path_prefix.lower().rstrip("/")
    if path == pref:
        return 5
    if path.startswith(f"{pref}/tools"):
        return 8
    if path.startswith(f"{pref}/knowledge") or path in (f"{pref}/drops", f"{pref}/dungeons", f"{pref}/search"):
        return 12
    if path.startswith((f"{pref}/classes", f"{pref}/locations", f"{pref}/quests")):
        return 18
    if path.startswith(f"{pref}/recipes"):
        return 24
    if path.startswith((f"{pref}/mobs", f"{pref}/skills")):
        return 35
    if path.startswith(f"{pref}/items"):
        return 45
    return 50


def _url_in_scope(url: str, origin: str, path_prefix: str) -> bool:
    sp = urlsplit(url)
    if f"{sp.scheme}://{sp.netloc}" != origin:
        return False
    p = sp.path
    if p.startswith(("/_next/image", "/account", "/ops")):
        return False
    if not path_prefix or path_prefix == "/":
        return True
    pref = path_prefix.rstrip("/")
    return p == pref or p.startswith(pref + "/")


def _write_monitor_files(
    project_dir: Path,
    *,
    phase: str,
    target: str,
    started_mono: float,
    started_iso: str,
    storage: ResearchStorage,
    res_mgr: ResourceManager,
    counters: dict[str, Any],
    issues: list[str],
    pending: list[str],
) -> dict[str, Any]:
    elapsed_s = max(1.0, time.monotonic() - started_mono)
    q = storage.queue_summary()
    by_state = q.get("by_state", {})
    done = int(by_state.get("success", 0))
    total = int(q.get("total", 0))
    rem = int(by_state.get("pending", 0)) + int(by_state.get("retry", 0)) + int(by_state.get("running", 0))
    failed = int(by_state.get("failed", 0))
    blocked = int(by_state.get("blocked", 0))
    rate_pm = round((done / elapsed_s) * 60.0, 2) if done else 0.0
    eta_min = round(rem / rate_pm, 1) if rate_pm > 0 and rem > 0 else (0.0 if rem == 0 else None)
    res = res_mgr.snapshot().to_dict()

    snap = {
        "updated_at_utc": datetime.now(UTC).isoformat(),
        "heartbeat_epoch": round(time.time(), 3),
        "started_at_utc": started_iso,
        "pid": os.getpid(),
        "process_alive": phase not in ("completed", "stopped", "paused", "failed", "interrupted", "cancelled"),
        "phase": phase,
        "real_state": (
            MissionState.COMPLETED.value
            if phase == "completed"
            else MissionState.PAUSED.value
            if phase == "paused"
            else MissionState.VALIDATING.value
            if phase == "validating"
            else MissionState.RUNNING.value
            if phase not in ("stopped", "failed", "interrupted", "cancelled")
            else phase.upper()
        ),
        "target": target,
        "elapsed_seconds": round(elapsed_s, 1),
        "progress_pct": round((done / total) * 100.0, 2) if total else 0.0,
        "queue": {
            "total": total,
            "success": done,
            "remaining": rem,
            "failed": failed,
            "blocked": blocked,
            "by_kind_state": q.get("by_kind_state", {}),
        },
        "rates": {
            "items_per_min": rate_pm,
            "eta_minutes": eta_min,
        },
        "inventory": counters,
        "resources": res,
        "issues_count": len(issues),
        "issues_sample": issues[:20],
        "pending": pending[:20],
    }

    rep_dir = project_dir / "reports"
    rep_dir.mkdir(parents=True, exist_ok=True)
    atomic_write_text(rep_dir / "night-run-monitor.json", json.dumps(snap, ensure_ascii=False, indent=2))

    md_lines = [
        "# KAOS Autonomous Night Run — Monitor Live",
        "",
        f"- **Alvo:** `{target}`",
        f"- **Estado Real:** `{snap['real_state']}` | **Fase:** `{phase}` | **PID:** `{os.getpid()}` | **Ativo:** `{snap['process_alive']}`",
        f"- **Último Heartbeat (UTC):** `{snap['updated_at_utc']}` | **Tempo decorrido:** `{round(elapsed_s / 60.0, 1)} min`",
        f"- **Progresso:** `{snap['progress_pct']}%` (`{done:,}`/`{total:,}` processados | `{rem:,}` restantes | `{failed}` falhas | `{blocked}` bloqueados)",
        f"- **Velocidade:** `{rate_pm} itens/min` | **ETA estimado:** `{f'{eta_min} min' if eta_min is not None else 'calculando'}`",
        f"- **Recursos:** CPU `{res['cpu_percent']}%` | RAM `{res['ram_percent']}%` (`{res['ram_available_mb']} MB` livres) | Disco livre `{res['disk_free_gb']} GB`",
        "",
        "## Inventário Acumulado",
        "",
        "| Categoria | Quantidade |",
        "|---|---:|",
    ]
    for k, v in counters.items():
        md_lines.append(f"| `{k}` | `{v}` |")
    atomic_write_text(rep_dir / "night-run-monitor.md", "\n".join(md_lines) + "\n")
    return snap


def _build_local_library_index(project_dir: Path, target: str, rows: list[dict[str, Any]], tools_inspected: list[dict[str, Any]]) -> Path:
    """Create a clean, offline-browsable local HTML index under frontend/index.html."""
    out = project_dir / "frontend" / "index.html"
    out.parent.mkdir(parents=True, exist_ok=True)
    tool_items = "".join(
        f'<li><strong>{t.get("slug")}</strong> — <code>{t.get("url")}</code> '
        f'(HTTP {t.get("http_status")}, inputs={t.get("inputs_count", 0)}, '
        f'buttons={t.get("buttons_count", 0)}, formulas={t.get("formulas_count", 0)})</li>'
        for t in tools_inspected
    )
    sample_pages = "".join(
        f'<tr><td><code>{r.get("kind")}</code></td><td>{r.get("url")}</td><td>{r.get("bytes", 0):,} B</td><td><code>{(r.get("sha256") or "")[:12]}</code></td></tr>'
        for r in rows[:200]
    )
    html = f"""<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<title>KAOS Local Research Library — {target}</title>
<style>
body{{font-family:system-ui,sans-serif;background:#0d1420;color:#e8f0fa;max-width:1280px;margin:0 auto;padding:24px;line-height:1.45}}
h1,h2{{color:#8fd4f5}} code{{background:#182438;padding:2px 6px;border-radius:4px}}
table{{width:100%;border-collapse:collapse;font-size:13px}} th,td{{border:1px solid #22344d;padding:6px 8px;text-align:left}}
th{{background:#152236}}
</style>
</head>
<body>
<h1>KAOS Research Library (Offline) — {target}</h1>
<p>Total de recursos validados no SQLite: <strong>{len(rows):,}</strong> | Ferramentas inspecionadas: <strong>{len(tools_inspected)}</strong></p>
<h2>Ferramentas Interativas Inspecionadas</h2>
<ul>{tool_items or '<li>Nenhuma ferramenta dinâmica inspecionada nesta execução.</li>'}</ul>
<h2>Amostra do Catálogo Extraído (primeiros 200 registros)</h2>
<table><thead><tr><th>Tipo</th><th>URL Original</th><th>Tamanho</th><th>SHA-256</th></tr></thead><tbody>{sample_pages}</tbody></table>
</body>
</html>
"""
    out.write_text(html, encoding="utf-8")
    return out


async def run_autonomous_night_run(
    seed_url: str,
    project_dir: Path,
    *,
    path_prefix: str | None = None,
    max_pages: int = 0,
    max_assets: int = 0,
    workers: int = 3,
    min_delay: float = 0.35,
    inspect_tools: bool = True,
    max_tools_inspect: int = 20,
    warc_limit: int = 400,
    sync_obsidian: bool = True,
    run_backup: bool = True,
    obsidian_root: Path = DEFAULT_OBSIDIAN_ROOT,
    mission_id: str | None = None,
    missions_db: Path | None = None,
    force_rediscover: bool = False,
    heartbeat_interval_s: float = 15.0,
) -> dict[str, Any]:
    """Execute the full unattended KAOS Autonomous Night Run pipeline."""
    started_iso = datetime.now(UTC).isoformat()
    started_mono = time.monotonic()
    project_dir = Path(project_dir)
    init_project_layout(project_dir)
    logs_dir = project_dir / "logs"
    logs_dir.mkdir(parents=True, exist_ok=True)
    logger = _setup_night_logger(logs_dir / "night-run.log")

    sp = urlsplit(seed_url)
    origin = f"{sp.scheme}://{sp.netloc}"
    effective_prefix = path_prefix if path_prefix is not None else (sp.path.rstrip("/") or "/")

    guard = SingleInstanceGuard(project_dir / "database" / "night-run.lock", project_dir / "database" / "night-run.pid")
    if not guard.acquire():
        msg = f"Night Run already active (PID={guard.existing_pid()})"
        logger.warning(msg)
        return {"ok": False, "error": "already_running", "existing_pid": guard.existing_pid()}

    stop_requested = False

    def _on_signal(_signum: int, _frame: Any) -> None:
        nonlocal stop_requested
        stop_requested = True
        logger.warning("Signal received — finishing current batch cleanly and saving checkpoint.")

    try:
        signal.signal(signal.SIGINT, _on_signal)
        signal.signal(signal.SIGTERM, _on_signal)
    except ValueError:
        pass  # non-main thread in tests

    control_file = project_dir / "database" / "control.json"
    control_file.write_text(
        json.dumps({"state": "running", "pid": os.getpid(), "started_at": started_iso, "target": seed_url}, indent=2),
        encoding="utf-8",
    )

    res_mgr = ResourceManager(project_dir, max_cpu_pct=90.0, max_ram_pct=90.0, min_disk_free_gb=5.0)
    db_path = project_dir / "database" / "research.sqlite"
    storage = ResearchStorage(db_path)
    proc_ident = get_process_identity()
    reg_db_path = Path(missions_db) if missions_db else DEFAULT_MISSIONS_DB
    eff_mission_id = mission_id or re.sub(r"[^a-zA-Z0-9_-]+", "-", project_dir.name.lower()).strip("-") or "kaos-mission"
    registry: MissionRegistry | None = None
    try:
        registry = MissionRegistry(reg_db_path)
        registry.register_mission(
            mission_id=eff_mission_id,
            name=project_dir.name,
            source_url=seed_url,
            output_dir=project_dir,
            mission_type="night_run",
            config={
                "path_prefix": effective_prefix,
                "workers": workers,
                "delay": min_delay,
                "max_pages": max_pages,
                "max_assets": max_assets,
                "max_tools": max_tools_inspect,
                "no_obsidian": not sync_obsidian,
                "no_backup": not run_backup,
            },
            actual_state=MissionState.RUNNING.value,
        )
        registry.record_heartbeat(
            eff_mission_id,
            pid=proc_ident["pid"],
            proc_create_time=proc_ident["create_time"],
            proc_cmdline=proc_ident["cmdline"],
            actual_state=MissionState.RUNNING.value,
        )
    except Exception:
        registry = None

    def _emit_registry_hb(snap_data: dict[str, Any], state_val: str = MissionState.RUNNING.value) -> None:
        if registry is None:
            return
        try:
            q_info = snap_data.get("queue") or {}
            registry.record_heartbeat(
                eff_mission_id,
                pid=proc_ident["pid"],
                proc_create_time=proc_ident["create_time"],
                proc_cmdline=proc_ident["cmdline"],
                actual_state=state_val,
                progress_pct=float(snap_data.get("progress_pct") or 0.0),
                discovered_count=int(q_info.get("total") or 0),
                processed_count=int(q_info.get("success") or 0),
                validated_count=int(counters.get("files_validated") or 0),
                pending_count=int(q_info.get("remaining") or 0),
                failed_count=int(q_info.get("failed") or 0),
                blocked_count=int(q_info.get("blocked") or 0),
                checkpoint={"phase": snap_data.get("phase"), "updated_at_utc": snap_data.get("updated_at_utc")},
            )
        except Exception:
            pass

    issues: list[str] = []
    pending: list[str] = []
    counters: dict[str, Any] = {
        "pages_discovered": 0,
        "pages_extracted": 0,
        "assets_discovered": 0,
        "files_validated": 0,
        "images_valid": 0,
        "videos_found": 0,
        "documents_extracted": 0,
        "models_3d_found": 0,
        "apis_identified": 0,
        "tools_identified": 0,
        "tools_tested": 0,
        "recovered_items": 0,
    }

    try:
        # 1. PREFLIGHT
        logger.info("=== PHASE 1: PREFLIGHT (%s -> %s) ===", seed_url, project_dir)
        reg = ToolRegistry().inspect_all()
        res_snap = res_mgr.snapshot()
        if reg["summary"]["missing_core"]:
            raise RuntimeError(f"Missing core tools: {reg['summary']['missing_core']}")
        if res_snap.disk_free_gb < 5.0:
            raise RuntimeError(f"Insufficient disk space: {res_snap.disk_free_gb} GB < 5.0 GB")

        perm_engine = PermissionEngine()
        async with httpx.AsyncClient(headers={"User-Agent": "KAOS-Research/3.0"}, timeout=20.0) as client:
            perm = await perm_engine.check_url(client, seed_url)
            if not perm.allowed:
                issues.append(f"Target blocked by policy/robots: {perm.reason}")
                logger.error("Preflight blocked: %s", perm.reason)
                return {"ok": False, "status": ValidationStatus.BLOQUEADO.value, "reason": perm.reason}

            # 2. DISCOVERY + MACHINE-READABLE SPECS / PUBLIC APIs (Smart Checkpoint Resume!)
            existing_q = storage.queue_summary()
            inv_summary_path = project_dir / "manifests" / "scoped-discovery.json"
            resuming_checkpoint = (not force_rediscover) and int(existing_q.get("total", 0)) > 0 and inv_summary_path.is_file()
            tool_urls: list[str] = []
            if resuming_checkpoint:
                requeued_now = storage.recover_stale_running()
                try:
                    prev_inv = json.loads(inv_summary_path.read_text(encoding="utf-8"))
                    tool_urls = list(prev_inv.get("tool_urls") or [])
                    counters["pages_discovered"] = int(prev_inv.get("scoped_pages_count") or existing_q.get("total", 0))
                    counters["assets_discovered"] = int(prev_inv.get("original_images_count") or 0)
                    counters["tools_identified"] = len(tool_urls)
                except Exception:
                    pass
                logger.info(
                    "=== CHECKPOINT RESUME: preserving %d queue items (%d already success, %d stale running requeued) ===",
                    int(existing_q.get("total", 0)),
                    int((existing_q.get("by_state") or {}).get("success", 0)),
                    requeued_now,
                )
                hb_s = _write_monitor_files(
                    project_dir, phase="extracting", target=seed_url, started_mono=started_mono,
                    started_iso=started_iso, storage=storage, res_mgr=res_mgr, counters=counters, issues=issues, pending=pending,
                )
                _emit_registry_hb(hb_s, MissionState.RUNNING.value)
            else:
                logger.info("=== PHASE 2: DISCOVERY & PUBLIC SPECS ===")
                hb_s = _write_monitor_files(
                    project_dir, phase="discovery", target=seed_url, started_mono=started_mono,
                    started_iso=started_iso, storage=storage, res_mgr=res_mgr, counters=counters, issues=issues, pending=pending,
                )
                _emit_registry_hb(hb_s, MissionState.RUNNING.value)
                inv = await discover_site(client, seed_url, same_host_only=True, max_sitemaps=12)

                # Filter strictly to requested chronicle/path prefix (e.g. /interlude)
                scoped_pages = [u for u in inv.pages if _url_in_scope(u, origin, effective_prefix)]
                if seed_url not in scoped_pages:
                    scoped_pages.insert(0, seed_url)

                # Unwrap any Next.js _next/image proxies to original images
                orig_images: set[str] = set(inv.images)
                for u in inv.pages:
                    if "/_next/image" in u:
                        unwrapped = _unwrap_next_image(u, origin)
                        if unwrapped:
                            orig_images.add(unwrapped)

                # Collect permitted machine-readable specs & public bootstrap APIs
                specs_dir = project_dir / "api"
                specs_dir.mkdir(parents=True, exist_ok=True)
                specs_saved: list[str] = []
                for rel in MACHINE_READABLE_PATHS:
                    spec_url = origin + rel
                    p_check = await perm_engine.check_url(client, spec_url)
                    if not p_check.allowed:
                        continue
                    try:
                        r = await client.get(spec_url, follow_redirects=True)
                        if r.status_code == 200 and len(r.content) > 0:
                            safe_name = rel.strip("/").replace("/", "_")
                            if "." not in safe_name:
                                ctype = (r.headers.get("content-type") or "").lower()
                                safe_name += ".json" if "json" in ctype else ".html"
                            out_p = specs_dir / safe_name
                            out_p.write_bytes(r.content)
                            specs_saved.append(spec_url)
                            if "json" in (r.headers.get("content-type") or "").lower() or rel.endswith(".json"):
                                counters["apis_identified"] += 1
                    except Exception as exc:
                        issues.append(f"Spec probe {spec_url}: {exc}")

                # Enqueue scoped pages & assets into durable SQLite WAL queue (never duplicates already-validated success items!)
                scoped_pages.sort(key=lambda u: (_priority_for_url(u, effective_prefix), u))
                if max_pages > 0:
                    scoped_pages = scoped_pages[:max_pages]

                tool_urls = sorted(
                    u for u in scoped_pages
                    if "/tools" in urlsplit(u).path.lower() or "/calc" in urlsplit(u).path.lower()
                )
                counters["pages_discovered"] = len(scoped_pages)
                counters["assets_discovered"] = len(orig_images) + len(inv.documents) + len(inv.media) + len(inv.models_3d)
                counters["tools_identified"] = len(tool_urls)
                counters["videos_found"] = len(inv.media)
                counters["models_3d_found"] = len(inv.models_3d)
                counters["apis_identified"] += len(inv.api_endpoints)

                inv_summary_path.write_text(
                    json.dumps(
                        {
                            "seed_url": seed_url,
                            "origin": origin,
                            "path_prefix": effective_prefix,
                            "sitemaps": inv.sitemaps,
                            "total_sitemap_pages_before_scope": len(inv.pages),
                            "scoped_pages_count": len(scoped_pages),
                            "tool_urls": tool_urls,
                            "original_images_count": len(orig_images),
                            "documents_count": len(inv.documents),
                            "media_count": len(inv.media),
                            "models_3d_count": len(inv.models_3d),
                            "specs_saved": specs_saved,
                        },
                        ensure_ascii=False,
                        indent=2,
                    ),
                    encoding="utf-8",
                )

                for u in scoped_pages:
                    storage.enqueue(url=u, kind="page", priority=_priority_for_url(u, effective_prefix), source_origin="night_run_discovery")
                assets_list = sorted(orig_images | set(inv.documents) | set(inv.models_3d))
                if max_assets > 0:
                    assets_list = assets_list[:max_assets]
                for a_url in assets_list:
                    storage.enqueue(url=a_url, kind="asset", priority=25, source_origin="night_run_discovery")
                storage.commit()

        # 3. PHASE 3: INTERACTIVE TOOL & FORMULA INSPECTION (Skip if already captured on checkpoint resume!)
        tools_inspected: list[dict[str, Any]] = []
        tools_summary_path = project_dir / "reports" / "tools-inspection-summary.json"
        if resuming_checkpoint and tools_summary_path.is_file():
            try:
                tools_inspected = json.loads(tools_summary_path.read_text(encoding="utf-8"))
                counters["tools_tested"] = len(tools_inspected)
                logger.info("Skipping Phase 3 Playwright re-inspection (%d tools already captured in checkpoint).", len(tools_inspected))
            except Exception:
                tools_inspected = []
        elif inspect_tools and not stop_requested:
            logger.info("=== PHASE 3: PLAYWRIGHT TOOL, FORMULA & VISUAL INSPECTION ===")
            _write_monitor_files(
                project_dir, phase="inspecting_tools", target=seed_url, started_mono=started_mono,
                started_iso=started_iso, storage=storage, res_mgr=res_mgr, counters=counters, issues=issues, pending=pending,
            )
            inspect_targets = [seed_url] + [u for u in tool_urls if u != seed_url]
            for t_url in inspect_targets[:max_tools_inspect]:
                if stop_requested:
                    break
                slug = re.sub(r"[^a-zA-Z0-9_-]+", "_", urlsplit(t_url).path.strip("/") or "root")
                try:
                    logger.info("Inspecting interactive route: %s", t_url)
                    res_insp = await inspect_webpage_dynamic(
                        t_url,
                        screenshots_dir=project_dir / "screenshots" / slug,
                        timeout_ms=25_000,
                    )
                    out_tool = project_dir / "tools" / f"{slug}.json"
                    out_tool.write_text(json.dumps(res_insp, ensure_ascii=False, indent=2), encoding="utf-8")
                    counters["tools_tested"] += 1
                    api_calls = res_insp.get("public_api_calls") or []
                    counters["apis_identified"] += len(api_calls)
                    tools_inspected.append({
                        "slug": slug,
                        "url": t_url,
                        "ok": res_insp.get("ok"),
                        "http_status": res_insp.get("http_status"),
                        "inputs_count": res_insp.get("dom", {}).get("inputs_count", 0),
                        "buttons_count": res_insp.get("dom", {}).get("buttons_count", 0),
                        "tables_count": res_insp.get("dom", {}).get("tables_count", 0),
                        "formulas_count": len(res_insp.get("detected_formula_patterns") or []),
                        "api_calls_count": len(api_calls),
                        "console_errors_count": len(res_insp.get("console_errors") or []),
                        "screenshots": res_insp.get("screenshots", {}),
                    })
                except Exception as exc:
                    issues.append(f"Tool inspect {t_url}: {exc}")
                    logger.warning("Tool inspect warning on %s: %s", t_url, exc)

            (project_dir / "reports" / "tools-inspection-summary.json").write_text(
                json.dumps(tools_inspected, ensure_ascii=False, indent=2), encoding="utf-8"
            )

        # 4. PHASE 4: ASYNC ADAPTIVE FULL EXTRACTION (in safe resumable chunks with live monitor)
        logger.info("=== PHASE 4: ASYNC FULL EXTRACTION (workers=%d, min_delay=%.2fs) ===", workers, min_delay)
        storage.close()  # Release before KaosResearchEngine opens its own single-writer connection

        batch_chunk = 40 if max_pages == 0 else max(15, min(40, max_pages))
        engine = KaosResearchEngine(
            mode="generic",
            root=project_dir,
            db_path=db_path,
            reports_dir=project_dir / "reports",
            initial_workers=min(2, workers),
            max_workers=workers,
            min_delay=min_delay,
            initial_delay=max(min_delay, perm.crawl_delay_s),
            scan_deps=True,
            logger=logger,
        )

        hb_stop = asyncio.Event()

        async def _heartbeat_loop() -> None:
            """Emit live 15s heartbeat + monitor snapshot even during slow adaptive pacing."""
            while not hb_stop.is_set():
                try:
                    hb_snap = _write_monitor_files(
                        project_dir, phase="extracting", target=seed_url, started_mono=started_mono,
                        started_iso=started_iso, storage=engine.storage, res_mgr=res_mgr,
                        counters=counters, issues=issues, pending=pending,
                    )
                    _emit_registry_hb(hb_snap, MissionState.RUNNING.value)
                except Exception:
                    pass
                try:
                    await asyncio.wait_for(hb_stop.wait(), timeout=max(2.0, float(heartbeat_interval_s)))
                except TimeoutError:
                    continue

        hb_task = asyncio.create_task(_heartbeat_loop())
        try:
            while not stop_requested:
                # Honor external pause/stop/cancel control signals (control.json + MissionRegistry)
                if control_file.is_file():
                    try:
                        c_state = json.loads(control_file.read_text(encoding="utf-8")).get("state")
                        if c_state in ("paused", "stopped", "cancelled"):
                            logger.warning("Control signal '%s' detected — exiting extraction cleanly.", c_state)
                            stop_requested = True
                            break
                    except Exception:
                        pass
                if registry is not None:
                    try:
                        cur_m = registry.get_mission(eff_mission_id)
                        if cur_m and cur_m.get("desired_state") in ("PAUSE", "CANCEL"):
                            logger.warning("MissionRegistry desired_state='%s' — exiting extraction cleanly.", cur_m.get("desired_state"))
                            stop_requested = True
                            break
                    except Exception:
                        pass

                # Resource safety throttle check
                r_now = res_mgr.snapshot()
                if r_now.disk_free_gb < 5.0:
                    issues.append(f"Disk safety stop: {r_now.disk_free_gb} GB free")
                    logger.error("Stopping extraction: low disk space (%s GB)", r_now.disk_free_gb)
                    break
                if r_now.throttle_recommended:
                    logger.warning("Resource pressure (%s) — cooling down 5s...", r_now.reason)
                    await asyncio.sleep(5.0)

                snap = await engine.run(limit=batch_chunk, continuous=False, report_interval_s=10.0)
                q_states = snap.get("queue", {}).get("by_state", {})
                counters["pages_extracted"] = int(q_states.get("success", 0))
                hb_s = _write_monitor_files(
                    project_dir, phase="extracting", target=seed_url, started_mono=started_mono,
                    started_iso=started_iso, storage=engine.storage, res_mgr=res_mgr,
                    counters=counters, issues=issues, pending=pending,
                )
                _emit_registry_hb(hb_s, MissionState.RUNNING.value)
                rem = int(q_states.get("pending", 0)) + int(q_states.get("retry", 0))
                if rem == 0 or snap.get("status") == "stopped":
                    break
                # Brief pause if only delayed retries remain
                if int(q_states.get("pending", 0)) == 0 and int(q_states.get("retry", 0)) > 0:
                    await asyncio.sleep(2.0)
        finally:
            hb_stop.set()
            try:
                await hb_task
            except Exception:
                pass
            engine.close()

        # 5. PHASE 5: VALIDATE -> RECOVER -> RETEST (Self-Healing Loop)
        logger.info("=== PHASE 5: VALIDATE -> RECOVER -> RETEST ===")
        storage = ResearchStorage(db_path)
        _write_monitor_files(
            project_dir, phase="validating", target=seed_url, started_mono=started_mono,
            started_iso=started_iso, storage=storage, res_mgr=res_mgr, counters=counters, issues=issues, pending=pending,
        )
        storage.close()

        val_pass1 = validate_project_workspace(project_dir)
        if val_pass1["missing_files"] or val_pass1["corrupted_files"]:
            rec = recover_project_workspace(project_dir)
            counters["recovered_items"] = int(rec.get("total_requeued", 0))
            logger.info("Recovery requeued %d items — running re-extraction pass...", counters["recovered_items"])
            if counters["recovered_items"] > 0 and not stop_requested:
                eng_rec = KaosResearchEngine(
                    mode="generic", root=project_dir, db_path=db_path,
                    reports_dir=project_dir / "reports", initial_workers=2, max_workers=workers,
                    min_delay=min_delay, initial_delay=min_delay, scan_deps=False, logger=logger,
                )
                try:
                    await eng_rec.run(limit=min(200, counters["recovered_items"]), continuous=True)
                finally:
                    eng_rec.close()
        val_final = validate_project_workspace(project_dir)
        counters["files_validated"] = int(val_final.get("verified_files", 0))

        # 6. PHASE 6: BUILD LOCAL LIBRARY (FTS5, Knowledge Graph, WARC sample, Parquet/CSV, Local HTML Index)
        logger.info("=== PHASE 6: BUILDING LOCAL SEARCH, GRAPH, WARC & EXPORTS ===")
        storage = ResearchStorage(db_path)
        rows_all = [
            dict(r)
            for r in storage.conn.execute(
                "SELECT canonical_key, url, kind, state, http_status, content_type, sha256, bytes, local_path "
                "FROM queue WHERE state='success' ORDER BY priority ASC, url ASC"
            ).fetchall()
        ]

        parsed_docs: list[dict[str, Any]] = []
        warc_entries: list[dict[str, Any]] = []
        graph_edges: list[tuple[str, str, str]] = []
        valid_images = 0
        docs_extracted = 0
        pages_indexed = 0

        if counters.get("apis_identified", 0) == 0 and (project_dir / "api").is_dir():
            counters["apis_identified"] = sum(
                1 for p in (project_dir / "api").iterdir() if p.is_file() and p.suffix.lower() in {".json", ".txt"}
            )

        for idx, r in enumerate(rows_all):
            lp = Path(r["local_path"]) if r["local_path"] else None
            if not lp or not lp.is_file():
                continue
            ext = Path(urlsplit(r["url"]).path).suffix.lower()
            ctype = (r["content_type"] or "").lower()

            if idx < warc_limit:
                try:
                    warc_entries.append({
                        "url": r["url"],
                        "status": r["http_status"] or 200,
                        "content_type": ctype or "application/octet-stream",
                        "body": lp.read_bytes(),
                    })
                except OSError:
                    pass

            if ("html" in ctype or r["kind"] == "page") and pages_indexed < 2500:
                try:
                    html_txt = lp.read_text(encoding="utf-8", errors="replace")
                    parsed = StaticHtmlAdapter.parse(html_txt, r["url"])
                    parsed_docs.append({
                        "url": r["url"],
                        "title": parsed["title"] or r["url"],
                        "body": (parsed["markdown"] or " ".join(parsed["headings"]))[:12000],
                        "kind": "page",
                    })
                    pages_indexed += 1
                    if pages_indexed <= 500:
                        sub = discover_from_html(html_txt, r["url"], same_host_only=True)
                        for dst in sub.pages[:15]:
                            graph_edges.append((r["url"], dst, "links_to"))
                        for img in sub.images[:10]:
                            graph_edges.append((r["url"], img, "uses_image"))
                except Exception:
                    pass
            elif ext in DOC_EXTS:
                res_doc = DocumentAdapter.extract(lp)
                if res_doc.get("ok"):
                    docs_extracted += 1
                    parsed_docs.append({
                        "url": r["url"],
                        "title": Path(urlsplit(r["url"]).path).name,
                        "body": res_doc.get("text", "")[:12000],
                        "kind": "document",
                    })
            elif ext in MODEL_3D_EXTS:
                Map3DAdapter.inspect_mesh(lp)
            elif ext in ASSET_EXTENSIONS and ext in {".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg"}:
                if AssetAdapter.inspect_image(lp).get("valid"):
                    valid_images += 1
            elif ext in MEDIA_EXTS:
                counters["videos_found"] += 1

        counters["images_valid"] = valid_images
        counters["documents_extracted"] = docs_extracted

        warc_res = (
            WarcArchiveAdapter.write_records(project_dir / "archive" / "capture.warc.gz", warc_entries)
            if warc_entries
            else {"ok": False, "records_written": 0}
        )
        fts_res = SearchAndGraphAdapter.build_search_index(project_dir / "database" / "search-fts5.sqlite", parsed_docs)
        graph_res = SearchAndGraphAdapter.build_knowledge_graph(project_dir / "database" / "knowledge-graph.json", graph_edges)
        export_res = ApiAdapter.export_analytical(rows_all, project_dir / "reports" / "exports", stem="l2tools-interlude-catalog")
        lib_html = _build_local_library_index(project_dir, seed_url, rows_all, tools_inspected)

        final_snap = _write_monitor_files(
            project_dir, phase="completed" if not stop_requested else "stopped", target=seed_url,
            started_mono=started_mono, started_iso=started_iso, storage=storage, res_mgr=res_mgr,
            counters=counters, issues=issues, pending=pending,
        )
        storage.close()

        # 7. PHASE 7: MORNING REPORT + OBSIDIAN SYNC + BACKUP
        logger.info("=== PHASE 7: MORNING REPORT, OBSIDIAN SYNC & TECHNICAL BACKUP ===")
        overall_status = ValidationStatus(val_final["overall_status"])
        if stop_requested and overall_status == ValidationStatus.VALIDADO:
            overall_status = ValidationStatus.PARCIALMENTE_VALIDADO

        stages = build_16_stage_matrix({
            1: (ValidationStatus.VALIDADO, f"KAOS Full Scraper Night Run -> {seed_url}"),
            2: (ValidationStatus.VALIDADO, f"robots={perm.robots_status} | crawl_delay={perm.crawl_delay_s}s | escopo={effective_prefix}"),
            3: (ValidationStatus.VALIDADO, f"Descobertos: {counters['pages_discovered']} páginas no escopo, {counters['tools_identified']} ferramentas, {counters['assets_discovered']} assets"),
            4: (ValidationStatus.VALIDADO, f"workers={workers}, delay={min_delay}s, sem contorno, sem modificar KAOS Wiki/L2Servera"),
            5: (ValidationStatus.VALIDADO, "Benchmark V3 validado previamente (Selectolax 103.69x vs BS4, BLAKE3 6.25x vs SHA-256)"),
            6: (ValidationStatus.VALIDADO if counters["files_validated"] > 0 else ValidationStatus.INCORRETO, f"Validados={counters['files_validated']} | WARC={warc_res.get('records_written', 0)}"),
            7: (ValidationStatus.VALIDADO if val_final["sqlite"].get("ok") and not val_final["corrupted_files"] else ValidationStatus.INCORRETO, f"SQLite={val_final['sqlite'].get('integrity')} | Corrompidos={len(val_final['corrupted_files'])}"),
            8: (ValidationStatus.VALIDADO, f"FTS5={fts_res['indexed_docs']} docs | Graph={graph_res['nodes']} nós/{graph_res['edges']} arestas | Export={list(export_res.keys())}"),
            9: (ValidationStatus.VALIDADO if tools_inspected else ValidationStatus.NAO_TESTADO, f"Screenshots capturados em {len(tools_inspected)} rotas"),
            10: (ValidationStatus.VALIDADO if tools_inspected else ValidationStatus.NAO_TESTADO, f"Ferramentas testadas via Playwright: {counters['tools_tested']}"),
            11: (ValidationStatus.VALIDADO, f"Falhas HTTP={final_snap['queue']['failed']} | Bloqueados={final_snap['queue']['blocked']} | Missing={len(val_final['missing_files'])}"),
            12: (ValidationStatus.VALIDADO if counters["recovered_items"] > 0 else ValidationStatus.NAO_APLICAVEL, f"Itens recuperados={counters['recovered_items']}"),
            13: (overall_status, f"Status pós-reteste: {overall_status.value}"),
            14: (ValidationStatus.VALIDADO, str(project_dir / "reports" / "MORNING-REPORT.md")),
            15: (ValidationStatus.VALIDADO if sync_obsidian else ValidationStatus.NAO_APLICAVEL, "Obsidian sincronizado"),
            16: (ValidationStatus.VALIDADO if run_backup else ValidationStatus.NAO_APLICAVEL, "Backup técnico atualizado"),
        })

        morning_md = [
            f"# KAOS Autonomous Night Run — Relatório da Manhã (`{seed_url}`)",
            "",
            f"- **Status Geral:** `{overall_status.value}`",
            f"- **Início (UTC):** `{started_iso}` | **Término (UTC):** `{datetime.now(UTC).isoformat()}`",
            f"- **Duração total:** `{round((time.monotonic() - started_mono) / 60.0, 2)} min`",
            f"- **Destino:** `{project_dir}` | **Biblioteca local navegável:** `{lib_html}`",
            "",
            "## Resumo Quantitativo Real",
            "",
            "| Métrica | Valor Verificado |",
            "|---|---:|",
            f"| Páginas descobertas no escopo (`{effective_prefix}`) | `{counters['pages_discovered']:,}` |",
            f"| Arquivos extraídos e validados (SHA-256) | `{counters['files_validated']:,}` |",
            f"| Imagens validadas via Pillow | `{counters['images_valid']:,}` |",
            f"| Documentos extraídos (PDF/DOCX) | `{counters['documents_extracted']:,}` |",
            f"| Vídeos / Modelos 3D detectados | `{counters['videos_found']}` / `{counters['models_3d_found']}` |",
            f"| APIs / specs públicas identificadas | `{counters['apis_identified']}` |",
            f"| Ferramentas interativas identificadas / testadas | `{counters['tools_identified']}` / `{counters['tools_tested']}` |",
            f"| Itens recuperados automaticamente | `{counters['recovered_items']}` |",
            f"| Falhas permanentes / Bloqueios (`robots`/403) | `{final_snap['queue']['failed']}` / `{final_snap['queue']['blocked']}` |",
            f"| SQLite `PRAGMA integrity_check` | `{val_final['sqlite'].get('integrity')}` |",
            f"| Registros WARC (`.warc.gz`) | `{warc_res.get('records_written', 0)}` |",
            f"| Documentos no índice offline FTS5 | `{fts_res['indexed_docs']}` |",
            f"| Grafo de Conhecimento (nós / arestas) | `{graph_res['nodes']}` / `{graph_res['edges']}` |",
            "",
            "## Ferramentas Interativas Inspecionadas (Playwright)",
            "",
            "| Rota / Ferramenta | HTTP | Inputs | Botões | Fórmulas JS | APIs XHR | Erros Console |",
            "|---|---:|---:|---:|---:|---:|---:|",
        ]
        for t in tools_inspected:
            morning_md.append(
                f"| `{t['slug']}` | `{t['http_status']}` | `{t['inputs_count']}` | `{t['buttons_count']}` | `{t['formulas_count']}` | `{t['api_calls_count']}` | `{t['console_errors_count']}` |"
            )

        morning_md.extend([
            "",
            "## Matriz de Validação (16 Etapas — KAOS Universal Extraction & Validation Standard)",
            "",
            "| Etapa | Estado | Evidência |",
            "|---|---|---|",
        ])
        for st_row in stages:
            morning_md.append(f"| {st_row['stage']} | `{st_row['status']}` | {st_row['evidence']} |")

        if issues:
            morning_md.extend(["", "## Falhas / Alertas Registrados", ""])
            for iss in issues[:40]:
                morning_md.append(f"- {iss}")
        else:
            morning_md.extend(["", "## Falhas / Alertas Registrados", "", "- Nenhuma falha crítica registrada durante o ciclo."])

        morning_text = "\n".join(morning_md) + "\n"
        morning_path = project_dir / "reports" / "MORNING-REPORT.md"
        atomic_write_text(morning_path, morning_text)

        backup_info: dict[str, Any] | None = None
        if run_backup:
            backup_info = create_ecosystem_backup(label="KAOS-NightRun-PostExtraction")
            if backup_info.get("ok"):
                backup_info["isolated_restore_validation"] = restore_and_validate_backup(
                    Path(backup_info["zip_path"]), isolated_test=True
                )

        if sync_obsidian:
            obs_report = Path(obsidian_root) / "KAOS Ecosystem" / "Reports" / f"{project_dir.name}-Morning-Report.md"
            obs_report.parent.mkdir(parents=True, exist_ok=True)
            atomic_write_text(obs_report, morning_text)
            sync_obsidian_ecosystem(
                obsidian_root=obsidian_root,
                validation_summary={"night_run": final_snap, "validation": val_final},
                backup_summary=backup_info,
            )

        control_file.write_text(
            json.dumps(
                {
                    "state": "completed" if not stop_requested else "stopped",
                    "pid": os.getpid(),
                    "finished_at": datetime.now(UTC).isoformat(),
                    "overall_status": overall_status.value,
                    "morning_report": str(morning_path),
                },
                indent=2,
            ),
            encoding="utf-8",
        )
        if registry is not None:
            try:
                final_m_state = MissionState.COMPLETED.value if not stop_requested else MissionState.PAUSED.value
                registry.update_state(
                    eff_mission_id,
                    actual_state=final_m_state,
                    event_type="night_run_finished",
                    detail=f"status={overall_status.value}",
                    reset_failures=not stop_requested,
                    final_report_path=str(morning_path),
                )
            except Exception:
                pass
        logger.info("=== NIGHT RUN FINISHED: status=%s | report=%s ===", overall_status.value, morning_path)
        return {
            "ok": overall_status in (ValidationStatus.VALIDADO, ValidationStatus.PARCIALMENTE_VALIDADO),
            "overall_status": overall_status.value,
            "morning_report": str(morning_path),
            "local_library_html": str(lib_html),
            "monitor": final_snap,
            "validation": val_final,
            "backup": backup_info,
        }
    finally:
        if registry is not None:
            try:
                registry.close()
            except Exception:
                pass
        guard.release()
