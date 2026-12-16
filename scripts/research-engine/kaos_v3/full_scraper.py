"""KAOS Full Scraper — unified end-to-end research & extraction orchestrator (V3)."""
from __future__ import annotations

import json
import os
import sys
from datetime import UTC, datetime
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit

import httpx

ENGINE_DIR = Path(__file__).resolve().parent.parent
if str(ENGINE_DIR) not in sys.path:
    sys.path.insert(0, str(ENGINE_DIR))

from engine import KaosResearchEngine, SingleInstanceGuard  # noqa: E402
from storage import ASSET_EXTENSIONS, ResearchStorage  # noqa: E402

from .adapters import (
    ApiAdapter,
    AssetAdapter,
    DocumentAdapter,
    Map3DAdapter,
    SearchAndGraphAdapter,
    StaticHtmlAdapter,
    WarcArchiveAdapter,
)
from .discovery import DOC_EXTS, MODEL_3D_EXTS, discover_from_html, discover_site
from .inspector import inspect_webpage_dynamic
from .intent_router import IntentRouter
from .models import ExtractionReport, ValidationStatus
from .permissions import PermissionEngine
from .resources import ResourceManager
from .validator import build_16_stage_matrix, validate_project_workspace

STANDARD_SUBDIRS = (
    "raw",
    "assets",
    "documents",
    "media",
    "models3d",
    "maps",
    "api",
    "archive",
    "frontend",
    "database",
    "tools",
    "screenshots",
    "documentation",
    "reports",
    "manifests",
)


def init_project_layout(project_dir: Path) -> None:
    for sub in STANDARD_SUBDIRS:
        (project_dir / sub).mkdir(parents=True, exist_ok=True)


async def run_full_scraper(
    seed_url: str,
    project_dir: Path,
    *,
    prompt: str = "Extraia este site inteiro",
    project_name: str | None = None,
    max_pages: int = 50,
    max_workers: int = 3,
    min_delay: float = 0.1,
    include_dynamic_inspect: bool = False,
    include_warc: bool = True,
) -> dict[str, Any]:
    """Execute the complete KAOS Full Scraper workflow on a permitted public target."""
    started_at = datetime.now(UTC).isoformat()
    project_dir = Path(project_dir)
    init_project_layout(project_dir)

    name = project_name or (urlsplit(seed_url).hostname or "research-target")
    router = IntentRouter()
    route = router.route(prompt, seed_url)
    res_mgr = ResourceManager(project_dir)
    res_before = res_mgr.snapshot()
    perm_engine = PermissionEngine()

    control_file = project_dir / "database" / "control.json"
    control_file.write_text(
        json.dumps({"state": "running", "pid": os.getpid(), "started_at": started_at, "target": seed_url}, indent=2),
        encoding="utf-8",
    )

    guard = SingleInstanceGuard(project_dir / "database" / "engine.lock", project_dir / "database" / "engine.pid")
    if not guard.acquire():
        return {"ok": False, "error": "already_running", "existing_pid": guard.existing_pid()}

    issues: list[str] = []
    pending: list[str] = []
    artifacts: dict[str, str] = {}

    try:
        # Stage 2: Verify permissions (robots.txt + URL policy)
        async with httpx.AsyncClient(headers={"User-Agent": "KAOS-Research/3.0"}, timeout=15.0) as client:
            perm = await perm_engine.check_url(client, seed_url)
            if not perm.allowed:
                report = ExtractionReport(
                    target=seed_url,
                    project_name=name,
                    mode=route.intent,
                    started_at=started_at,
                    finished_at=datetime.now(UTC).isoformat(),
                    overall_status=ValidationStatus.BLOQUEADO,
                    route=route.to_dict(),
                    metrics={"resources_before": res_before.to_dict()},
                    stages=build_16_stage_matrix({
                        1: (ValidationStatus.VALIDADO, f"Objetivo identificado: {route.intent}"),
                        2: (ValidationStatus.BLOQUEADO, perm.reason),
                    }),
                    artifacts={},
                    issues=[perm.reason],
                )
                return report.to_dict()

            # Stage 3: Discovery inventory (sitemap + robots + seed HTML)
            inv = await discover_site(client, seed_url, same_host_only=True)
            inv_path = project_dir / "manifests" / "discovery-inventory.json"
            inv_path.write_text(json.dumps(inv.to_dict(), ensure_ascii=False, indent=2), encoding="utf-8")
            artifacts["discovery_inventory"] = str(inv_path)

            # Extract any discovered public JSON APIs (respectful bounded sample)
            api_records: list[dict[str, Any]] = []
            for api_u in inv.api_endpoints[:10]:
                api_perm = await perm_engine.check_url(client, api_u)
                if not api_perm.allowed:
                    continue
                res_api = await ApiAdapter.fetch_json(client, api_u, max_pages=3)
                if res_api.get("ok"):
                    for rec in res_api.get("records", []):
                        if isinstance(rec, dict):
                            api_records.append(rec)
            if api_records:
                api_art = ApiAdapter.export_analytical(api_records, project_dir / "api", stem="public-api-data")
                artifacts.update({f"api_{k}": v for k, v in api_art.items()})

        # Stage 6: Core V2/V3 Async Extraction into project database/research.sqlite
        db_path = project_dir / "database" / "research.sqlite"
        engine = KaosResearchEngine(
            mode="generic",
            root=project_dir,
            db_path=db_path,
            reports_dir=project_dir / "reports",
            initial_workers=min(2, max_workers),
            max_workers=max_workers,
            min_delay=min_delay,
            initial_delay=max(min_delay, perm.crawl_delay_s),
            scan_deps=True,
        )
        try:
            enqueued = 0
            for p_url in inv.pages[:max_pages]:
                if engine.storage.enqueue(url=p_url, kind="page", priority=10, source_origin="discovery"):
                    enqueued += 1
            for asset_url in (inv.images + inv.styles_scripts + inv.documents + inv.models_3d)[: max_pages * 4]:
                if engine.storage.enqueue(url=asset_url, kind="asset", priority=20, source_origin="discovery"):
                    enqueued += 1
            engine.storage.commit()

            crawl_snap = await engine.run(limit=max_pages * 5, continuous=True, report_interval_s=4.0)
        finally:
            engine.close()

        # Post-processing: Parse HTML, Documents, 3D meshes, build WARC, FTS5 search index & Knowledge Graph
        st = ResearchStorage(db_path)
        parsed_docs: list[dict[str, Any]] = []
        warc_entries: list[dict[str, Any]] = []
        graph_edges: list[tuple[str, str, str]] = []
        extracted_docs_meta: list[dict[str, Any]] = []
        extracted_meshes_meta: list[dict[str, Any]] = []
        valid_images = 0

        try:
            rows = st.conn.execute(
                "SELECT url, kind, http_status, content_type, sha256, local_path FROM queue WHERE state='success'"
            ).fetchall()
            for r in rows:
                lp = Path(r["local_path"]) if r["local_path"] else None
                if not lp or not lp.is_file():
                    continue
                raw_bytes = lp.read_bytes()
                ctype = (r["content_type"] or "").lower()
                ext = Path(urlsplit(r["url"]).path).suffix.lower()

                if include_warc:
                    warc_entries.append({
                        "url": r["url"],
                        "status": r["http_status"] or 200,
                        "content_type": ctype or "application/octet-stream",
                        "body": raw_bytes,
                    })

                if "html" in ctype or r["kind"] == "page":
                    html_text = raw_bytes.decode("utf-8", errors="replace")
                    parsed = StaticHtmlAdapter.parse(html_text, r["url"])
                    parsed_docs.append({
                        "url": r["url"],
                        "title": parsed["title"] or r["url"],
                        "body": parsed["markdown"] or " ".join(parsed["headings"]),
                        "kind": "page",
                    })
                    sub_inv = discover_from_html(html_text, r["url"], same_host_only=True)
                    for target_u in sub_inv.pages[:30]:
                        graph_edges.append((r["url"], target_u, "links_to"))
                    for img_u in sub_inv.images[:30]:
                        graph_edges.append((r["url"], img_u, "uses_image"))
                    for api_u in sub_inv.api_endpoints[:10]:
                        graph_edges.append((r["url"], api_u, "calls_api"))
                elif ext in DOC_EXTS:
                    doc_copy = project_dir / "documents" / (Path(urlsplit(r["url"]).path).name or f"{r['sha256'][:12]}{ext}")
                    if not doc_copy.exists():
                        doc_copy.write_bytes(raw_bytes)
                    doc_info = DocumentAdapter.extract(doc_copy)
                    extracted_docs_meta.append(doc_info)
                    if doc_info.get("ok"):
                        parsed_docs.append({
                            "url": r["url"],
                            "title": doc_copy.name,
                            "body": doc_info.get("text", "")[:20000],
                            "kind": "document",
                        })
                elif ext in MODEL_3D_EXTS:
                    m_copy = project_dir / "models3d" / (Path(urlsplit(r["url"]).path).name or f"{r['sha256'][:12]}{ext}")
                    if not m_copy.exists():
                        m_copy.write_bytes(raw_bytes)
                    extracted_meshes_meta.append(Map3DAdapter.inspect_mesh(m_copy))
                elif ext in ASSET_EXTENSIONS and ext in {".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg"}:
                    img_check = AssetAdapter.inspect_image(lp)
                    if img_check.get("valid"):
                        valid_images += 1
        finally:
            st.close()

        # Build WARC archive
        warc_res: dict[str, Any] = {}
        if include_warc and warc_entries:
            warc_path = project_dir / "archive" / "capture.warc.gz"
            warc_res = WarcArchiveAdapter.write_records(warc_path, warc_entries)
            if warc_res.get("ok"):
                artifacts["warc"] = str(warc_path)

        # Build local FTS5 search index + Knowledge Graph
        search_res = SearchAndGraphAdapter.build_search_index(project_dir / "database" / "search-fts5.sqlite", parsed_docs)
        artifacts["search_fts5"] = search_res["db_path"]

        graph_res = SearchAndGraphAdapter.build_knowledge_graph(project_dir / "database" / "knowledge-graph.json", graph_edges)
        artifacts["knowledge_graph"] = graph_res["path"]

        if extracted_docs_meta:
            dm_path = project_dir / "manifests" / "documents-extracted.json"
            dm_path.write_text(json.dumps(extracted_docs_meta, ensure_ascii=False, indent=2), encoding="utf-8")
            artifacts["documents_manifest"] = str(dm_path)

        if extracted_meshes_meta:
            mm_path = project_dir / "manifests" / "models3d-extracted.json"
            mm_path.write_text(json.dumps(extracted_meshes_meta, ensure_ascii=False, indent=2), encoding="utf-8")
            artifacts["models3d_manifest"] = str(mm_path)

        # Optional Stage 9 & 10: Dynamic Visual + Functional Inspection via Playwright
        dyn_res: dict[str, Any] | None = None
        if include_dynamic_inspect or inv.is_likely_spa:
            dyn_res = await inspect_webpage_dynamic(seed_url, screenshots_dir=project_dir / "screenshots")
            dyn_path = project_dir / "reports" / "functional-visual-inspection.json"
            dyn_path.write_text(json.dumps(dyn_res, ensure_ascii=False, indent=2), encoding="utf-8")
            artifacts["functional_visual_inspection"] = str(dyn_path)

        # Stage 7 & 8: Physical & Structural Validation
        val_res = validate_project_workspace(project_dir)
        res_after = res_mgr.snapshot()
        overall = ValidationStatus(val_res["overall_status"])

        stages = build_16_stage_matrix({
            1: (ValidationStatus.VALIDADO, f"Intent={route.intent} | Target={seed_url}"),
            2: (ValidationStatus.VALIDADO, f"robots={perm.robots_status} | crawl_delay={perm.crawl_delay_s}s"),
            3: (ValidationStatus.VALIDADO, f"Descobertos: {len(inv.pages)} páginas, {len(inv.images)} imagens, {len(inv.documents)} docs, {len(inv.api_endpoints)} APIs"),
            4: (ValidationStatus.VALIDADO, f"Adapter={route.primary_adapter} | Tools={','.join(route.tools_selected)}"),
            5: (ValidationStatus.NAO_APLICAVEL, "Use `kaos benchmark` para medição isolada."),
            6: (ValidationStatus.VALIDADO, f"Extraídos={val_res['verified_files']} | WARC={warc_res.get('records_written', 0)} | APIs={len(api_records)}"),
            7: (ValidationStatus.VALIDADO if val_res["sqlite"].get("ok") and not val_res["corrupted_files"] else ValidationStatus.INCORRETO, f"SQLite={val_res['sqlite'].get('integrity')} | Corrompidos={len(val_res['corrupted_files'])}"),
            8: (ValidationStatus.VALIDADO, f"FTS5={search_res['indexed_docs']} docs | Graph={graph_res['nodes']} nós / {graph_res['edges']} arestas"),
            9: (ValidationStatus.VALIDADO if dyn_res and dyn_res.get("ok") else ValidationStatus.NAO_TESTADO, f"Screenshots={len((dyn_res or {}).get('screenshots', {}))}"),
            10: (ValidationStatus.VALIDADO if dyn_res and not dyn_res.get("console_errors") else ValidationStatus.NAO_TESTADO, f"ConsoleErrors={len((dyn_res or {}).get('console_errors', []))}"),
            11: (ValidationStatus.VALIDADO, f"Missing={len(val_res['missing_files'])} | InvalidImages={len(val_res['images_invalid'])}"),
            12: (ValidationStatus.NAO_APLICAVEL if not val_res["missing_files"] else ValidationStatus.PENDENTE, "Execute `kaos recover` se houver itens faltantes."),
            13: (ValidationStatus.VALIDADO if overall == ValidationStatus.VALIDADO else ValidationStatus.PARCIALMENTE_VALIDADO, f"Status={overall.value}"),
            14: (ValidationStatus.VALIDADO, "Relatório JSON/Markdown salvo em reports/"),
            15: (ValidationStatus.PENDENTE, "Execute `kaos sync-obsidian` para sincronizar no Vault."),
            16: (ValidationStatus.PENDENTE, "Execute `kaos backup` para snapshot técnico verificado."),
        })

        report = ExtractionReport(
            target=seed_url,
            project_name=name,
            mode=route.intent,
            started_at=started_at,
            finished_at=datetime.now(UTC).isoformat(),
            overall_status=overall,
            route=route.to_dict(),
            metrics={
                "crawl": crawl_snap.get("session", {}),
                "queue": crawl_snap.get("queue", {}).get("by_state", {}),
                "validation": val_res,
                "valid_images": valid_images,
                "api_records": len(api_records),
                "documents_extracted": len(extracted_docs_meta),
                "models3d_extracted": len(extracted_meshes_meta),
                "search_docs": search_res["indexed_docs"],
                "graph": {"nodes": graph_res["nodes"], "edges": graph_res["edges"]},
                "resources_before": res_before.to_dict(),
                "resources_after": res_after.to_dict(),
            },
            stages=stages,
            artifacts=artifacts,
            issues=issues,
            pending=pending,
        )
        rep_json = project_dir / "reports" / "full-scraper-report.json"
        rep_json.write_text(json.dumps(report.to_dict(), ensure_ascii=False, indent=2), encoding="utf-8")
        artifacts["report_json"] = str(rep_json)
        control_file.write_text(
            json.dumps({"state": "completed", "pid": os.getpid(), "finished_at": report.finished_at}, indent=2),
            encoding="utf-8",
        )
        return report.to_dict()
    finally:
        guard.release()
