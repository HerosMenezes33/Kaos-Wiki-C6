#!/usr/bin/env python3
"""
KAOS Grade Icon Standard (Interlude C6)
Generates the 6 official Grade icons (NG, D, C, B, A, S) grounded in the
authentic Lineage II Interlude Expertise passive skill crest (skill0239) and
the classic two-square separated NG model.

Supports two modes:
  1. Default: derives S/A/B/C/D directly from the authentic skill0239 medieval
     crest texture (public/assets/grades/originals/skill0239_expertise_d.png)
     with exact crystal-aligned grade palettes (S=Gold, A=Silver, B=Pink,
     C=Green, D=Blue) and renders NG as two separated medieval squares [N][G].
  2. --from-reference <image>: slices a 6-icon approved horizontal reference
     sheet directly into grade-{s,a,b,c,d,ng}.png (1:1 drop-in).
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import shutil
from datetime import datetime, timezone
from pathlib import Path
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont

PROJECT_ROOT = Path(r"D:\Projetos\KAOS-Atlas")
GRADES_DIR = PROJECT_ROOT / "public" / "assets" / "grades"
ORIGINALS_DIR = GRADES_DIR / "originals"
EXP_D_PATH = ORIGINALS_DIR / "skill0239_expertise_d.png"
EXP_S_SCREENSHOT = Path(r"C:\Users\Kaos\Pictures\Screenshots\Captura de tela 2026-12-15 024351.png")
EXP_S_BACKUP = ORIGINALS_DIR / "expertise_s_reference.png"

SIZE = 64

# Grade palette definitions matching the mandatory KAOS Grade Icon Standard
# (S=Gold, A=Silver, B=Pink, C=Green, D=Blue, NG=Two separated squares)
GRADE_SPECS = {
    "S": {
        "file": "grade-s.png",
        "label": "S-Grade",
        "colorName": "Dourado",
        "hex": "#e6b94c",
        "crystalId": 1462,
        "crystalFile": "originals/etc_crystal_gold_i00.png",
        # (shadow_rgb, mid_rgb, highlight_rgb, letter_fill, letter_outline, border_rgb)
        "shadow": (44, 24, 8),
        "mid": (196, 134, 42),
        "hi": (255, 232, 152),
        "medallion_bg": (28, 16, 6),
        "medallion_ring": (244, 200, 92),
        "letter_fill": (255, 241, 186),
        "letter_shadow": (22, 12, 4),
        "border": (226, 178, 72),
    },
    "A": {
        "file": "grade-a.png",
        "label": "A-Grade",
        "colorName": "Prata",
        "hex": "#d4dbe6",
        "crystalId": 1461,
        "crystalFile": "originals/etc_crystal_silver_i00.png",
        "shadow": (28, 34, 44),
        "mid": (154, 166, 182),
        "hi": (244, 248, 255),
        "medallion_bg": (18, 22, 30),
        "medallion_ring": (218, 226, 238),
        "letter_fill": (248, 251, 255),
        "letter_shadow": (14, 18, 24),
        "border": (200, 210, 224),
    },
    "B": {
        "file": "grade-b.png",
        "label": "B-Grade",
        "colorName": "Rosa",
        "hex": "#e484b4",
        "crystalId": 1460,
        "crystalFile": "originals/etc_crystal_red_i00.png",
        "shadow": (46, 16, 32),
        "mid": (198, 92, 146),
        "hi": (255, 198, 228),
        "medallion_bg": (30, 10, 22),
        "medallion_ring": (240, 142, 192),
        "letter_fill": (255, 224, 240),
        "letter_shadow": (28, 8, 18),
        "border": (224, 124, 174),
    },
    "C": {
        "file": "grade-c.png",
        "label": "C-Grade",
        "colorName": "Verde",
        "hex": "#6cc884",
        "crystalId": 1459,
        "crystalFile": "originals/etc_crystal_green_i00.png",
        "shadow": (14, 38, 22),
        "mid": (74, 172, 102),
        "hi": (196, 248, 206),
        "medallion_bg": (10, 26, 16),
        "medallion_ring": (124, 218, 146),
        "letter_fill": (222, 255, 228),
        "letter_shadow": (8, 22, 12),
        "border": (106, 198, 130),
    },
    "D": {
        "file": "grade-d.png",
        "label": "D-Grade",
        "colorName": "Azul",
        "hex": "#68a2f0",
        "crystalId": 1458,
        "crystalFile": "originals/etc_crystal_blue_i00.png",
        "shadow": (14, 26, 52),
        "mid": (70, 134, 218),
        "hi": (196, 226, 255),
        "medallion_bg": (10, 18, 38),
        "medallion_ring": (122, 178, 248),
        "letter_fill": (226, 242, 255),
        "letter_shadow": (8, 16, 32),
        "border": (104, 162, 236),
    },
    "NG": {
        "file": "grade-ng.png",
        "label": "No-Grade",
        "colorName": "Cinza grafite (N e G separados)",
        "hex": "#8a94a6",
        "crystalId": None,
        "crystalFile": None,
    },
}


def load_font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    candidates = [
        r"C:\Windows\Fonts\georgiab.ttf",
        r"C:\Windows\Fonts\timesbd.ttf",
        r"C:\Windows\Fonts\cambriab.ttf",
        r"C:\Windows\Fonts\segoeuib.ttf",
        r"C:\Windows\Fonts\arialbd.ttf",
    ]
    for path in candidates:
        if os.path.exists(path):
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(8192), b""):
            h.update(chunk)
    return h.hexdigest()


def lerp_color(c1: tuple[int, int, int], c2: tuple[int, int, int], t: float) -> tuple[int, int, int]:
    t = max(0.0, min(1.0, t))
    return (
        int(round(c1[0] + (c2[0] - c1[0]) * t)),
        int(round(c1[1] + (c2[1] - c1[1]) * t)),
        int(round(c1[2] + (c2[2] - c1[2]) * t)),
    )


def tone_expertise_crest(base_32: Image.Image, spec: dict, letter: str) -> Image.Image:
    """
    Re-tones the authentic 32x32 Lineage II skill0239 medieval crest texture
    into the target grade color palette while preserving its exact silhouette,
    twin crown plumes, diagonal sash, and right-side medieval shield bevel,
    then places a crisp circular medallion + bold serif grade letter inside the
    lower-left crest face (matching the original Expertise icon geometry).
    """
    # Upscale authentic 32x32 skill0239 cleanly to 64x64 preserving crisp pixel-art edges
    up = base_32.convert("RGB").resize((SIZE, SIZE), Image.Resampling.BICUBIC)
    up = up.filter(ImageFilter.UnsharpMask(radius=1.1, percent=145, threshold=2))

    # Map luminance of the authentic crest into the 3-stop grade metallic gradient
    # Keep deep blacks dark so the top plumes & sash silhouette pop sharply
    gray = up.convert("L")
    px_g = gray.load()
    out = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 255))
    px_o = out.load()

    sh = spec["shadow"]
    mid = spec["mid"]
    hi = spec["hi"]

    for y in range(SIZE):
        for x in range(SIZE):
            lum = px_g[x, y] / 255.0
            # Slight S-curve contrast boost so plumes, sash, and stone bevel read crisply at 20-28px
            lum_c = max(0.0, min(1.0, (lum - 0.06) / 0.88))
            if lum_c < 0.10:
                rgb = lerp_color((8, 8, 12), sh, lum_c / 0.10)
            elif lum_c < 0.55:
                rgb = lerp_color(sh, mid, (lum_c - 0.10) / 0.45)
            else:
                rgb = lerp_color(mid, hi, (lum_c - 0.55) / 0.45)
            px_o[x, y] = (*rgb, 255)

    draw = ImageDraw.Draw(out, "RGBA")

    # Clean dark circular emblem over the lower-left shield face (exact region of the original D emblem in skill0239)
    # In 64x64 coordinates of skill0239, the emblem occupies roughly x=[12..44], y=[26..58]
    cx, cy, r = 27, 42, 16
    # Outer metallic bevel ring
    draw.ellipse((cx - r - 2, cy - r - 2, cx + r + 2, cy + r + 2), fill=(10, 10, 14, 210))
    draw.ellipse((cx - r - 1, cy - r - 1, cx + r + 1, cy + r + 1), outline=(*spec["medallion_ring"], 245), width=2)
    draw.ellipse((cx - r + 1, cy - r + 1, cx + r - 1, cy + r - 1), fill=(*spec["medallion_bg"], 245))
    # Subtle inner highlight arc
    draw.arc((cx - r + 2, cy - r + 2, cx + r - 2, cy + r - 2), start=205, end=335, fill=(*spec["hi"], 115), width=1)

    # Bold medieval serif grade letter centered cleanly inside the medallion
    font = load_font(27)
    bbox = draw.textbbox((0, 0), letter, font=font)
    tw = bbox[2] - bbox[0]
    th = bbox[3] - bbox[1]
    tx = cx - tw / 2 - bbox[0]
    ty = cy - th / 2 - bbox[1] - 0.5

    # Crisp dark drop shadow / outline for maximum legibility at 20px-28px
    for dx, dy in [(-1, 0), (1, 0), (0, -1), (0, 1), (1, 2), (0, 2)]:
        draw.text((tx + dx, ty + dy), letter, font=font, fill=(*spec["letter_shadow"], 255))
    draw.text((tx, ty), letter, font=font, fill=(*spec["letter_fill"], 255))

    # Authentic L2 2px medieval metallic outer border (dark outer + bright top-left bevel + shaded bottom-right)
    draw.rectangle((0, 0, SIZE - 1, SIZE - 1), outline=(10, 10, 14, 255), width=1)
    draw.line([(1, 1), (SIZE - 2, 1)], fill=(*spec["hi"], 220), width=1)
    draw.line([(1, 1), (1, SIZE - 2)], fill=(*spec["hi"], 200), width=1)
    draw.line([(1, SIZE - 2), (SIZE - 2, SIZE - 2)], fill=(*spec["shadow"], 235), width=1)
    draw.line([(SIZE - 2, 1), (SIZE - 2, SIZE - 2)], fill=(*spec["shadow"], 235), width=1)
    draw.rectangle((2, 2, SIZE - 3, SIZE - 3), outline=(*spec["border"], 140), width=1)

    return out


def build_ng_two_squares_icon() -> Image.Image:
    """
    Mandatory NG Grade icon: exclusively the original Lineage II model with
    two small separate medieval beveled squares ([N] and [G] side-by-side),
    distinct from A-Grade silver and crisp at 20px-64px.
    """
    out = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    draw = ImageDraw.Draw(out, "RGBA")

    # Subtle dark backing frame only around each separate square (two distinct tiles!)
    # Left square [N]: x=2..29, y=14..49 (28x36 or crisp 27x30 medieval square tiles)
    # Better: two clean separate 28x30 squares centered vertically with a crisp 4px gap between them
    tiles = [
        ("N", 2, 16, 29, 48),
        ("G", 34, 16, 61, 48),
    ]
    font = load_font(22)

    for ch, x0, y0, x1, y1 in tiles:
        # Subtle drop shadow
        draw.rounded_rectangle((x0, y0 + 2, x1, y1 + 2), radius=3, fill=(6, 8, 12, 180))
        # Dark outer medieval frame
        draw.rounded_rectangle((x0, y0, x1, y1), radius=3, fill=(26, 30, 38, 255), outline=(12, 14, 18, 255), width=1)
        # Metallic graphite bevel inside each square
        for yy in range(y0 + 2, y1 - 1):
            t = (yy - (y0 + 2)) / max(1, (y1 - y0 - 3))
            c = lerp_color((66, 74, 88), (34, 39, 49), t)
            draw.line([(x0 + 2, yy), (x1 - 2, yy)], fill=(*c, 255))
        # Top-left bright steel edge + bottom-right dark bevel
        draw.line([(x0 + 2, y0 + 1), (x1 - 2, y0 + 1)], fill=(154, 166, 184, 225), width=1)
        draw.line([(x0 + 1, y0 + 2), (x0 + 1, y1 - 2)], fill=(138, 150, 168, 210), width=1)
        draw.line([(x0 + 2, y1 - 1), (x1 - 2, y1 - 1)], fill=(18, 21, 28, 240), width=1)
        draw.line([(x1 - 1, y0 + 2), (x1 - 1, y1 - 2)], fill=(18, 21, 28, 240), width=1)
        # Inner recessed plate
        draw.rectangle((x0 + 3, y0 + 3, x1 - 3, y1 - 3), outline=(92, 102, 118, 140), width=1)

        # Crisp letter centered inside its individual square
        cx = (x0 + x1) / 2
        cy = (y0 + y1) / 2
        bbox = draw.textbbox((0, 0), ch, font=font)
        tw = bbox[2] - bbox[0]
        th = bbox[3] - bbox[1]
        tx = cx - tw / 2 - bbox[0]
        ty = cy - th / 2 - bbox[1] - 0.5
        for dx, dy in [(-1, 0), (1, 0), (0, -1), (0, 1), (0, 2)]:
            draw.text((tx + dx, ty + dy), ch, font=font, fill=(10, 12, 16, 245))
        draw.text((tx, ty), ch, font=font, fill=(224, 232, 242, 255))

    return out


def render_preview(icons: dict[str, Image.Image]) -> None:
    order = ["NG", "D", "C", "B", "A", "S"]
    # Render preview on both dark and light strips at 64px and 24px so visual verification is immediate
    w, h = 640, 220
    canvas = Image.new("RGBA", (w, h), (15, 20, 30, 255))
    draw = ImageDraw.Draw(canvas)
    # Light bottom strip
    draw.rectangle((0, 110, w, h), fill=(241, 244, 249, 255))
    font = load_font(13)

    for idx, g in enumerate(order):
        x = 26 + idx * 100
        # Dark row: 64px + 24px
        canvas.paste(icons[g], (x, 12), icons[g])
        small = icons[g].resize((24, 24), Image.Resampling.LANCZOS)
        canvas.paste(small, (x + 20, 82), small)
        draw.text((x + 68, 34), g, font=font, fill=(226, 232, 242, 255))
        # Light row: 64px + 24px
        canvas.paste(icons[g], (x, 122), icons[g])
        canvas.paste(small, (x + 20, 190), small)
        draw.text((x + 68, 144), g, font=font, fill=(24, 30, 42, 255))

    canvas.save(GRADES_DIR / "_preview-all-grades.png", "PNG")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--from-reference", type=str, default=None, help="Optional approved 6-icon composite PNG sheet to slice 1:1")
    args = parser.parse_args()

    GRADES_DIR.mkdir(parents=True, exist_ok=True)
    ORIGINALS_DIR.mkdir(parents=True, exist_ok=True)

    # Preserve Expertise S screenshot in originals/ for provenance if present
    if EXP_S_SCREENSHOT.exists() and not EXP_S_BACKUP.exists():
        shutil.copy2(EXP_S_SCREENSHOT, EXP_S_BACKUP)

    if not EXP_D_PATH.exists():
        raise FileNotFoundError(f"Original Expertise D texture not found: {EXP_D_PATH}")

    icons: dict[str, Image.Image] = {}

    if args.from_reference:
        ref_path = Path(args.from_reference)
        ref = Image.open(ref_path).convert("RGBA")
        # Slice evenly into 6 tiles (expected order S, A, B, C, D, NG)
        tile_w = ref.width / 6.0
        for idx, g in enumerate(["S", "A", "B", "C", "D", "NG"]):
            crop = ref.crop((int(round(idx * tile_w)), 0, int(round((idx + 1) * tile_w)), ref.height))
            crop = crop.resize((SIZE, SIZE), Image.Resampling.LANCZOS)
            icons[g] = crop
        mode_note = f"Sliced 1:1 from approved reference sheet: {ref_path.name}"
    else:
        base_exp = Image.open(EXP_D_PATH)
        for g in ["S", "A", "B", "C", "D"]:
            icons[g] = tone_expertise_crest(base_exp, GRADE_SPECS[g], g)
        icons["NG"] = build_ng_two_squares_icon()
        mode_note = (
            "Derived directly from authentic Lineage II Interlude Expertise crest "
            "(public/assets/grades/originals/skill0239_expertise_d.png + expertise_s_reference.png) "
            "with crystal-aligned palettes (S=Gold, A=Silver, B=Pink, C=Green, D=Blue) and "
            "two-square separated NG model."
        )

    manifest_grades = {}
    for g in ["NG", "D", "C", "B", "A", "S"]:
        spec = GRADE_SPECS[g]
        out_path = GRADES_DIR / spec["file"]
        icons[g].save(out_path, "PNG", optimize=True)
        manifest_grades[g] = {
            "grade": g,
            "label": spec["label"],
            "colorName": spec["colorName"],
            "hex": spec["hex"],
            "file": spec["file"],
            "publicPath": f"/assets/grades/{spec['file']}",
            "width": SIZE,
            "height": SIZE,
            "sha256": sha256_file(out_path),
            "baseTexture": "originals/skill0239_expertise_d.png" if g != "NG" else "two-square-medieval-ng",
            "crystalId": spec["crystalId"],
            "crystalFile": spec["crystalFile"],
            "chronicle": "interlude-c6",
        }

    render_preview(icons)

    manifest = {
        "schemaVersion": 3,
        "standard": "KAOS Grade Icon Standard",
        "chronicle": "interlude-c6",
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "generationMode": "reference-slice" if args.from_reference else "expertise-crest-derived",
        "notes": mode_note,
        "dropInCommand": "python scripts/build-expertise-grade-icons.py --from-reference <approved-6-icons.png>",
        "originalsPreserved": [
            "originals/skill0239_expertise_d.png",
            "originals/expertise_s_reference.png" if EXP_S_BACKUP.exists() else None,
            "originals/etc_crystal_blue_i00.png",
            "originals/etc_crystal_green_i00.png",
            "originals/etc_crystal_red_i00.png",
            "originals/etc_crystal_silver_i00.png",
            "originals/etc_crystal_gold_i00.png",
        ],
        "grades": manifest_grades,
    }
    manifest["originalsPreserved"] = [x for x in manifest["originalsPreserved"] if x]

    with open(GRADES_DIR / "grades-manifest.json", "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2, ensure_ascii=False)

    print("OK: Generated 6 Expertise-based Grade icons + preview + manifest.")
    for g, info in manifest_grades.items():
        print(f"  {g:2s} -> {info['publicPath']} ({info['colorName']}, sha256={info['sha256'][:12]})")


if __name__ == "__main__":
    main()
