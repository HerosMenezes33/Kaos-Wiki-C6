#!/usr/bin/env python3
"""
KAOS Illustrated Quest Standard — Step-Bound Media Enrichment & Audit Pipeline
Extracts authorized local screenshots and maps from D:/KAOS-Research (read-only)
for ALL 341 Interlude C6 quests (including Pleas of Pixies #266), binds each
image to its corresponding step order (never a generic gallery), deduplicates
into public/assets/quest-media/ (zero hotlinks), and generates:
  - src/data/quest-step-media.json
  - data-engine/reports/quests-illustrated-audit.json
  - data-engine/reports/quests-illustrated-audit.md
"""
from __future__ import annotations

import hashlib
import json
import os
import re
import shutil
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from bs4 import BeautifulSoup

PROJECT_ROOT = Path(r"D:\Projetos\KAOS-Atlas")
RESEARCH_DB = Path(r"D:\KAOS-Research\l2-servera-knowledge.sqlite")
RECONCILED_JSON = PROJECT_ROOT / "src" / "data" / "quests-reconciled.json"
OUT_MEDIA_JSON = PROJECT_ROOT / "src" / "data" / "quest-step-media.json"
OUT_AUDIT_JSON = PROJECT_ROOT / "data-engine" / "reports" / "quests-illustrated-audit.json"
OUT_AUDIT_MD = PROJECT_ROOT / "data-engine" / "reports" / "quests-illustrated-audit.md"
MEDIA_OUT_DIR = PROJECT_ROOT / "public" / "assets" / "quest-media"

LOCAL_MIRROR_ORIG = Path(r"D:\KAOS-Research\L2Servera-Local\original")
EXTRACTION_IMGS = Path(r"D:\KAOS-Research\extraction\assets\images")
EXTRACTION_MAPS = Path(r"D:\KAOS-Research\extraction\assets\maps")


def build_media_lookup() -> dict[str, Path]:
    lookup: dict[str, Path] = {}
    for folder in (EXTRACTION_IMGS, EXTRACTION_MAPS, LOCAL_MIRROR_ORIG):
        if not folder.exists():
            continue
        for p in folder.iterdir():
            if not p.is_file():
                continue
            name = p.name.lower()
            lookup.setdefault(name, p)
            base_ext = re.sub(r"__[0-9a-f]{6,12}(\.[a-z0-9]+)$", r"\1", name)
            lookup.setdefault(base_ext, p)
            no_pref = re.sub(r"^[0-9a-f]{12,20}_", "", name)
            lookup.setdefault(no_pref, p)
    return lookup


def copy_quest_image(src_url: str, lookup: dict[str, Path], cache: dict[str, str]) -> str | None:
    if not src_url:
        return None
    clean = src_url.split("?")[0].split("#")[0]
    fname = os.path.basename(clean).lower()
    if not fname or fname.endswith(".svg"):
        return None
    if fname in cache:
        return cache[fname]
    src_path = lookup.get(fname)
    if not src_path:
        no_dim = re.sub(r"-\d+x\d+(\.[a-z0-9]+)$", r"\1", fname)
        src_path = lookup.get(no_dim)
    if not src_path or not src_path.exists():
        return None
    MEDIA_OUT_DIR.mkdir(parents=True, exist_ok=True)
    h = hashlib.sha256(src_path.read_bytes()).hexdigest()[:10]
    stem = re.sub(r"[^a-z0-9_-]+", "-", Path(fname).stem.lower()).strip("-")[:44] or "quest"
    ext = src_path.suffix.lower() or ".jpg"
    dest_name = f"{stem}-{h}{ext}"
    dest_path = MEDIA_OUT_DIR / dest_name
    if not dest_path.exists():
        shutil.copy2(src_path, dest_path)
    pub = f"/assets/quest-media/{dest_name}"
    cache[fname] = pub
    return pub


def is_screenshot_or_map(img_tag) -> bool:
    src = (img_tag.get("src") or "").lower()
    if not src:
        return False
    w_raw = str(img_tag.get("width") or "")
    h_raw = str(img_tag.get("height") or "")
    w = int(w_raw) if w_raw.isdigit() else 0
    h = int(h_raw) if h_raw.isdigit() else 0
    # Exclude 32x32 item/skill/adena inline icons
    if (w > 0 and w <= 48) or (h > 0 and h <= 48):
        return False
    if any(k in src for k in ("adena.png", "weapon_", "armor_", "etc_", "accessary_", "skill0", "skill1")):
        return False
    return True


def normalize_slug(raw: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", (raw or "").lower()).strip("-")


def extract_step_bound_media(
    html: str,
    quest_steps_count: int,
    lookup: dict[str, Path],
    cache: dict[str, str],
) -> tuple[dict[str, list[dict]], int, int]:
    """
    Walks paragraphs/headings/figures in source HTML in order.
    Detects numbered step markers ('1.', '2.', '3.', 'Step 1', etc.) and binds
    every screenshot/map image directly to the corresponding step order, clamped
    into [1..quest_steps_count] so images always appear inside the exact step card!
    """
    soup = BeautifulSoup(html or "", "html.parser")
    max_step = max(1, quest_steps_count)
    current_step = 1
    found_numbered = False
    img_seq = 0
    by_step: dict[str, list[dict]] = {}
    migrated = 0
    missing = 0

    for el in soup.find_all(["p", "h2", "h3", "li", "figure", "div"]):
        if el.name == "div" and el.find(["p", "h2", "h3", "li"]):
            continue
        txt = re.sub(r"\s+", " ", el.get_text(" ", strip=True).replace("\u00a0", " ")).strip()
        m_num = re.match(r"^(?:step\s*)?(\d{1,2})[.)\s-]+", txt, re.I)
        if m_num:
            num = int(m_num.group(1))
            if 1 <= num <= 40:
                current_step = num
                found_numbered = True

        for img in el.find_all("img", recursive=True):
            # Avoid double-counting nested figure>p>img
            if el.name == "figure" and img.find_parent("p") is not None:
                continue
            if not is_screenshot_or_map(img):
                continue
            src = img.get("src") or ""
            alt = (img.get("alt") or "").strip()
            local_url = copy_quest_image(src, lookup, cache)
            if not local_url:
                missing += 1
                continue

            img_seq += 1
            # Map source step number proportionally if source has more steps than client journal steps
            if found_numbered:
                target_step = min(max_step, max(1, current_step))
            else:
                target_step = min(max_step, img_seq)

            key = str(target_step)
            bucket = by_step.setdefault(key, [])
            if not any(x["src"] == local_url for x in bucket):
                caption = alt or f"Etapa {target_step} — Referência visual Interlude C6"
                bucket.append({"src": local_url, "alt": caption, "caption": caption})
                migrated += 1

    return by_step, migrated, missing


def main() -> None:
    reconciled = json.loads(RECONCILED_JSON.read_text(encoding="utf-8"))
    quests = reconciled.get("quests", [])
    lookup = build_media_lookup()
    cache: dict[str, str] = {}

    conn = sqlite3.connect(f"file:{RESEARCH_DB.as_posix()}?mode=ro", uri=True)
    posts = conn.execute(
        "SELECT id, slug, title, link, content_html FROM posts WHERE primary_section='quests'"
    ).fetchall()
    conn.close()

    posts_by_slug: dict[str, tuple] = {}
    for p in posts:
        posts_by_slug[normalize_slug(p[1])] = p
        # Also index last segment of link
        m = re.search(r"/([^/]+)/?$", p[3] or "")
        if m:
            posts_by_slug.setdefault(normalize_slug(m.group(1)), p)

    by_quest_id: dict[str, dict] = {}
    audit_rows: list[dict] = []
    quests_with_media = 0
    total_imgs_migrated = 0
    total_imgs_missing = 0

    for q in quests:
        qid = int(q["gameQuestId"])
        slug = q.get("slug") or ""
        src_url = q.get("sourceUrl") or ""
        url_slug = ""
        m_u = re.search(r"/([^/]+)/?$", src_url)
        if m_u:
            url_slug = normalize_slug(m_u.group(1))
        name_slug = normalize_slug(q.get("nameEn") or "")

        matched = (
            posts_by_slug.get(normalize_slug(slug))
            or posts_by_slug.get(url_slug)
            or posts_by_slug.get(name_slug)
        )
        steps_count = len(q.get("steps") or [])

        if matched:
            step_media, mig, miss = extract_step_bound_media(matched[4], steps_count, lookup, cache)
            total_imgs_migrated += mig
            total_imgs_missing += miss
            if mig > 0:
                quests_with_media += 1
                by_quest_id[str(qid)] = {
                    "questId": qid,
                    "slug": slug,
                    "sourcePostId": int(matched[0]),
                    "sourceUrl": matched[3],
                    "imagesCount": mig,
                    "steps": step_media,
                }
            audit_rows.append({
                "questId": qid,
                "slug": slug,
                "nameEn": q.get("nameEn"),
                "matchedSourcePostId": int(matched[0]),
                "stepsCount": steps_count,
                "stepImagesMigrated": mig,
                "stepImagesMissing": miss,
                "illustratedSteps": len(step_media),
            })
        else:
            audit_rows.append({
                "questId": qid,
                "slug": slug,
                "nameEn": q.get("nameEn"),
                "matchedSourcePostId": None,
                "stepsCount": steps_count,
                "stepImagesMigrated": 0,
                "stepImagesMissing": 0,
                "illustratedSteps": 0,
            })

    summary = {
        "totalReconciledQuests": len(quests),
        "totalSourceQuestPosts": len(posts),
        "questsMatchedToSource": sum(1 for r in audit_rows if r["matchedSourcePostId"] is not None),
        "questsWithStepIllustrations": quests_with_media,
        "totalStepImagesMigratedLocally": total_imgs_migrated,
        "totalStepImagesMissingInLocalMirror": total_imgs_missing,
        "uniqueQuestMediaFiles": len(set(cache.values())),
    }

    OUT_MEDIA_JSON.write_text(
        json.dumps(
            {
                "schemaVersion": 1,
                "standard": "KAOS Illustrated Quest Standard",
                "chronicle": "interlude-c6",
                "generatedAt": datetime.now(timezone.utc).isoformat(),
                "stats": summary,
                "byQuestId": by_quest_id,
            },
            ensure_ascii=False,
        ),
        encoding="utf-8",
    )

    OUT_AUDIT_JSON.write_text(
        json.dumps(
            {
                "generatedAt": datetime.now(timezone.utc).isoformat(),
                "summary": summary,
                "quests": audit_rows,
            },
            indent=2,
            ensure_ascii=False,
        ),
        encoding="utf-8",
    )

    pixies = next((r for r in audit_rows if r["questId"] == 266), None)
    md = [
        "# KAOS Wiki — Auditoria de Quests Ilustradas Interlude C6",
        "",
        f"- **Quests reconciliadas no catálogo C6:** {summary['totalReconciledQuests']}",
        f"- **Quests vinculadas aos artigos L2-Servera:** {summary['questsMatchedToSource']}",
        f"- **Quests com screenshots/mapas vinculados às etapas:** {summary['questsWithStepIllustrations']}",
        f"- **Total de imagens inseridas diretamente nas etapas (0 hotlinks):** {summary['totalStepImagesMigratedLocally']} ({summary['uniqueQuestMediaFiles']} arquivos únicos em `public/assets/quest-media/`)",
        f"- **Imagens ausentes na extração local (registradas sem substitutos):** {summary['totalStepImagesMissingInLocalMirror']}",
        "",
        "## Caso de Referência — `Pleas of Pixies` (#266)",
        f"- {json.dumps(pixies, ensure_ascii=False) if pixies else 'Não encontrado'}",
    ]
    OUT_AUDIT_MD.write_text("\n".join(md), encoding="utf-8")

    print("OK: Enriched Illustrated Quests!")
    print(json.dumps(summary, indent=2))
    print("PLEAS OF PIXIES (#266):", json.dumps(by_quest_id.get("266"), indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
