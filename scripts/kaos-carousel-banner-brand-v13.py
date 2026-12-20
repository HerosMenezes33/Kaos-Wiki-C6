"""
KAOS Wiki Brand Composition Engine V1.3 — Carousels & Thematic Banners
Standard:
- Top-left official KAOS + II logo (100% opacity, tight-cropped, never redrawn)
- Medieval golden serif typography:
    1) KAOS WIKI (eyebrow)
    2) THEMATIC TITLE (metallic retro gold gradient + carved shadow)
    3) Short thematic description (warm parchment ivory, high contrast, 1-2 lines)
- Preserves original scenes, characters, resolution, and aspect ratio.
- Zero overlap with bottom carousel overlays/controls or right-side characters.
- Saves lossless originals to public/assets/brand/kaos-wiki/originals/v13-backups/ before writing.
"""
import json
import hashlib
import shutil
import textwrap
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = Path(r"D:\Projetos\KAOS-Atlas")
LOGO_SRC = ROOT / "public/assets/brand/kaos-wiki/originals/kaos-wiki-logo-official-source.png"
BACKUP_DIR = ROOT / "public/assets/brand/kaos-wiki/originals/v13-backups"
OBS_DIR = Path(r"D:\Obsidian\Kaos\KAOS-Atlas\brand-v13-carousels")
BACKUP_DIR.mkdir(parents=True, exist_ok=True)
OBS_DIR.mkdir(parents=True, exist_ok=True)

FONT_SERIF_BOLD = r"C:\Windows\Fonts\palab.ttf"
FONT_SERIF_REG = r"C:\Windows\Fonts\pala.ttf"
FONT_BODY = r"C:\Windows\Fonts\constan.ttf"

# Load & tight-crop official KAOS + II logo once
logo_raw = Image.open(LOGO_SRC).convert("RGBA")
bbox = logo_raw.getbbox()
LOGO_TIGHT = logo_raw.crop(bbox) if bbox else logo_raw

TARGETS = [
    # 1. Portal V2 — Conhecimento de Aden Carousel (4 slides)
    {
        "rel": "assets/portal2/knowledge-seven-signs-retro.webp",
        "group": "portal-carousel",
        "title": "SEVEN SIGNS",
        "desc": "O conflito entre Dawn e Dusk, os segredos das catacumbas e os poderes dos Mammons.",
    },
    {
        "rel": "assets/portal2/knowledge-olympiad-retro.webp",
        "group": "portal-carousel",
        "title": "OLYMPIAD & HERO",
        "desc": "Conquiste a glória nas Olimpíadas e domine as habilidades exclusivas dos heróis de Aden.",
    },
    {
        "rel": "assets/portal2/knowledge-clan-hall-retro.webp",
        "group": "portal-carousel",
        "title": "CLAN & CLAN HALL",
        "desc": "Estruture alianças, conquiste salões de clã e lidere cercos épicos pelos castelos de Aden.",
    },
    {
        "rel": "assets/portal2/knowledge-mechanics-retro.webp",
        "group": "portal-carousel",
        "title": "GAME MECHANICS",
        "desc": "Domine fórmulas de combate, encantamento, spoil, economia e sistemas do Interlude C6.",
    },
    # 2. Dedicated Knowledge Pillar Hero Banners (3 banners)
    {
        "rel": "assets/hero-banners/hero-seven-signs-c6.webp",
        "group": "pillar-banner",
        "title": "SEVEN SIGNS",
        "desc": "O conflito entre Dawn e Dusk, os segredos das catacumbas e os poderes dos Mammons.",
    },
    {
        "rel": "assets/hero-banners/hero-olympiad-c6.webp",
        "group": "pillar-banner",
        "title": "OLYMPIAD & HERO",
        "desc": "Conquiste a glória nas Olimpíadas e domine as habilidades exclusivas dos heróis de Aden.",
    },
    {
        "rel": "assets/hero-banners/hero-clan-hall-c6.webp",
        "group": "pillar-banner",
        "title": "CLAN & CLAN HALL",
        "desc": "Estruture alianças, conquiste salões de clã e lidere cercos épicos pelos castelos de Aden.",
    },
    # 3. Global ContextualShowcase / DynamicContentShowcase Carousel Covers (11 covers)
    {
        "rel": "assets/portal-covers/cover-skills.webp",
        "group": "global-carousel",
        "title": "CLASSES & SKILLS",
        "desc": "Explore as classes, habilidades e evoluções do Lineage II Interlude.",
    },
    {
        "rel": "assets/portal-covers/cover-quests.webp",
        "group": "global-carousel",
        "title": "QUESTS",
        "desc": "Descubra os caminhos de Aden, suas missões, desafios e recompensas.",
    },
    {
        "rel": "assets/portal-covers/cover-sets.webp",
        "group": "global-carousel",
        "title": "ARMOR SETS",
        "desc": "Compare bônus de conjuntos, grades D a S e joias épicas de Boss.",
    },
    {
        "rel": "assets/portal-covers/cover-items.webp",
        "group": "global-carousel",
        "title": "WEAPONS & ITEMS",
        "desc": "Consulte armas, Special Abilities, materiais e equipamentos Interlude C6.",
    },
    {
        "rel": "assets/portal-covers/cover-monsters.webp",
        "group": "global-carousel",
        "title": "BESTIARY & BOSSES",
        "desc": "Monstros, Raid Bosses, Grand Bosses, drops e spoils verificados.",
    },
    {
        "rel": "assets/portal-covers/cover-mechanics.webp",
        "group": "global-carousel",
        "title": "GAME MECHANICS",
        "desc": "Domine fórmulas de combate, encantamento, spoil e sistemas C6.",
    },
    {
        "rel": "assets/portal-covers/cover-workshop.webp",
        "group": "global-carousel",
        "title": "CRAFT WORKSHOP",
        "desc": "Planeje receitas, árvore de materiais e custos exatos de forja.",
    },
    {
        "rel": "assets/portal-covers/cover-simulator.webp",
        "group": "global-carousel",
        "title": "CHAR SIMULATOR",
        "desc": "Teste builds, buffs, dyes e equipamentos completos do Interlude C6.",
    },
    {
        "rel": "assets/portal-covers/cover-subclass.webp",
        "group": "global-carousel",
        "title": "SUBCLASS",
        "desc": "Complete Fate's Whisper e Mimir's Elixir para liberar sua subclasse.",
    },
    {
        "rel": "assets/portal-covers/cover-noblesse.webp",
        "group": "global-carousel",
        "title": "NOBLESSE",
        "desc": "Conclua a saga Possessor of a Precious Soul e alcance a nobreza.",
    },
    {
        "rel": "assets/portal-covers/cover-servers.webp",
        "group": "global-carousel",
        "title": "C6 SERVERS",
        "desc": "Compare servidores Interlude C6 ativos, rates e inaugurações.",
    },
]


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def draw_metallic_gold_text(canvas: Image.Image, xy, text: str, font: ImageFont.FreeTypeFont, shadow_offset=3):
    """Render retro metallic gold gradient text with carved dark drop shadow."""
    x, y = xy
    # Measure text
    tmp_draw = ImageDraw.Draw(canvas)
    tb = tmp_draw.textbbox((0, 0), text, font=font)
    tw = max(1, tb[2] - tb[0] + 16)
    th = max(1, tb[3] - tb[1] + 16)
    ox, oy = -tb[0] + 8, -tb[1] + 8

    # Text alpha mask
    mask = Image.new("L", (tw, th), 0)
    md = ImageDraw.Draw(mask)
    md.text((ox, oy), text, font=font, fill=255)

    # Dark carved shadow + subtle outline
    shadow_layer = Image.new("RGBA", (tw + shadow_offset * 4, th + shadow_offset * 4), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow_layer)
    for dx, dy in [(-1, -1), (1, -1), (-1, 1), (1, 1), (0, 2), (shadow_offset, shadow_offset + 1)]:
        sd.text((ox + shadow_offset + dx, oy + shadow_offset + dy), text, font=font, fill=(8, 6, 4, 210))
    shadow_layer = shadow_layer.filter(ImageFilter.GaussianBlur(radius=max(1.2, shadow_offset * 0.6)))
    canvas.alpha_composite(shadow_layer, (int(x - 8 - shadow_offset), int(y - 8 - shadow_offset)))

    # Vertical metallic gold gradient: bright antique gold -> rich burnished gold -> deep bronze
    grad_arr = np.zeros((th, tw, 4), dtype=np.uint8)
    ys = np.linspace(0.0, 1.0, th).reshape(-1, 1)
    # 3-stop gradient
    r = np.where(ys < 0.45, 255 + (232 - 255) * (ys / 0.45), 232 + (176 - 232) * ((ys - 0.45) / 0.55))
    g = np.where(ys < 0.45, 238 + (182 - 238) * (ys / 0.45), 182 + (118 - 182) * ((ys - 0.45) / 0.55))
    b = np.where(ys < 0.45, 178 + (78 - 178) * (ys / 0.45), 78 + (34 - 78) * ((ys - 0.45) / 0.55))
    grad_arr[:, :, 0] = np.clip(r, 0, 255).astype(np.uint8)
    grad_arr[:, :, 1] = np.clip(g, 0, 255).astype(np.uint8)
    grad_arr[:, :, 2] = np.clip(b, 0, 255).astype(np.uint8)
    grad_arr[:, :, 3] = np.array(mask, dtype=np.uint8)

    grad_img = Image.fromarray(grad_arr, mode="RGBA")
    canvas.alpha_composite(grad_img, (int(x - 8), int(y - 8)))
    return tb[2] - tb[0], tb[3] - tb[1]


def apply_top_left_lockup(img: Image.Image, title: str, desc: str) -> Image.Image:
    base = img.convert("RGBA")
    w, h = base.size

    # Proportional sizing based on banner height
    # Keep lockup cleanly inside top-left 36% height and <= 64% width so bottom overlays & right characters stay untouched
    pad_x = max(18, int(w * 0.026))
    pad_y = max(16, int(h * 0.036))

    logo_h = max(72, min(int(h * 0.21), int(w * 0.125)))
    logo_w = int(logo_h * (LOGO_TIGHT.width / LOGO_TIGHT.height))
    logo_resized = LOGO_TIGHT.resize((logo_w, logo_h), Image.Resampling.LANCZOS)

    eyebrow_size = max(13, int(logo_h * 0.145))
    title_size = max(22, int(logo_h * 0.30))
    desc_size = max(13, int(logo_h * 0.145))

    font_eyebrow = ImageFont.truetype(FONT_SERIF_BOLD, eyebrow_size)
    font_title = ImageFont.truetype(FONT_SERIF_BOLD, title_size)
    font_desc = ImageFont.truetype(FONT_BODY, desc_size)

    # Wrap description cleanly to max ~44-48% of banner width
    text_x = pad_x + logo_w + max(14, int(logo_h * 0.14))
    max_text_w = max(240, int(w * 0.56) - text_x)

    # Dynamic word wrap by actual pixel width
    probe = ImageDraw.Draw(base)
    words = desc.split()
    lines = []
    cur = ""
    for wd in words:
        cand = (cur + " " + wd).strip()
        bw = probe.textbbox((0, 0), cand, font=font_desc)[2]
        if bw <= max_text_w or not cur:
            cur = cand
        else:
            lines.append(cur)
            cur = wd
    if cur:
        lines.append(cur)
    lines = lines[:2]  # Keep tight 1-2 lines

    # Measure total lockup box to place a soft, localized dark backing gradient behind top-left only
    eyebrow_text = "KAOS WIKI"
    eb_box = probe.textbbox((0, 0), eyebrow_text, font=font_eyebrow)
    tt_box = probe.textbbox((0, 0), title, font=font_title)
    desc_w = max((probe.textbbox((0, 0), ln, font=font_desc)[2] for ln in lines), default=0)
    block_w = max(eb_box[2], tt_box[2], desc_w)
    lockup_right = min(w, text_x + block_w + int(pad_x * 1.4))
    lockup_bottom = min(h, pad_y + logo_h + int(pad_y * 1.1))

    # Localized feathered top-left scrim (gentle elliptical falloff so artwork breathes)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    rx = max(1.0, lockup_right * 1.15)
    ry = max(1.0, lockup_bottom * 1.38)
    dist = np.sqrt((xx / rx) ** 2 + (yy / ry) ** 2)
    scrim_alpha = np.clip((1.0 - dist) * 1.15, 0.0, 1.0) ** 1.35 * 165.0
    scrim = np.zeros((h, w, 4), dtype=np.uint8)
    scrim[:, :, 0] = 9
    scrim[:, :, 1] = 11
    scrim[:, :, 2] = 16
    scrim[:, :, 3] = scrim_alpha.astype(np.uint8)
    base.alpha_composite(Image.fromarray(scrim, mode="RGBA"))

    # Natural dark drop shadow behind 100%-opaque official KAOS + II logo
    logo_alpha = logo_resized.split()[3]
    sh_pad = 12
    sh_img = Image.new("RGBA", (logo_w + sh_pad * 2, logo_h + sh_pad * 2), (0, 0, 0, 0))
    sh_mask = Image.new("L", (logo_w + sh_pad * 2, logo_h + sh_pad * 2), 0)
    sh_mask.paste(logo_alpha, (sh_pad + 3, sh_pad + 4))
    sh_mask = sh_mask.filter(ImageFilter.GaussianBlur(radius=5))
    sh_arr = np.zeros((sh_img.height, sh_img.width, 4), dtype=np.uint8)
    sh_arr[:, :, 3] = (np.array(sh_mask, dtype=np.float32) * 0.72).astype(np.uint8)
    base.alpha_composite(Image.fromarray(sh_arr, mode="RGBA"), (pad_x - sh_pad, pad_y - sh_pad))
    # Paste official logo at 100% opacity
    base.alpha_composite(logo_resized, (pad_x, pad_y))

    # Vertical layout of text stack aligned cleanly to logo height
    line_h_desc = int(desc_size * 1.28)
    total_text_h = (eb_box[3] - eb_box[1]) + 6 + (tt_box[3] - tt_box[1]) + 8 + len(lines) * line_h_desc
    ty = pad_y + max(0, (logo_h - total_text_h) // 2)

    draw = ImageDraw.Draw(base)
    # 1. Eyebrow: KAOS WIKI (letter-spaced look via subtle spacing)
    eyebrow_spaced = "  ".join(["KAOS", "WIKI"])
    draw.text((text_x + 1, ty + 2), eyebrow_spaced, font=font_eyebrow, fill=(6, 5, 4, 210))
    draw.text((text_x, ty), eyebrow_spaced, font=font_eyebrow, fill=(234, 198, 114, 255))
    ty += (eb_box[3] - eb_box[1]) + 6

    # 2. Thematic Title (metallic gold serif)
    _, title_h = draw_metallic_gold_text(base, (text_x, ty), title, font_title, shadow_offset=max(2, title_size // 14))
    ty += title_h + 7

    # Subtle golden divider hairline under title
    div_w = min(max_text_w, max(120, int(tt_box[2] * 0.72)))
    draw = ImageDraw.Draw(base)
    draw.rectangle([text_x, ty - 3, text_x + div_w, ty - 2], fill=(218, 174, 82, 190))

    # 3. Thematic Description (warm ivory with crisp dark shadow)
    for ln in lines:
        draw.text((text_x + 1, ty + 2), ln, font=font_desc, fill=(6, 6, 8, 225))
        draw.text((text_x, ty), ln, font=font_desc, fill=(244, 236, 220, 255))
        ty += line_h_desc

    return base.convert("RGB")


manifest = []
for item in TARGETS:
    pub_path = ROOT / "public" / item["rel"]
    dist_path = ROOT / "dist" / item["rel"]
    if not pub_path.exists():
        print(f"[SKIP] missing {pub_path}")
        continue

    # Preserve untouched backup BEFORE first edit (never overwrite existing original backup!)
    bkp_path = BACKUP_DIR / pub_path.name
    if not bkp_path.exists():
        shutil.copy2(pub_path, bkp_path)

    # Always compose from the clean untouched backup so re-runs never double-stamp!
    orig_img = Image.open(bkp_path)
    out_img = apply_top_left_lockup(orig_img, item["title"], item["desc"])

    # Save to public/ and dist/
    out_img.save(pub_path, format="WEBP", quality=92, method=4)
    if dist_path.parent.exists():
        out_img.save(dist_path, format="WEBP", quality=92, method=4)

    # Also update .jpg twin if it exists for portal-covers
    jpg_twin = pub_path.with_suffix(".jpg")
    if jpg_twin.exists():
        bkp_jpg = BACKUP_DIR / jpg_twin.name
        if not bkp_jpg.exists():
            shutil.copy2(jpg_twin, bkp_jpg)
        out_img.save(jpg_twin, format="JPEG", quality=92)
        dist_jpg = dist_path.with_suffix(".jpg")
        if dist_jpg.parent.exists():
            out_img.save(dist_jpg, format="JPEG", quality=92)

    # Save before/after comparison for key carousels & pillar banners
    if item["group"] in ("portal-carousel", "pillar-banner") or item["rel"].endswith(("cover-skills.webp", "cover-quests.webp", "cover-sets.webp")):
        w, h = orig_img.size
        comp = Image.new("RGB", (w * 2 + 12, h), (15, 18, 24))
        comp.paste(orig_img.convert("RGB"), (0, 0))
        comp.paste(out_img, (w + 12, 0))
        comp.thumbnail((1920, 720))
        comp.save(OBS_DIR / f"before-after-{pub_path.stem}.jpg", quality=88)

    rec = {
        "rel": item["rel"],
        "group": item["group"],
        "title": item["title"],
        "desc": item["desc"],
        "size": f"{out_img.width}x{out_img.height}",
        "backup": str(bkp_path),
        "sha256": sha256_file(pub_path),
    }
    manifest.append(rec)
    print(f"[OK] {item['rel']} ({out_img.width}x{out_img.height}) -> {item['title']}")

(OBS_DIR / "brand-v13-manifest.json").write_text(json.dumps({"count": len(manifest), "items": manifest}, indent=2), encoding="utf-8")
print(f"V13_COMPLETE count={len(manifest)}")
