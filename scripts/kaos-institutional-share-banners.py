"""
KAOS Wiki — Institutional Share & Open Graph Cartographic Banner Engine
Creates 3 proportion-adapted institutional artworks (NOT stretched/cropped copies) using:
- Local authorized Aden map: public/assets/maps/aden-interlude.jpg (1771x2560)
- Official KAOS + II logo: public/assets/brand/kaos-wiki/originals/kaos-wiki-logo-official-source.png
Art direction:
- Medieval cartography, aged parchment texture, antique gold, deep obsidian-black, warm sepia
- Soft cinematic lighting, discrete cartographic compass & double-rule border frame
- Solid 100%-opaque official KAOS + II logo integrated into the composition
Outputs in public/assets/brand/kaos-wiki/institutional/ (and dist/ mirror):
  1. kaos-wiki-share-card-1600x360.webp (1600x360 — /sobre Share & Embed card)
  2. kaos-wiki-share-og-1200x630.png & .webp (1200x630 — Open Graph / Discord / WhatsApp / X / Telegram / Facebook)
  3. kaos-wiki-share-4k-3840x2160.webp & .png (3840x2160 — 4K promotional high-res)
"""
import hashlib
import json
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageEnhance

ROOT = Path(r"D:\Projetos\KAOS-Atlas")
MAP_SRC = ROOT / "public/assets/maps/aden-interlude.jpg"
LOGO_SRC = ROOT / "public/assets/brand/kaos-wiki/originals/kaos-wiki-logo-official-source.png"
OUT_PUB = ROOT / "public/assets/brand/kaos-wiki/institutional"
OUT_DIST = ROOT / "dist/assets/brand/kaos-wiki/institutional"
OUT_PUB.mkdir(parents=True, exist_ok=True)

FONT_SERIF_BOLD = r"C:\Windows\Fonts\palab.ttf"
FONT_SERIF_REG = r"C:\Windows\Fonts\pala.ttf"

logo_raw = Image.open(LOGO_SRC).convert("RGBA")
bbox = logo_raw.getbbox()
LOGO_TIGHT = logo_raw.crop(bbox) if bbox else logo_raw
MAP_RAW = Image.open(MAP_SRC).convert("RGB")


def make_parchment_aden_bg(w: int, h: int, focus_y: float = 0.56) -> Image.Image:
    """Transform the Aden Interlude map into a rich antique sepia/parchment/obsidian cartographic backdrop."""
    sw, sh = MAP_RAW.size
    # Scale to cover width cleanly, showing central Aden (Giran, Aden, Oren, Dion, Gludio, Ivory Tower)
    scale = max(w / sw, h / sh) * 1.06
    nw, nh = int(round(sw * scale)), int(round(sh * scale))
    m = MAP_RAW.resize((nw, nh), Image.Resampling.LANCZOS)
    x0 = max(0, (nw - w) // 2)
    y0 = max(0, min(nh - h, int((nh - h) * focus_y)))
    crop = m.crop((x0, y0, x0 + w, y0 + h))

    # Convert to rich antique sepia + dark obsidian-bronze cartography
    arr = np.array(crop, dtype=np.float32) / 255.0
    lum = 0.299 * arr[:, :, 0] + 0.587 * arr[:, :, 1] + 0.114 * arr[:, :, 2]

    # Blend 35% muted original map color + 65% warm antique parchment-sepia tone
    sepia_r = np.clip(lum * 0.92 + 0.04, 0, 1)
    sepia_g = np.clip(lum * 0.74 + 0.02, 0, 1)
    sepia_b = np.clip(lum * 0.48, 0, 1)

    r = arr[:, :, 0] * 0.28 + sepia_r * 0.72
    g = arr[:, :, 1] * 0.28 + sepia_g * 0.72
    b = arr[:, :, 2] * 0.28 + sepia_b * 0.72

    # Darken smoothly so the golden logo & typography command 100% visual hierarchy while map stays clearly legible
    toned = np.stack([r, g, b], axis=2) * 0.46

    # Subtle parchment fiber grain
    rng = np.random.default_rng(42)
    grain = rng.normal(0.0, 0.014, size=(h, w, 1)).astype(np.float32)
    toned = np.clip(toned + grain, 0.0, 1.0)

    # Radial cinematic lighting: soft warm spotlight in center-right/center, deep obsidian vignette at borders
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    nx = (xx - w * 0.5) / (w * 0.55)
    ny = (yy - h * 0.5) / (h * 0.62)
    dist = np.sqrt(nx * nx + ny * ny)
    vignette = np.clip(1.0 - (dist ** 1.6) * 0.68, 0.22, 1.08)
    toned = np.clip(toned * vignette[:, :, None], 0.0, 1.0)

    # Warm golden ambient glow softly behind the focal brand area
    glow = np.exp(-((nx * 1.4) ** 2 + (ny * 1.5) ** 2)) * 0.14
    toned[:, :, 0] = np.clip(toned[:, :, 0] + glow * 1.0, 0.0, 1.0)
    toned[:, :, 1] = np.clip(toned[:, :, 1] + glow * 0.76, 0.0, 1.0)
    toned[:, :, 2] = np.clip(toned[:, :, 2] + glow * 0.34, 0.0, 1.0)

    bg = Image.fromarray((toned * 255).astype(np.uint8), mode="RGB").convert("RGBA")

    # Subtle cartographic meridian/latitude hairlines & double antique gold border frame
    overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    od = ImageDraw.Draw(overlay)
    # Discrete cartographic grid lines (very subtle antique gold)
    step_x = max(120, w // 10)
    step_y = max(90, h // 6)
    for gx in range(step_x, w, step_x):
        od.line([(gx, 0), (gx, h)], fill=(214, 173, 96, 18), width=1)
    for gy in range(step_y, h, step_y):
        od.line([(0, gy), (w, gy)], fill=(214, 173, 96, 18), width=1)

    # Double medieval frame with corner ticks
    m1 = max(8, int(min(w, h) * 0.024))
    m2 = m1 + max(4, int(min(w, h) * 0.010))
    od.rectangle([m1, m1, w - 1 - m1, h - 1 - m1], outline=(214, 173, 96, 130), width=max(1, w // 900))
    od.rectangle([m2, m2, w - 1 - m2, h - 1 - m2], outline=(214, 173, 96, 55), width=1)

    # Corner diamond ornaments
    orn = max(5, int(min(w, h) * 0.016))
    for cx, cy in [(m1, m1), (w - 1 - m1, m1), (m1, h - 1 - m1), (w - 1 - m1, h - 1 - m1)]:
        od.polygon([(cx, cy - orn), (cx + orn, cy), (cx, cy + orn), (cx - orn, cy)], fill=(218, 176, 92, 180))

    bg.alpha_composite(overlay)
    return bg


def draw_metallic_gold_text(canvas: Image.Image, xy, text: str, font: ImageFont.FreeTypeFont, shadow_offset=3):
    x, y = xy
    tmp = ImageDraw.Draw(canvas)
    tb = tmp.textbbox((0, 0), text, font=font)
    tw = max(1, tb[2] - tb[0] + 20)
    th = max(1, tb[3] - tb[1] + 20)
    ox, oy = -tb[0] + 10, -tb[1] + 10

    mask = Image.new("L", (tw, th), 0)
    ImageDraw.Draw(mask).text((ox, oy), text, font=font, fill=255)

    sh = Image.new("RGBA", (tw + shadow_offset * 4, th + shadow_offset * 4), (0, 0, 0, 0))
    sd = ImageDraw.Draw(sh)
    for dx, dy in [(-1, -1), (1, -1), (-1, 1), (1, 1), (0, 2), (shadow_offset, shadow_offset + 1)]:
        sd.text((ox + shadow_offset + dx, oy + shadow_offset + dy), text, font=font, fill=(6, 5, 4, 230))
    sh = sh.filter(ImageFilter.GaussianBlur(radius=max(1.5, shadow_offset * 0.65)))
    canvas.alpha_composite(sh, (int(x - 10 - shadow_offset), int(y - 10 - shadow_offset)))

    grad = np.zeros((th, tw, 4), dtype=np.uint8)
    ys = np.linspace(0.0, 1.0, th).reshape(-1, 1)
    r = np.where(ys < 0.45, 255 + (234 - 255) * (ys / 0.45), 234 + (178 - 234) * ((ys - 0.45) / 0.55))
    g = np.where(ys < 0.45, 240 + (186 - 240) * (ys / 0.45), 186 + (120 - 186) * ((ys - 0.45) / 0.55))
    b = np.where(ys < 0.45, 182 + (80 - 182) * (ys / 0.45), 80 + (34 - 80) * ((ys - 0.45) / 0.55))
    grad[:, :, 0] = np.clip(r, 0, 255).astype(np.uint8)
    grad[:, :, 1] = np.clip(g, 0, 255).astype(np.uint8)
    grad[:, :, 2] = np.clip(b, 0, 255).astype(np.uint8)
    grad[:, :, 3] = np.array(mask, dtype=np.uint8)
    canvas.alpha_composite(Image.fromarray(grad, mode="RGBA"), (int(x - 10), int(y - 10)))
    return tb[2] - tb[0], tb[3] - tb[1]


def paste_logo_with_shadow(base: Image.Image, cx: int, cy: int, logo_h: int):
    logo_w = int(round(logo_h * (LOGO_TIGHT.width / LOGO_TIGHT.height)))
    logo_res = LOGO_TIGHT.resize((logo_w, logo_h), Image.Resampling.LANCZOS)
    x = cx - logo_w // 2
    y = cy - logo_h // 2

    sh_pad = max(16, logo_h // 10)
    sh_mask = Image.new("L", (logo_w + sh_pad * 2, logo_h + sh_pad * 2), 0)
    sh_mask.paste(logo_res.split()[3], (sh_pad + 3, sh_pad + 5))
    sh_mask = sh_mask.filter(ImageFilter.GaussianBlur(radius=max(5, logo_h // 22)))
    sh_arr = np.zeros((sh_mask.height, sh_mask.width, 4), dtype=np.uint8)
    sh_arr[:, :, 3] = (np.array(sh_mask, dtype=np.float32) * 0.82).astype(np.uint8)
    base.alpha_composite(Image.fromarray(sh_arr, mode="RGBA"), (x - sh_pad, y - sh_pad))
    base.alpha_composite(logo_res, (x, y))
    return logo_w, logo_h


def build_horizontal_card_1600x360() -> Image.Image:
    """Adapted panoramic layout (1600x360) for /sobre Share & Embed card."""
    w, h = 1600, 360
    base = make_parchment_aden_bg(w, h, focus_y=0.58)

    # Darkened central-horizontal backing band so text & logo pop effortlessly over Aden map
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    nx = (xx - w * 0.5) / (w * 0.44)
    ny = (yy - h * 0.5) / (h * 0.52)
    scrim_a = np.exp(-((nx ** 2) * 0.9 + (ny ** 2) * 1.1)) * 168.0
    scrim = np.zeros((h, w, 4), dtype=np.uint8)
    scrim[:, :, 0:3] = (8, 10, 15)
    scrim[:, :, 3] = np.clip(scrim_a, 0, 255).astype(np.uint8)
    base.alpha_composite(Image.fromarray(scrim, mode="RGBA"))

    # Centered horizontal lockup: [Logo]  |  LINEAGE II INTERLUDE C6 / KAOS WIKI / Knowledge. Strategy. Technology.
    logo_h = 228
    logo_w = int(round(logo_h * (LOGO_TIGHT.width / LOGO_TIGHT.height)))
    f_kicker = ImageFont.truetype(FONT_SERIF_BOLD, 20)
    f_title = ImageFont.truetype(FONT_SERIF_BOLD, 64)
    f_sub = ImageFont.truetype(FONT_SERIF_REG, 26)

    probe = ImageDraw.Draw(base)
    k_txt = "LINEAGE II  ·  INTERLUDE C6"
    t_txt = "KAOS WIKI"
    s_txt = "Knowledge.  Strategy.  Technology."
    tw_max = max(
        probe.textbbox((0, 0), k_txt, font=f_kicker)[2],
        probe.textbbox((0, 0), t_txt, font=f_title)[2],
        probe.textbbox((0, 0), s_txt, font=f_sub)[2],
    )
    gap = 38
    total_w = logo_w + gap + tw_max
    start_x = (w - total_w) // 2

    paste_logo_with_shadow(base, start_x + logo_w // 2, h // 2, logo_h)

    tx = start_x + logo_w + gap
    kh = probe.textbbox((0, 0), k_txt, font=f_kicker)[3]
    th = probe.textbbox((0, 0), t_txt, font=f_title)[3]
    sh = probe.textbbox((0, 0), s_txt, font=f_sub)[3]
    stack_h = kh + 10 + th + 18 + sh
    ty = (h - stack_h) // 2

    d = ImageDraw.Draw(base)
    d.text((tx + 1, ty + 2), k_txt, font=f_kicker, fill=(6, 5, 4, 225))
    d.text((tx, ty), k_txt, font=f_kicker, fill=(230, 194, 114, 255))
    ty += kh + 6

    draw_metallic_gold_text(base, (tx, ty), t_txt, f_title, shadow_offset=4)
    ty += th + 12

    d = ImageDraw.Draw(base)
    d.rectangle([tx, ty - 6, tx + tw_max, ty - 4], fill=(214, 173, 96, 175))
    d.text((tx + 1, ty + 2), s_txt, font=f_sub, fill=(6, 5, 4, 225))
    d.text((tx, ty), s_txt, font=f_sub, fill=(244, 236, 220, 255))
    return base.convert("RGB")


def build_centered_hero(w: int, h: int) -> Image.Image:
    """Adapted vertical-center composition for 1200x630 (OG) and 3840x2160 (4K)."""
    base = make_parchment_aden_bg(w, h, focus_y=0.55)
    sc = w / 1200.0

    # Soft dark center radial cushion behind the emblem and typography
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    nx = (xx - w * 0.5) / (w * 0.38)
    ny = (yy - h * 0.5) / (h * 0.44)
    scrim_a = np.exp(-((nx ** 2) * 1.1 + (ny ** 2) * 1.1)) * 175.0
    scrim = np.zeros((h, w, 4), dtype=np.uint8)
    scrim[:, :, 0:3] = (8, 10, 15)
    scrim[:, :, 3] = np.clip(scrim_a, 0, 255).astype(np.uint8)
    base.alpha_composite(Image.fromarray(scrim, mode="RGBA"))

    # Centered emblem at upper-middle
    logo_h = int(round(h * 0.44))
    paste_logo_with_shadow(base, w // 2, int(round(h * 0.34)), logo_h)

    f_title = ImageFont.truetype(FONT_SERIF_BOLD, max(36, int(round(68 * sc))))
    f_chron = ImageFont.truetype(FONT_SERIF_BOLD, max(16, int(round(22 * sc))))
    f_sub = ImageFont.truetype(FONT_SERIF_REG, max(18, int(round(26 * sc))))
    f_domain = ImageFont.truetype(FONT_SERIF_BOLD, max(13, int(round(16 * sc))))

    probe = ImageDraw.Draw(base)
    t_txt = "KAOS WIKI"
    c_txt = "LINEAGE II  ·  INTERLUDE C6"
    s_txt = "Knowledge.  Strategy.  Technology."
    u_txt = "KAOSHUB.COM.BR"

    # Title centered below logo
    t_box = probe.textbbox((0, 0), t_txt, font=f_title)
    t_w, t_h = t_box[2] - t_box[0], t_box[3] - t_box[1]
    ty = int(round(h * 0.60))
    draw_metallic_gold_text(base, ((w - t_w) // 2, ty), t_txt, f_title, shadow_offset=max(3, int(round(4 * sc))))
    ty += t_h + int(round(16 * sc))

    # Chronicle line with flanking gold rules
    c_box = probe.textbbox((0, 0), c_txt, font=f_chron)
    c_w, c_h = c_box[2] - c_box[0], c_box[3] - c_box[1]
    cx = (w - c_w) // 2
    d = ImageDraw.Draw(base)
    rule_len = int(round(76 * sc))
    rule_y = ty + c_h // 2 + int(round(2 * sc))
    d.rectangle([cx - rule_len - int(16 * sc), rule_y, cx - int(16 * sc), rule_y + max(1, int(2 * sc))], fill=(214, 173, 96, 190))
    d.rectangle([cx + c_w + int(16 * sc), rule_y, cx + c_w + int(16 * sc) + rule_len, rule_y + max(1, int(2 * sc))], fill=(214, 173, 96, 190))
    d.text((cx + 1, ty + 2), c_txt, font=f_chron, fill=(6, 5, 4, 225))
    d.text((cx, ty), c_txt, font=f_chron, fill=(232, 196, 114, 255))
    ty += c_h + int(round(16 * sc))

    # Institutional tagline
    s_box = probe.textbbox((0, 0), s_txt, font=f_sub)
    s_w = s_box[2] - s_box[0]
    sx = (w - s_w) // 2
    d.text((sx + 1, ty + 2), s_txt, font=f_sub, fill=(6, 5, 4, 225))
    d.text((sx, ty), s_txt, font=f_sub, fill=(244, 236, 220, 255))

    # Subtle domain anchor at bottom
    u_box = probe.textbbox((0, 0), u_txt, font=f_domain)
    u_w = u_box[2] - u_box[0]
    uy = h - int(round(h * 0.085))
    d.text(((w - u_w) // 2 + 1, uy + 1), u_txt, font=f_domain, fill=(6, 5, 4, 210))
    d.text(((w - u_w) // 2, uy), u_txt, font=f_domain, fill=(214, 173, 96, 215))

    return base.convert("RGB")


def save_both(img: Image.Image, name: str, fmt: str, **kwargs):
    p1 = OUT_PUB / name
    img.save(p1, format=fmt, **kwargs)
    if OUT_DIST.parent.exists():
        OUT_DIST.mkdir(parents=True, exist_ok=True)
        img.save(OUT_DIST / name, format=fmt, **kwargs)
    h = hashlib.sha256(p1.read_bytes()).hexdigest()
    print(f"[OK] {name} ({img.width}x{img.height}) {p1.stat().st_size}B sha256={h[:12]}")
    return {"file": f"/assets/brand/kaos-wiki/institutional/{name}", "size": f"{img.width}x{img.height}", "bytes": p1.stat().st_size, "sha256": h}


recs = []
card = build_horizontal_card_1600x360()
recs.append(save_both(card, "kaos-wiki-share-card-1600x360.webp", "WEBP", quality=92, method=4))

og = build_centered_hero(1200, 630)
recs.append(save_both(og, "kaos-wiki-share-og-1200x630.png", "PNG", optimize=True))
recs.append(save_both(og, "kaos-wiki-share-og-1200x630.webp", "WEBP", quality=92, method=4))

uhd = build_centered_hero(3840, 2160)
recs.append(save_both(uhd, "kaos-wiki-share-4k-3840x2160.webp", "WEBP", quality=90, method=4))
recs.append(save_both(uhd, "kaos-wiki-share-4k-3840x2160.png", "PNG", optimize=True))

(OUT_PUB / "institutional-manifest.json").write_text(json.dumps({"sourceMap": "public/assets/maps/aden-interlude.jpg", "sourceLogo": "public/assets/brand/kaos-wiki/originals/kaos-wiki-logo-official-source.png", "assets": recs}, indent=2), encoding="utf-8")
print("INSTITUTIONAL_SHARE_BANNERS_DONE")
