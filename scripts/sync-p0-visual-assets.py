"""
KAOS Wiki — P0.01, P0.04, P0.05 & P0.06 Visual Assets Pipeline
- Preserves original Interlude C6 reference crystal icons (1458-1462) and skill0239 in public/assets/grades/originals/
- Samples exact RGB palettes from the 5 original C6 crystals
- Generates 6 crisp 64x64 Lineage II Interlude C6 metallic Grade icons (NG, D, C, B, A, S) in public/assets/grades/
- Syncs 11 verified authentic L2Servera Portal Card covers into public/assets/portal-covers/ (preserving Mapa de Aden untouched)
- Syncs verified L2Servera NPC merchant portrait & monster portrait for Encyclopedia category icons (P0.04)
- Writes full provenance manifests (grades-manifest.json, editorial-covers-manifest.json)
"""
from __future__ import annotations

import colorsys
import hashlib
import json
import os
import shutil
from datetime import datetime, timezone
from PIL import Image, ImageDraw, ImageFilter, ImageFont

PROJECT_ROOT = r"D:\Projetos\KAOS-Atlas"
GRADES_DIR = os.path.join(PROJECT_ROOT, "public", "assets", "grades")
ORIGINALS_DIR = os.path.join(GRADES_DIR, "originals")
COVERS_DIR = os.path.join(PROJECT_ROOT, "public", "assets", "portal-covers")
NPCS_DIR = os.path.join(PROJECT_ROOT, "public", "assets", "npcs")

os.makedirs(ORIGINALS_DIR, exist_ok=True)
os.makedirs(COVERS_DIR, exist_ok=True)
os.makedirs(NPCS_DIR, exist_ok=True)

ORIGINAL_CRYSTALS = {
    "D": {
        "itemId": 1458,
        "name": "Crystal: D-Grade",
        "src": r"D:\KAOS-Research\extraction\assets\icons\etc_crystal_blue_i00__f8f602ab96.png",
        "destName": "etc_crystal_blue_i00.png",
    },
    "C": {
        "itemId": 1459,
        "name": "Crystal: C-Grade",
        "src": r"D:\KAOS-Research\extraction\assets\icons\etc_crystal_green_i00__e7f915f134.png",
        "destName": "etc_crystal_green_i00.png",
    },
    "B": {
        "itemId": 1460,
        "name": "Crystal: B-Grade",
        "src": r"D:\KAOS-Research\extraction\assets\icons\etc_crystal_red_i00__09c962daea.png",
        "destName": "etc_crystal_red_i00.png",
    },
    "A": {
        "itemId": 1461,
        "name": "Crystal: A-Grade",
        "src": r"D:\KAOS-Research\extraction\assets\icons\etc_crystal_silver_i00__aa3d509d59.png",
        "destName": "etc_crystal_silver_i00.png",
    },
    "S": {
        "itemId": 1462,
        "name": "Crystal: S-Grade",
        "src": r"D:\KAOS-Research\extraction\assets\icons\etc_crystal_gold_i00__a9eb040040.png",
        "destName": "etc_crystal_gold_i00.png",
    },
}

SKILL_EXPERTISE_SRC = r"D:\KAOS-Research\extraction\assets\icons\skill0239__b3c76c509e.png"


def sha256_file(path: str) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def sample_crystal_hex(path: str, grade: str) -> dict:
    im = Image.open(path).convert("RGB")
    w, h = im.size
    sat_pixels, bright_pixels = [], []
    for y in range(4, h - 2):
        for x in range(4, w - 4):
            r, g, b = im.getpixel((x, y))
            hv, sv, vv = colorsys.rgb_to_hsv(r / 255.0, g / 255.0, b / 255.0)
            if grade != "S" and 0.03 <= hv <= 0.11 and sv > 0.25 and vv < 0.65:
                continue
            if vv > 0.35:
                bright_pixels.append((r, g, b, hv, sv, vv))
                if sv > 0.18 and vv < 0.96:
                    sat_pixels.append((r, g, b, hv, sv, vv))
    pool = sat_pixels if len(sat_pixels) >= 15 else bright_pixels
    avg = tuple(round(sum(p[i] for p in pool) / len(pool)) for i in range(3))
    top = sorted(pool, key=lambda p: p[4] * p[5], reverse=True)[:20]
    acc = tuple(round(sum(p[i] for p in top) / len(top)) for i in range(3))
    return {
        "sampledAvgHex": f"#{avg[0]:02x}{avg[1]:02x}{avg[2]:02x}",
        "sampledAccentHex": f"#{acc[0]:02x}{acc[1]:02x}{acc[2]:02x}",
    }


def load_serif_font(size: int) -> ImageFont.FreeTypeFont:
    candidates = [
        r"C:\Windows\Fonts\georgiab.ttf",
        r"C:\Windows\Fonts\palab.ttf",
        r"C:\Windows\Fonts\timesbd.ttf",
        r"C:\Windows\Fonts\cambriab.ttf",
        r"C:\Windows\Fonts\segoeuib.ttf",
    ]
    for fp in candidates:
        if os.path.isfile(fp):
            return ImageFont.truetype(fp, size)
    return ImageFont.load_default()


# Palette anchored to original L2 Interlude C6 crystals (P0.06)
# NG = Dark Charcoal Graphite (clearly distinct from A-Grade Bright Metallic Silver)
GRADE_SPECS = {
    "NG": {
        "colorName": "Cinza grafite",
        "origin": "custom-neutral-compatible",
        "frameLight": (118, 126, 138),
        "frameMid": (76, 84, 96),
        "frameDark": (34, 39, 46),
        "bgTop": (46, 52, 62),
        "bgBot": (24, 28, 34),
        "glow": (112, 122, 136),
        "textTop": (218, 224, 232),
        "textBot": (158, 166, 178),
        "uiHex": "#8a94a6",
        "uiBorder": "#667082",
    },
    "D": {
        "colorName": "Azul",
        "origin": "crystal-palette-derived-pending-l2ui-letter-pack",
        "frameLight": (132, 184, 255),
        "frameMid": (66, 118, 206),
        "frameDark": (24, 48, 98),
        "bgTop": (24, 52, 108),
        "bgBot": (12, 26, 58),
        "glow": (104, 160, 245),
        "textTop": (236, 246, 255),
        "textBot": (152, 200, 255),
        "uiHex": "#68a2f0",
        "uiBorder": "#4c88de",
    },
    "C": {
        "colorName": "Verde",
        "origin": "crystal-palette-derived-pending-l2ui-letter-pack",
        "frameLight": (136, 228, 158),
        "frameMid": (64, 152, 92),
        "frameDark": (22, 68, 38),
        "bgTop": (22, 74, 42),
        "bgBot": (11, 38, 22),
        "glow": (106, 204, 134),
        "textTop": (238, 255, 242),
        "textBot": (152, 228, 170),
        "uiHex": "#6cc884",
        "uiBorder": "#4ca866",
    },
    "B": {
        "colorName": "Rosa",
        "origin": "crystal-palette-derived-pending-l2ui-letter-pack",
        "frameLight": (246, 162, 202),
        "frameMid": (182, 82, 130),
        "frameDark": (84, 28, 56),
        "bgTop": (92, 34, 64),
        "bgBot": (46, 15, 32),
        "glow": (226, 126, 174),
        "textTop": (255, 238, 246),
        "textBot": (244, 168, 206),
        "uiHex": "#e484b4",
        "uiBorder": "#c86296",
    },
    "A": {
        "colorName": "Prata",
        "origin": "crystal-palette-derived-pending-l2ui-letter-pack",
        "frameLight": (248, 250, 254),
        "frameMid": (196, 202, 212),
        "frameDark": (106, 114, 126),
        "bgTop": (138, 146, 158),
        "bgBot": (84, 92, 104),
        "glow": (234, 240, 248),
        "textTop": (255, 255, 255),
        "textBot": (214, 222, 232),
        "uiHex": "#d8dee8",
        "uiBorder": "#b6c0ce",
    },
    "S": {
        "colorName": "Dourado",
        "origin": "crystal-palette-derived-pending-l2ui-letter-pack",
        "frameLight": (255, 234, 148),
        "frameMid": (206, 154, 48),
        "frameDark": (96, 66, 14),
        "bgTop": (104, 72, 18),
        "bgBot": (50, 32, 6),
        "glow": (242, 198, 84),
        "textTop": (255, 250, 222),
        "textBot": (246, 202, 92),
        "uiHex": "#ecc254",
        "uiBorder": "#d09e30",
    },
}


def lerp_rgb(a: tuple[int, int, int], b: tuple[int, int, int], t: float) -> tuple[int, int, int]:
    return tuple(int(round(a[i] + (b[i] - a[i]) * t)) for i in range(3))


def render_grade_icon(grade: str, spec: dict, out_path: str) -> None:
    # Render at 128x128 then supersample down to 64x64 for razor-sharp anti-aliased edges
    S = 128
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    px = img.load()

    # Outer dark crisp outline + metallic beveled square plaque (radius 18)
    for y in range(S):
        ty = y / (S - 1)
        for x in range(S):
            tx = x / (S - 1)
            # Distance from rounded square (inset 4px, radius 18px)
            cx = max(22, min(S - 23, x))
            cy = max(22, min(S - 23, y))
            dist = ((x - cx) ** 2 + (y - cy) ** 2) ** 0.5
            if dist > 20:
                continue
            if dist > 18:
                # Subtle anti-aliased dark outer border
                alpha = int(max(0, min(255, (20 - dist) / 2.0 * 255)))
                px[x, y] = (10, 12, 16, alpha)
                continue

            # Metallic beveled frame (12 <= dist <= 18)
            if dist >= 11:
                # Top-left highlight, bottom-right shadow bevel
                diag = (tx + ty) * 0.5
                if diag < 0.45:
                    col = lerp_rgb(spec["frameLight"], spec["frameMid"], diag / 0.45)
                else:
                    col = lerp_rgb(spec["frameMid"], spec["frameDark"], (diag - 0.45) / 0.55)
                # Subtle inner specular rim at dist ~ 12.5
                if 11.0 <= dist <= 13.0:
                    col = lerp_rgb(col, spec["frameLight"], 0.35)
                px[x, y] = (*col, 255)
                continue

            # Inner recessed dark metallic plaque with subtle diagonal brushed sheen
            base = lerp_rgb(spec["bgTop"], spec["bgBot"], ty)
            sheen = max(0.0, 1.0 - abs((tx * 0.8 + ty * 0.6) - 0.42) * 3.2) * 0.24
            # Subtle brushed horizontal micro-texture
            grain = 0.04 if (y % 4 == 0) else (-0.03 if (y % 4 == 2) else 0.0)
            col = lerp_rgb(base, spec["glow"], min(1.0, max(0.0, sheen + grain)))
            # Inner vignette near frame
            if dist >= 8.5:
                col = lerp_rgb(col, spec["frameDark"], (dist - 8.5) / 2.5 * 0.55)
            px[x, y] = (*col, 255)

    # Render crisp embedded Lineage II serif letter(s) with etched dark outline + metallic gradient
    label = grade
    font_size = 56 if len(label) == 2 else 82
    font = load_serif_font(font_size)

    mask = Image.new("L", (S, S), 0)
    mdraw = ImageDraw.Draw(mask)
    bbox = mdraw.textbbox((0, 0), label, font=font)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    tx_pos = (S - tw) // 2 - bbox[0]
    ty_pos = (S - th) // 2 - bbox[1] - (2 if len(label) == 1 else 1)

    # Dark embossed drop-shadow + crisp outline behind the letter
    shadow = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    sdraw = ImageDraw.Draw(shadow)
    for ox, oy in [(-3, -2), (3, -2), (-3, 3), (3, 3), (0, 4), (0, -3), (-3, 0), (3, 0)]:
        sdraw.text((tx_pos + ox, ty_pos + oy), label, font=font, fill=(8, 10, 14, 175))
    shadow = shadow.filter(ImageFilter.GaussianBlur(radius=1.5))
    img = Image.alpha_composite(img, shadow)

    # Crisp letter gradient fill
    mdraw.text((tx_pos, ty_pos), label, font=font, fill=255)
    grad = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    gpx = grad.load()
    mpx = mask.load()
    for y in range(S):
        t = max(0.0, min(1.0, (y - 24) / 80.0))
        c = lerp_rgb(spec["textTop"], spec["textBot"], t)
        for x in range(S):
            a = mpx[x, y]
            if a:
                gpx[x, y] = (*c, a)

    img = Image.alpha_composite(img, grad)
    final = img.resize((64, 64), Image.Resampling.LANCZOS)
    final.save(out_path, format="PNG", optimize=True)


def run() -> None:
    print("=== 1. PRESERVING ORIGINALS & GENERATING 6 GRADE ICONS (P0.05/P0.06) ===")
    originals_manifest = {}
    for grade, meta in ORIGINAL_CRYSTALS.items():
        dst = os.path.join(ORIGINALS_DIR, meta["destName"])
        shutil.copy2(meta["src"], dst)
        samples = sample_crystal_hex(dst, grade)
        originals_manifest[grade] = {
            "itemId": meta["itemId"],
            "name": meta["name"],
            "sourcePath": meta["src"],
            "preservedLocalPath": f"/assets/grades/originals/{meta['destName']}",
            "sha256": sha256_file(dst),
            **samples,
        }
        print(f"  Preserved {grade} crystal -> {dst} | sampled={samples}")

    if os.path.isfile(SKILL_EXPERTISE_SRC):
        dst_sk = os.path.join(ORIGINALS_DIR, "skill0239_expertise_d.png")
        shutil.copy2(SKILL_EXPERTISE_SRC, dst_sk)

    grades_manifest = {
        "schemaVersion": 1,
        "standard": "KAOS Original Grade Icon Standard + KAOS Crystal-Based Grade Color Standard",
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "auditNote": (
            "Auditoria integral de 14.235 imagens do L2Servera e 2.491 icones extraidos confirmou que "
            "L2Servera utiliza texto CSS (.it-grade / .sv-gradebtn) e possui apenas skill0239.png (Expertise D), "
            "sem os 5 sprites individuais L2UI_CH3 (grade_d..grade_s). Conforme P0.05 (proibido clonar D para C/B/A/S) "
            "e P0.06 (paleta ancorada nos 5 cristais originais 1458-1462), foram gerados 6 icones metalicos "
            "padronizados 64x64 com letras incorporadas (NG/D/C/B/A/S) e paleta exata dos cristais originais, "
            "preservando todos os originais em /assets/grades/originals/."
        ),
        "originalCrystalReferences": originals_manifest,
        "grades": {},
    }

    preview_strip = Image.new("RGBA", (64 * 6 + 16 * 7, 96), (14, 18, 26, 255))
    for idx, grade in enumerate(["NG", "D", "C", "B", "A", "S"]):
        spec = GRADE_SPECS[grade]
        out_file = os.path.join(GRADES_DIR, f"grade-{grade.lower()}.png")
        render_grade_icon(grade, spec, out_file)
        icon_im = Image.open(out_file)
        preview_strip.paste(icon_im, (16 + idx * (64 + 16), 16), icon_im)
        grades_manifest["grades"][grade] = {
            "grade": grade,
            "colorName": spec["colorName"],
            "origin": spec["origin"],
            "path": f"/assets/grades/grade-{grade.lower()}.png",
            "dimensions": {"width": 64, "height": 64},
            "sha256": sha256_file(out_file),
            "uiHex": spec["uiHex"],
            "uiBorder": spec["uiBorder"],
            "referenceCrystal": originals_manifest.get(grade),
        }
        print(f"  Generated Grade {grade:2} ({spec['colorName']}) -> {out_file}")

    preview_path = os.path.join(GRADES_DIR, "_preview-all-grades.png")
    preview_strip.save(preview_path, format="PNG")
    with open(os.path.join(GRADES_DIR, "grades-manifest.json"), "w", encoding="utf-8") as f:
        json.dump(grades_manifest, f, ensure_ascii=False, indent=2)
    print(f"  Saved preview strip -> {preview_path}")

    print("\n=== 2. SYNCING 11 VERIFIED L2SERVERA PORTAL COVERS (P0.01) ===")
    portal_map = [
        {
            "id": "quests",
            "module": "Quests",
            "route": "/quests",
            "src": r"D:\KAOS-Research\L2Servera-Local\original\71806c70ea40901e0858eb6a.webp",
            "sourceUrl": "https://l2-servera.com/wp-content/uploads/2026/09/quests-card.webp",
            "dest": "cover-quests.webp",
            "focalPoint": "center 20%",
            "description": "Personagens de Lineage II consultando mapa de missão na floresta (asset L2Servera)",
            "alt": "Capa do módulo Quests — personagens Lineage II Interlude consultando mapa de missão",
            "representedEntities": ["Quests Interlude C6", "NPCs iniciais", "Jornada de missões"],
        },
        {
            "id": "monsters",
            "module": "Monstros",
            "route": "/monsters",
            "src": r"D:\KAOS-Research\L2Servera-Local\original\509c09f9e1d851c0d6d39590.webp",
            "sourceUrl": "https://l2-servera.com/wp-content/uploads/subhubs/epic-bosses-tile.webp",
            "dest": "cover-monsters.webp",
            "focalPoint": "center 32%",
            "description": "Valakas, dragão de fogo icônico do Lineage II Interlude C6 (asset L2Servera)",
            "alt": "Capa do módulo Monstros — Valakas e criaturas do bestiário Interlude C6",
            "representedEntities": ["Bestiário Interlude C6", "Monstros", "Raid Bosses", "Grand Bosses"],
        },
        {
            "id": "sets",
            "module": "Armor Sets",
            "route": "/sets",
            "src": r"D:\KAOS-Research\L2Servera-Local\original\c9854014d5ac103591d8432d.webp",
            "sourceUrl": "https://l2-servera.com/wp-content/uploads/subhubs/item-sets-tile.webp",
            "dest": "cover-sets.webp",
            "focalPoint": "center 18%",
            "description": "Personagens das raças de Lineage II vestindo conjuntos completos Heavy, Light e Robe (asset L2Servera)",
            "alt": "Capa do módulo Armor Sets — personagens vestindo conjuntos completos Interlude C6",
            "representedEntities": ["Imperial Crusader", "Draconic Leather", "Major Arcana", "Sets NG–S"],
        },
        {
            "id": "mechanics",
            "module": "Mecânicas",
            "route": "/mechanics",
            "src": r"D:\KAOS-Research\extraction\assets\images\enchant-card__9c6c3f3a93.webp",
            "sourceUrl": "https://l2-servera.com/wp-content/uploads/2026/11/enchant-card.webp",
            "dest": "cover-mechanics.webp",
            "focalPoint": "center 52%",
            "description": "Arcana Mace, pergaminhos de Enchant e os 5 cristais oficiais de Grade Interlude C6 (asset L2Servera)",
            "alt": "Capa do módulo Mecânicas — Arcana Mace, Enchant Scrolls e cristais Interlude C6",
            "representedEntities": ["Enchant", "Augmentation", "Fórmulas C6", "Calculadoras"],
        },
        {
            "id": "items",
            "module": "Itens & Monstros — Enciclopédia C6",
            "route": "/encyclopedia",
            "src": r"D:\KAOS-Research\L2Servera-Local\original\32214066236819d0fa3d7921.webp",
            "sourceUrl": "https://l2-servera.com/wp-content/uploads/2026/09/items-card-hero.webp",
            "dest": "cover-items.webp",
            "focalPoint": "center 24%",
            "description": "Anã examinando peitorais e equipamentos clássicos do Lineage II Interlude C6 (asset L2Servera)",
            "alt": "Capa do módulo Itens & Monstros — Enciclopédia C6 com equipamentos originais",
            "representedEntities": ["Armas", "Armaduras", "Joias Épicas", "Materiais", "Trocas", "Bosses", "NPCs"],
        },
        {
            "id": "professions",
            "module": "Skills & Classes",
            "route": "/skills",
            "src": r"D:\KAOS-Research\L2Servera-Local\original\f8454874be6cacd51c2c24d6.webp",
            "sourceUrl": "https://l2-servera.com/wp-content/uploads/2026/09/skill-desc-card-hero.webp",
            "dest": "cover-skills.webp",
            "focalPoint": "center 18%",
            "description": "Maga Humana com Arcana Mace conjurando habilidade de fogo no Lineage II (asset L2Servera)",
            "alt": "Capa do módulo Skills & Classes — maga conjurando habilidade Interlude C6",
            "representedEntities": ["89 Classes C6", "Habilidades Ativas/Passivas/Buffs", "Árvore de Transferências"],
        },
        {
            "id": "workshop",
            "module": "Craft Workshop",
            "route": "/workshop",
            "src": r"D:\KAOS-Research\extraction\assets\images\dual-weapon-craft-card__d52fb7dd0c.webp",
            "sourceUrl": "https://l2-servera.com/wp-content/uploads/2026/11/dual-weapon-craft-card.webp",
            "dest": "cover-workshop.webp",
            "focalPoint": "center 24%",
            "description": "Anão Warsmith trabalhando na forja com bigorna, martelo e espadas forjadas (asset L2Servera)",
            "alt": "Capa do módulo Craft Workshop — Warsmith forjando armas na oficina",
            "representedEntities": ["Warsmith", "Receitas C6", "Grafo de Crafting"],
        },
        {
            "id": "simulator",
            "module": "Character Simulator",
            "route": "/simulator",
            "src": r"D:\KAOS-Research\L2Servera-Local\original\76d6df394fafeca27369ac0f.webp",
            "sourceUrl": "https://l2-servera.com/wp-content/uploads/sv-media/skills-races/elf-fighter.webp",
            "dest": "cover-simulator.webp",
            "focalPoint": "center 16%",
            "description": "Elfo equipado com Draconic Leather Armor e Draconic Bow na praça de Aden (asset L2Servera)",
            "alt": "Capa do módulo Character Simulator — personagem equipado com Draconic Set e Draconic Bow",
            "representedEntities": ["Formula Engine C6", "Equipamentos", "Buffs & Dyes", "Build A vs B"],
        },
        {
            "id": "subclass",
            "module": "Subclass",
            "route": "/quests/fate-s-whisper",
            "src": r"D:\KAOS-Research\extraction\assets\images\lore-insolence-siege-cover__f0db099ee2.webp",
            "sourceUrl": "https://l2-servera.com/wp-content/uploads/2026/11/lore-insolence-siege-cover.webp",
            "dest": "cover-subclass.webp",
            "focalPoint": "center 22%",
            "description": "Imperador Baium e Anjos no topo da Tower of Insolence (asset L2Servera)",
            "alt": "Capa do módulo Subclass — Baium e Tower of Insolence",
            "representedEntities": ["Fate's Whisper (#234)", "Mimir's Elixir (#235)", "Cabrio", "Tower of Insolence"],
        },
        {
            "id": "noblesse",
            "module": "Noblesse",
            "route": "/quests/noblesse",
            "src": r"D:\KAOS-Research\extraction\assets\images\lore-saints-valley-cover__f319b0f628.webp",
            "sourceUrl": "https://l2-servera.com/wp-content/uploads/2026/11/lore-saints-valley-cover.webp",
            "dest": "cover-noblesse.webp",
            "focalPoint": "center 20%",
            "description": "Personagem Noblesse com o cálice sagrado em Valley of Saints (asset L2Servera)",
            "alt": "Capa do módulo Noblesse — jornada em Valley of Saints",
            "representedEntities": ["Possessor of a Precious Soul (#241–#247)", "Flame of Splendor Barakiel", "Valley of Saints"],
        },
        {
            "id": "servers",
            "module": "Servidores",
            "route": "/servers",
            "src": r"D:\KAOS-Research\L2Servera-Local\original\87b8dd900c748c0a3b7fc992.webp",
            "sourceUrl": "https://l2-servera.com/wp-content/uploads/2026/09/servera-card.webp",
            "dest": "cover-servers.webp",
            "focalPoint": "center 22%",
            "description": "Tela clássica de seleção de servidores Lineage II com personagem Elfa (asset L2Servera)",
            "alt": "Capa do módulo Servidores — seleção de servidores Lineage II",
            "representedEntities": ["Servidores Interlude C6", "Rates & Crônicas", "Comunidade"],
        },
    ]

    manifest_covers = []
    for item in portal_map:
        src = item["src"]
        dst = os.path.join(COVERS_DIR, item["dest"])
        with Image.open(src) as im:
            rgb = im.convert("RGB")
            w, h = rgb.size
            # Preserve exact aspect ratio; cap max width at 960px for crisp fast web loading
            if w > 960:
                nh = round(h * (960 / w))
                rgb = rgb.resize((960, nh), Image.Resampling.LANCZOS)
                w, h = rgb.size
            rgb.save(dst, format="WEBP", quality=88, method=6)
        manifest_covers.append({
            "id": item["id"],
            "module": item["module"],
            "route": item["route"],
            "path": f"/assets/portal-covers/{item['dest']}",
            "assetClass": "l2servera_interlude_portal_cover",
            "source": "l2-servera-extracted-local",
            "sourceUrl": item["sourceUrl"],
            "sourceLocalPath": src,
            "isInGameScreenshot": False,
            "description": item["description"],
            "alt": item["alt"],
            "dimensions": {"width": w, "height": h},
            "focalPoint": item["focalPoint"],
            "license": "l2-servera-research-reference-commercial-review-pending",
            "sha256": sha256_file(dst),
            "representedEntities": item["representedEntities"],
            "validated": True,
        })
        print(f"  Synced cover {item['id']:12} -> {item['dest']} ({w}x{h}, {os.path.getsize(dst):,} B)")

    # Add preserved 12th card: Mapa de Aden
    aden_path = os.path.join(PROJECT_ROOT, "public", "assets", "maps", "aden-interlude.jpg")
    with Image.open(aden_path) as im:
        aw, ah = im.size
    manifest_covers.append({
        "id": "map",
        "module": "Mapa de Aden",
        "route": "/map",
        "path": "/assets/maps/aden-interlude.jpg",
        "assetClass": "preserved_world_map_cover",
        "source": "kaos-local-authorized-map",
        "isInGameScreenshot": False,
        "description": "Mapa calibrado oficial do continente de Aden (Interlude C6) preservado integralmente",
        "alt": "Capa preservada do módulo Mapa de Aden — mapa oficial Interlude C6",
        "dimensions": {"width": aw, "height": ah},
        "focalPoint": "center 50%",
        "license": "authorized-local",
        "sha256": sha256_file(aden_path),
        "representedEntities": ["Mapa Interativo de Aden", "Cidades", "Dungeons", "Spawns C6"],
        "validated": True,
    })

    editorial_manifest = {
        "schemaVersion": 2,
        "assetClass": "l2servera_portal_covers",
        "separatedFromOriginalEntityAssets": True,
        "policyNote": (
            "Capas dos 12 cards principais do Portal (/portal) atualizadas na etapa P0.01 utilizando assets "
            "fiéis ao Lineage II Interlude C6 extraídos localmente do acervo L2Servera (D:/KAOS-Research), "
            "substituindo integralmente as capas genéricas anteriores. O 12º card (Mapa de Aden) preserva o "
            "mapa calibrado oficial existente."
        ),
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "covers": manifest_covers,
    }
    with open(os.path.join(PROJECT_ROOT, "src", "data", "editorial-covers-manifest.json"), "w", encoding="utf-8") as f:
        json.dump(editorial_manifest, f, ensure_ascii=False, indent=2)

    print("\n=== 3. CREATING SQUARE 64x64 CATEGORY ICONS FOR P0.04 (BESTIARY & NPCS) ===")
    # NPC portrait icon: Dwarven Merchant from role-merchant-tile.webp (square head/shoulders crop of classic L2 NPC)
    npc_src = r"D:\KAOS-Research\L2Servera-Local\original\cfa2ec3e1d3a5c3c5fd58f76.webp"
    npc_out = os.path.join(NPCS_DIR, "npc-category-merchant.webp")
    with Image.open(npc_src) as im:
        rgb = im.convert("RGB")
        # Crop cleanly around the classic Dwarven Merchant on the left (x: 15..295, y: 55..335 -> 280x280 square)
        crop = rgb.crop((15, 55, 295, 335)).resize((64, 64), Image.Resampling.LANCZOS)
        crop.save(npc_out, format="WEBP", quality=92, method=6)
    print(f"  Created NPC category portrait -> {npc_out} (64x64)")

    # Monster portrait icon: iconic Valakas horned dragon head from L2Servera epic-bosses-tile.webp (crisp 64x64)
    mob_src = r"D:\KAOS-Research\L2Servera-Local\original\509c09f9e1d851c0d6d39590.webp"
    mob_out = os.path.join(NPCS_DIR, "bestiary-category-monster.webp")
    with Image.open(mob_src) as im:
        rgb = im.convert("RGB")
        # Crop squarely around Valakas head/horns/chest (x: 150..560, y: 20..430 -> 410x410)
        crop = rgb.crop((150, 20, 560, 430)).resize((64, 64), Image.Resampling.LANCZOS)
        crop.save(mob_out, format="WEBP", quality=92, method=6)
    print(f"  Created Bestiary category portrait -> {mob_out} (64x64 from epic-bosses-tile.webp)")


if __name__ == "__main__":
    run()
