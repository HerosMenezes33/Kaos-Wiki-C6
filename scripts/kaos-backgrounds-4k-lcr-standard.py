"""
KAOS Wiki — Global Internal Page Backgrounds Standardization (4K 3840x2160 WebP)
Definitive Visual Rule (Internal Pages ONLY; Portal V2 is an ABSOLUTE EXCEPTION and untouched):
  LEFT   : Official KAOS + II Logo (100% opaque, symmetric margin, natural integrated lighting/shadow)
  CENTER : Preserved Lineage II Interlude C6 thematic scenery + smooth dark bottom fade
  RIGHT  : Retro Portal-style Typography aligned on the exact same horizontal axis:
             Line 1: Aged-white bold Title (#F6EFE2) with carved dark outline & drop shadow
             Line 2: Aged-gold INTERLUDE C6 (#E2B454)
             Line 3: Subtle thematic description (#D6CCB8)
Output resolution: 3840x2160 WebP (4K), preserving backups in originals/pre-4k-lcr-backups/.
"""
import hashlib
import json
import shutil
from pathlib import Path
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = Path(r"D:\Projetos\KAOS-Atlas")
SRC_BKP = ROOT / "public/assets/brand/kaos-wiki/originals/hero-banners-backup"
PRE_LCR_BKP = ROOT / "public/assets/brand/kaos-wiki/originals/pre-4k-lcr-backups"
PUB_HERO = ROOT / "public/assets/hero-banners"
DIST_HERO = ROOT / "dist/assets/hero-banners"
OBS_DIR = Path(r"D:\Obsidian\Kaos\KAOS-Atlas\backgrounds-4k-lcr")
LOGO_SRC = ROOT / "public/assets/brand/kaos-wiki/originals/kaos-wiki-logo-official-source.png"

PRE_LCR_BKP.mkdir(parents=True, exist_ok=True)
OBS_DIR.mkdir(parents=True, exist_ok=True)

FONT_BOLD = r"C:\Windows\Fonts\palab.ttf"
FONT_REG = r"C:\Windows\Fonts\pala.ttf"

logo_raw = Image.open(LOGO_SRC).convert("RGBA")
bbox = logo_raw.getbbox()
LOGO_TIGHT = logo_raw.crop(bbox) if bbox else logo_raw

BACKGROUNDS = [
    {
        "file": "hero-skills-ivory-c6.webp",
        "title": "CLASSES & SKILLS",
        "desc": "Árvore completa de classes, evoluções e habilidades C6",
    },
    {
        "file": "hero-quests-c6-4k.webp",
        "title": "QUESTS",
        "desc": "Missões, mudanças de classe, Noblesse, Subclass e rotas GPS",
    },
    {
        "file": "hero-armor-sets-c6-4k.webp",
        "title": "ARMOR SETS",
        "desc": "Conjuntos Heavy, Light, Robe e joias épicas de Boss",
    },
    {
        "file": "hero-special-abilities-c6-4k.webp",
        "title": "SPECIAL ABILITIES",
        "desc": "Armas, Soul Crystals, bônus de SA e melhorias Interlude",
    },
    {
        "file": "hero-luxury-shop-c6-v2-4k.webp",
        "title": "LUXURY SHOP",
        "desc": "Loja de Giran, conversão de cristais e comparação de mercado",
    },
    {
        "file": "hero-encyclopedia-c6-v2-4k.webp",
        "title": "ENCYCLOPEDIA",
        "desc": "Database canônica de itens, monstros, NPCs, drops e spoils",
    },
]

W, H = 3840, 2160
SCENIC_H = 1280  # Upper 3:1 scenic band (3840x1280) seamlessly blended into dark 4K lower canvas (#090d16)


def clean_old_left_text(scenic_rgb: np.ndarray) -> np.ndarray:
    """Cleanly suppress 100% of old baked-in white/gold text on the left 38% before placing the left KAOS logo."""
    h, w = scenic_rgb.shape[:2]
    roi = scenic_rgb[: int(h * 0.76), : int(w * 0.38)]
    hsv = cv2.cvtColor(roi, cv2.COLOR_RGB2HSV)
    # Bright white or warm-gold baked text pixels (high value)
    txt_mask = ((hsv[:, :, 2] > 145) & (hsv[:, :, 1] < 195)).astype(np.uint8) * 255
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15))
    txt_mask = cv2.dilate(txt_mask, k, iterations=2)
    full_mask = np.zeros((h, w), dtype=np.uint8)
    full_mask[: int(h * 0.76), : int(w * 0.38)] = txt_mask
    bgr = cv2.cvtColor(scenic_rgb, cv2.COLOR_RGB2BGR)
    cleaned_bgr = cv2.inpaint(bgr, full_mask, 9, cv2.INPAINT_TELEA)
    return cv2.cvtColor(cleaned_bgr, cv2.COLOR_BGR2RGB)


def draw_carved_text(draw: ImageDraw.ImageDraw, xy, text: str, font, fill_rgba, outline_px=4):
    x, y = xy
    # Thick carved dark medieval outline + natural drop shadow
    for dx in range(-outline_px, outline_px + 1, max(1, outline_px // 2)):
        for dy in range(-outline_px, outline_px + 1, max(1, outline_px // 2)):
            if dx == 0 and dy == 0:
                continue
            draw.text((x + dx, y + dy), text, font=font, fill=(7, 9, 14, 235))
    draw.text((x + outline_px + 2, y + outline_px + 4), text, font=font, fill=(4, 6, 10, 210))
    draw.text((x, y), text, font=font, fill=fill_rgba)


def compose_4k_lcr(src_path: Path, title: str, desc: str) -> Image.Image:
    raw = Image.open(src_path).convert("RGB")
    # Upscale/resize upper scenic band cleanly to 3840x1280
    scenic = raw.resize((W, SCENIC_H), Image.Resampling.LANCZOS)
    scenic_clean = clean_old_left_text(np.array(scenic))

    # Build 4K 3840x2160 canvas (#090d16) and composite scenic band with smooth cinematic bottom gradient fade
    canvas = Image.new("RGBA", (W, H), (9, 13, 22, 255))
    scenic_rgba = Image.fromarray(scenic_clean, mode="RGB").convert("RGBA")

    # Apply smooth bottom alpha fade on the bottom 36% of the scenic band so it melts seamlessly into #090d16
    ys = np.linspace(0.0, 1.0, SCENIC_H, dtype=np.float32)
    alpha_y = np.where(ys < 0.62, 1.0, np.clip(1.0 - (ys - 0.62) / 0.38, 0.0, 1.0) ** 1.45)
    s_arr = np.array(scenic_rgba)
    s_arr[:, :, 3] = (alpha_y[:, None] * 255.0).astype(np.uint8)
    canvas.alpha_composite(Image.fromarray(s_arr, mode="RGBA"), (0, 0))

    # Subtle symmetric left & right atmospheric darkening cushions so left logo and right title integrate naturally
    xx = np.linspace(0.0, 1.0, W, dtype=np.float32)
    left_cushion = np.clip(1.0 - xx / 0.24, 0.0, 1.0) ** 1.4 * 145.0
    right_cushion = np.clip((xx - 0.74) / 0.26, 0.0, 1.0) ** 1.4 * 165.0
    side_a = np.maximum(left_cushion, right_cushion)
    top_fade = np.where(np.linspace(0.0, 1.0, H, dtype=np.float32) < 0.52, 1.0, 0.0)
    scrim = np.zeros((H, W, 4), dtype=np.uint8)
    scrim[:, :, 0:3] = (8, 11, 18)
    scrim[:, :, 3] = (side_a[None, :] * top_fade[:, None]).astype(np.uint8)
    canvas.alpha_composite(Image.fromarray(scrim, mode="RGBA"))

    # Horizontal axis center for BOTH left logo and right title block (aligned in upper scenic band, y=420)
    AXIS_Y = 440
    MARGIN_X = 96

    # 1. LEFT: Official KAOS + II Logo (100% opaque, standardized 460px tall, integrated natural shadow)
    logo_h = 460
    logo_w = int(round(logo_h * (LOGO_TIGHT.width / LOGO_TIGHT.height)))
    logo_res = LOGO_TIGHT.resize((logo_w, logo_h), Image.Resampling.LANCZOS)
    lx = MARGIN_X
    ly = AXIS_Y - logo_h // 2

    sh_pad = 36
    sh_mask = Image.new("L", (logo_w + sh_pad * 2, logo_h + sh_pad * 2), 0)
    sh_mask.paste(logo_res.split()[3], (sh_pad + 6, sh_pad + 10))
    sh_mask = sh_mask.filter(ImageFilter.GaussianBlur(radius=16))
    sh_arr = np.zeros((sh_mask.height, sh_mask.width, 4), dtype=np.uint8)
    sh_arr[:, :, 3] = (np.array(sh_mask, dtype=np.float32) * 0.80).astype(np.uint8)
    canvas.alpha_composite(Image.fromarray(sh_arr, mode="RGBA"), (lx - sh_pad, ly - sh_pad))
    canvas.alpha_composite(logo_res, (lx, ly))

    # 2. RIGHT: Retro Portal-style Typography (right-aligned, symmetric MARGIN_X, centered on AXIS_Y)
    f_title = ImageFont.truetype(FONT_BOLD, 106)
    f_chron = ImageFont.truetype(FONT_BOLD, 60)
    f_desc = ImageFont.truetype(FONT_REG, 32)

    draw = ImageDraw.Draw(canvas)
    max_rw = 860
    t_sz = 106
    while draw.textbbox((0, 0), title, font=f_title)[2] > max_rw and t_sz > 64:
        t_sz -= 4
        f_title = ImageFont.truetype(FONT_BOLD, t_sz)

    # Wrap description cleanly to 2 lines max
    words = desc.split()
    d_lines, cur = [], ""
    for wd in words:
        cand = (cur + " " + wd).strip()
        if draw.textbbox((0, 0), cand, font=f_desc)[2] <= max_rw or not cur:
            cur = cand
        else:
            d_lines.append(cur)
            cur = wd
    if cur:
        d_lines.append(cur)
    d_lines = d_lines[:2]

    t_box = draw.textbbox((0, 0), title, font=f_title)
    c_txt = "INTERLUDE C6"
    c_box = draw.textbbox((0, 0), c_txt, font=f_chron)
    t_w, t_h = t_box[2] - t_box[0], t_box[3] - t_box[1]
    c_w, c_h = c_box[2] - c_box[0], c_box[3] - c_box[1]
    d_lh = 40
    total_rh = t_h + 18 + c_h + 22 + len(d_lines) * d_lh
    ry = AXIS_Y - total_rh // 2

    right_edge = W - MARGIN_X
    # Line 1: Aged-white bold Title
    draw_carved_text(draw, (right_edge - t_w, ry), title, f_title, (246, 239, 226, 255), outline_px=5)
    ry += t_h + 18
    # Line 2: Aged-gold INTERLUDE C6
    draw_carved_text(draw, (right_edge - c_w, ry), c_txt, f_chron, (226, 180, 84, 255), outline_px=4)
    ry += c_h + 22
    # Line 3: Subtle thematic description
    for ln in d_lines:
        lw = draw.textbbox((0, 0), ln, font=f_desc)[2]
        draw_carved_text(draw, (right_edge - lw, ry), ln, f_desc, (216, 206, 188, 245), outline_px=2)
        ry += d_lh

    return canvas.convert("RGB")


manifest = []
for bg in BACKGROUNDS:
    fname = bg["file"]
    pub_p = PUB_HERO / fname
    dist_p = DIST_HERO / fname
    src_p = SRC_BKP / fname if (SRC_BKP / fname).exists() else pub_p

    # Backup current file before overwriting
    bkp_p = PRE_LCR_BKP / fname
    if pub_p.exists() and not bkp_p.exists():
        shutil.copy2(pub_p, bkp_p)

    out_img = compose_4k_lcr(src_p, bg["title"], bg["desc"])
    out_img.save(pub_p, format="WEBP", quality=88, method=4)
    if dist_p.parent.exists():
        out_img.save(dist_p, format="WEBP", quality=88, method=4)

    # Save Before/After comparison thumbnail (1920x540)
    before_im = Image.open(bkp_p if bkp_p.exists() else src_p).convert("RGB").resize((960, 540), Image.Resampling.LANCZOS)
    after_im = out_img.resize((960, 540), Image.Resampling.LANCZOS)
    comp = Image.new("RGB", (1930, 540), (14, 18, 26))
    comp.paste(before_im, (0, 0))
    comp.paste(after_im, (970, 0))
    comp.save(OBS_DIR / f"before-after-{Path(fname).stem}.jpg", quality=86)

    h = hashlib.sha256(pub_p.read_bytes()).hexdigest()
    manifest.append({"file": fname, "size": f"{W}x{H}", "bytes": pub_p.stat().st_size, "sha256": h})
    print(f"[OK] {fname} ({W}x{H}) {pub_p.stat().st_size}B")

(OBS_DIR / "backgrounds-4k-lcr-manifest.json").write_text(json.dumps({"count": len(manifest), "items": manifest}, indent=2), encoding="utf-8")
print("BACKGROUNDS_4K_LCR_DONE")
