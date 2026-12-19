from __future__ import annotations

import hashlib
import json
import re
import sqlite3
import time
from collections import Counter
from pathlib import Path
from PIL import Image

WIKI_ROOT = Path(r"D:\Projetos\KAOS-Atlas")
L2TOOLS_ROOT = Path(r"D:\KAOS-Research\L2Tools")
L2TOOLS_DB = L2TOOLS_ROOT / "database" / "research.sqlite"
OUT_IMG_DIR = WIKI_ROOT / "public" / "assets" / "locations" / "c6"
OUT_CATALOG = WIKI_ROOT / "src" / "data" / "location-backdrop-catalog.json"
OUT_RESEARCH_QUEUE = L2TOOLS_ROOT / "manifests" / "pending-location-scenery-queue.json"

OUT_IMG_DIR.mkdir(parents=True, exist_ok=True)

# 37 verified L2Tools Interlude C6 panoramic 1600x720 scenarios with curated focal points,
# canonical names, categories, coordinates, and multilingual aliases (zero fuzzy guesswork).
VERIFIED_SCENERY_SPECS: list[dict] = [
    {
        "id": "giran-castle-town",
        "path_key": "/images/transfer-guide-scenery/th-v3/giran-castle-town.webp",
        "canonicalName": "Giran Castle Town",
        "category": "city",
        "focalPoint": "56% 64%",
        "coords": {"x": 83400, "y": 147943},
        "translations": {"pt": "Giran Castle Town", "en": "Giran Castle Town", "ru": "Гиран", "es": "Giran Castle Town"},
        "aliases": ["Giran", "Town of Giran", "Giran Town", "Giran Castle", "Cidade de Giran", "Ciudad de Giran", "Гиран", "Город Гиран"],
    },
    {
        "id": "town-of-dion",
        "path_key": "/images/transfer-guide-scenery/th-v3/town-of-dion.webp",
        "canonicalName": "Town of Dion",
        "category": "city",
        "focalPoint": "52% 62%",
        "coords": {"x": 15670, "y": 142983},
        "translations": {"pt": "Town of Dion", "en": "Town of Dion", "ru": "Дион", "es": "Town of Dion"},
        "aliases": ["Dion", "Dion Castle Town", "Dion Town", "Cidade de Dion", "Ciudad de Dion", "Дион", "Город Дион"],
    },
    {
        "id": "town-of-gludio",
        "path_key": "/images/transfer-guide-scenery/th-v3/town-of-gludio.webp",
        "canonicalName": "Town of Gludio",
        "category": "city",
        "focalPoint": "54% 62%",
        "coords": {"x": -12672, "y": 122776},
        "translations": {"pt": "Town of Gludio", "en": "Town of Gludio", "ru": "Глудио", "es": "Town of Gludio"},
        "aliases": ["Gludio", "Gludio Castle Town", "Gludio Town", "Cidade de Gludio", "Ciudad de Gludio", "Глудио", "Город Глудио"],
    },
    {
        "id": "town-of-oren",
        "path_key": "/images/transfer-guide-scenery/th-v3/town-of-oren.webp",
        "canonicalName": "Town of Oren",
        "category": "city",
        "focalPoint": "52% 58%",
        "coords": {"x": 82956, "y": 53162},
        "translations": {"pt": "Town of Oren", "en": "Town of Oren", "ru": "Орен", "es": "Town of Oren"},
        "aliases": ["Oren", "Oren Castle Town", "Oren Town", "Cidade de Oren", "Ciudad de Oren", "Орен", "Город Орен"],
    },
    {
        "id": "gludin-village",
        "path_key": "/images/quest-scenery/interlude-v1/gludin-village.webp",
        "canonicalName": "Gludin Village",
        "category": "village",
        "focalPoint": "52% 64%",
        "coords": {"x": -80826, "y": 149775},
        "translations": {"pt": "Gludin Village", "en": "Gludin Village", "ru": "Деревня Глудин", "es": "Gludin Village"},
        "aliases": ["Gludin", "Gludin Town", "Gludin Harbor", "Vila de Gludin", "Глудин", "Деревня Глудин"],
    },
    {
        "id": "talking-island-village",
        "path_key": "/images/transfer-guide-scenery/th-v3/talking-island-village.webp",
        "canonicalName": "Talking Island Village",
        "category": "village",
        "focalPoint": "54% 64%",
        "coords": {"x": -84141, "y": 244623},
        "translations": {"pt": "Talking Island Village", "en": "Talking Island Village", "ru": "Говорящий Остров", "es": "Talking Island Village"},
        "aliases": ["Talking Island", "Talking Island Harbor", "Ilha Falante", "Говорящий Остров", "Деревня Говорящего Острова"],
    },
    {
        "id": "elven-village",
        "path_key": "/images/transfer-guide-scenery/th-v3/elven-village.webp",
        "canonicalName": "Elven Village",
        "category": "village",
        "focalPoint": "56% 62%",
        "coords": {"x": 46934, "y": 51467},
        "translations": {"pt": "Elven Village", "en": "Elven Village", "ru": "Эльфийская Деревня", "es": "Elven Village"},
        "aliases": ["Elven Town", "Vila dos Elfos", "Vila Élfica", "Эльфийская Деревня"],
    },
    {
        "id": "dark-elven-village",
        "path_key": "/images/transfer-guide-scenery/th-v3/dark-elven-village.webp",
        "canonicalName": "Dark Elven Village",
        "category": "village",
        "focalPoint": "54% 58%",
        "coords": {"x": 12181, "y": 16675},
        "translations": {"pt": "Dark Elven Village", "en": "Dark Elven Village", "ru": "Деревня Темных Эльфов", "es": "Dark Elven Village"},
        "aliases": ["Dark Elf Village", "Dark Elven Town", "Vila dos Elfos Negros", "Деревня Темных Эльфов", "Деревня Тёмных Эльфов"],
    },
    {
        "id": "orc-village",
        "path_key": "/images/transfer-guide-scenery/th-v3/orc-village.webp",
        "canonicalName": "Orc Village",
        "category": "village",
        "focalPoint": "58% 60%",
        "coords": {"x": -44836, "y": -112524},
        "translations": {"pt": "Orc Village", "en": "Orc Village", "ru": "Деревня Орков", "es": "Orc Village"},
        "aliases": ["Vila dos Orcs", "Деревня Орков"],
    },
    {
        "id": "dwarven-village",
        "path_key": "/images/transfer-guide-scenery/th-v3/dwarven-village.webp",
        "canonicalName": "Dwarven Village",
        "category": "village",
        "focalPoint": "50% 60%",
        "coords": {"x": 115113, "y": -178212},
        "translations": {"pt": "Dwarven Village", "en": "Dwarven Village", "ru": "Деревня Гномов", "es": "Dwarven Village"},
        "aliases": ["Dwarf Village", "Vila dos Anões", "Деревня Гномов"],
    },
    {
        "id": "hunters-village",
        "path_key": "/images/transfer-guide-scenery/th-v3/hunters-village.webp",
        "canonicalName": "Hunters Village",
        "category": "village",
        "focalPoint": "50% 60%",
        "coords": {"x": 117110, "y": 76883},
        "translations": {"pt": "Hunters Village", "en": "Hunters Village", "ru": "Деревня Охотников", "es": "Hunters Village"},
        "aliases": ["Hunter Village", "Hunters' Village", "Vila dos Caçadores", "Деревня Охотников"],
    },
    {
        "id": "floran-village",
        "path_key": "/images/transfer-guide-scenery/th-v3/floran-village.webp",
        "canonicalName": "Floran Village",
        "category": "village",
        "focalPoint": "52% 64%",
        "coords": {"x": 17838, "y": 170274},
        "translations": {"pt": "Floran Village", "en": "Floran Village", "ru": "Деревня Флоран", "es": "Floran Village"},
        "aliases": ["Floran", "Деревня Флоран"],
    },
    {
        "id": "elven-forest",
        "path_key": "/images/transfer-guide-scenery/th-v3/elven-forest.webp",
        "canonicalName": "Elven Forest",
        "category": "hunting_ground",
        "focalPoint": "52% 62%",
        "coords": {"x": 29110, "y": 74900},
        "translations": {"pt": "Elven Forest", "en": "Elven Forest", "ru": "Эльфийский Лес", "es": "Elven Forest"},
        "aliases": ["Floresta Élfica", "Эльфийский Лес"],
    },
    {
        "id": "cruma-tower",
        "path_key": "/images/transfer-guide-scenery/th-v3/cruma-tower.webp",
        "canonicalName": "Cruma Tower",
        "category": "dungeon",
        "focalPoint": "46% 52%",
        "coords": {"x": 17724, "y": 114004},
        "translations": {"pt": "Cruma Tower", "en": "Cruma Tower", "ru": "Башня Крумы", "es": "Cruma Tower"},
        "aliases": ["Cruma", "Cruma Tower 1st Floor", "Cruma Tower 2nd Floor", "Cruma Tower 3rd Floor", "Torre de Cruma", "Башня Крумы"],
    },
    {
        "id": "cruma-marshlands",
        "path_key": "/images/transfer-guide-scenery/th-v3/cruma-marshlands.webp",
        "canonicalName": "Cruma Marshlands",
        "category": "hunting_ground",
        "focalPoint": "52% 54%",
        "coords": {"x": 11300, "y": 115200},
        "translations": {"pt": "Cruma Marshlands", "en": "Cruma Marshlands", "ru": "Топи Крумы", "es": "Cruma Marshlands"},
        "aliases": ["Pântanos de Cruma", "Топи Крумы"],
    },
    {
        "id": "forgotten-temple",
        "path_key": "/images/quest-scenery/interlude-v1/forgotten-temple.webp",
        "canonicalName": "Forgotten Temple",
        "category": "dungeon",
        "focalPoint": "54% 58%",
        "coords": {"x": -52840, "y": 191100},
        "translations": {"pt": "Forgotten Temple", "en": "Forgotten Temple", "ru": "Забытый Храм", "es": "Forgotten Temple"},
        "aliases": ["Templo Esquecido", "Забытый Храм"],
    },
    {
        "id": "execution-grounds",
        "path_key": "/images/transfer-guide-scenery/th-v3/execution-grounds.webp",
        "canonicalName": "Execution Grounds",
        "category": "hunting_ground",
        "focalPoint": "54% 60%",
        "coords": {"x": 45600, "y": 148300},
        "translations": {"pt": "Execution Grounds", "en": "Execution Grounds", "ru": "Земля Казненных", "es": "Execution Grounds"},
        "aliases": ["EG", "Земля Казненных", "Земля Казнённых"],
    },
    {
        "id": "mithril-mines",
        "path_key": "/images/quest-scenery/interlude-v1/mithril-mines.webp",
        "canonicalName": "Mithril Mines",
        "category": "dungeon",
        "focalPoint": "50% 52%",
        "coords": {"x": 171946, "y": -173352},
        "translations": {"pt": "Mithril Mines", "en": "Mithril Mines", "ru": "Мифриловый Рудник", "es": "Mithril Mines"},
        "aliases": ["Mithril Mines / Dwarf Dungeon", "Mithril Mine", "Minas de Mithril", "Мифриловый Рудник"],
    },
    {
        "id": "the-ant-nest",
        "path_key": "/images/transfer-guide-scenery/th-v3/the-ant-nest.webp",
        "canonicalName": "The Ant Nest",
        "category": "dungeon",
        "focalPoint": "54% 56%",
        "coords": {"x": -16730, "y": 175600},
        "translations": {"pt": "The Ant Nest", "en": "The Ant Nest", "ru": "Муравейник", "es": "The Ant Nest"},
        "aliases": ["Ant Nest", "Ant's Nest", "Queen Ant's Lair", "Ninho das Formigas", "Муравейник"],
    },
    {
        "id": "wasteland",
        "path_key": "/images/quest-scenery/interlude-v1/wasteland.webp",
        "canonicalName": "Wasteland",
        "category": "hunting_ground",
        "focalPoint": "52% 58%",
        "coords": {"x": -16700, "y": 209400},
        "translations": {"pt": "Wasteland", "en": "Wasteland", "ru": "Пустошь", "es": "Wasteland"},
        "aliases": ["The Wastelands", "Wastelands", "Пустошь"],
    },
    {
        "id": "wasteland-jax-s-camp",
        "path_key": "/images/transfer-guide-scenery/th-v3/wasteland-jax-s-camp.webp",
        "canonicalName": "Wasteland (Jax's Camp)",
        "category": "landmark",
        "focalPoint": "54% 62%",
        "coords": {"x": -24900, "y": 209200},
        "translations": {"pt": "Wasteland (Jax's Camp)", "en": "Wasteland (Jax's Camp)", "ru": "Пустошь (Лагерь Джакса)", "es": "Wasteland (Jax's Camp)"},
        "aliases": ["Jax's Camp", "Southern Entrance of Wasteland"],
    },
    {
        "id": "ivory-tower",
        "path_key": "/images/transfer-guide-scenery/th-v3/ivory-tower.webp",
        "canonicalName": "Ivory Tower",
        "category": "landmark",
        "focalPoint": "46% 52%",
        "coords": {"x": 85337, "y": 12728},
        "translations": {"pt": "Ivory Tower", "en": "Ivory Tower", "ru": "Башня Слоновой Кости", "es": "Ivory Tower"},
        "aliases": ["Ivory Tower Crater", "Torre de Marfim", "Башня Слоновой Кости"],
    },
    {
        "id": "sea-of-spores",
        "path_key": "/images/transfer-guide-scenery/th-v3/sea-of-spores.webp",
        "canonicalName": "Sea of Spores",
        "category": "hunting_ground",
        "focalPoint": "52% 56%",
        "coords": {"x": 64328, "y": 26803},
        "translations": {"pt": "Sea of Spores", "en": "Sea of Spores", "ru": "Море Спор", "es": "Sea of Spores"},
        "aliases": ["Orfen's Lair", "Mar de Esporos", "Море Спор"],
    },
    {
        "id": "death-pass",
        "path_key": "/images/transfer-guide-scenery/th-v3/death-pass.webp",
        "canonicalName": "Death Pass",
        "category": "hunting_ground",
        "focalPoint": "52% 60%",
        "coords": {"x": 70000, "y": 126600},
        "translations": {"pt": "Death Pass", "en": "Death Pass", "ru": "Долина Смерти", "es": "Death Pass"},
        "aliases": ["Passagem da Morte", "Долина Смерти"],
    },
    {
        "id": "timak-outpost",
        "path_key": "/images/quest-scenery/interlude-v1/timak-outpost.webp",
        "canonicalName": "Timak Outpost",
        "category": "hunting_ground",
        "focalPoint": "58% 60%",
        "coords": {"x": 67000, "y": 71000},
        "translations": {"pt": "Timak Outpost", "en": "Timak Outpost", "ru": "Аванпост Тимак", "es": "Timak Outpost"},
        "aliases": ["Timak Orc Outpost", "Аванпост Тимак"],
    },
    {
        "id": "dion-arena",
        "path_key": "/images/quest-scenery/interlude-v1/dion-arena.webp",
        "canonicalName": "Dion Arena",
        "category": "arena",
        "focalPoint": "50% 56%",
        "coords": {"x": 12312, "y": 182752},
        "translations": {"pt": "Dion Arena", "en": "Dion Arena", "ru": "Арена Диона", "es": "Dion Arena"},
        "aliases": ["Monster Derby Track Arena", "Арена Диона"],
    },
    {
        "id": "hunters-valley",
        "path_key": "/images/quest-scenery/interlude-v1/hunters-valley.webp",
        "canonicalName": "Hunters Valley",
        "category": "hunting_ground",
        "focalPoint": "52% 58%",
        "coords": {"x": 124900, "y": 61900},
        "translations": {"pt": "Hunters Valley", "en": "Hunters Valley", "ru": "Долина Охотников", "es": "Hunters Valley"},
        "aliases": ["Hunter's Valley", "Vale dos Caçadores", "Долина Охотников"],
    },
    {
        "id": "immortal-plateau-southern-region",
        "path_key": "/images/quest-scenery/interlude-v1/immortal-plateau-southern-region.webp",
        "canonicalName": "Immortal Plateau, Southern Region",
        "category": "hunting_ground",
        "focalPoint": "52% 60%",
        "coords": {"x": -44000, "y": -84000},
        "translations": {"pt": "Immortal Plateau, Southern Region", "en": "Immortal Plateau, Southern Region", "ru": "Плато Бессмертия (Юг)", "es": "Immortal Plateau, Southern Region"},
        "aliases": ["Immortal Plateau", "Immortal Plateau Southern Region", "Immortal Plateau, Northern Region", "Плато Бессмертия"],
    },
    {
        "id": "undine-waterfall",
        "path_key": "/images/quest-scenery/interlude-v1/undine-waterfall.webp",
        "canonicalName": "Undine Waterfall",
        "category": "landmark",
        "focalPoint": "62% 54%",
        "coords": {"x": 11500, "y": 46500},
        "translations": {"pt": "Undine Waterfall", "en": "Undine Waterfall", "ru": "Водопад Ундины", "es": "Undine Waterfall"},
        "aliases": ["Водопад Ундины"],
    },
    {
        "id": "bee-hive",
        "path_key": "/images/transfer-guide-scenery/th-v3/bee-hive.webp",
        "canonicalName": "Bee Hive",
        "category": "hunting_ground",
        "focalPoint": "54% 60%",
        "coords": {"x": 20800, "y": 188200},
        "translations": {"pt": "Bee Hive", "en": "Bee Hive", "ru": "Пасека", "es": "Bee Hive"},
        "aliases": ["Beehive", "Пасека"],
    },
    {
        "id": "breka-s-stronghold",
        "path_key": "/images/transfer-guide-scenery/th-v3/breka-s-stronghold.webp",
        "canonicalName": "Breka's Stronghold",
        "category": "hunting_ground",
        "focalPoint": "54% 60%",
        "coords": {"x": 85500, "y": 131400},
        "translations": {"pt": "Breka's Stronghold", "en": "Breka's Stronghold", "ru": "Укрепление Бреки", "es": "Breka's Stronghold"},
        "aliases": ["Breka Stronghold", "Укрепление Бреки"],
    },
    {
        "id": "floran-agricultural-area",
        "path_key": "/images/transfer-guide-scenery/th-v3/floran-agricultural-area.webp",
        "canonicalName": "Floran Agricultural Area",
        "category": "hunting_ground",
        "focalPoint": "52% 62%",
        "coords": {"x": 14600, "y": 162400},
        "translations": {"pt": "Floran Agricultural Area", "en": "Floran Agricultural Area", "ru": "Угодья Флорана", "es": "Floran Agricultural Area"},
        "aliases": ["Floran Plains", "Угодья Флорана"],
    },
    {
        "id": "fortress-of-resistance",
        "path_key": "/images/transfer-guide-scenery/th-v3/fortress-of-resistance.webp",
        "canonicalName": "Fortress of Resistance",
        "category": "hunting_ground",
        "focalPoint": "52% 58%",
        "coords": {"x": 47600, "y": 109400},
        "translations": {"pt": "Fortress of Resistance", "en": "Fortress of Resistance", "ru": "Крепость Партизан", "es": "Fortress of Resistance"},
        "aliases": ["Partisan's Hideaway", "Крепость Партизан"],
    },
    {
        "id": "gorgon-flower-garden",
        "path_key": "/images/transfer-guide-scenery/th-v3/gorgon-flower-garden.webp",
        "canonicalName": "Gorgon Flower Garden",
        "category": "hunting_ground",
        "focalPoint": "50% 60%",
        "coords": {"x": 114300, "y": 134400},
        "translations": {"pt": "Gorgon Flower Garden", "en": "Gorgon Flower Garden", "ru": "Сад Горгон", "es": "Gorgon Flower Garden"},
        "aliases": ["Gorgon Garden", "Сад Горгон"],
    },
    {
        "id": "orc-barracks",
        "path_key": "/images/transfer-guide-scenery/th-v3/orc-barracks.webp",
        "canonicalName": "Orc Barracks",
        "category": "hunting_ground",
        "focalPoint": "54% 62%",
        "coords": {"x": -90000, "y": 108000},
        "translations": {"pt": "Orc Barracks", "en": "Orc Barracks", "ru": "Лагерь Орков", "es": "Orc Barracks"},
        "aliases": ["Turek Orc Camp", "Лагерь Орков"],
    },
    {
        "id": "plains-of-the-lizardmen",
        "path_key": "/images/transfer-guide-scenery/th-v3/plains-of-the-lizardmen.webp",
        "canonicalName": "Plains of the Lizardmen",
        "category": "hunting_ground",
        "focalPoint": "54% 60%",
        "coords": {"x": 87200, "y": 85400},
        "translations": {"pt": "Plains of the Lizardmen", "en": "Plains of the Lizardmen", "ru": "Долина Ящеров", "es": "Plains of the Lizardmen"},
        "aliases": ["Plains of Lizardmen", "Долина Ящеров"],
    },
    {
        "id": "spider-nest",
        "path_key": "/images/transfer-guide-scenery/th-v3/spider-nest.webp",
        "canonicalName": "Spider Nest",
        "category": "hunting_ground",
        "focalPoint": "54% 58%",
        "coords": {"x": -48300, "y": 54600},
        "translations": {"pt": "Spider Nest", "en": "Spider Nest", "ru": "Гнездо Пауков", "es": "Spider Nest"},
        "aliases": ["Arachnid Nest", "Гнездо Пауков"],
    },
]


def _norm(text: str) -> str:
    s = text.strip().lower()
    s = re.sub(r"\s*\([^)]*\)\s*", " ", s)
    s = re.sub(r"[’'`]", "'", s)
    s = re.sub(r"[^a-z0-9а-яёà-ÿ']+", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def _sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def main() -> None:
    conn = sqlite3.connect(str(L2TOOLS_DB))
    conn.row_factory = sqlite3.Row
    cur = conn.cursor()

    entries = []
    alias_lookup: dict[str, str] = {}

    for spec in VERIFIED_SCENERY_SPECS:
        row = cur.execute(
            "SELECT url, path_key, local_path, sha256, bytes FROM queue WHERE state='success' AND path_key=?",
            (spec["path_key"],),
        ).fetchone()
        if not row:
            raise RuntimeError(f"Missing verified scenery in research.sqlite: {spec['path_key']}")

        orig_path = Path(row["local_path"])
        if not orig_path.exists():
            raise RuntimeError(f"Missing original file on disk: {orig_path}")

        with Image.open(orig_path) as im:
            im.load()
            orig_w, orig_h = im.size
            # Preserve exact aspect ratio (1600x720 -> 1280x576 WebP q=85), zero distortion/blur/watermark
            opt_w = 1280 if orig_w > 1280 else orig_w
            opt_h = int(round(orig_h * (opt_w / float(orig_w))))
            opt_im = im.convert("RGB").resize((opt_w, opt_h), Image.Resampling.LANCZOS)
            out_file = OUT_IMG_DIR / f"{spec['id']}.webp"
            opt_im.save(out_file, "WEBP", quality=85, method=5)

        opt_sha = _sha256(out_file)
        entry = {
            "id": spec["id"],
            "canonicalName": spec["canonicalName"],
            "aliases": spec["aliases"],
            "translations": spec["translations"],
            "category": spec["category"],
            "originalPath": str(orig_path),
            "originalPathKey": spec["path_key"],
            "originalSha256": row["sha256"],
            "optimizedPath": f"/assets/locations/c6/{spec['id']}.webp",
            "optimizedSha256": opt_sha,
            "optimizedBytes": out_file.stat().st_size,
            "source": "L2Tools Interlude C6",
            "originalResolution": f"{orig_w}x{orig_h}",
            "optimizedResolution": f"{opt_w}x{opt_h}",
            "validationStatus": "verified",
            "focalPoint": spec["focalPoint"],
            "coords": spec["coords"],
        }
        entries.append(entry)

        # Register strict normalized keys (exact canonical name, id, translations, and explicit aliases ONLY)
        for key_candidate in [
            spec["id"],
            spec["id"].replace("-", " "),
            spec["canonicalName"],
            *spec["aliases"],
            *spec["translations"].values(),
        ]:
            nk = _norm(key_candidate)
            if nk:
                alias_lookup[nk] = spec["id"]

    # Audit ALL Wiki locations across quests, map-catalog, and teleports to identify verified vs pending
    quests_raw = json.loads((WIKI_ROOT / "src/data/quests-reconciled.json").read_text(encoding="utf-8"))
    q_list = quests_raw if isinstance(quests_raw, list) else quests_raw.get("quests", [])
    mc = json.loads((WIKI_ROOT / "src/data/map-catalog.json").read_text(encoding="utf-8"))

    wiki_loc_usage: Counter[str] = Counter()
    wiki_loc_sources: dict[str, set[str]] = {}

    def record_loc(raw_name: str, src_tag: str) -> None:
        clean = (raw_name or "").strip()
        if not clean:
            return
        # Strip trailing parenthetical sub-locations for exact base locality lookup, e.g. "Dark Elven Village (Temple of Shilen)"
        base = re.sub(r"\s*\([^)]*\)\s*$", "", clean).strip()
        if not base or len(base) < 3:
            return
        wiki_loc_usage[base] += 1
        wiki_loc_sources.setdefault(base, set()).add(src_tag)

    for q in q_list:
        record_loc(q.get("startingLocation") or "", "quests")
        for st in q.get("steps") or []:
            for loc in st.get("locations") or []:
                record_loc(str(loc), "quest_steps")

    for reg in mc.get("regions", []):
        record_loc(reg.get("name") or "", "world_regions")
    for dun in mc.get("multiFloorDungeons", []):
        record_loc(dun.get("name") or "", "dungeons")

    tp_txt = (WIKI_ROOT / "src/lib/teleportPlanner.ts").read_text(encoding="utf-8", errors="ignore")
    for tp_name in re.findall(r"name:\s*'([^']+)'", tp_txt):
        record_loc(tp_name, "teleports")

    # Canonical pending locality normalization (merges e.g. "Aden" + "Town of Aden" into one pending entry)
    PENDING_CANON_MAP = {
        "aden": "Town of Aden",
        "town of aden": "Town of Aden",
        "goddard": "Town of Goddard",
        "town of goddard": "Town of Goddard",
        "rune": "Rune Township",
        "rune township": "Rune Township",
        "schuttgart": "Town of Schuttgart",
        "town of schuttgart": "Town of Schuttgart",
        "heine": "Heine",
        "innadril": "Heine",
        "giran harbor": "Giran Harbor",
        "primeval isle": "Primeval Isle",
        "tower of insolence": "Tower of Insolence",
        "toi": "Tower of Insolence",
        "imperial tomb": "Imperial Tomb",
        "four sepulchers": "Four Sepulchers",
        "forge of the gods": "Forge of the Gods",
        "fog": "Forge of the Gods",
        "monastery of silence": "Monastery of Silence",
        "mos": "Monastery of Silence",
        "pagan temple": "Pagan Temple",
        "antharas' lair": "Antharas' Lair",
        "antharas lair": "Antharas' Lair",
        "dragon valley": "Dragon Valley",
        "hot springs": "Hot Springs",
        "wall of argos": "Wall of Argos",
        "ketra orc outpost": "Ketra Orc Outpost",
        "varka silenos outpost": "Varka Silenos Outpost",
        "swamp of screams": "Swamp of Screams",
        "forest of the dead": "Forest of the Dead",
        "valley of saints": "Valley of Saints",
        "elven ruins": "Elven Ruins",
        "school of dark arts": "School of Dark Arts",
        "dimensional rift": "Dimensional Rift",
        "giants cave": "Giants Cave",
        "fields of massacre": "Fields of Massacre",
        "field of silence": "Field of Silence",
        "field of whispers": "Field of Whispers",
        "devil's isle": "Devil's Isle",
        "cave of trials": "Cave of Trials",
        "cemetery": "Cemetery",
        "blazing swamp": "Blazing Swamp",
        "stakato nest": "Stakato Nest",
        "garden of eva": "Garden of Eva",
        "alligator island": "Alligator Island",
        "beast farm": "Beast Farm",
    }

    matched_unique_names: set[str] = set()
    matched_refs_count = 0
    pending_agg: dict[str, dict] = {}

    for loc_name, count in wiki_loc_usage.items():
        nk = _norm(loc_name)
        if nk in alias_lookup:
            matched_unique_names.add(alias_lookup[nk])
            matched_refs_count += count
        else:
            canon_pending = PENDING_CANON_MAP.get(nk, loc_name)
            p_slug = re.sub(r"[^a-z0-9]+", "-", canon_pending.lower()).strip("-")
            if p_slug not in pending_agg:
                pending_agg[p_slug] = {
                    "id": p_slug,
                    "canonicalName": canon_pending,
                    "validationStatus": "pending",
                    "referencesCount": 0,
                    "modules": set(),
                    "priority": "high" if count >= 10 else ("medium" if count >= 3 else "normal"),
                    "recommendedSources": ["L2Tools Interlude C6", "L2Servera C6", "Verified Interlude C6 Client Capture"],
                }
            pending_agg[p_slug]["referencesCount"] += count
            pending_agg[p_slug]["modules"].update(wiki_loc_sources.get(loc_name, set()))

    pending_list = []
    for item in sorted(pending_agg.values(), key=lambda x: (-x["referencesCount"], x["canonicalName"])):
        item["modules"] = sorted(item["modules"])
        if item["referencesCount"] >= 10:
            item["priority"] = "high"
        elif item["referencesCount"] >= 3:
            item["priority"] = "medium"
        else:
            item["priority"] = "normal"
        pending_list.append(item)

    catalog = {
        "schemaVersion": "1.0.0",
        "standard": "KAOS-LOCATION-BACKDROP-SYSTEM-V1",
        "generatedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "sourceEngine": "D:\\KAOS-Research\\L2Tools\\database\\research.sqlite",
        "summary": {
            "originalImagesFound": len(entries),
            "validatedImages": len([e for e in entries if e["validationStatus"] == "verified"]),
            "associatedLocalitiesInWiki": len(matched_unique_names),
            "associatedReferencesInWiki": matched_refs_count,
            "pendingLocalities": len(pending_list),
            "highPriorityPending": len([p for p in pending_list if p["priority"] == "high"]),
        },
        "locations": entries,
        "pendingLocations": pending_list,
    }

    OUT_CATALOG.write_text(json.dumps(catalog, indent=2, ensure_ascii=False), encoding="utf-8")

    # Register complementary extraction queue cleanly in existing L2Tools Research Engine
    research_queue_doc = {
        "schemaVersion": "1.0.0",
        "engine": "KAOS-Research / L2Tools",
        "purpose": "Complementary extraction queue for Interlude C6 locations lacking verified panoramic scenery",
        "generatedAt": catalog["generatedAt"],
        "preservesExistingExtraction": True,
        "verifiedCount": len(entries),
        "pendingCount": len(pending_list),
        "queue": [
            {
                "id": p["id"],
                "canonicalName": p["canonicalName"],
                "priority": p["priority"],
                "referencesCount": p["referencesCount"],
                "modules": p["modules"],
                "candidateL2ToolsPaths": [
                    f"https://l2tools.org/images/quest-scenery/interlude-v1/{p['id']}.webp",
                    f"https://l2tools.org/images/transfer-guide-scenery/th-v3/{p['id']}.webp",
                ],
                "status": "pending_research",
            }
            for p in pending_list
        ],
    }
    OUT_RESEARCH_QUEUE.parent.mkdir(parents=True, exist_ok=True)
    OUT_RESEARCH_QUEUE.write_text(json.dumps(research_queue_doc, indent=2, ensure_ascii=False), encoding="utf-8")

    # Record queue metadata cleanly in existing research.sqlite `meta` table (non-destructive!)
    cur.execute(
        "INSERT OR REPLACE INTO meta (key, value, updated_at) VALUES (?, ?, ?)",
        (
            "pending_location_scenery_queue",
            json.dumps({
                "manifest": str(OUT_RESEARCH_QUEUE),
                "verified_count": len(entries),
                "pending_count": len(pending_list),
                "top_pending": [p["canonicalName"] for p in pending_list[:20]],
            }),
            time.time(),
        ),
    )
    conn.commit()
    conn.close()

    print(json.dumps(catalog["summary"], indent=2, ensure_ascii=False))
    print("Top 15 pending localities:", [f"{p['canonicalName']} ({p['referencesCount']})" for p in pending_list[:15]])


if __name__ == "__main__":
    main()
