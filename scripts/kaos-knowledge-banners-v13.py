"""
KAOS Wiki — Conhecimento de Aden Editorial Banners Generator (V1.3)
Produces 15 exclusive, zero-repetition panoramic banners:
- 1 main hero banner for /mechanics (2400x800)
- 14 thematic intermediate section banners (1600x360) for:
  - /seven-signs (4 sections)
  - /olympiad (3 sections)
  - /clan-hall (3 sections)
  - /mechanics (4 thematic pillars: Enchant, Augmentation, Craft, Combat System)
All styled with official 100%-opaque KAOS + II logo + KAOS WIKI + golden medieval serif title + short description.
"""
import json
import hashlib
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageEnhance

ROOT = Path(r"D:\Projetos\KAOS-Atlas")
LOGO_SRC = ROOT / "public/assets/brand/kaos-wiki/originals/kaos-wiki-logo-official-source.png"
OUT_PUB = ROOT / "public/assets/knowledge-banners"
OUT_DIST = ROOT / "dist/assets/knowledge-banners"
OBS_DIR = Path(r"D:\Obsidian\Kaos\KAOS-Atlas\knowledge-editorial-v13")
OUT_PUB.mkdir(parents=True, exist_ok=True)
OBS_DIR.mkdir(parents=True, exist_ok=True)

FONT_SERIF_BOLD = r"C:\Windows\Fonts\palab.ttf"
FONT_BODY = r"C:\Windows\Fonts\constan.ttf"

logo_raw = Image.open(LOGO_SRC).convert("RGBA")
bbox = logo_raw.getbbox()
LOGO_TIGHT = logo_raw.crop(bbox) if bbox else logo_raw

BANNERS = [
    # Main hero for /mechanics (2400x800)
    {
        "out": "hero-mechanics-c6-v13.webp",
        "src": "public/assets/brand/kaos-wiki/originals/v13-backups/knowledge-mechanics-retro.webp",
        "size": (2400, 800),
        "focus_y": 0.42,
        "title": "GAME MECHANICS",
        "desc": "Domine fórmulas de combate, encantamento, augmentation, craft e sistemas do Interlude C6.",
    },
    # /seven-signs (4 exclusive section banners)
    {
        "out": "sec-ss-dawn-dusk.webp",
        "src": "public/assets/brand/kaos-wiki/originals/v13-backups/knowledge-seven-signs-retro.webp",
        "size": (1600, 360),
        "focus_y": 0.30,
        "title": "DAWN & DUSK",
        "desc": "Ciclos de 14 dias, Lords of Dawn vs. Revolutionaries of Dusk e disputa pelos Selos.",
    },
    {
        "out": "sec-ss-seals-stones.webp",
        "src": "public/assets/locations/c6/forgotten-temple.webp",
        "size": (1600, 360),
        "focus_y": 0.45,
        "title": "SEALS & SEAL STONES",
        "desc": "Os 3 Selos de Aden, Seal Stones (Blue, Green, Red) e conversão em Ancient Adena (3:5:10).",
    },
    {
        "out": "sec-ss-catacombs.webp",
        "src": "public/assets/locations/c6/cruma-tower.webp",
        "size": (1600, 360),
        "focus_y": 0.45,
        "title": "CATACOMBS & NECROPOLISES",
        "desc": "Todas as 6 Catacumbas e 8 Necrópoles subterrâneas do Interlude C6 por faixa de nível.",
    },
    {
        "out": "sec-ss-mammons.webp",
        "src": "public/assets/locations/c6/mithril-mines.webp",
        "size": (1600, 360),
        "focus_y": 0.48,
        "title": "MERCHANT & BLACKSMITH OF MAMMON",
        "desc": "Serviços exclusivos de Unseal A/S-Grade, Upgrade, troca de armas e itens em Ancient Adena.",
    },
    # /olympiad (3 exclusive section banners)
    {
        "out": "sec-oly-arena.webp",
        "src": "public/assets/brand/kaos-wiki/originals/v13-backups/knowledge-olympiad-retro.webp",
        "size": (1600, 360),
        "focus_y": 0.32,
        "title": "GRAND OLYMPIAD",
        "desc": "Requisitos de Noblesse, combates 1v1 mensais, regras oficiais e preparação de arena.",
    },
    {
        "out": "sec-oly-noblesse.webp",
        "src": "public/assets/portal2/journey-noblesse-c6.webp",
        "size": (1600, 360),
        "focus_y": 0.34,
        "title": "NOBLESSE & MONUMENT OF HEROES",
        "desc": "Pontuação semanal, Noblesse Gate Pass, Wings of Destiny e consagração dos Heróis de Aden.",
    },
    {
        "out": "sec-oly-hero-weapons.webp",
        "src": "public/assets/portal2/central-head-equip-c6.webp",
        "size": (1600, 360),
        "focus_y": 0.35,
        "title": "INFINITY WEAPONS & HERO SKILLS",
        "desc": "Todas as 11 armas Infinity S-Grade+ e as 5 habilidades lendárias exclusivas de Hero.",
    },
    # /clan-hall (3 exclusive section banners)
    {
        "out": "sec-clan-levels.webp",
        "src": "public/assets/portal2/comm-clans-c6.webp",
        "size": (1600, 360),
        "focus_y": 0.35,
        "title": "CLAN CREATION & LEVELS",
        "desc": "Evolução de clãs do Nível 0 ao 8, Royal Guards, Order of Knights e hierarquia Interlude C6.",
    },
    {
        "out": "sec-clan-crp-academy.webp",
        "src": "public/assets/portal2/journey-class-2-c6.webp",
        "size": (1600, 360),
        "focus_y": 0.30,
        "title": "CRP, ACADEMY & CLAN SKILLS",
        "desc": "Graduação na Academy, Clan Reputation Points e habilidades passivas de combate do clã.",
    },
    {
        "out": "sec-clan-halls.webp",
        "src": "public/assets/brand/kaos-wiki/originals/v13-backups/knowledge-clan-hall-retro.webp",
        "size": (1600, 360),
        "focus_y": 0.36,
        "title": "CLAN HALLS & SIEGES",
        "desc": "38 Clan Halls leiloados nas cidades de Aden e os 6 salões conquistáveis em combate.",
    },
    # /mechanics (4 exclusive thematic intermediate banners)
    {
        "out": "sec-mech-enchant.webp",
        "src": "public/assets/locations/c6/ivory-tower.webp",
        "size": (1600, 360),
        "focus_y": 0.42,
        "title": "ENCHANT SYSTEM",
        "desc": "Probabilidades reais C6, Safe Enchant, Over-Enchant, Blessed Scrolls e bônus de arma/set.",
    },
    {
        "out": "sec-mech-augmentation.webp",
        "src": "public/assets/portal2/augmentation.jpg",
        "size": (1600, 360),
        "focus_y": 0.42,
        "title": "AUGMENTATION",
        "desc": "Life Stones, skills ativas e passivas, glows especiais e combinações competitivas C6.",
    },
    {
        "out": "sec-mech-craft.webp",
        "src": "public/assets/portal2/central-head-tools-c6.webp",
        "size": (1600, 360),
        "focus_y": 0.32,
        "title": "CRAFT & RECIPES",
        "desc": "Receitas 60% e 100%, árvore completa de materiais, cristalização e economia de Warsmith.",
    },
    {
        "out": "sec-mech-combat.webp",
        "src": "public/assets/portal2/journey-class-3-c6.webp",
        "size": (1600, 360),
        "focus_y": 0.30,
        "title": "COMBAT SYSTEM",
        "desc": "Fórmulas de P.Atk/M.Atk, críticos, Soulshots, atributos, PvP/PK e penalidades de nível.",
    },
]


def cover_crop(img: Image.Image, target_w: int, target_h: int, focus_y: float = 0.4) -> Image.Image:
    src_w, src_h = img.size
    scale = max(target_w / src_w, target_h / src_h)
    nw, nh = int(round(src_w * scale)), int(round(src_h * scale))
    resized = img.resize((nw, nh), Image.Resampling.LANCZOS)
    x0 = max(0, (nw - target_w) // 2)
    y0 = max(0, min(nh - target_h, int((nh - target_h) * focus_y)))
    cropped = resized.crop((x0, y0, x0 + target_w, y0 + target_h))
    # Subtle retro cinematic contrast & warmth polish
    cropped = ImageEnhance.Contrast(cropped).enhance(1.06)
    cropped = ImageEnhance.Sharpness(cropped).enhance(1.12)
    return cropped


def draw_metallic_gold_text(canvas: Image.Image, xy, text: str, font: ImageFont.FreeTypeFont, shadow_offset=3):
    x, y = xy
    tmp = ImageDraw.Draw(canvas)
    tb = tmp.textbbox((0, 0), text, font=font)
    tw = max(1, tb[2] - tb[0] + 16)
    th = max(1, tb[3] - tb[1] + 16)
    ox, oy = -tb[0] + 8, -tb[1] + 8

    mask = Image.new("L", (tw, th), 0)
    ImageDraw.Draw(mask).text((ox, oy), text, font=font, fill=255)

    sh = Image.new("RGBA", (tw + shadow_offset * 4, th + shadow_offset * 4), (0, 0, 0, 0))
    sd = ImageDraw.Draw(sh)
    for dx, dy in [(-1, -1), (1, -1), (-1, 1), (1, 1), (0, 2), (shadow_offset, shadow_offset + 1)]:
        sd.text((ox + shadow_offset + dx, oy + shadow_offset + dy), text, font=font, fill=(6, 5, 4, 225))
    sh = sh.filter(ImageFilter.GaussianBlur(radius=max(1.2, shadow_offset * 0.6)))
    canvas.alpha_composite(sh, (int(x - 8 - shadow_offset), int(y - 8 - shadow_offset)))

    grad = np.zeros((th, tw, 4), dtype=np.uint8)
    ys = np.linspace(0.0, 1.0, th).reshape(-1, 1)
    r = np.where(ys < 0.45, 255 + (232 - 255) * (ys / 0.45), 232 + (176 - 232) * ((ys - 0.45) / 0.55))
    g = np.where(ys < 0.45, 240 + (184 - 240) * (ys / 0.45), 184 + (118 - 184) * ((ys - 0.45) / 0.55))
    b = np.where(ys < 0.45, 180 + (78 - 180) * (ys / 0.45), 78 + (34 - 78) * ((ys - 0.45) / 0.55))
    grad[:, :, 0] = np.clip(r, 0, 255).astype(np.uint8)
    grad[:, :, 1] = np.clip(g, 0, 255).astype(np.uint8)
    grad[:, :, 2] = np.clip(b, 0, 255).astype(np.uint8)
    grad[:, :, 3] = np.array(mask, dtype=np.uint8)
    canvas.alpha_composite(Image.fromarray(grad, mode="RGBA"), (int(x - 8), int(y - 8)))
    return tb[2] - tb[0], tb[3] - tb[1]


def render_editorial_banner(src_path: Path, size: tuple[int, int], focus_y: float, title: str, desc: str) -> Image.Image:
    w, h = size
    base = cover_crop(Image.open(src_path).convert("RGB"), w, h, focus_y).convert("RGBA")

    # Smooth left-to-right dark cinematic scrim so left typography is 100% legible while right scene shines
    xs = np.linspace(0.0, 1.0, w, dtype=np.float32)
    alpha_x = np.clip(1.0 - (xs - 0.05) / 0.68, 0.0, 1.0) ** 1.35 * 208.0
    scrim = np.zeros((h, w, 4), dtype=np.uint8)
    scrim[:, :, 0] = 8
    scrim[:, :, 1] = 11
    scrim[:, :, 2] = 18
    scrim[:, :, 3] = np.broadcast_to(alpha_x.reshape(1, w), (h, w)).astype(np.uint8)
    base.alpha_composite(Image.fromarray(scrim, mode="RGBA"))

    # Official KAOS + II logo (100% opaque, vertically centered on left)
    pad_x = max(28, int(w * 0.028))
    logo_h = int(h * 0.54) if h <= 400 else int(h * 0.34)
    logo_w = int(logo_h * (LOGO_TIGHT.width / LOGO_TIGHT.height))
    logo_res = LOGO_TIGHT.resize((logo_w, logo_h), Image.Resampling.LANCZOS)
    logo_y = (h - logo_h) // 2

    # Natural dark shadow behind 100%-opaque logo
    sh_pad = 14
    sh_mask = Image.new("L", (logo_w + sh_pad * 2, logo_h + sh_pad * 2), 0)
    sh_mask.paste(logo_res.split()[3], (sh_pad + 3, sh_pad + 4))
    sh_mask = sh_mask.filter(ImageFilter.GaussianBlur(radius=6))
    sh_arr = np.zeros((sh_mask.height, sh_mask.width, 4), dtype=np.uint8)
    sh_arr[:, :, 3] = (np.array(sh_mask, dtype=np.float32) * 0.78).astype(np.uint8)
    base.alpha_composite(Image.fromarray(sh_arr, mode="RGBA"), (pad_x - sh_pad, logo_y - sh_pad))
    base.alpha_composite(logo_res, (pad_x, logo_y))

    # Text block beside logo
    text_x = pad_x + logo_w + max(22, int(logo_h * 0.16))
    eyebrow_sz = max(16, int(logo_h * 0.135))
    title_sz = max(32, int(logo_h * 0.285))
    desc_sz = max(18, int(logo_h * 0.135))

    font_eb = ImageFont.truetype(FONT_SERIF_BOLD, eyebrow_sz)
    font_tt = ImageFont.truetype(FONT_SERIF_BOLD, title_sz)
    font_ds = ImageFont.truetype(FONT_BODY, desc_sz)

    probe = ImageDraw.Draw(base)
    max_tw = int(w * 0.62) - text_x
    # Auto-shrink title slightly if very long
    while probe.textbbox((0, 0), title, font=font_tt)[2] > max_tw and title_sz > 24:
        title_sz -= 2
        font_tt = ImageFont.truetype(FONT_SERIF_BOLD, title_sz)

    # Word wrap description to 1-2 lines
    lines, cur = [], ""
    for wd in desc.split():
        cand = (cur + " " + wd).strip()
        if probe.textbbox((0, 0), cand, font=font_ds)[2] <= max_tw or not cur:
            cur = cand
        else:
            lines.append(cur)
            cur = wd
    if cur:
        lines.append(cur)
    lines = lines[:2]

    eb_str = "KAOS  WIKI  ·  INTERLUDE C6"
    eb_h = probe.textbbox((0, 0), eb_str, font=font_eb)[3]
    tt_box = probe.textbbox((0, 0), title, font=font_tt)
    tt_h = tt_box[3] - tt_box[1]
    ds_lh = int(desc_sz * 1.32)
    total_h = eb_h + 10 + tt_h + 14 + len(lines) * ds_lh
    ty = (h - total_h) // 2

    draw = ImageDraw.Draw(base)
    draw.text((text_x + 1, ty + 2), eb_str, font=font_eb, fill=(6, 5, 4, 220))
    draw.text((text_x, ty), eb_str, font=font_eb, fill=(234, 198, 114, 255))
    ty += eb_h + 8

    _, th_real = draw_metallic_gold_text(base, (text_x, ty), title, font_tt, shadow_offset=max(2, title_sz // 15))
    ty += th_real + 10

    # Thin golden medieval divider
    div_w = min(max_tw, max(180, int((tt_box[2] - tt_box[0]) * 0.72)))
    draw = ImageDraw.Draw(base)
    draw.rectangle([text_x, ty - 4, text_x + div_w, ty - 2], fill=(218, 174, 82, 200))

    for ln in lines:
        draw.text((text_x + 1, ty + 2), ln, font=font_ds, fill=(6, 6, 8, 230))
        draw.text((text_x, ty), ln, font=font_ds, fill=(244, 236, 220, 255))
        ty += ds_lh

    # Subtle 1px inner gold frame border
    draw.rectangle([0, 0, w - 1, h - 1], outline=(214, 173, 96, 95), width=2)
    return base.convert("RGB")


manifest = []
for b in BANNERS:
    src = ROOT / b["src"]
    out_img = render_editorial_banner(src, b["size"], b["focus_y"], b["title"], b["desc"])
    pub_p = OUT_PUB / b["out"]
    out_img.save(pub_p, format="WEBP", quality=92, method=4)
    if OUT_DIST.parent.exists():
        OUT_DIST.mkdir(parents=True, exist_ok=True)
        out_img.save(OUT_DIST / b["out"], format="WEBP", quality=92, method=4)
    manifest.append({
        "file": f"/assets/knowledge-banners/{b['out']}",
        "source": b["src"],
        "size": f"{b['size'][0]}x{b['size'][1]}",
        "title": b["title"],
        "desc": b["desc"],
    })
    print(f"[OK] {b['out']} ({b['size'][0]}x{b['size'][1]}) <- {Path(b['src']).name}")

(OBS_DIR / "knowledge-banners-manifest.json").write_text(json.dumps({"count": len(manifest), "items": manifest}, indent=2), encoding="utf-8")
print(f"KNOWLEDGE_BANNERS_DONE count={len(manifest)}")
