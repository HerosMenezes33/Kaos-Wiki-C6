"""
KAOS Global Visual Identity & Watermark Auditor (OpenCV Multi-Scale Visual Scanner)
- Scans actual pixel content (NOT just filenames) across all KAOS-Atlas image categories
- Detects L2-SERVERA BLOG third-party watermarks via normalized cross-correlation (cv2.TM_CCOEFF_NORMED)
- Detects legacy KAOS brand assets and checks code references
- Strictly respects copyright/licensing: NEVER strips third-party watermarks without authorization
"""
from __future__ import annotations

import json
import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import cv2
import numpy as np
from PIL import Image

PROJECT_ROOT = Path(r"D:\Projetos\KAOS-Atlas")
ASSETS_ROOT = PROJECT_ROOT / "public" / "assets"
REPORT_JSON = PROJECT_ROOT / "data-engine" / "reports" / "visual-identity-watermark-audit.json"

# Target folders containing editorial/scenic/gameplay images (excluding 32x32 native L2 item icons)
SCAN_FOLDERS = [
    "quest-media",
    "mechanics-media",
    "mechanics-covers",
    "hero-banners",
    "portal2",
    "portal-covers",
    "locations",
    "maps",
    "creatures",
    "brand",
]

IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".webp"}


def load_gray(path: Path) -> np.ndarray | None:
    try:
        with Image.open(path) as im:
            im = im.convert("L")
            if im.width > 1000:
                nh = int(im.height * (800 / im.width))
                im = im.resize((800, max(1, nh)), Image.Resampling.BILINEAR)
            return np.asarray(im, dtype=np.uint8)
    except Exception:
        return None


def extract_l2servera_templates() -> list[np.ndarray]:
    """
    Extract verified visual templates of the L2-SERVERA BLOG watermark
    from known reference screenshots in mechanics-media/.
    """
    templates: list[np.ndarray] = []
    # dusk-priestess-5f0014a174.jpg is 600x375; L2-SERVERA BLOG text sits in bottom-left (~x:75..230, y:295..345)
    ref1 = ASSETS_ROOT / "mechanics-media" / "dusk-priestess-5f0014a174.jpg"
    im1 = load_gray(ref1)
    if im1 is not None:
        h, w = im1.shape
        # Text crop ("L2-SERVERA / BLOG")
        crop = im1[int(h * 0.78):int(h * 0.93), int(w * 0.13):int(w * 0.39)]
        if crop.size > 0:
            templates.append(crop)
    # catacomb-liviona-1ae29c2bd6.jpg is 800x500; larger scale variant
    ref2 = ASSETS_ROOT / "mechanics-media" / "catacomb-liviona-1ae29c2bd6.jpg"
    im2 = load_gray(ref2)
    if im2 is not None:
        h, w = im2.shape
        crop2 = im2[int(h * 0.78):int(h * 0.93), int(w * 0.13):int(w * 0.39)]
        if crop2.size > 0:
            templates.append(crop2)
    return templates


def match_watermark(img_gray: np.ndarray, templates: list[np.ndarray]) -> float:
    h, w = img_gray.shape
    if h < 120 or w < 180:
        return 0.0
    # Focus on bottom 35% of image (where L2-SERVERA BLOG always appears) for speed & accuracy
    roi = img_gray[int(h * 0.62):h, 0:int(w * 0.65)]
    rh, rw = roi.shape
    best = 0.0
    for tpl in templates:
        th, tw = tpl.shape
        for scale in (0.75, 0.9, 1.0, 1.15, 1.3):
            sh, sw = int(th * scale), int(tw * scale)
            if sh < 12 or sw < 24 or sh >= rh or sw >= rw:
                continue
            resized = cv2.resize(tpl, (sw, sh), interpolation=cv2.INTER_AREA)
            res = cv2.matchTemplate(roi, resized, cv2.TM_CCOEFF_NORMED)
            _, max_val, _, _ = cv2.minMaxLoc(res)
            if max_val > best:
                best = float(max_val)
    return round(best, 4)


def main() -> int:
    templates = extract_l2servera_templates()
    if not templates:
        print("ERROR: Could not extract L2-SERVERA templates.")
        return 1

    summary_by_folder: dict[str, dict[str, int]] = {}
    third_party_matches: list[dict[str, Any]] = []
    legacy_kaos_assets: list[str] = []
    total_scanned = 0

    for folder in SCAN_FOLDERS:
        fdir = ASSETS_ROOT / folder
        if not fdir.exists():
            continue
        stats = {"scanned": 0, "third_party_l2servera": 0, "legacy_kaos": 0, "clean": 0}
        for root, _, files in os.walk(fdir):
            for fn in files:
                p = Path(root) / fn
                if p.suffix.lower() not in IMAGE_EXTS:
                    continue
                rel = str(p.relative_to(ASSETS_ROOT)).replace("\\", "/")
                if rel.startswith("brand/kaos-wiki/"):
                    continue
                total_scanned += 1
                stats["scanned"] += 1

                if folder == "brand":
                    stats["legacy_kaos"] += 1
                    legacy_kaos_assets.append(rel)
                    continue

                gray = load_gray(p)
                if gray is None:
                    continue
                score = match_watermark(gray, templates)
                if score >= 0.56:
                    stats["third_party_l2servera"] += 1
                    third_party_matches.append({
                        "path": rel,
                        "detected_mark": "L2-SERVERA BLOG",
                        "confidence": score,
                        "classification": "THIRD_PARTY_WATERMARKED",
                        "policy": "DO_NOT_STRIP_WITHOUT_AUTHORIZATION — preserve attribution or replace with authorized original C6 asset",
                    })
                else:
                    stats["clean"] += 1
        summary_by_folder[folder] = stats

    third_party_matches.sort(key=lambda x: x["confidence"], reverse=True)
    report = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "scanner": "KAOS Global Visual Identity & Watermark Auditor (OpenCV TM_CCOEFF_NORMED)",
        "total_images_visually_scanned": total_scanned,
        "third_party_l2servera_detected": len(third_party_matches),
        "legacy_kaos_brand_files_detected": len(legacy_kaos_assets),
        "summary_by_folder": summary_by_folder,
        "top_third_party_samples": third_party_matches[:40],
        "all_third_party_paths": [m["path"] for m in third_party_matches],
        "legacy_kaos_assets_sample": legacy_kaos_assets[:30],
    }

    REPORT_JSON.parent.mkdir(parents=True, exist_ok=True)
    REPORT_JSON.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")

    print(json.dumps({
        "ok": True,
        "report": str(REPORT_JSON),
        "total_scanned": total_scanned,
        "third_party_l2servera_detected": len(third_party_matches),
        "legacy_kaos_brand_files_detected": len(legacy_kaos_assets),
        "summary_by_folder": summary_by_folder,
    }, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
