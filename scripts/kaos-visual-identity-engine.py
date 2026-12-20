"""
KAOS Visual Identity & Image Composition Engine V1.0
- Non-destructive layered composition preserving 100% of original assets
- Official independent KAOS + II logo asset factory (RGBA PNG/WebP, 6 watermarks, favicons)
- 100% global public/assets inventory & composition matrix classification
- Representative layered sample compositions for visual verification
"""
from __future__ import annotations

import hashlib
import json
import os
import shutil
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont, ImageOps

PROJECT_ROOT = Path(r"D:\Projetos\KAOS-Atlas")
ASSETS_ROOT = PROJECT_ROOT / "public" / "assets"
BRAND_ROOT = ASSETS_ROOT / "brand" / "kaos-wiki"
SOURCE_LOGO_DEFAULT = Path(
    r"C:\Users\Kaos\AppData\Roaming\orca\agy-sessions\f51716e20e54443df4595810955b69eb\brain\76148dbd-9bf0-4d46-a649-1b542c79ad33\.user_uploaded\uploaded_media_1797726886547.png"
)

IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".webp", ".gif", ".ico", ".svg"}


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest().upper()


def load_font(size: int, bold: bool = True) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    candidates = [
        r"C:\Windows\Fonts\georgiab.ttf" if bold else r"C:\Windows\Fonts\georgia.ttf",
        r"C:\Windows\Fonts\palab.ttf" if bold else r"C:\Windows\Fonts\pala.ttf",
        r"C:\Windows\Fonts\timesbd.ttf" if bold else r"C:\Windows\Fonts\times.ttf",
        r"C:\Windows\Fonts\segoeuib.ttf" if bold else r"C:\Windows\Fonts\segoeui.ttf",
    ]
    for c in candidates:
        if Path(c).exists():
            return ImageFont.truetype(c, size=size)
    return ImageFont.load_default()


def ensure_dirs() -> dict[str, Path]:
    dirs = {
        "originals": BRAND_ROOT / "originals",
        "logos": BRAND_ROOT / "logos",
        "watermarks": BRAND_ROOT / "watermarks",
        "typography": BRAND_ROOT / "typography",
        "templates": BRAND_ROOT / "templates",
        "compositions": BRAND_ROOT / "compositions",
        "favicons": BRAND_ROOT / "favicons",
    }
    for d in dirs.values():
        d.mkdir(parents=True, exist_ok=True)
    return dirs


def build_logo_variants(source_logo: Path, dirs: dict[str, Path]) -> dict[str, Any]:
    if not source_logo.exists():
        raise FileNotFoundError(f"Logo oficial não encontrado: {source_logo}")

    orig_copy = dirs["originals"] / "kaos-wiki-logo-official-source.png"
    shutil.copy2(source_logo, orig_copy)

    im = Image.open(orig_copy).convert("RGBA")
    # Verify real transparency
    alpha_extrema = im.getchannel("A").getextrema()
    has_transparency = alpha_extrema[0] == 0

    exported: dict[str, Any] = {
        "source": str(orig_copy.relative_to(PROJECT_ROOT)).replace("\\", "/"),
        "source_sha256": sha256_file(orig_copy),
        "dimensions": list(im.size),
        "mode": im.mode,
        "has_true_transparency": has_transparency,
        "logos": {},
        "watermarks": {},
        "favicons": {},
    }

    # 1. Master & scaled logos (preserving aspect ratio, zero distortion)
    def save_both(img: Image.Image, folder: Path, stem: str, target_dict: dict[str, Any]) -> None:
        p_png = folder / f"{stem}.png"
        p_webp = folder / f"{stem}.webp"
        img.save(p_png, "PNG", optimize=True)
        img.save(p_webp, "WEBP", quality=92, method=4)
        target_dict[stem] = {
            "png": "/" + str(p_png.relative_to(PROJECT_ROOT / "public")).replace("\\", "/"),
            "webp": "/" + str(p_webp.relative_to(PROJECT_ROOT / "public")).replace("\\", "/"),
            "size": list(img.size),
            "sha256_png": sha256_file(p_png),
        }

    save_both(im, dirs["logos"], "kaos-ii-logo-master", exported["logos"])
    for sz in (512, 256, 128, 64):
        resized = ImageOps.contain(im, (sz, sz), Image.Resampling.LANCZOS)
        save_both(resized, dirs["logos"], f"kaos-ii-logo-{sz}", exported["logos"])

    # 2. 6 Watermark Variants
    wm_base = ImageOps.contain(im, (256, 256), Image.Resampling.LANCZOS)

    # (a) Gold watermark
    wm_gold = wm_base.copy()
    save_both(wm_gold, dirs["watermarks"], "wm-gold", exported["watermarks"])

    # (b) Translucent watermark (52% opacity)
    wm_trans = wm_base.copy()
    a = wm_trans.getchannel("A").point(lambda v: int(v * 0.52))
    wm_trans.putalpha(a)
    save_both(wm_trans, dirs["watermarks"], "wm-translucent", exported["watermarks"])

    # (c) Monochrome Light (ivory/white tinted, 72% opacity)
    lum = ImageOps.grayscale(wm_base)
    wm_light = Image.merge(
        "RGBA",
        (
            lum.point(lambda v: min(255, int(v * 0.55 + 165))),
            lum.point(lambda v: min(255, int(v * 0.52 + 160))),
            lum.point(lambda v: min(255, int(v * 0.45 + 148))),
            wm_base.getchannel("A").point(lambda v: int(v * 0.72)),
        ),
    )
    save_both(wm_light, dirs["watermarks"], "wm-mono-light", exported["watermarks"])

    # (d) Monochrome Dark (charcoal tinted, 65% opacity)
    wm_dark = Image.merge(
        "RGBA",
        (
            lum.point(lambda v: int(v * 0.22)),
            lum.point(lambda v: int(v * 0.24)),
            lum.point(lambda v: int(v * 0.28)),
            wm_base.getchannel("A").point(lambda v: int(v * 0.65)),
        ),
    )
    save_both(wm_dark, dirs["watermarks"], "wm-mono-dark", exported["watermarks"])

    # (e) Compact watermark (96x96)
    wm_compact = ImageOps.contain(wm_trans, (96, 96), Image.Resampling.LANCZOS)
    save_both(wm_compact, dirs["watermarks"], "wm-compact", exported["watermarks"])

    # (f) Horizontal watermark (emblem + KAOS WIKI)
    horiz = Image.new("RGBA", (420, 96), (0, 0, 0, 0))
    em = ImageOps.contain(im, (84, 84), Image.Resampling.LANCZOS)
    horiz.alpha_composite(em, (6, (96 - em.height) // 2))
    dr = ImageDraw.Draw(horiz)
    f_title = load_font(34, bold=True)
    f_sub = load_font(14, bold=True)
    dr.text((104, 18), "KAOS WIKI", font=f_title, fill=(232, 198, 120, 225))
    dr.text((106, 58), "INTERLUDE C6", font=f_sub, fill=(198, 165, 98, 210))
    save_both(horiz, dirs["watermarks"], "wm-horizontal", exported["watermarks"])

    # 3. Favicons (square canvas with centered transparent emblem)
    def make_square(size: int) -> Image.Image:
        sq = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        fit = ImageOps.contain(im, (size, size), Image.Resampling.LANCZOS)
        sq.alpha_composite(fit, ((size - fit.width) // 2, (size - fit.height) // 2))
        return sq

    for name, sz in [
        ("favicon-16x16.png", 16),
        ("favicon-32x32.png", 32),
        ("apple-touch-icon.png", 180),
        ("icon-192.png", 192),
        ("icon-512.png", 512),
    ]:
        out_p = dirs["favicons"] / name
        make_square(sz).save(out_p, "PNG", optimize=True)
        exported["favicons"][name] = "/" + str(out_p.relative_to(PROJECT_ROOT / "public")).replace("\\", "/")

    ico_path = dirs["favicons"] / "favicon.ico"
    make_square(256).save(ico_path, format="ICO", sizes=[(16, 16), (32, 32), (48, 48), (64, 64)])
    exported["favicons"]["favicon.ico"] = "/" + str(ico_path.relative_to(PROJECT_ROOT / "public")).replace("\\", "/")

    # Mirror favicon.ico to public/favicon.ico (non-destructive backup if existed)
    pub_ico = PROJECT_ROOT / "public" / "favicon.ico"
    if pub_ico.exists() and not (dirs["originals"] / "legacy-favicon.ico").exists():
        shutil.copy2(pub_ico, dirs["originals"] / "legacy-favicon.ico")
    shutil.copy2(ico_path, pub_ico)

    return exported


def classify_asset(rel_path: str) -> dict[str, Any]:
    p = rel_path.lower().replace("\\", "/")
    if p.startswith("brand/kaos-wiki/"):
        return {"category": "brand-system", "compositionType": "official-brand-asset", "logoVariant": "none", "action": "preserve"}
    if p.startswith("l2-icons/") or p.startswith("icons-tools/") or p.startswith("grades/") or p.startswith("recipes/"):
        return {"category": "original-game-icon", "compositionType": "container-identity-only", "logoVariant": "none", "action": "preserve-icon-apply-in-container"}
    if p.startswith("hero-banners/"):
        return {"category": "page-background", "compositionType": "dynamic-html-css-overlay", "logoVariant": "retro-gold", "action": "layer-overlay-preserve-original"}
    if p.startswith("portal2/"):
        return {"category": "portal-card-or-banner", "compositionType": "category-card-or-banner", "logoVariant": "compact", "action": "layer-overlay-preserve-original"}
    if p.startswith("portal-covers/"):
        return {"category": "category-card", "compositionType": "category-card", "logoVariant": "compact", "action": "layer-overlay-preserve-original"}
    if p.startswith("mechanics-covers/"):
        return {"category": "article-cover", "compositionType": "article-cover", "logoVariant": "integrated", "action": "layer-overlay-preserve-original"}
    if p.startswith("quest-media/") or p.startswith("mechanics-media/"):
        return {"category": "quest-step-image", "compositionType": "discreet-watermark", "logoVariant": "wm-translucent", "action": "watermark-only-preserve-info"}
    if p.startswith("locations/"):
        return {"category": "city-or-dungeon", "compositionType": "environmental-banner", "logoVariant": "integrated", "action": "layer-overlay-preserve-original"}
    if p.startswith("maps/"):
        return {"category": "map", "compositionType": "discreet-watermark", "logoVariant": "wm-mono-light", "action": "watermark-only-preserve-coords"}
    if p.startswith("creatures/") or p.startswith("monsters/") or p.startswith("bosses/"):
        return {"category": "monster-or-boss", "compositionType": "discreet-watermark", "logoVariant": "wm-compact", "action": "preserve-creature"}
    return {"category": "general-media", "compositionType": "contextual-brand-layer", "logoVariant": "wm-translucent", "action": "preserve-and-audit"}


def build_global_inventory(dirs: dict[str, Path]) -> dict[str, Any]:
    counts: dict[str, int] = {}
    samples_by_cat: dict[str, list[str]] = {}
    total_files = 0
    total_bytes = 0

    for root, _, files in os.walk(ASSETS_ROOT):
        for fn in files:
            ext = Path(fn).suffix.lower()
            if ext not in IMAGE_EXTS:
                continue
            full = Path(root) / fn
            rel = str(full.relative_to(ASSETS_ROOT)).replace("\\", "/")
            cls = classify_asset(rel)
            cat = cls["category"]
            counts[cat] = counts.get(cat, 0) + 1
            if len(samples_by_cat.setdefault(cat, [])) < 5:
                samples_by_cat[cat].append(rel)
            total_files += 1
            try:
                total_bytes += full.stat().st_size
            except OSError:
                pass

    inv = {
        "generated_at": utc_now(),
        "assets_root": str(ASSETS_ROOT),
        "total_images_audited": total_files,
        "total_size_mb": round(total_bytes / (1024 * 1024), 2),
        "counts_by_category": counts,
        "samples_by_category": samples_by_cat,
        "original_preservation_policy": "100% non-destructive — zero originals overwritten",
    }
    (dirs["templates"] / "global-inventory-summary.json").write_text(
        json.dumps(inv, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    return inv


def compose_layered_image(
    *,
    source_path: Path,
    out_path: Path,
    logo_im: Image.Image,
    mode: str,
    title: str = "",
    description: str = "",
    chronicle: str = "",
    institutional: bool = False,
) -> dict[str, Any]:
    """Non-destructive layered composition preserving the original image intact."""
    base = Image.open(source_path).convert("RGBA")
    w, h = base.size
    canvas = base.copy()

    if mode == "watermark-only":
        # Clearly visible & proportional watermark on screenshots (18% height, bottom-right)
        wm_size = max(72, min(140, int(min(w, h) * 0.22)))
        wm = ImageOps.contain(logo_im, (wm_size, wm_size), Image.Resampling.LANCZOS)
        a = wm.getchannel("A").point(lambda v: int(v * 0.68))
        wm.putalpha(a)
        pad = max(14, int(min(w, h) * 0.035))
        canvas.alpha_composite(wm, (w - wm.width - pad, h - wm.height - pad))
    elif mode == "hero-right-solid":
        # V1.2 STANDARD: Large official KAOS + II emblem on the RIGHT side at 100% opacity
        # Preserves original background & left-side titles 100% untouched; subtle natural drop shadow only
        em_h = int(h * 0.62)
        em = ImageOps.contain(logo_im, (em_h, em_h), Image.Resampling.LANCZOS)
        pad_r = max(36, int(w * 0.032))
        lx = w - em.width - pad_r
        ly = (h - em.height) // 2

        # Subtle soft dark drop shadow for natural integration (zero artificial glow)
        shadow_alpha = em.getchannel("A").filter(ImageFilter.GaussianBlur(radius=max(4, int(h * 0.012))))
        shadow_alpha = shadow_alpha.point(lambda v: int(v * 0.52))
        shadow = Image.new("RGBA", em.size, (0, 0, 0, 255))
        shadow.putalpha(shadow_alpha)
        off = max(4, int(h * 0.008))
        canvas.alpha_composite(shadow, (lx + off, ly + off))
        canvas.alpha_composite(em, (lx, ly))
    else:
        # Clean environmental/category image without baked text:
        # Titles/description on the LEFT, large 100%-opaque KAOS + II emblem on the RIGHT
        grad_w = int(w * 0.54)
        strip = Image.new("RGBA", (w, 1), (0, 0, 0, 0))
        px = strip.load()
        for x in range(grad_w):
            ratio = 1.0 - (x / max(1, grad_w))
            px[x, 0] = (8, 12, 20, int(195 * (ratio ** 1.35)))
        scrim = strip.resize((w, h), Image.Resampling.NEAREST)
        canvas = Image.alpha_composite(canvas, scrim)

        draw = ImageDraw.Draw(canvas)
        tx = max(36, int(w * 0.038))
        f_title = load_font(max(28, int(h * 0.11)), bold=True)
        f_desc = load_font(max(15, int(h * 0.044)), bold=False)
        f_tag = load_font(max(13, int(h * 0.038)), bold=True)

        ty = max(26, int(h * 0.34))
        if chronicle:
            tw = max(160, int(h * 0.36))
            th = max(24, int(h * 0.064))
            draw.rounded_rectangle([tx, ty - th - 10, tx + tw, ty - 10], radius=4, fill=(132, 24, 28, 235), outline=(218, 178, 96, 225), width=1)
            draw.text((tx + 12, ty - th - 6), chronicle, font=f_tag, fill=(252, 232, 178, 255))

        for ox, oy in ((2, 2), (3, 3)):
            draw.text((tx + ox, ty + oy), title, font=f_title, fill=(0, 0, 0, 230))
        draw.text((tx, ty), title, font=f_title, fill=(246, 218, 146, 255))
        if description:
            dy = ty + int(h * 0.145)
            draw.text((tx + 2, dy + 2), description, font=f_desc, fill=(0, 0, 0, 225))
            draw.text((tx, dy), description, font=f_desc, fill=(234, 240, 248, 248))

        # Large 100%-opaque official KAOS + II emblem on the RIGHT
        em_h = int(h * 0.62)
        em = ImageOps.contain(logo_im, (em_h, em_h), Image.Resampling.LANCZOS)
        pad_r = max(36, int(w * 0.032))
        lx = w - em.width - pad_r
        ly = (h - em.height) // 2
        shadow_alpha = em.getchannel("A").filter(ImageFilter.GaussianBlur(radius=max(4, int(h * 0.012))))
        shadow_alpha = shadow_alpha.point(lambda v: int(v * 0.52))
        shadow = Image.new("RGBA", em.size, (0, 0, 0, 255))
        shadow.putalpha(shadow_alpha)
        off = max(4, int(h * 0.008))
        canvas.alpha_composite(shadow, (lx + off, ly + off))
        canvas.alpha_composite(em, (lx, ly))

    if canvas.width > 1920:
        canvas = ImageOps.contain(canvas, (1920, 1080), Image.Resampling.LANCZOS)
    canvas.convert("RGB").save(out_path, "WEBP", quality=88, method=0)
    return {
        "source": str(source_path.relative_to(PROJECT_ROOT)).replace("\\", "/"),
        "output": "/" + str(out_path.relative_to(PROJECT_ROOT / "public")).replace("\\", "/"),
        "mode": mode,
        "dimensions": [w, h],
        "sha256": sha256_file(out_path),
    }


def generate_representative_samples(logo_im: Image.Image, dirs: dict[str, Path]) -> list[dict[str, Any]]:
    specs = [
        ("sample-classes-skills-banner.webp", ASSETS_ROOT / "hero-banners" / "hero-skills-ivory-c6.webp", "hero-right-solid", "", "", "", False),
        ("sample-quests-banner.webp", ASSETS_ROOT / "hero-banners" / "hero-quests-c6-4k.webp", "hero-right-solid", "", "", "", False),
        ("sample-armor-sets-banner.webp", ASSETS_ROOT / "hero-banners" / "hero-armor-sets-c6-4k.webp", "hero-right-solid", "", "", "", False),
        ("sample-special-abilities-banner.webp", ASSETS_ROOT / "hero-banners" / "hero-special-abilities-c6-4k.webp", "hero-right-solid", "", "", "", False),
        ("sample-luxury-banner.webp", ASSETS_ROOT / "hero-banners" / "hero-luxury-shop-c6-v2-4k.webp", "hero-right-solid", "", "", "", False),
        ("sample-encyclopedia-banner.webp", ASSETS_ROOT / "hero-banners" / "hero-encyclopedia-c6-v2-4k.webp", "hero-right-solid", "", "", "", False),
        ("sample-city-giran.webp", ASSETS_ROOT / "locations" / "c6" / "giran-castle-town.webp", "environmental", "GIRAN CASTLE TOWN", "Centro comercial, ferraria e Luxury Shop de Aden", "INTERLUDE C6", False),
        ("sample-quest-internal-watermark.webp", ASSETS_ROOT / "mechanics-media" / "dusk-priestess-5f0014a174.jpg", "watermark-only", "", "", "", False),
    ]
    results: list[dict[str, Any]] = []
    for fname, src, mode, title, desc, chron, inst in specs:
        if not src.exists():
            continue
        res = compose_layered_image(
            source_path=src,
            out_path=dirs["compositions"] / fname,
            logo_im=logo_im,
            mode=mode,
            title=title,
            description=desc,
            chronicle=chron,
            institutional=inst,
        )
        results.append(res)
    return results


def main() -> int:
    dirs = ensure_dirs()
    logo_meta = build_logo_variants(SOURCE_LOGO_DEFAULT, dirs)
    logo_im = Image.open(dirs["logos"] / "kaos-ii-logo-master.png").convert("RGBA")
    inventory = build_global_inventory(dirs)
    samples = generate_representative_samples(logo_im, dirs)

    manifest = {
        "engine": "KAOS Visual Identity Engine",
        "version": "1.0.0",
        "generated_at": utc_now(),
        "rules": {
            "logo_fixed": True,
            "composition_adaptive": True,
            "originals_preserved": True,
            "dynamic_html_css_preferred_for_i18n": True,
        },
        "official_logo": logo_meta,
        "global_inventory": inventory,
        "representative_compositions": samples,
    }
    manifest_path = BRAND_ROOT / "brand-manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")
    print(json.dumps({
        "ok": True,
        "manifest": str(manifest_path),
        "logo_dimensions": logo_meta["dimensions"],
        "has_true_transparency": logo_meta["has_true_transparency"],
        "logos_generated": len(logo_meta["logos"]),
        "watermarks_generated": len(logo_meta["watermarks"]),
        "favicons_generated": len(logo_meta["favicons"]),
        "total_images_audited": inventory["total_images_audited"],
        "samples_generated": len(samples),
    }, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
