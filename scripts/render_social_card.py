"""KAOS Visual Engine Social Card Renderer (PNG & WebP) — SH-08, SH-09, SH-10, SH-22.

Invoked by server/share-embed-engine.mjs using D:\\KAOS-Visual-Engine\\.venv\\Scripts\\python.exe (Pillow)
to generate crisp, cached, localized social cards (1200x630, 1080x1080, 1080x1920, 1920x1080, 800x418).
"""
from __future__ import annotations

import json
import sys
import textwrap
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

FORMATS = {
    "og": (1200, 630),
    "square": (1080, 1080),
    "story": (1080, 1920),
    "hd": (1920, 1080),
    "compact": (800, 418),
}


def load_font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    candidates = (
        [r"C:\Windows\Fonts\segoeuib.ttf", r"C:\Windows\Fonts\arialbd.ttf"]
        if bold
        else [r"C:\Windows\Fonts\segoeui.ttf", r"C:\Windows\Fonts\arial.ttf"]
    )
    for fp in candidates:
        if Path(fp).is_file():
            try:
                return ImageFont.truetype(fp, size)
            except OSError:
                pass
    return ImageFont.load_default()


def render_card(payload: dict, out_path: Path, ext: str) -> None:
    fmt = str(payload.get("format", "og")).lower()
    w, h = FORMATS.get(fmt, (1200, 630))
    theme = str(payload.get("theme", "dark")).lower()
    is_light = theme == "light"

    bg_top = (244, 247, 252) if is_light else (10, 16, 30)
    bg_bot = (226, 234, 246) if is_light else (20, 32, 58)
    gold = (154, 103, 0) if is_light else (245, 196, 81)
    fg = (15, 23, 42) if is_light else (241, 245, 249)
    muted = (71, 85, 105) if is_light else (148, 163, 184)
    card_bg = (255, 255, 255, 228) if is_light else (15, 23, 42, 224)
    border = (180, 130, 20, 130) if is_light else (245, 196, 81, 120)

    img = Image.new("RGBA", (w, h), bg_top + (255,))
    draw = ImageDraw.Draw(img)

    # Vertical atmospheric gradient
    for y in range(h):
        t = y / max(1, h - 1)
        r = int(bg_top[0] + (bg_bot[0] - bg_top[0]) * t)
        g = int(bg_top[1] + (bg_bot[1] - bg_top[1]) * t)
        b = int(bg_top[2] + (bg_bot[2] - bg_top[2]) * t)
        draw.line([(0, y), (w, y)], fill=(r, g, b, 255))

    # Optional authorized background art (softly blended)
    bg_art = payload.get("bgArtPath")
    if bg_art and Path(bg_art).is_file():
        try:
            art = Image.open(bg_art).convert("RGBA")
            scale = max(w / art.width, h / art.height)
            art = art.resize((int(art.width * scale), int(art.height * scale)), Image.Resampling.LANCZOS)
            left = (art.width - w) // 2
            top = (art.height - h) // 2
            art = art.crop((left, top, left + w, top + h))
            overlay = Image.new("RGBA", (w, h), (bg_top[0], bg_top[1], bg_top[2], 210 if is_light else 185))
            img = Image.alpha_composite(img, art)
            img = Image.alpha_composite(img, overlay)
            draw = ImageDraw.Draw(img)
        except Exception:
            pass

    pad = max(36, int(min(w, h) * 0.06))
    panel_box = [pad, pad, w - pad, h - pad]
    panel_layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    ImageDraw.Draw(panel_layer).rounded_rectangle(panel_box, radius=22, fill=card_bg, outline=border, width=2)
    img = Image.alpha_composite(img, panel_layer)
    draw = ImageDraw.Draw(img)

    scale_f = min(w / 1200, h / 630)
    f_eyebrow = load_font(max(14, int(18 * max(0.85, scale_f))), bold=True)
    f_title = load_font(max(26, int(46 * max(0.85, scale_f))), bold=True)
    f_body = load_font(max(16, int(23 * max(0.85, scale_f))), bold=False)
    f_meta = load_font(max(14, int(18 * max(0.85, scale_f))), bold=True)
    f_small = load_font(max(12, int(16 * max(0.85, scale_f))), bold=False)

    inner_x = pad + 40
    inner_y = pad + 36
    max_text_w = w - (pad + 40) * 2 - (170 if payload.get("qrPngPath") else 0)

    # Top brand header
    brand_line = f"KAOS WIKI  ·  LINEAGE II INTERLUDE C6  ·  {str(payload.get('mode', 'snapshot')).upper()}"
    draw.text((inner_x, inner_y), brand_line, font=f_eyebrow, fill=gold)

    # Grade pill / Entity pill
    eyebrow_sub = f"{str(payload.get('entityType', 'wiki')).upper()}  ·  {payload.get('locale', 'pt-BR')}"
    if payload.get("grade"):
        eyebrow_sub += f"  ·  GRADE {payload['grade']}"
    draw.text((inner_x, inner_y + 32), eyebrow_sub, font=f_small, fill=muted)

    # Title (wrapped cleanly, never clipped)
    title = str(payload.get("title") or "KAOS Wiki — Interlude C6")[:110]
    wrap_chars = max(18, int(max_text_w / max(12, f_title.size * 0.56)))
    title_lines = textwrap.wrap(title, width=wrap_chars)[:3]
    y_cur = inner_y + 74
    for line in title_lines:
        draw.text((inner_x, y_cur), line, font=f_title, fill=fg)
        y_cur += int(f_title.size * 1.18)

    # Description
    desc = str(payload.get("description") or "")[:240]
    desc_chars = max(28, int(max_text_w / max(9, f_body.size * 0.52)))
    desc_lines = textwrap.wrap(desc, width=desc_chars)[:4]
    y_cur += 16
    for line in desc_lines:
        draw.text((inner_x, y_cur), line, font=f_body, fill=muted)
        y_cur += int(f_body.size * 1.32)

    # Key stats pills if present (alpha-composited properly so PNG/WebP preserves crisp contrast)
    highlights = payload.get("highlights") or []
    if isinstance(highlights, list) and highlights:
        y_cur += 18
        pill_x = inner_x
        pill_fill = (245, 196, 81, 40) if is_light else (245, 196, 81, 36)
        pill_outline = (180, 130, 20, 170) if is_light else (245, 196, 81, 150)
        pill_layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        pill_draw = ImageDraw.Draw(pill_layer)
        pill_texts: list[tuple[int, int, str]] = []
        for item in highlights[:4]:
            label = str(item)[:36]
            tw = int(draw.textlength(label, font=f_meta)) + 28
            if pill_x + tw > w - pad - 40 - (170 if payload.get("qrPngPath") else 0):
                pill_x = inner_x
                y_cur += 44
            if y_cur < h - pad - 85:
                pill_draw.rounded_rectangle(
                    [pill_x, y_cur, pill_x + tw, y_cur + 36],
                    radius=10,
                    fill=pill_fill,
                    outline=pill_outline,
                    width=1,
                )
                pill_texts.append((pill_x + 14, y_cur + 7, label))
                pill_x += tw + 12
        img = Image.alpha_composite(img, pill_layer)
        draw = ImageDraw.Draw(img)
        for tx, ty, label in pill_texts:
            draw.text((tx, ty), label, font=f_meta, fill=gold)

    # Optional QR code at bottom-right
    qr_path = payload.get("qrPngPath")
    if qr_path and Path(qr_path).is_file():
        try:
            qr_size = min(148, int(min(w, h) * 0.24))
            qr_im = Image.open(qr_path).convert("RGBA").resize((qr_size, qr_size), Image.Resampling.NEAREST)
            qx = w - pad - 36 - qr_size
            qy = h - pad - 36 - qr_size
            draw.rounded_rectangle([qx - 8, qy - 8, qx + qr_size + 8, qy + qr_size + 8], radius=12, fill=(255, 255, 255, 255))
            img.alpha_composite(qr_im, (qx, qy))
        except Exception:
            pass

    # Footer bar
    footer_y = h - pad - 48
    draw.line([(inner_x, footer_y - 14), (w - pad - 40 - (170 if qr_path else 0), footer_y - 14)], fill=border, width=1)
    url_txt = str(payload.get("shareUrl") or "kaos.wiki")[:76]
    draw.text((inner_x, footer_y), f"Knowledge. Strategy. Technology.  ·  {url_txt}", font=f_small, fill=muted)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    rgb = img.convert("RGB")
    if ext == "webp":
        rgb.save(out_path, format="WEBP", quality=90, method=4)
    else:
        rgb.save(out_path, format="PNG", optimize=True)


def main() -> None:
    if len(sys.argv) < 4:
        raise SystemExit("Usage: render_social_card.py <payload_json> <out_path> <png|webp>")
    payload = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    out_path = Path(sys.argv[2])
    ext = sys.argv[3].lower()
    render_card(payload, out_path, ext)
    print(f"CARD_OK {out_path}")


if __name__ == "__main__":
    main()
