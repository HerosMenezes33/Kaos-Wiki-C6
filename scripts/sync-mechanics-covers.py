"""Sync all 129 individual editorial article covers and metadata from L2Servera-Local into KAOS Wiki.

Reads directly from D:\\KAOS-Research\\L2Servera-Local (live mirror :8094 + original/ + manifests/)
and populates:
  - public/assets/mechanics-covers/  (deduplicated by SHA-256, verified magic bytes & dimensions)
  - src/data/mechanics-editorial-catalog.json  (129/129 slug -> individual cover + catalog order + clean excerpt)
"""
from __future__ import annotations

import hashlib
import json
import re
import shutil
import urllib.request
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlsplit

from bs4 import BeautifulSoup
from PIL import Image

KAOS_ROOT = Path(r"D:\Projetos\KAOS-Atlas")
RESEARCH_ROOT = Path(r"D:\KAOS-Research")
MIRROR_ORIG = RESEARCH_ROOT / "L2Servera-Local" / "original"
ASSETS_MANIFEST = RESEARCH_ROOT / "manifests" / "assets-manifest.jsonl"
DOCS_MANIFEST = RESEARCH_ROOT / "manifests" / "documents-manifest.jsonl"
MECHANICS_JSON = KAOS_ROOT / "src" / "data" / "mechanics.json"

OUT_COVERS_DIR = KAOS_ROOT / "public" / "assets" / "mechanics-covers"
OUT_CATALOG_JSON = KAOS_ROOT / "src" / "data" / "mechanics-editorial-catalog.json"


def pkey(url: str) -> str:
    return urlsplit(url).path.rstrip("/") or "/"


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def build_local_asset_index() -> dict[str, Path]:
    idx: dict[str, Path] = {}
    if ASSETS_MANIFEST.is_file():
        with ASSETS_MANIFEST.open(encoding="utf-8-sig") as f:
            for line in f:
                if not line.strip():
                    continue
                r = json.loads(line)
                if r.get("status") == "done" and r.get("local_path"):
                    lp = Path(r["local_path"])
                    if lp.is_file() and lp.stat().st_size > 0:
                        idx[pkey(r["url"])] = lp
    for jf in ("manifest.json", "extra-assets.jsonl"):
        p = MIRROR_ORIG / jf
        if not p.is_file():
            continue
        recs = (
            json.loads(p.read_text(encoding="utf-8"))
            if jf.endswith(".json")
            else [json.loads(l) for l in p.read_text(encoding="utf-8").splitlines() if l.strip()]
        )
        for r in recs:
            if r.get("file"):
                lp = MIRROR_ORIG / r["file"]
                if lp.is_file() and lp.stat().st_size > 0:
                    idx[pkey(r["url"])] = lp
    return idx


def build_docs_by_slug() -> dict[str, dict]:
    out: dict[str, dict] = {}
    if DOCS_MANIFEST.is_file():
        with DOCS_MANIFEST.open(encoding="utf-8-sig") as f:
            for line in f:
                if not line.strip():
                    continue
                d = json.loads(line)
                if d.get("lang") == "en" and d.get("section") == "about_game":
                    slug = d["url"].rstrip("/").split("/")[-1]
                    out[slug] = d
    return out


def unwrap_mirror_url(raw_u: str) -> tuple[str, str]:
    sp = urlsplit(raw_u)
    qs = parse_qs(sp.query)
    if sp.path == "/asset":
        pth = unquote(qs.get("path", [""])[0])
        return pth, "https://l2-servera.com" + pth
    if sp.path in ("/original-asset", "/missing"):
        full = unquote(qs.get("url", [""])[0])
        return pkey(full), full
    return pkey(raw_u), raw_u


def find_body_wide_image(doc: dict | None, local_idx: dict[str, Path]) -> tuple[Path, int, int, str] | None:
    if not doc or not doc.get("raw_html_path"):
        return None
    rp = Path(doc["raw_html_path"])
    if not rp.is_file():
        return None
    soup = BeautifulSoup(rp.read_text(encoding="utf-8", errors="replace"), "lxml")
    for im in soup.find_all("img"):
        u = im.get("src") or im.get("data-src") or ""
        if not u or "blog-pic" in u or u.startswith("data:"):
            continue
        lp = local_idx.get(pkey(u))
        if not lp or not lp.is_file():
            continue
        try:
            with Image.open(lp) as pil:
                w, h = pil.size
            if w >= 240 and h >= 130:
                return lp, w, h, u
        except Exception:
            continue
    return None


def main() -> int:
    local_idx = build_local_asset_index()
    docs_by_slug = build_docs_by_slug()
    mechanics = json.loads(MECHANICS_JSON.read_text(encoding="utf-8"))
    kaos_slugs = {a["slug"] for a in mechanics["articles"]}

    # Clean output directory to prevent stale orphaned covers
    OUT_COVERS_DIR.mkdir(parents=True, exist_ok=True)
    for old in OUT_COVERS_DIR.iterdir():
        if old.is_file():
            old.unlink()

    sha_to_web: dict[str, str] = {}
    entries: dict[str, dict] = {}
    stats = {
        "total": 0,
        "l2servera_card_cover": 0,
        "l2servera_article_body": 0,
        "l2servera_default_blog_pic": 0,
        "unique_cover_files": 0,
    }

    order_counter = 0
    for pg in range(1, 12):
        path = "/en/kategorii/ob-igre" if pg == 1 else f"/en/kategorii/ob-igre/page/{pg}"
        html = urllib.request.urlopen(f"http://127.0.0.1:8094{path}", timeout=15).read().decode("utf-8", "replace")
        soup = BeautifulSoup(html, "lxml")
        for card in soup.select("a.svc-card"):
            href = card.get("href", "")
            slug = href.rstrip("/").split("/")[-1]
            if slug not in kaos_slugs:
                continue
            order_counter += 1
            img = card.select_one("img.svc-img") or card.select_one("img")
            exc_el = card.select_one(".svc-exc")
            excerpt = re.sub(r"\s+", " ", exc_el.get_text(" ", strip=True)).strip() if exc_el else ""

            # Choose best local resolution from srcset + src (prefer ~640-1280px crisp 16:9)
            best: tuple[int, Path, int, int, str, bool] | None = None
            if img:
                raws: list[str] = []
                if img.get("srcset"):
                    for part in img["srcset"].split(","):
                        toks = part.strip().split()
                        if toks:
                            raws.append(toks[0])
                if img.get("src"):
                    raws.append(img["src"])
                for raw_u in raws:
                    rel_p, full_u = unwrap_mirror_url(raw_u)
                    lf = local_idx.get(rel_p.rstrip("/") or "/")
                    if not lf or not lf.is_file():
                        continue
                    try:
                        with Image.open(lf) as pil:
                            w, h = pil.size
                    except Exception:
                        continue
                    is_blog_pic = "blog-pic" in rel_p.lower()
                    # Prefer 640..1280px wide crisp card covers (don't overshoot if 1280 exists)
                    score = min(w, 1280)
                    if best is None or score > best[0]:
                        best = (score, lf, w, h, full_u, is_blog_pic)

            if best is None:
                raise RuntimeError(f"Missing local cover for slug={slug}")

            _, src_file, nat_w, nat_h, orig_url, is_blog_pic = best
            cover_source = "l2servera-default-blog-pic" if is_blog_pic else "l2servera-card-cover"

            digest = sha256_file(src_file)
            if digest in sha_to_web:
                web_path = sha_to_web[digest]
            else:
                ext = src_file.suffix.lower() or ".webp"
                safe_slug = "l2servera-blog-default" if cover_source == "l2servera-default-blog-pic" else re.sub(r"[^a-z0-9-]+", "-", slug.lower()).strip("-")[:56]
                dest_name = f"{safe_slug}-{digest[:8]}{ext}"
                dest_file = OUT_COVERS_DIR / dest_name
                shutil.copy2(src_file, dest_file)
                # Verify readable image after copy
                with Image.open(dest_file) as verify_im:
                    verify_im.verify()
                web_path = f"/assets/mechanics-covers/{dest_name}"
                sha_to_web[digest] = web_path

            entries[slug] = {
                "slug": slug,
                "catalogOrder": order_counter,
                "coverUrl": web_path,
                "coverSource": cover_source,
                "originalUrl": orig_url,
                "naturalWidth": nat_w,
                "naturalHeight": nat_h,
                "aspectRatio": round(nat_w / max(1, nat_h), 3),
                "sha256": digest,
                "excerpt": excerpt,
            }
            stats["total"] += 1
            if cover_source == "l2servera-card-cover":
                stats["l2servera_card_cover"] += 1
            elif cover_source == "l2servera-article-body":
                stats["l2servera_article_body"] += 1
            else:
                stats["l2servera_default_blog_pic"] += 1

    missing = sorted(kaos_slugs - set(entries.keys()))
    if missing:
        raise RuntimeError(f"Unmatched KAOS slugs ({len(missing)}): {missing[:10]}")

    stats["unique_cover_files"] = len(sha_to_web)
    payload = {
        "schemaVersion": 1,
        "source": "D:\\KAOS-Research\\L2Servera-Local (/en/kategorii/ob-igre/ pages 1..11)",
        "stats": stats,
        "bySlug": entries,
    }
    OUT_CATALOG_JSON.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("SYNC_MECHANICS_COVERS_OK", json.dumps(stats, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
