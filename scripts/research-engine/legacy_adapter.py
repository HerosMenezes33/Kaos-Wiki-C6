"""Legacy checkpoint and manifest importer for KAOS Research Engine.

Imports all previously validated checkpoints, manifests, and audit logs from
D:\\KAOS-Research without re-downloading any already verified local files.
"""
from __future__ import annotations

import json
import mimetypes
import urllib.request
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, unquote, urldefrag, urlsplit

from storage import (
    ASSET_EXTENSIONS,
    ResearchStorage,
    canonical_path_key,
)

DISALLOWED_PATH_FRAGMENTS = (
    "/cgi-bin/",
    "/wp-admin/",
    "/out/",
    "/search/",
    "/author/",
    "/users/",
    "/filter/",
    "/comments/",
    "/404/",
    "/lineage/",
    "/blog-lineage-2/",
    "/xmlrpc.php",
    "/wlwmanifest.xml",
)

HIGH_PRIORITY_SECTIONS = {
    "about_game",
    "quests",
    "skills",
    "skill_desc",
    "locations",
    "hub",
    "augments",
    "castles",
    "clan_halls",
    "skill_books",
    "clans",
    "lore",
    "chronicles",
    "servers",
    "pages",
    "rates",
}


def is_robots_disallowed_l2servera(url: str) -> bool:
    p = urlsplit(url)
    path_low = p.path.lower()
    if any(frag in path_low for frag in DISALLOWED_PATH_FRAGMENTS):
        return True
    if path_low.endswith("/trackback") or path_low.endswith("/embed") or "/comment-" in path_low:
        return True
    q = p.query.lower()
    if any(k in q for k in ("cat=", "s=", "utm_", "openstat=")):
        return True
    return False


def _section_priority(lang: str | None, section: str | None) -> int:
    is_en = (lang or "").lower() == "en"
    is_high = (section or "").lower() in HIGH_PRIORITY_SECTIONS
    if is_en and is_high:
        return 20
    if is_en:
        return 30
    if is_high:
        return 50
    return 70


def _unwrap_missing_url(raw_u: str) -> str:
    if raw_u.startswith("/missing?"):
        qs = parse_qs(urlsplit(raw_u).query)
        target = unquote(qs.get("url", [""])[0])
        return urldefrag(target.strip())[0]
    return urldefrag(raw_u.strip())[0]


def _classify_l2servera_url(url: str) -> str:
    p = urlsplit(url)
    ext = Path(p.path).suffix.lower()
    if ext in ASSET_EXTENSIONS:
        return "asset"
    return "full_page"


class LegacyL2ServeraAdapter:
    """Imports existing L2Servera manifests, original mirror files, and audits."""

    def __init__(self, research_root: Path, mirror_root: Path) -> None:
        self.research_root = Path(research_root)
        self.mirror_root = Path(mirror_root)
        self.original_dir = self.mirror_root / "original"
        self.manifests_dir = self.research_root / "manifests"

    def import_all(
        self,
        storage: ResearchStorage,
        *,
        include_live_audit_url: str | None = "http://127.0.0.1:8094/audit",
        include_missing_pages_from_audit: bool = False,
    ) -> dict[str, Any]:
        stats: dict[str, int] = {
            "manifest_json_validated": 0,
            "manifest_json_errors": 0,
            "full_pages_validated": 0,
            "extra_assets_validated": 0,
            "extra_assets_permanent_404": 0,
            "extra_assets_retry_queued": 0,
            "assets_manifest_validated": 0,
            "documents_manifest_total": 0,
            "documents_already_full": 0,
            "documents_enqueued_full": 0,
            "browser_audit_assets_enqueued": 0,
            "audit_all_assets_enqueued": 0,
            "audit_all_pages_enqueued": 0,
            "live_audit_assets_enqueued": 0,
            "skipped_disallowed_or_external": 0,
        }

        validated_asset_paths: set[str] = set()
        validated_full_paths: set[str] = set()

        # 1. original/manifest.json (base frontend assets + seed full HTML)
        m_path = self.original_dir / "manifest.json"
        if m_path.is_file():
            records = json.loads(m_path.read_text(encoding="utf-8"))
            for r in records:
                url = urldefrag((r.get("url") or "").strip())[0]
                if not url:
                    continue
                fname = r.get("file")
                if fname:
                    fpath = self.original_dir / fname
                    if fpath.is_file() and fpath.stat().st_size > 0:
                        ctype = r.get("type") or mimetypes.guess_type(str(fpath))[0]
                        kind = "full_page" if ctype == "text/html" else "asset"
                        if storage.upsert_validated_item(
                            url=url,
                            kind=kind,
                            local_path=str(fpath),
                            size_bytes=r.get("bytes") or fpath.stat().st_size,
                            sha256=None,
                            content_type=ctype,
                            source_origin="legacy_manifest_json",
                            priority=15,
                        ):
                            stats["manifest_json_validated"] += 1
                        if kind == "full_page":
                            validated_full_paths.add(canonical_path_key(url))
                        else:
                            validated_asset_paths.add(canonical_path_key(url))
                elif r.get("error"):
                    err = str(r["error"])
                    kind = _classify_l2servera_url(url)
                    if "404" in err or "410" in err:
                        storage.enqueue(
                            url=url, kind=kind, priority=95, source_origin="legacy_manifest_json",
                            state="failed", error=err, http_status=404,
                        )
                    else:
                        storage.enqueue(
                            url=url, kind=kind, priority=15, source_origin="legacy_manifest_json",
                            state="pending", error=err,
                        )
                    stats["manifest_json_errors"] += 1

        # 2. original/full-pages.jsonl (previously recovered full HTML pages)
        fp_path = self.original_dir / "full-pages.jsonl"
        if fp_path.is_file():
            for line in fp_path.read_text(encoding="utf-8", errors="replace").splitlines():
                if not line.strip():
                    continue
                try:
                    r = json.loads(line)
                except ValueError:
                    continue
                url = urldefrag((r.get("url") or "").strip())[0]
                fname = r.get("file")
                if not url or not fname:
                    continue
                fpath = self.original_dir / fname
                if fpath.is_file() and fpath.stat().st_size > 0:
                    if storage.upsert_validated_item(
                        url=url,
                        kind="full_page",
                        local_path=str(fpath),
                        size_bytes=r.get("bytes") or fpath.stat().st_size,
                        sha256=r.get("sha256"),
                        content_type="text/html",
                        source_origin="legacy_full_pages",
                        priority=30,
                    ):
                        stats["full_pages_validated"] += 1
                    validated_full_paths.add(canonical_path_key(url))

        # 3. original/extra-assets.jsonl (previously recovered extra assets + logged errors)
        ea_path = self.original_dir / "extra-assets.jsonl"
        if ea_path.is_file():
            for line in ea_path.read_text(encoding="utf-8", errors="replace").splitlines():
                if not line.strip():
                    continue
                try:
                    r = json.loads(line)
                except ValueError:
                    continue
                url = urldefrag((r.get("url") or "").strip())[0]
                if not url:
                    continue
                fname = r.get("file")
                if fname:
                    fpath = self.original_dir / fname
                    if fpath.is_file() and fpath.stat().st_size > 0:
                        ctype = r.get("type") or mimetypes.guess_type(str(fpath))[0]
                        if storage.upsert_validated_item(
                            url=url,
                            kind="asset",
                            local_path=str(fpath),
                            size_bytes=r.get("bytes") or fpath.stat().st_size,
                            sha256=r.get("sha256"),
                            content_type=ctype,
                            source_origin="legacy_extra_assets",
                            priority=10,
                        ):
                            stats["extra_assets_validated"] += 1
                        validated_asset_paths.add(canonical_path_key(url))
                elif r.get("error"):
                    err = str(r["error"])
                    if "404" in err or "410" in err:
                        if storage.enqueue(
                            url=url, kind="asset", priority=95, source_origin="legacy_extra_assets",
                            state="failed", error=err, http_status=404,
                        ):
                            stats["extra_assets_permanent_404"] += 1
                    else:
                        if storage.enqueue(
                            url=url, kind="asset", priority=12, source_origin="legacy_extra_assets",
                            state="pending", error=err,
                        ):
                            stats["extra_assets_retry_queued"] += 1

        # 4. manifests/assets-manifest.jsonl (12,690 discovered assets; 12,664 validated local files)
        am_path = self.manifests_dir / "assets-manifest.jsonl"
        if am_path.is_file():
            with am_path.open(encoding="utf-8-sig", errors="replace") as f:
                for line in f:
                    if not line.strip():
                        continue
                    try:
                        r = json.loads(line)
                    except ValueError:
                        continue
                    if r.get("status") != "done":
                        continue
                    url = urldefrag((r.get("url") or "").strip())[0]
                    lpath_str = r.get("local_path")
                    if not url or not lpath_str:
                        continue
                    lpath = Path(lpath_str)
                    if lpath.is_file() and lpath.stat().st_size > 0:
                        if storage.upsert_validated_item(
                            url=url,
                            kind="asset",
                            local_path=str(lpath),
                            size_bytes=int(r.get("byte_size") or lpath.stat().st_size),
                            sha256=r.get("sha256"),
                            content_type=r.get("content_type"),
                            source_origin="assets_manifest",
                            priority=20,
                        ):
                            stats["assets_manifest_validated"] += 1
                        validated_asset_paths.add(canonical_path_key(url))

        storage.commit()

        # 5. manifests/documents-manifest.jsonl (all 26,706 canonical archive routes)
        dm_path = self.manifests_dir / "documents-manifest.jsonl"
        if dm_path.is_file():
            seen_doc_paths: set[str] = set()
            with dm_path.open(encoding="utf-8-sig", errors="replace") as f:
                for line in f:
                    if not line.strip():
                        continue
                    try:
                        d = json.loads(line)
                    except ValueError:
                        continue
                    url = urldefrag((d.get("url") or "").strip())[0]
                    raw_path = d.get("raw_html_path")
                    if not url or not raw_path or not Path(raw_path).is_file():
                        continue
                    sp = urlsplit(url)
                    if sp.hostname != "l2-servera.com" or sp.scheme != "https":
                        continue
                    pk = canonical_path_key(url)
                    if pk in seen_doc_paths:
                        continue
                    seen_doc_paths.add(pk)
                    stats["documents_manifest_total"] += 1
                    if pk in validated_full_paths:
                        stats["documents_already_full"] += 1
                        continue
                    if is_robots_disallowed_l2servera(url):
                        stats["skipped_disallowed_or_external"] += 1
                        continue
                    prio = _section_priority(d.get("lang"), d.get("section"))
                    if storage.enqueue(
                        url=url,
                        kind="full_page",
                        priority=prio,
                        source_origin=f"documents_manifest:{d.get('lang')}:{d.get('section')}",
                    ):
                        stats["documents_enqueued_full"] += 1

        # 6. browser-audit/results.jsonl (highest priority missing assets visible in browser)
        ba_path = self.mirror_root / "browser-audit" / "results.jsonl"
        if ba_path.is_file():
            for line in ba_path.read_text(encoding="utf-8", errors="replace").splitlines():
                if not line.strip():
                    continue
                try:
                    r = json.loads(line)
                except ValueError:
                    continue
                for failed in r.get("failed") or []:
                    target = _unwrap_missing_url(failed.get("url", ""))
                    if not target:
                        continue
                    sp = urlsplit(target)
                    if sp.hostname != "l2-servera.com" or sp.scheme != "https" or is_robots_disallowed_l2servera(target):
                        stats["skipped_disallowed_or_external"] += 1
                        continue
                    if _classify_l2servera_url(target) == "asset":
                        pk = canonical_path_key(target)
                        if pk in validated_asset_paths:
                            continue
                        if storage.enqueue(
                            url=target, kind="asset", priority=5, source_origin="browser_audit"
                        ):
                            stats["browser_audit_assets_enqueued"] += 1

        # 7. audit-all.jsonl (missing assets across all 26,706 routes)
        aa_path = self.mirror_root / "audit-all.jsonl"
        if aa_path.is_file():
            with aa_path.open(encoding="utf-8", errors="replace") as f:
                for line in f:
                    if not line.strip():
                        continue
                    try:
                        r = json.loads(line)
                    except ValueError:
                        continue
                    for item in r.get("missing") or []:
                        target = _unwrap_missing_url(item.get("url", ""))
                        if not target:
                            continue
                        sp = urlsplit(target)
                        if sp.hostname != "l2-servera.com" or sp.scheme != "https" or is_robots_disallowed_l2servera(target):
                            stats["skipped_disallowed_or_external"] += 1
                            continue
                        kind = _classify_l2servera_url(target)
                        pk = canonical_path_key(target)
                        if kind == "asset":
                            if pk in validated_asset_paths:
                                continue
                            if storage.enqueue(
                                url=target, kind="asset", priority=10, source_origin="audit_all"
                            ):
                                stats["audit_all_assets_enqueued"] += 1
                        elif include_missing_pages_from_audit:
                            if pk in validated_full_paths:
                                continue
                            if storage.enqueue(
                                url=target, kind="full_page", priority=60, source_origin="audit_all"
                            ):
                                stats["audit_all_pages_enqueued"] += 1

        # 8. Optional live http://127.0.0.1:8094/audit sync
        if include_live_audit_url:
            try:
                with urllib.request.urlopen(include_live_audit_url, timeout=8) as resp:
                    aud = json.loads(resp.read().decode("utf-8"))
                for raw_u in aud.get("missing") or []:
                    target = urldefrag(raw_u.strip())[0]
                    sp = urlsplit(target)
                    if sp.hostname != "l2-servera.com" or sp.scheme != "https" or is_robots_disallowed_l2servera(target):
                        continue
                    if _classify_l2servera_url(target) == "asset":
                        pk = canonical_path_key(target)
                        if pk in validated_asset_paths:
                            continue
                        if storage.enqueue(
                            url=target, kind="asset", priority=8, source_origin="live_audit_8094"
                        ):
                            stats["live_audit_assets_enqueued"] += 1
            except Exception:
                pass

        storage.commit()
        storage.set_meta("last_legacy_import", stats)
        return stats
