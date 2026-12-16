"""Unified CLI for KAOS Research Engine V3 — implements all 18 operational commands."""
from __future__ import annotations

import argparse
import asyncio
import json
import os
import sys
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import httpx

ENGINE_DIR = Path(__file__).resolve().parent.parent
if str(ENGINE_DIR) not in sys.path:
    sys.path.insert(0, str(ENGINE_DIR))

from engine import KaosResearchEngine  # noqa: E402
from storage import ResearchStorage  # noqa: E402

from . import __version__
from .adapters import (
    ApiAdapter,
    DiffComparatorAdapter,
    DocumentAdapter,
    Map3DAdapter,
    MediaAdapter,
)
from .asset3d_recovery import run_resumable_3d_recovery
from .backup_engine import (
    DEFAULT_BACKUP_DIR,
    DEFAULT_OBSIDIAN_ECOSYSTEM,
    DEFAULT_REPO_ROOT,
    create_ecosystem_backup,
    restore_and_validate_backup,
)
from .benchmark import run_all_benchmarks
from .discovery import discover_site
from .full_scraper import init_project_layout, run_full_scraper
from .inspector import inspect_webpage_dynamic
from .intent_router import IntentRouter
from .missions import DEFAULT_MISSIONS_DB, DesiredState, MissionRegistry, MissionState
from .night_run import run_autonomous_night_run
from .obsidian_sync import sync_obsidian_ecosystem
from .reconstructor import (
    ExtractionMode,
    ReconstructionConfig,
    create_local_server_bundle,
    run_functional_reconstruction,
    start_local_server_process,
    validate_reconstructed_site,
)
from .resources import ResourceManager
from .tool_registry import ToolRegistry
from .validator import recover_project_workspace, validate_project_workspace
from .watchdog import DEFAULT_WATCHDOG_DIR, KaosWatchdog, evaluate_monitor_truth


def _print_json(data: Any) -> None:
    print(json.dumps(data, ensure_ascii=False, indent=2))


def cmd_doctor(_args: argparse.Namespace) -> int:
    reg = ToolRegistry().inspect_all()
    res = ResourceManager(Path(r"D:\KAOS-Research")).snapshot().to_dict()
    l2servera_ok = Path(r"D:\KAOS-Research\L2Servera-Local").is_dir()
    l2tools_dir = Path(r"D:\KAOS-Research\L2Tools")
    data = {
        "engine": f"KAOS Research Engine V3 ({__version__})",
        "python": reg["python"],
        "python_executable": reg["python_executable"],
        "tools_summary": reg["summary"],
        "resources": res,
        "directories": {
            "kaos_atlas_repo": DEFAULT_REPO_ROOT.is_dir(),
            "l2servera_preserved": l2servera_ok,
            "l2tools_ready": l2tools_dir.is_dir(),
            "obsidian_vault": Path(r"D:\Obsidian\Kaos").is_dir(),
            "backups_dir": DEFAULT_BACKUP_DIR.is_dir(),
        },
        "healthy": len(reg["summary"]["missing_core"]) == 0 and res["disk_free_gb"] >= 2.0,
    }
    _print_json(data)
    return 0 if data["healthy"] else 1


def cmd_tools(args: argparse.Namespace) -> int:
    reg = ToolRegistry()
    data = reg.inspect_all()
    if args.export:
        reg.export_json(Path(args.export))
    if args.category:
        data["tools"] = [t for t in data["tools"] if args.category.lower() in t["category"].lower()]
    _print_json(data)
    return 0


def cmd_benchmark(args: argparse.Namespace) -> int:
    data = run_all_benchmarks()
    if args.out:
        p = Path(args.out)
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    _print_json(data)
    return 0


def cmd_discover(args: argparse.Namespace) -> int:
    async def _run() -> dict[str, Any]:
        async with httpx.AsyncClient(headers={"User-Agent": "KAOS-Research/3.0"}, timeout=15.0) as client:
            inv = await discover_site(client, args.url, same_host_only=not args.cross_host)
            return inv.to_dict()

    data = asyncio.run(_run())
    if args.out:
        p = Path(args.out)
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    _print_json(data)
    return 0


def cmd_extract(args: argparse.Namespace) -> int:
    router = IntentRouter()
    decision = router.route(args.prompt or "", args.target)

    if decision.primary_adapter == "document_extractor" and Path(args.target).is_file():
        res = DocumentAdapter.extract(Path(args.target))
        _print_json({"route": decision.to_dict(), "result": res})
        return 0 if res.get("ok") else 1

    if decision.primary_adapter == "map_3d_inspector" and Path(args.target).is_file():
        res = Map3DAdapter.inspect_mesh(Path(args.target))
        _print_json({"route": decision.to_dict(), "result": res})
        return 0 if res.get("ok") else 1

    if decision.primary_adapter == "media_ytdlp":
        res = MediaAdapter.probe_url(args.target)
        _print_json({"route": decision.to_dict(), "result": res})
        return 0 if res.get("ok") else 1

    if decision.primary_adapter == "api_extractor":
        async def _api() -> dict[str, Any]:
            async with httpx.AsyncClient(headers={"User-Agent": "KAOS-Research/3.0"}, timeout=15.0) as c:
                return await ApiAdapter.fetch_json(c, args.target, max_pages=args.max_pages)
        res = asyncio.run(_api())
        if args.out and res.get("records"):
            res["exports"] = ApiAdapter.export_analytical(
                [r for r in res["records"] if isinstance(r, dict)], Path(args.out), stem="api-extract"
            )
        _print_json({"route": decision.to_dict(), "result": res})
        return 0 if res.get("ok") else 1

    if decision.primary_adapter == "dynamic_browser":
        res = asyncio.run(inspect_webpage_dynamic(args.target, screenshots_dir=Path(args.out) if args.out else None))
        _print_json({"route": decision.to_dict(), "result": res})
        return 0 if res.get("ok") else 1

    # Default / full / static web extraction
    out_dir = Path(args.out) if args.out else Path(r"D:\KAOS-Research\exports") / "adhoc-extract"
    res = asyncio.run(
        run_full_scraper(
            args.target,
            out_dir,
            prompt=args.prompt or "Extraia este conteúdo",
            max_pages=args.max_pages,
            max_workers=args.workers,
            include_dynamic_inspect=args.dynamic,
        )
    )
    _print_json(res)
    return 0


def cmd_full(args: argparse.Namespace) -> int:
    out_dir = Path(args.out)
    res = asyncio.run(
        run_full_scraper(
            args.url,
            out_dir,
            prompt="Extraia este site inteiro",
            project_name=args.name,
            max_pages=args.max_pages,
            max_workers=args.workers,
            min_delay=args.delay,
            include_dynamic_inspect=args.dynamic,
            include_warc=not args.no_warc,
        )
    )
    _print_json(res)
    return 0


def cmd_inspect(args: argparse.Namespace) -> int:
    res = asyncio.run(
        inspect_webpage_dynamic(
            args.url,
            screenshots_dir=Path(args.screenshots) if args.screenshots else None,
        )
    )
    _print_json(res)
    return 0 if res.get("ok") else 1


def cmd_validate(args: argparse.Namespace) -> int:
    res = validate_project_workspace(Path(args.workspace))
    _print_json(res)
    return 0 if res["overall_status"] in ("VALIDADO", "PARCIALMENTE VALIDADO") else 1


def cmd_recover(args: argparse.Namespace) -> int:
    res = recover_project_workspace(Path(args.workspace))
    _print_json(res)
    return 0 if res.get("ok") else 1


def cmd_resume(args: argparse.Namespace) -> int:
    ws = Path(args.workspace)
    init_project_layout(ws)
    db_path = ws / "database" / "research.sqlite"
    if not db_path.is_file():
        db_path = ws / "research.sqlite"
    engine = KaosResearchEngine(
        mode="generic",
        root=ws,
        db_path=db_path,
        reports_dir=ws / "reports",
        max_workers=args.workers,
    )
    try:
        snap = asyncio.run(engine.run(limit=args.limit, continuous=True))
    finally:
        engine.close()
    _print_json(snap)
    return 0


def _write_control(workspace: Path, state: str) -> dict[str, Any]:
    ctrl = workspace / "database" / "control.json"
    ctrl.parent.mkdir(parents=True, exist_ok=True)
    payload = {"state": state, "updated_at": datetime.now(UTC).isoformat(), "requested_by_pid": os.getpid()}
    ctrl.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    return payload


def cmd_pause(args: argparse.Namespace) -> int:
    ws = Path(args.workspace)
    payload = _write_control(ws, "paused")
    try:
        reg = MissionRegistry(DEFAULT_MISSIONS_DB)
        m = reg.find_by_output_dir(ws)
        if m:
            reg.set_desired_state(m["mission_id"], DesiredState.PAUSE.value, "Paused via CLI")
            payload["mission_id"] = m["mission_id"]
        reg.close()
    except Exception:
        pass
    _print_json(payload)
    return 0


def cmd_stop(args: argparse.Namespace) -> int:
    ws = Path(args.workspace)
    payload = _write_control(ws, "cancelled")
    try:
        reg = MissionRegistry(DEFAULT_MISSIONS_DB)
        m = reg.find_by_output_dir(ws)
        if m:
            reg.set_desired_state(m["mission_id"], DesiredState.CANCEL.value, "Stopped/cancelled via CLI")
            payload["mission_id"] = m["mission_id"]
        reg.close()
    except Exception:
        pass
    _print_json(payload)
    return 0


def cmd_status(args: argparse.Namespace) -> int:
    ws = Path(args.workspace)
    db_path = ws / "database" / "research.sqlite"
    if not db_path.is_file():
        db_path = ws / "research.sqlite"
    ctrl_path = ws / "database" / "control.json"
    ctrl = json.loads(ctrl_path.read_text(encoding="utf-8")) if ctrl_path.is_file() else {"state": "idle"}
    queue_summary = {}
    if db_path.is_file():
        st = ResearchStorage(db_path)
        try:
            queue_summary = st.queue_summary()
        finally:
            st.close()
    truth = evaluate_monitor_truth(ws)
    _print_json({
        "workspace": str(ws),
        "real_state": truth["real_state"],
        "live_health": truth,
        "control": ctrl,
        "queue": queue_summary,
        "resources": ResourceManager(ws).snapshot().to_dict(),
    })
    return 0


def cmd_report(args: argparse.Namespace) -> int:
    ws = Path(args.workspace)
    rep = ws / "reports" / "full-scraper-report.json"
    if rep.is_file():
        _print_json(json.loads(rep.read_text(encoding="utf-8")))
        return 0
    _print_json(validate_project_workspace(ws))
    return 0


def cmd_export(args: argparse.Namespace) -> int:
    ws = Path(args.workspace)
    db_path = ws / "database" / "research.sqlite"
    if not db_path.is_file():
        db_path = ws / "research.sqlite"
    if not db_path.is_file():
        _print_json({"ok": False, "error": "research.sqlite not found"})
        return 1
    st = ResearchStorage(db_path)
    try:
        rows = [
            dict(r)
            for r in st.conn.execute(
                "SELECT canonical_key, url, kind, state, http_status, content_type, sha256, bytes, local_path FROM queue"
            ).fetchall()
        ]
    finally:
        st.close()
    out_dir = Path(args.out) if args.out else ws / "reports" / "exports"
    arts = ApiAdapter.export_analytical(rows, out_dir, stem="queue-export")
    _print_json({"ok": True, "rows_exported": len(rows), "artifacts": arts})
    return 0


def cmd_backup(args: argparse.Namespace) -> int:
    res = create_ecosystem_backup(
        repo_root=Path(args.repo) if args.repo else DEFAULT_REPO_ROOT,
        backup_dir=Path(args.out) if args.out else DEFAULT_BACKUP_DIR,
        obsidian_ecosystem=None if args.no_obsidian else DEFAULT_OBSIDIAN_ECOSYSTEM,
        label=args.label,
    )
    if args.verify and res.get("ok"):
        res["isolated_restore_validation"] = restore_and_validate_backup(Path(res["zip_path"]), isolated_test=True)
    _print_json(res)
    return 0 if res.get("ok") else 1


def cmd_restore(args: argparse.Namespace) -> int:
    res = restore_and_validate_backup(
        Path(args.zip_path),
        target_dir=Path(args.target) if args.target else None,
        isolated_test=args.isolated_test or (args.target is None),
        overwrite=args.overwrite,
    )
    _print_json(res)
    return 0 if res.get("ok") else 1


def cmd_sync_obsidian(args: argparse.Namespace) -> int:
    bench = json.loads(Path(args.benchmark_json).read_text(encoding="utf-8-sig")) if args.benchmark_json and Path(args.benchmark_json).is_file() else None
    val = json.loads(Path(args.validation_json).read_text(encoding="utf-8-sig")) if args.validation_json and Path(args.validation_json).is_file() else None
    bak = json.loads(Path(args.backup_json).read_text(encoding="utf-8-sig")) if args.backup_json and Path(args.backup_json).is_file() else None
    res = sync_obsidian_ecosystem(benchmark_data=bench, validation_summary=val, backup_summary=bak)
    _print_json(res)
    return 0 if res.get("ok") else 1


def cmd_compare(args: argparse.Namespace) -> int:
    left = json.loads(Path(args.left).read_text(encoding="utf-8"))
    right = json.loads(Path(args.right).read_text(encoding="utf-8"))
    _print_json(DiffComparatorAdapter.compare(left, right))
    return 0


def cmd_night_run(args: argparse.Namespace) -> int:
    res = asyncio.run(
        run_autonomous_night_run(
            args.url,
            Path(args.out),
            path_prefix=args.path_prefix,
            max_pages=args.max_pages,
            max_assets=args.max_assets,
            workers=args.workers,
            min_delay=args.delay,
            inspect_tools=not args.no_inspect,
            max_tools_inspect=args.max_tools,
            warc_limit=args.warc_limit,
            sync_obsidian=not args.no_obsidian,
            run_backup=not args.no_backup,
            mission_id=getattr(args, "mission_id", None),
            force_rediscover=bool(getattr(args, "force_rediscover", False)),
        )
    )
    _print_json(res)
    return 0 if res.get("ok") else 1


def cmd_watchdog(args: argparse.Namespace) -> int:
    wd = KaosWatchdog(
        missions_db=Path(args.missions_db) if args.missions_db else DEFAULT_MISSIONS_DB,
        watchdog_dir=Path(args.watchdog_dir) if args.watchdog_dir else DEFAULT_WATCHDOG_DIR,
        check_interval_s=args.interval,
    )
    if args.daemon:
        res = wd.run_daemon(max_cycles=args.max_cycles)
        _print_json(res)
        return 0 if res.get("ok", True) else 1
    try:
        res = wd.run_once()
    finally:
        wd.close()
    _print_json(res)
    return 0


def cmd_missions(args: argparse.Namespace) -> int:
    reg = MissionRegistry(Path(args.missions_db) if args.missions_db else DEFAULT_MISSIONS_DB)
    try:
        missions = reg.list_missions()
        enriched = []
        for m in missions:
            truth = evaluate_monitor_truth(Path(m["output_dir"]))
            enriched.append({**m, "live_truth": truth})
        _print_json({"count": len(enriched), "missions": enriched})
    finally:
        reg.close()
    return 0


def cmd_mission_register(args: argparse.Namespace) -> int:
    reg = MissionRegistry(Path(args.missions_db) if args.missions_db else DEFAULT_MISSIONS_DB)
    try:
        m = reg.register_mission(
            mission_id=args.mission_id,
            name=args.name or args.mission_id,
            source_url=args.url,
            output_dir=args.out,
            mission_type=args.mission_type,
            config={
                "path_prefix": args.path_prefix or "",
                "workers": args.workers,
                "delay": args.delay,
                "max_pages": args.max_pages,
                "max_assets": args.max_assets,
                "max_tools": args.max_tools,
            },
            desired_state=DesiredState.RUN.value,
            actual_state=MissionState.QUEUED.value,
        )
        _print_json(m)
    finally:
        reg.close()
    return 0


def cmd_mission_control(args: argparse.Namespace) -> int:
    reg = MissionRegistry(Path(args.missions_db) if args.missions_db else DEFAULT_MISSIONS_DB)
    try:
        target_desired = {
            "mission-pause": DesiredState.PAUSE.value,
            "mission-resume": DesiredState.RUN.value,
            "mission-cancel": DesiredState.CANCEL.value,
        }[args.command]
        m = reg.set_desired_state(args.mission_id, target_desired, f"Command {args.command}")
        if not m:
            _print_json({"ok": False, "error": f"Mission not found: {args.mission_id}"})
            return 1
        ctrl_state = {"PAUSE": "paused", "RUN": "running", "CANCEL": "cancelled"}[target_desired]
        _write_control(Path(m["output_dir"]), ctrl_state)
        _print_json({"ok": True, "mission": m})
    finally:
        reg.close()
    return 0


def cmd_reconstruct(args: argparse.Namespace) -> int:
    src = Path(args.workspace)
    local_dir = Path(args.out) if args.out else src.parent / f"{src.name}-Local"
    routes = [r.strip() for r in (args.routes or "").split(",") if r.strip()] or [args.entry]
    extra_apis = [u.strip() for u in (args.extra_apis or "").split(",") if u.strip()]
    cfg = ReconstructionConfig(
        source_workspace=src,
        local_dir=local_dir,
        origin=args.origin.rstrip("/"),
        default_entry_path=args.entry,
        port=args.port,
        mode=ExtractionMode(args.mode.upper()),
        recover_missing_assets=not args.no_recover,
        recover_public_apis=not args.no_recover,
        max_recover_assets=args.max_recover,
        extra_api_urls=extra_apis,
    )
    report = asyncio.run(
        run_functional_reconstruction(
            cfg,
            routes_to_test=routes,
            temp_port=args.temp_port,
            capture_screenshots=not args.no_screenshots,
        )
    )
    _print_json({
        "certification": report["progress"]["certification"],
        "mode": report["mode"],
        "architecture": report["architecture"],
        "progress": report["progress"],
        "local_dir": str(local_dir),
        "target_url": f"http://127.0.0.1:{args.port}{args.entry}",
        "report_md": str(local_dir / "reports" / "reconstruction-report.md"),
    })
    return 0


def cmd_serve_local(args: argparse.Namespace) -> int:
    local_dir = Path(args.local_dir)
    if args.workspace and args.origin:
        cfg = ReconstructionConfig(
            source_workspace=Path(args.workspace),
            local_dir=local_dir,
            origin=args.origin.rstrip("/"),
            default_entry_path=args.entry,
            port=args.port,
        )
        create_local_server_bundle(cfg)
    proc = start_local_server_process(local_dir, args.port)
    _print_json({
        "ok": True,
        "pid": proc.pid,
        "local_dir": str(local_dir),
        "url": f"http://127.0.0.1:{args.port}{args.entry}",
        "health_url": f"http://127.0.0.1:{args.port}/_kaos-health",
        "catalog_url": f"http://127.0.0.1:{args.port}/_kaos-catalog",
    })
    return 0


def cmd_certify(args: argparse.Namespace) -> int:
    local_dir = Path(args.local_dir)
    routes = [r.strip() for r in (args.routes or "").split(",") if r.strip()] or [args.entry]
    res = asyncio.run(
        validate_reconstructed_site(
            args.base_url.rstrip("/"),
            local_dir,
            routes,
            capture_screenshots=not args.no_screenshots,
            test_offline=not args.no_offline,
        )
    )
    _print_json(res)
    return 0 if res.get("certification") in ("CERTIFIED", "OFFLINE_VALIDATED", "FUNCTIONALLY_VALIDATED", "VISUALLY_VALIDATED") else 1


def cmd_recover_3d(args: argparse.Namespace) -> int:
    local_dir = Path(args.local_dir)
    disc_p = Path(args.discovery_json) if args.discovery_json else (local_dir / "reports" / "3d-and-deps-discovery.json")
    seed: list[tuple[str, str, int]] = []
    if disc_p.is_file():
        disc = json.loads(disc_p.read_text(encoding="utf-8"))
        for it in disc.get("missing_queue", []):
            seed.append((it["path"], it.get("category", "models"), 20))
    res = asyncio.run(
        run_resumable_3d_recovery(
            local_dir,
            args.origin.rstrip("/"),
            seed,
            concurrency=args.concurrency,
            max_items=args.max_items,
        )
    )
    _print_json(res)
    return 0


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(prog="kaos", description=f"KAOS Research Engine V3 ({__version__})")
    sub = p.add_subparsers(dest="command", required=True)

    sub.add_parser("doctor", help="Diagnóstico completo do ambiente, ferramentas e recursos")

    p_tools = sub.add_parser("tools", help="Catálogo permanente de ferramentas GitHub")
    p_tools.add_argument("--category", default=None)
    p_tools.add_argument("--export", default=None)

    p_bench = sub.add_parser("benchmark", help="Benchmarks locais controlados (parsers, hashes, HTTP)")
    p_bench.add_argument("--out", default=None)

    p_disc = sub.add_parser("discover", help="Descoberta respeitosa (sitemaps, links, assets, APIs)")
    p_disc.add_argument("url")
    p_disc.add_argument("--cross-host", action="store_true")
    p_disc.add_argument("--out", default=None)

    p_ext = sub.add_parser("extract", help="Extração guiada por comando natural ou alvo")
    p_ext.add_argument("target")
    p_ext.add_argument("--prompt", default="")
    p_ext.add_argument("--out", default=None)
    p_ext.add_argument("--max-pages", type=int, default=20)
    p_ext.add_argument("--workers", type=int, default=3)
    p_ext.add_argument("--dynamic", action="store_true")

    p_full = sub.add_parser("full", help="Executa o modo KAOS Full Scraper (padrao FULL)")
    p_full.add_argument("url")
    p_full.add_argument("--out", required=True)
    p_full.add_argument("--name", default=None)
    p_full.add_argument("--mode", default="FULL", choices=[m.value for m in ExtractionMode])
    p_full.add_argument("--max-pages", type=int, default=50)
    p_full.add_argument("--workers", type=int, default=3)
    p_full.add_argument("--delay", type=float, default=0.1)
    p_full.add_argument("--dynamic", action="store_true")
    p_full.add_argument("--no-warc", action="store_true")

    p_insp = sub.add_parser("inspect", help="Inspeção funcional, de fórmulas e visual via Playwright")
    p_insp.add_argument("url")
    p_insp.add_argument("--screenshots", default=None)

    p_val = sub.add_parser("validate", help="Valida integridade física, SQLite, imagens e WARC")
    p_val.add_argument("workspace")

    p_rec = sub.add_parser("recover", help="Recupera itens faltantes, corrompidos ou presos em running")
    p_rec.add_argument("workspace")

    p_res = sub.add_parser("resume", help="Retoma execução pendente no workspace")
    p_res.add_argument("workspace")
    p_res.add_argument("--limit", type=int, default=0)
    p_res.add_argument("--workers", type=int, default=3)

    p_pause = sub.add_parser("pause", help="Sinaliza pausa limpa no workspace")
    p_pause.add_argument("workspace")

    p_stop = sub.add_parser("stop", help="Sinaliza parada limpa no workspace")
    p_stop.add_argument("workspace")

    p_stat = sub.add_parser("status", help="Exibe progresso, fila e telemetria do workspace")
    p_stat.add_argument("workspace")

    p_rep = sub.add_parser("report", help="Exibe relatório consolidado do workspace")
    p_rep.add_argument("workspace")

    p_exp = sub.add_parser("export", help="Exporta dados da fila para JSONL/CSV/Parquet")
    p_exp.add_argument("workspace")
    p_exp.add_argument("--out", default=None)

    p_bak = sub.add_parser("backup", help="Cria backup técnico KAOS com SHA-256 e manifesto")
    p_bak.add_argument("--repo", default=None)
    p_bak.add_argument("--out", default=None)
    p_bak.add_argument("--label", default="KAOS-Research-Engine-V3")
    p_bak.add_argument("--verify", action="store_true")
    p_bak.add_argument("--no-obsidian", action="store_true")

    p_rst = sub.add_parser("restore", help="Restaura ou valida backup em diretório isolado")
    p_rst.add_argument("zip_path")
    p_rst.add_argument("--target", default=None)
    p_rst.add_argument("--isolated-test", action="store_true")
    p_rst.add_argument("--overwrite", action="store_true")

    p_obs = sub.add_parser("sync-obsidian", help="Sincroniza docs, regras, scripts e Canvas no Obsidian")
    p_obs.add_argument("--benchmark-json", default=None)
    p_obs.add_argument("--validation-json", default=None)
    p_obs.add_argument("--backup-json", default=None)

    p_cmp = sub.add_parser("compare", help="Compara duas fontes JSON estruturadas via DeepDiff")
    p_cmp.add_argument("left")
    p_cmp.add_argument("right")

    p_nr = sub.add_parser("night-run", help="Executa missão autônoma KAOS Full Scraper de ponta a ponta")
    p_nr.add_argument("url")
    p_nr.add_argument("--out", required=True)
    p_nr.add_argument("--path-prefix", default=None)
    p_nr.add_argument("--max-pages", type=int, default=0)
    p_nr.add_argument("--max-assets", type=int, default=0)
    p_nr.add_argument("--workers", type=int, default=3)
    p_nr.add_argument("--delay", type=float, default=0.35)
    p_nr.add_argument("--max-tools", type=int, default=20)
    p_nr.add_argument("--warc-limit", type=int, default=400)
    p_nr.add_argument("--no-inspect", action="store_true")
    p_nr.add_argument("--no-obsidian", action="store_true")
    p_nr.add_argument("--no-backup", action="store_true")
    p_nr.add_argument("--mission-id", default=None)
    p_nr.add_argument("--force-rediscover", action="store_true")

    p_wd = sub.add_parser("watchdog", help="Executa o KAOS Watchdog (uma varredura ou daemon persistente)")
    p_wd.add_argument("--daemon", action="store_true")
    p_wd.add_argument("--once", action="store_true")
    p_wd.add_argument("--interval", type=float, default=30.0)
    p_wd.add_argument("--max-cycles", type=int, default=0)
    p_wd.add_argument("--missions-db", default=None)
    p_wd.add_argument("--watchdog-dir", default=None)

    p_ms = sub.add_parser("missions", help="Lista todas as missões registradas e estado real ao vivo")
    p_ms.add_argument("--missions-db", default=None)

    p_mr = sub.add_parser("mission-register", help="Registra ou atualiza uma missão no Mission Registry")
    p_mr.add_argument("mission_id")
    p_mr.add_argument("url")
    p_mr.add_argument("--out", required=True)
    p_mr.add_argument("--name", default=None)
    p_mr.add_argument("--mission-type", default="night_run")
    p_mr.add_argument("--path-prefix", default="")
    p_mr.add_argument("--workers", type=int, default=3)
    p_mr.add_argument("--delay", type=float, default=0.35)
    p_mr.add_argument("--max-pages", type=int, default=0)
    p_mr.add_argument("--max-assets", type=int, default=0)
    p_mr.add_argument("--max-tools", type=int, default=20)
    p_mr.add_argument("--missions-db", default=None)

    for cmd_name, help_txt in (
        ("mission-pause", "Pausa manualmente uma missão (Watchdog respeita)"),
        ("mission-resume", "Libera uma missão pausada/interrompida para retomada"),
        ("mission-cancel", "Cancela manualmente uma missão (Watchdog nunca reinicia)"),
    ):
        pm = sub.add_parser(cmd_name, help=help_txt)
        pm.add_argument("mission_id")
        pm.add_argument("--missions-db", default=None)

    p_rec_fn = sub.add_parser("reconstruct", help="Reconstroi localmente um site extraido, testa visual/funcional/offline e certifica")
    p_rec_fn.add_argument("workspace")
    p_rec_fn.add_argument("--origin", required=True)
    p_rec_fn.add_argument("--out", default=None)
    p_rec_fn.add_argument("--entry", default="/")
    p_rec_fn.add_argument("--port", type=int, default=8085)
    p_rec_fn.add_argument("--temp-port", type=int, default=18085)
    p_rec_fn.add_argument("--mode", default="FULL", choices=[m.value for m in ExtractionMode])
    p_rec_fn.add_argument("--routes", default="")
    p_rec_fn.add_argument("--extra-apis", default="")
    p_rec_fn.add_argument("--max-recover", type=int, default=200)
    p_rec_fn.add_argument("--no-recover", action="store_true")
    p_rec_fn.add_argument("--no-screenshots", action="store_true")

    p_srv = sub.add_parser("serve-local", help="Levanta o servidor local dedicado de um site reconstruido (127.0.0.1)")
    p_srv.add_argument("local_dir")
    p_srv.add_argument("--port", type=int, default=8085)
    p_srv.add_argument("--entry", default="/")
    p_srv.add_argument("--workspace", default=None)
    p_srv.add_argument("--origin", default=None)

    p_cert = sub.add_parser("certify", help="Executa certificacao visual, funcional e offline estrita sobre URL local")
    p_cert.add_argument("base_url")
    p_cert.add_argument("local_dir")
    p_cert.add_argument("--entry", default="/")
    p_cert.add_argument("--routes", default="")
    p_cert.add_argument("--no-screenshots", action="store_true")
    p_cert.add_argument("--no-offline", action="store_true")

    p_r3d = sub.add_parser("recover-3d", help="Recuperacao resumivel e verificada de modelos 3D (GLB/glTF/texturas) e deps runtime")
    p_r3d.add_argument("local_dir")
    p_r3d.add_argument("--origin", required=True)
    p_r3d.add_argument("--discovery-json", default=None)
    p_r3d.add_argument("--concurrency", type=int, default=10)
    p_r3d.add_argument("--max-items", type=int, default=0)

    return p


DISPATCH = {
    "doctor": cmd_doctor,
    "tools": cmd_tools,
    "benchmark": cmd_benchmark,
    "discover": cmd_discover,
    "extract": cmd_extract,
    "full": cmd_full,
    "inspect": cmd_inspect,
    "validate": cmd_validate,
    "recover": cmd_recover,
    "resume": cmd_resume,
    "pause": cmd_pause,
    "stop": cmd_stop,
    "status": cmd_status,
    "report": cmd_report,
    "export": cmd_export,
    "backup": cmd_backup,
    "restore": cmd_restore,
    "sync-obsidian": cmd_sync_obsidian,
    "compare": cmd_compare,
    "night-run": cmd_night_run,
    "watchdog": cmd_watchdog,
    "missions": cmd_missions,
    "mission-register": cmd_mission_register,
    "mission-pause": cmd_mission_control,
    "mission-resume": cmd_mission_control,
    "mission-cancel": cmd_mission_control,
    "reconstruct": cmd_reconstruct,
    "serve-local": cmd_serve_local,
    "certify": cmd_certify,
    "recover-3d": cmd_recover_3d,
}


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    return DISPATCH[args.command](args)


if __name__ == "__main__":
    raise SystemExit(main())
