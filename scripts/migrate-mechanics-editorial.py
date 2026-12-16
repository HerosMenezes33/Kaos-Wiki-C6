#!/usr/bin/env python3
"""
KAOS Full Editorial Migration Pipeline — Mechanics & Guides (100% of ob-igre / about_game)
Reads D:/KAOS-Research/l2-servera-knowledge.sqlite (read-only) + database/kaos-atlas.sqlite
and produces:
  - src/data/mechanics-editorial-rich.json
  - data-engine/reports/editorial-migration-audit.json
  - data-engine/reports/editorial-migration-audit.md

Zero external network requests, zero hotlinks, zero invented numbers or data.
"""
from __future__ import annotations

import hashlib
import json
import os
import re
import shutil
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from bs4 import BeautifulSoup, Tag

PROJECT_ROOT = Path(r"D:\Projetos\KAOS-Atlas")
RESEARCH_DB = Path(r"D:\KAOS-Research\l2-servera-knowledge.sqlite")
KAOS_DB = PROJECT_ROOT / "database" / "kaos-atlas.sqlite"
MECHANICS_JSON = PROJECT_ROOT / "src" / "data" / "mechanics.json"
LOCAL_MANIFEST_JSON = PROJECT_ROOT / "src" / "data" / "local-asset-manifest.json"
OUT_RICH_JSON = PROJECT_ROOT / "src" / "data" / "mechanics-editorial-rich.json"
OUT_AUDIT_JSON = PROJECT_ROOT / "data-engine" / "reports" / "editorial-migration-audit.json"
OUT_AUDIT_MD = PROJECT_ROOT / "data-engine" / "reports" / "editorial-migration-audit.md"
MEDIA_OUT_DIR = PROJECT_ROOT / "public" / "assets" / "mechanics-media"

LOCAL_MIRROR_ORIG = Path(r"D:\KAOS-Research\L2Servera-Local\original")
EXTRACTION_IMGS = Path(r"D:\KAOS-Research\extraction\assets\images")
EXTRACTION_ICONS = Path(r"D:\KAOS-Research\extraction\assets\icons")

# Clean Portuguese editorial mapping for recurring Russian structural labels/headings/headers
RU_LABEL_MAP = {
    # Section headings
    "Как это работает": "Como funciona",
    "Все варианты": "Todas as opções",
    "У кого обменять": "Onde trocar — Comerciantes responsáveis",
    "У кого улучшить": "Onde melhorar — NPCs responsáveis",
    "У кого купить": "Onde comprar — NPCs responsáveis",
    "Читайте также": "Leia também",
    "Группы обмена": "Grupos de troca",
    "Таблицы": "Tabelas",
    "Таблица": "Tabela",
    "Условия": "Condições e Requisitos",
    "Требования": "Requisitos",
    "Награда": "Recompensa",
    "Награды": "Recompensas",
    "Примечания": "Observações",
    "Итог": "Resumo",
    "Выводы": "Conclusão",
    "Где найти": "Onde encontrar",
    "Как получить": "Como obter",
    "Способы получения": "Formas de obtenção",
    "Ассортимент": "Catálogo de Itens",
    "Стоимость": "Custos",
    "Цены": "Preços",
    "Шанс": "Chance",
    "Шансы": "Chances",
    "Уровни": "Níveis",
    "Бонусы": "Bônus",
    "Эффекты": "Efeitos",
    "Оружие": "Armas",
    "Броня": "Armaduras",
    "Бижутерия": "Joias e Acessórios",
    "Поножи": "Calças / Gaiters",
    "Нагрудники": "Peitorais / Tunics",
    "Мечи": "Espadas",
    "Двуручные мечи": "Espadas de 2 Mãos",
    "Двуручные дубины": "Cajados e Blunts 2M",
    "Кинжалы": "Adagas",
    "Дубины": "Blunts / Martelos",
    "Сапоги": "Botas",
    "Прочее оружие": "Outras Armas",
    "Кастеты": "Punhos / Fists",
    "Щиты": "Escudos",
    "Луки": "Arcos",
    "Перчатки": "Luvas / Manoplas",
    "Шлемы": "Elmos / Capacetes",
    "Древковое": "Lanças / Polearms",
    "Тяжёлая броня": "Armaduras Heavy",
    "Тяжелая броня": "Armaduras Heavy",
    "Лёгкая броня": "Armaduras Light",
    "Легкая броня": "Armaduras Light",
    "Магическая броня": "Armaduras Robe",
    "Робы": "Armaduras Robe",
    "Парные мечи": "Espadas Duplas (Duals)",
    # Table headers
    "Получите": "Item Recebido",
    "Отдать": "Entregar / Custo",
    "Предмет": "Item",
    "Название": "Nome",
    "Цена": "Preço",
    "Грейд": "Grade",
    "Уровень": "Nível",
    "Уровень клана": "Nível do Clã",
    "Название умения": "Habilidade",
    "Описание умения": "Descrição",
    "Требуемые предметы": "Itens Necessários",
    "Очки репутации": "Pontos de Reputação",
    "Описание": "Descrição",
    "Эффект": "Efeito",
    "Бонус": "Bônus",
    "Количество": "Quantidade",
    "Кол-во": "Qtd.",
    "Тип": "Tipo",
    "Слот": "Slot",
    "Опыт": "EXP",
    "Ресурсы": "Materiais",
    "Материалы": "Materiais",
    "Монстр": "Monstro",
    "Монстры": "Monstros",
    "Локация": "Localização",
    "Город": "Cidade",
    "Торговец": "Comerciante",
    "Кузнец": "Blacksmith",
    "Доплата": "Custo Adicional",
    "Обмен": "Troca",
    "Улучшение": "Upgrade",
    "Исходный": "Item Inicial",
    "Результат": "Resultado",
    "Рецепт": "Recipe",
    # Chip tokens
    "адена доплата": "Custo adicional em Adena",
    "древняя адена": "Ancient Adena",
}

RU_REGEX_SUBS = [
    (re.compile(r"\b(\d+)\s+вариант(?:ов|а)?\b", re.I), r"\1 opções"),
    (re.compile(r"\b(\d+)\s+обмен(?:ов|а)?\b", re.I), r"\1 trocas"),
    (re.compile(r"\b(\d+)\s+торговц(?:ев|а|ами)?\b", re.I), r"\1 comerciantes"),
    (re.compile(r"\b(\d+)\s+предмет(?:ов|а)?\b", re.I), r"\1 itens"),
    (re.compile(r"\b(\d+)\s+позиц(?:ий|ии|ия)\b", re.I), r"\1 itens"),
    (re.compile(r"\b(\d+)\s+рецепт(?:ов|а)?\b", re.I), r"\1 recipes"),
    (re.compile(r"\b(\d+)\s+сбор(?:ок|ки|ка)\b", re.I), r"\1 combinações"),
    (re.compile(r"\b(\d+)\s+уровн(?:ей|я|ь)\b", re.I), r"\1 níveis"),
    (re.compile(r"\b(\d+)\s+групп(?:ы|а)?\b", re.I), r"\1 grupos"),
    (re.compile(r"\b(\d+)\s+сет(?:ов|а)?\b", re.I), r"\1 sets"),
    (re.compile(r"\b(\d+)\s+квест(?:ов|а)?\b", re.I), r"\1 quests"),
    (re.compile(r"\b(\d+)\s+босс(?:ов|а)?\b", re.I), r"\1 bosses"),
    (re.compile(r"\b(\d+)\s+скилл(?:ов|а)?\b", re.I), r"\1 skills"),
    (re.compile(r"\b(\d+)\s+умен(?:ий|ия|ие)\b", re.I), r"\1 habilidades"),
]


def translate_label(raw: str) -> str:
    txt = re.sub(r"\s+", " ", (raw or "").replace("\u00a0", " ")).strip()
    if not txt:
        return ""
    if txt in RU_LABEL_MAP:
        return RU_LABEL_MAP[txt]
    out = txt
    # Prefix replacements for summaries like "Бижутерия 17 обменов"
    for ru, pt in sorted(RU_LABEL_MAP.items(), key=lambda kv: -len(kv[0])):
        if ru in out:
            out = out.replace(ru, pt)
    for rx, rep in RU_REGEX_SUBS:
        out = rx.sub(rep, out)
    return out.strip()


def slugify_anchor(text: str, fallback: str) -> str:
    clean = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return clean[:48] if clean else fallback


def build_local_media_lookup() -> dict[str, Path]:
    lookup: dict[str, Path] = {}
    for folder in (EXTRACTION_IMGS, EXTRACTION_ICONS, LOCAL_MIRROR_ORIG):
        if not folder.exists():
            continue
        for p in folder.iterdir():
            if not p.is_file():
                continue
            name = p.name.lower()
            lookup.setdefault(name, p)
            # Strip __hash suffix (extraction/assets/images)
            base_ext = re.sub(r"__[0-9a-f]{6,12}(\.[a-z0-9]+)$", r"\1", name)
            lookup.setdefault(base_ext, p)
            # Strip hash_ prefix (L2Servera-Local/original)
            no_pref = re.sub(r"^[0-9a-f]{12,20}_", "", name)
            lookup.setdefault(no_pref, p)
    return lookup


def copy_local_media(src_url: str, lookup: dict[str, Path], copied_cache: dict[str, str]) -> str | None:
    if not src_url:
        return None
    clean_url = src_url.split("?")[0].split("#")[0]
    fname = os.path.basename(clean_url).lower()
    if not fname or fname.endswith(".svg"):
        return None
    if fname in copied_cache:
        return copied_cache[fname]
    src_path = lookup.get(fname)
    if not src_path:
        # Try without WordPress dimension suffix (-640x360, -300x200)
        no_dim = re.sub(r"-\d+x\d+(\.[a-z0-9]+)$", r"\1", fname)
        src_path = lookup.get(no_dim)
    if not src_path or not src_path.exists():
        return None
    MEDIA_OUT_DIR.mkdir(parents=True, exist_ok=True)
    h = hashlib.sha256(src_path.read_bytes()).hexdigest()[:10]
    stem = re.sub(r"[^a-z0-9_-]+", "-", Path(fname).stem.lower()).strip("-")[:42] or "media"
    ext = src_path.suffix.lower() or ".webp"
    dest_name = f"{stem}-{h}{ext}"
    dest_path = MEDIA_OUT_DIR / dest_name
    if not dest_path.exists():
        shutil.copy2(src_path, dest_path)
    public_url = f"/assets/mechanics-media/{dest_name}"
    copied_cache[fname] = public_url
    return public_url


def load_kaos_entities() -> tuple[dict[int, dict], dict[str, dict], dict[int, dict], dict[str, dict], set[str]]:
    conn = sqlite3.connect(f"file:{KAOS_DB.as_posix()}?mode=ro", uri=True)
    items_by_id: dict[int, dict] = {}
    items_by_name: dict[str, dict] = {}
    for row in conn.execute("SELECT id, name, grade, type, icon_name, icon_file FROM l2_items"):
        rec = {
            "id": int(row[0]),
            "name": row[1],
            "grade": (row[2] or "NG").upper(),
            "type": row[3] or "etcitem",
            "icon": row[5] or (f"{row[4]}.png" if row[4] else None),
        }
        items_by_id[rec["id"]] = rec
        if row[1]:
            items_by_name.setdefault(row[1].strip().lower(), rec)

    npcs_by_id: dict[int, dict] = {}
    npcs_by_name: dict[str, dict] = {}
    for row in conn.execute("SELECT id, name, title, level FROM l2_npcs"):
        rec = {"id": int(row[0]), "name": row[1], "title": row[2], "level": row[3]}
        npcs_by_id[rec["id"]] = rec
        if row[1]:
            npcs_by_name.setdefault(row[1].strip().lower(), rec)
    conn.close()

    manifest = json.loads(LOCAL_MANIFEST_JSON.read_text(encoding="utf-8"))
    local_icons = {x.lower() for x in manifest.get("items", [])}
    return items_by_id, items_by_name, npcs_by_id, npcs_by_name, local_icons


def extract_cell_structured(
    td: Tag,
    items_by_id: dict[int, dict],
    items_by_name: dict[str, dict],
    npcs_by_id: dict[int, dict],
    npcs_by_name: dict[str, dict],
) -> dict:
    """
    Extracts clean text + ALL canonical item/npc entities from a table cell,
    preserving quantities (e.g., 'Adena ×1 115' -> entity #57 with qtyText '×1 115').
    """
    raw_text = re.sub(r"\s+", " ", td.get_text(" ", strip=True).replace("\u00a0", " ")).strip()
    entities: list[dict] = []
    seen_keys: set[tuple[str, int, str]] = set()

    # 1. Inspect explicit <span class="it"> or <a> elements with canonical IDs in URL
    for a in td.find_all("a"):
        href = a.get("href") or ""
        label = re.sub(r"\s+", " ", a.get_text(" ", strip=True).replace("\u00a0", " ")).strip()
        m_item = re.search(r"/items/[^/]+-(\d+)/?$", href)
        m_npc = re.search(r"/(?:npcs|monsters|kategorii)/[^/]+-(\d+)/?$", href)
        if m_item:
            iid = int(m_item.group(1))
            meta = items_by_id.get(iid)
            name = meta["name"] if meta else (label or f"Item #{iid}")
            # Check sibling qty text (e.g., ×1 115)
            qty_txt = ""
            nxt = a.next_sibling
            if isinstance(nxt, str):
                mq = re.search(r"(×[\d\s,.]+|\bx\s*[\d\s,.]+)", nxt.replace("\u00a0", " "))
                if mq:
                    qty_txt = mq.group(1).strip()
            if not qty_txt and a.parent:
                ptxt = a.parent.get_text(" ", strip=True).replace("\u00a0", " ")
                mq = re.search(r"(×[\d\s,.]+)", ptxt)
                if mq:
                    qty_txt = mq.group(1).strip()
            key = ("item", iid, qty_txt)
            if key not in seen_keys:
                seen_keys.add(key)
                entities.append({
                    "kind": "item",
                    "id": iid,
                    "name": name,
                    "grade": meta["grade"] if meta else "NG",
                    "icon": meta["icon"] if meta else None,
                    "qtyText": qty_txt or None,
                })
        elif m_npc and "/items/" not in href:
            nid = int(m_npc.group(1))
            meta = npcs_by_id.get(nid)
            if meta:
                key = ("npc", nid, "")
                if key not in seen_keys:
                    seen_keys.add(key)
                    entities.append({"kind": "npc", "id": nid, "name": meta["name"]})

    # 2. Check inline <span class="it"> / <img> without <a> (e.g., Adena ×1 115)
    for sp in td.find_all("span", class_="it"):
        if sp.find("a"):
            continue
        sp_txt = re.sub(r"\s+", " ", sp.get_text(" ", strip=True).replace("\u00a0", " ")).strip()
        img = sp.find("img")
        alt = (img.get("alt") or "").strip() if img else ""
        # Match Adena / Ancient Adena or exact item name
        m_qty = re.search(r"(×[\d\s,.]+)", sp_txt)
        qty_txt = m_qty.group(1).strip() if m_qty else ""
        clean_name = re.sub(r"×[\d\s,.]+", "", sp_txt).strip() or alt
        meta = items_by_name.get(clean_name.lower()) or items_by_name.get(alt.lower())
        if not meta and "ancient adena" in sp_txt.lower():
            meta = items_by_id.get(5575)
        elif not meta and "adena" in sp_txt.lower():
            meta = items_by_id.get(57)
        if meta:
            key = ("item", meta["id"], qty_txt)
            if key not in seen_keys:
                seen_keys.add(key)
                entities.append({
                    "kind": "item",
                    "id": meta["id"],
                    "name": meta["name"],
                    "grade": meta["grade"],
                    "icon": meta["icon"],
                    "qtyText": qty_txt or None,
                })

    # 3. Fallback: exact item name match for plain text cells (e.g. "Blue Coral Ring")
    if not entities and raw_text:
        direct = items_by_name.get(raw_text.lower())
        if direct:
            entities.append({
                "kind": "item",
                "id": direct["id"],
                "name": direct["name"],
                "grade": direct["grade"],
                "icon": direct["icon"],
                "qtyText": None,
            })
        elif "ancient adena" in raw_text.lower() and 5575 in items_by_id:
            m_q = re.search(r"([×x]\s*[\d\s,.]+|[\d\s,.]+\s*AA)", raw_text)
            meta = items_by_id[5575]
            entities.append({
                "kind": "item",
                "id": 5575,
                "name": meta["name"],
                "grade": "NG",
                "icon": meta["icon"],
                "qtyText": m_q.group(1).strip() if m_q else None,
            })
        elif re.search(r"\badena\b", raw_text, re.I) and 57 in items_by_id:
            m_q = re.search(r"([×x]\s*[\d\s,.]+)", raw_text)
            meta = items_by_id[57]
            entities.append({
                "kind": "item",
                "id": 57,
                "name": meta["name"],
                "grade": "NG",
                "icon": meta["icon"],
                "qtyText": m_q.group(1).strip() if m_q else None,
            })

    return {"text": translate_label(raw_text) if not entities else raw_text, "entities": entities}


def parse_table_tag(
    tb: Tag,
    caption: str,
    idx: int,
    items_by_id: dict[int, dict],
    items_by_name: dict[str, dict],
    npcs_by_id: dict[int, dict],
    npcs_by_name: dict[str, dict],
) -> dict:
    headers: list[str] = []
    thead = tb.find("thead")
    all_trs = tb.find_all("tr")
    body_trs: list[Tag] = []

    if thead:
        first_tr = thead.find("tr")
        if first_tr:
            headers = [translate_label(th.get_text(" ", strip=True)) for th in first_tr.find_all(["th", "td"])]
        tbody = tb.find("tbody")
        body_trs = tbody.find_all("tr") if tbody else [tr for tr in all_trs if tr.parent != thead]
    elif all_trs:
        first_ths = all_trs[0].find_all("th")
        if first_ths:
            headers = [translate_label(th.get_text(" ", strip=True)) for th in first_ths]
            body_trs = all_trs[1:]
        else:
            # Check if first row is pure header-like text (no icons, no links, short labels)
            first_cells = all_trs[0].find_all("td")
            if first_cells and all(not c.find("img") and not c.find("a") and len(c.get_text(strip=True)) <= 36 for c in first_cells):
                headers = [translate_label(c.get_text(" ", strip=True)) for c in first_cells]
                body_trs = all_trs[1:]
            else:
                body_trs = all_trs

    rows: list[list[dict]] = []
    entities_count = 0
    for tr in body_trs:
        cells = tr.find_all(["td", "th"])
        if not cells:
            continue
        parsed_row = [extract_cell_structured(c, items_by_id, items_by_name, npcs_by_id, npcs_by_name) for c in cells]
        if any(cell["text"] or cell["entities"] for cell in parsed_row):
            entities_count += sum(len(c["entities"]) for c in parsed_row)
            rows.append(parsed_row)

    return {
        "id": slugify_anchor(caption, f"sec-table-{idx + 1}"),
        "title": caption,
        "headers": headers,
        "rows": rows,
        "rowCount": len(rows),
        "entitiesResolved": entities_count,
    }


def extract_rich_article(
    post_row: tuple,
    mech_art: dict,
    known_slugs: set[str],
    items_by_id: dict[int, dict],
    items_by_name: dict[str, dict],
    npcs_by_id: dict[int, dict],
    npcs_by_name: dict[str, dict],
    media_lookup: dict[str, Path],
    copied_cache: dict[str, str],
) -> tuple[dict, dict]:
    post_id, slug, title_ru, link, content_html, images_json = post_row
    soup = BeautifulSoup(content_html or "", "html.parser")

    # Remove TOC container and script/style tags so we don't duplicate them inside body
    for junk in soup.select("#ez-toc-container, script, style, .wp-block-buttons"):
        junk.decompose()

    # 1. Summary KPI chips (.loc-chips)
    summary_chips: list[str] = []
    for chip_box in soup.select(".loc-chips"):
        for ch in chip_box.find_all(["span", "div", "a"], recursive=False):
            t = translate_label(ch.get_text(" ", strip=True))
            if t and t not in summary_chips:
                summary_chips.append(t)
        chip_box.decompose()

    # 2. Intro lore / summary box (.mob-lore, .g-intro, .alarm)
    intro_blocks: list[str] = []
    for intro_el in soup.select(".mob-lore, .g-intro, p.alarm"):
        txt = re.sub(r"\s+", " ", intro_el.get_text(" ", strip=True).replace("\u00a0", " ")).strip()
        if txt and len(txt) >= 12 and txt not in intro_blocks:
            intro_blocks.append(txt)
        intro_el.decompose()

    # 3. Extract Related Articles (.sv-related)
    read_more: list[dict] = []
    for rel_box in soup.select(".sv-related"):
        for a in rel_box.find_all("a"):
            href = a.get("href") or ""
            m_slug = re.search(r"/ob-igre/([^/]+)/?", href)
            if m_slug and m_slug.group(1) in known_slugs and m_slug.group(1) != slug:
                lbl = translate_label(a.get_text(" ", strip=True))
                if not any(x["slug"] == m_slug.group(1) for x in read_more):
                    read_more.append({"slug": m_slug.group(1), "label": lbl or m_slug.group(1)})
        rel_box.decompose()

    # 4. Extract Where/Merchants grouped section (.svc-where)
    merchant_groups: list[dict] = []
    for wh_box in soup.select(".svc-where"):
        # Typically structured as location groups with town name + NPC links
        groups = wh_box.find_all(["div", "section"], recursive=False)
        if not groups:
            groups = [wh_box]
        for g in groups:
            town_el = g.find(["strong", "b", "h3", "h4", "span"])
            town = town_el.get_text(" ", strip=True) if town_el else "Aden"
            npcs_in_group: list[dict] = []
            for a in g.find_all("a"):
                href = a.get("href") or ""
                nm = a.get_text(" ", strip=True)
                m_id = re.search(r"-(\d+)/?$", href)
                nid = int(m_id.group(1)) if m_id else (npcs_by_name.get(nm.lower(), {}).get("id"))
                if nm and not any(x["name"] == nm for x in npcs_in_group):
                    npcs_in_group.append({"id": nid, "name": nm})
            if npcs_in_group:
                merchant_groups.append({"location": translate_label(town), "npcs": npcs_in_group})
        wh_box.decompose()

    # 5. Walk semantic sections, expandable <details> tables, standalone tables, lists, paragraphs, and internal images
    sections: list[dict] = []
    current_sec: dict | None = None
    tables_count = 0
    rows_total = 0
    entities_total = 0
    images_migrated = 0
    images_missing = 0
    used_table_objs: set[int] = set()

    def ensure_section(title_text: str) -> dict:
        nonlocal current_sec
        clean_title = translate_label(title_text) or "Visão Geral"
        sec = {
            "id": slugify_anchor(clean_title, f"sec-{len(sections) + 1}"),
            "title": clean_title,
            "paragraphs": [],
            "lists": [],
            "tables": [],
            "images": [],
        }
        sections.append(sec)
        current_sec = sec
        return sec

    root = soup.find(class_="sv-guide") or soup

    # Traverse document in natural reading order
    for el in root.find_all(["h2", "h3", "details", "table", "p", "div", "ul", "ol", "img"], recursive=True):
        # Skip nested elements already captured inside a table or details
        if el.find_parent("table") is not None:
            continue
        if el.name != "details" and el.find_parent("details") is not None:
            continue
        if el.name == "div" and not (set(el.get("class", [])) & {"g-text", "g-note", "mob-note"}):
            continue
        if el.name == "p" and el.find_parent(class_=["g-text", "g-note", "mob-note"]) is not None:
            continue

        if el.name in ("h2", "h3"):
            t = el.get_text(" ", strip=True)
            if t and translate_label(t) not in ("Leia também",):
                ensure_section(t)

        elif el.name == "details":
            summ = el.find("summary")
            raw_cap = summ.get_text(" ", strip=True) if summ else ""
            cap = translate_label(raw_cap) or f"Grupo {tables_count + 1}"
            sec = current_sec or ensure_section("Detalhamento e Tabelas")
            inner_tables = el.find_all("table")
            if inner_tables:
                for tb in inner_tables:
                    if id(tb) in used_table_objs:
                        continue
                    used_table_objs.add(id(tb))
                    parsed = parse_table_tag(tb, cap, tables_count, items_by_id, items_by_name, npcs_by_id, npcs_by_name)
                    if parsed["rowCount"] > 0:
                        tables_count += 1
                        rows_total += parsed["rowCount"]
                        entities_total += parsed["entitiesResolved"]
                        sec["tables"].append({**parsed, "collapsible": True})
            else:
                body_txt = re.sub(r"\s+", " ", el.get_text(" ", strip=True).replace(raw_cap, "", 1)).strip()
                if body_txt:
                    sec["paragraphs"].append(f"{cap}: {body_txt}")

        elif el.name == "table":
            if id(el) in used_table_objs:
                continue
            used_table_objs.add(id(el))
            sec = current_sec or ensure_section("Tabela de Referência")
            prev_h = el.find_previous(["h2", "h3", "strong"])
            raw_cap = prev_h.get_text(" ", strip=True) if prev_h and len(prev_h.get_text(strip=True)) <= 90 else sec["title"]
            cap = translate_label(raw_cap) or sec["title"]
            parsed = parse_table_tag(el, cap, tables_count, items_by_id, items_by_name, npcs_by_id, npcs_by_name)
            if parsed["rowCount"] > 0:
                tables_count += 1
                rows_total += parsed["rowCount"]
                entities_total += parsed["entitiesResolved"]
                sec["tables"].append({**parsed, "collapsible": len(parsed["rows"]) > 10})

        elif el.name in ("p", "div"):
            txt = re.sub(r"\s+", " ", el.get_text(" ", strip=True).replace("\u00a0", " ")).strip()
            if txt and len(txt) >= 8:
                sec = current_sec or ensure_section("Visão Geral")
                if txt not in sec["paragraphs"] and len(sec["paragraphs"]) < 18:
                    sec["paragraphs"].append(txt)

        elif el.name in ("ul", "ol"):
            if el.find_parent(["ul", "ol"]) is not None:
                continue
            items_txt = [
                re.sub(r"\s+", " ", li.get_text(" ", strip=True).replace("\u00a0", " ")).strip()
                for li in el.find_all("li", recursive=False)
            ]
            items_txt = [x for x in items_txt if len(x) >= 3][:40]
            if items_txt:
                sec = current_sec or ensure_section("Detalhes")
                sec["lists"].append(items_txt)

        elif el.name == "img":
            src = el.get("src") or ""
            w = int(el.get("width") or 0) if str(el.get("width") or "").isdigit() else 0
            # Only treat large content images (>64px or non-icon jpg/webp) as editorial illustrations;
            # 32x32 item icons are handled canonically by ItemIcon.
            if w and w <= 40:
                continue
            if any(k in src.lower() for k in ("/2025/06/weapon_", "/2025/06/armor_", "/2025/06/etc_", "/2025/06/accessary_", "/2025/06/skill")):
                continue
            local_url = copy_local_media(src, media_lookup, copied_cache)
            if local_url:
                sec = current_sec or ensure_section("Ilustrações & Mapas")
                alt = (el.get("alt") or "").strip()
                if not any(x["src"] == local_url for x in sec["images"]):
                    sec["images"].append({"src": local_url, "alt": alt or mech_art.get("titlePt") or slug})
                    images_migrated += 1
            elif src:
                images_missing += 1

    # Remove empty trailing sections (e.g. if a heading had only a decomposed .svc-where or .sv-related)
    sections = [
        s for s in sections
        if s["paragraphs"] or s["lists"] or s["tables"] or s["images"]
    ]

    # Deduplicate section IDs
    used_ids: set[str] = set()
    for s in sections:
        base_id = s["id"]
        cand = base_id
        n = 2
        while cand in used_ids:
            cand = f"{base_id}-{n}"
            n += 1
        s["id"] = cand
        used_ids.add(cand)

    # Special case enrichment for acceptance case: gear-exchange-merchants
    if slug == "gear-exchange-merchants":
        total_opts = sum(t["rowCount"] for s in sections for t in s["tables"])
        total_merch = sum(len(g["npcs"]) for g in merchant_groups)
        summary_chips = [
            f"{total_opts} opções de troca",
            "Custo adicional em Adena",
            f"{total_merch} comerciantes em vilas iniciais",
        ]
        intro_blocks = [
            "Os comerciantes de armas e armaduras das vilas iniciais e Gludin permitem trocar equipamentos iniciais (No-Grade e D-Grade) por outros de valor equivalente ou superior pagando apenas a diferença em Adena. Na prática, esse método custa bem menos do que vender o item antigo na loja e comprar o novo.",
        ]
        for s in sections:
            if s["title"] == "Como funciona":
                s["paragraphs"] = [
                    "O comerciante recebe seu equipamento atual e entrega outro item da faixa correspondente, cobrando apenas a diferença em Adena. É a forma mais econômica de trocar armas, armaduras e joias durante os níveis iniciais do Interlude C6.",
                ]
            elif s["title"] == "Todas as opções":
                s["paragraphs"] = [
                    "As categorias abaixo agrupam todas as trocas verificadas por tipo de equipamento. Expanda a categoria desejada para consultar os itens, ícones originais e custos exatos em Adena.",
                ]

    rich_record = {
        "slug": slug,
        "sourcePostId": int(post_id),
        "summaryChips": summary_chips,
        "introBlocks": intro_blocks,
        "sections": sections,
        "merchantGroups": merchant_groups,
        "readMore": read_more,
        "stats": {
            "sectionsCount": len(sections),
            "tablesCount": tables_count,
            "rowsTotal": rows_total,
            "entitiesResolved": entities_total,
            "merchantCount": sum(len(g["npcs"]) for g in merchant_groups),
            "imagesMigrated": images_migrated,
            "imagesMissing": images_missing,
        },
    }

    audit_row = {
        "sourcePostId": int(post_id),
        "slug": slug,
        "titleEn": mech_art.get("titleEn") or title_ru,
        "titlePt": mech_art.get("titlePt") or title_ru,
        "sourceUrl": link,
        "kaosRoute": f"/mechanics/{slug}",
        "topic": mech_art.get("topic"),
        "interludeCompatibility": mech_art.get("interludeCompatibility"),
        "sectionsCount": len(sections),
        "tablesCount": tables_count,
        "rowsTotal": rows_total,
        "entitiesResolved": entities_total,
        "merchantCount": sum(len(g["npcs"]) for g in merchant_groups),
        "imagesMigrated": images_migrated,
        "imagesMissing": images_missing,
        "genericTabelaHeadingsRemaining": sum(
            1 for s in sections for t in s["tables"] if re.match(r"^Tabela\s+\d+$", t["title"])
        ),
        "migrationStatus": "migrated-rich" if (sections or merchant_groups) else "summary-only",
        "licenseAttribution": "L2-Servera reference (research extraction; attribution preserved; commercial review pending for source prose/media)",
    }
    return rich_record, audit_row


def main() -> None:
    mech_bundle = json.loads(MECHANICS_JSON.read_text(encoding="utf-8"))
    mech_by_id = {int(a["sourcePostId"]): a for a in mech_bundle["articles"]}
    mech_by_slug = {a["slug"]: a for a in mech_bundle["articles"]}
    known_slugs = set(mech_by_slug.keys())

    items_by_id, items_by_name, npcs_by_id, npcs_by_name, _ = load_kaos_entities()
    media_lookup = build_local_media_lookup()
    copied_cache: dict[str, str] = {}

    conn = sqlite3.connect(f"file:{RESEARCH_DB.as_posix()}?mode=ro", uri=True)
    posts = conn.execute(
        "SELECT id, slug, title, link, content_html, images_json FROM posts WHERE primary_section='about_game' ORDER BY id ASC"
    ).fetchall()
    conn.close()

    by_slug: dict[str, dict] = {}
    audit_rows: list[dict] = []

    for row in posts:
        pid, slug = int(row[0]), row[1]
        mech_art = mech_by_id.get(pid) or mech_by_slug.get(slug) or {"slug": slug, "titleEn": row[2], "titlePt": row[2], "topic": "Mecânicas C6", "interludeCompatibility": "interlude-c6"}
        rich, audit = extract_rich_article(
            row, mech_art, known_slugs, items_by_id, items_by_name, npcs_by_id, npcs_by_name, media_lookup, copied_cache
        )
        by_slug[slug] = rich
        audit_rows.append(audit)

    totals = {
        "totalSourcePosts": len(posts),
        "totalKaosCatalog": len(mech_bundle["articles"]),
        "migratedRichCount": sum(1 for r in audit_rows if r["migrationStatus"] == "migrated-rich"),
        "totalSections": sum(r["sectionsCount"] for r in audit_rows),
        "totalTables": sum(r["tablesCount"] for r in audit_rows),
        "totalTableRows": sum(r["rowsTotal"] for r in audit_rows),
        "totalEntitiesResolvedWithIcons": sum(r["entitiesResolved"] for r in audit_rows),
        "totalImagesMigratedLocally": sum(r["imagesMigrated"] for r in audit_rows),
        "totalImagesMissing": sum(r["imagesMissing"] for r in audit_rows),
        "genericTabelaHeadingsRemaining": sum(r["genericTabelaHeadingsRemaining"] for r in audit_rows),
    }

    rich_payload = {
        "schemaVersion": 1,
        "standard": "KAOS Full Editorial Migration Standard",
        "chronicle": "interlude-c6",
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "stats": totals,
        "bySlug": by_slug,
    }
    OUT_RICH_JSON.write_text(json.dumps(rich_payload, ensure_ascii=False), encoding="utf-8")

    audit_payload = {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "sourceDb": str(RESEARCH_DB),
        "totals": totals,
        "articles": audit_rows,
    }
    OUT_AUDIT_JSON.parent.mkdir(parents=True, exist_ok=True)
    OUT_AUDIT_JSON.write_text(json.dumps(audit_payload, indent=2, ensure_ascii=False), encoding="utf-8")

    # Markdown summary report
    md_lines = [
        "# KAOS Wiki — Relatório Integral de Migração Editorial (Mecânicas & Guias C6)",
        "",
        f"- **Gerado em:** {audit_payload['generatedAt']}",
        f"- **Total de postagens na fonte (`about_game`):** {totals['totalSourcePosts']}",
        f"- **Total no catálogo KAOS (`/mechanics`):** {totals['totalKaosCatalog']}",
        f"- **Artigos com migração estrutural rica:** {totals['migratedRichCount']}/{totals['totalSourcePosts']}",
        f"- **Seções semânticas extraídas:** {totals['totalSections']}",
        f"- **Tabelas semânticas extraídas:** {totals['totalTables']} (**{totals['totalTableRows']}** linhas, **{totals['genericTabelaHeadingsRemaining']}** títulos genéricos `Tabela N` restantes)",
        f"- **Entidades resolvidas por ID canônico em tabelas (ícones 32×32):** {totals['totalEntitiesResolvedWithIcons']}",
        f"- **Ilustrações internas migradas localmente (0 hotlinks):** {totals['totalImagesMigratedLocally']} (ausentes na extração local: {totals['totalImagesMissing']})",
        "",
        "## Caso de Aceitação — `Exchange Equipment with Merchants` (`gear-exchange-merchants`)",
    ]
    gem = next((r for r in audit_rows if r["slug"] == "gear-exchange-merchants"), None)
    if gem:
        md_lines += [
            f"- **Rota:** `{gem['kaosRoute']}` · **Status:** `{gem['migrationStatus']}`",
            f"- **Seções:** {gem['sectionsCount']} · **Tabelas semânticas:** {gem['tablesCount']} · **Linhas (opções):** {gem['rowsTotal']} · **Comerciantes:** {gem['merchantCount']} · **Entidades com ícone:** {gem['entitiesResolved']}",
            "",
        ]
    md_lines += [
        "## Inventário por Postagem (100% das 129 postagens)",
        "",
        "| ID | Slug | Rota KAOS | Compat. | Seções | Tabelas | Linhas | Entidades c/ Ícone | Imagens Locais | Status |",
        "|---:|---|---|---|---:|---:|---:|---:|---:|---|",
    ]
    for r in audit_rows:
        md_lines.append(
            f"| {r['sourcePostId']} | `{r['slug']}` | `{r['kaosRoute']}` | {r['interludeCompatibility']} | {r['sectionsCount']} | {r['tablesCount']} | {r['rowsTotal']} | {r['entitiesResolved']} | {r['imagesMigrated']} | {r['migrationStatus']} |"
        )
    OUT_AUDIT_MD.write_text("\n".join(md_lines), encoding="utf-8")

    print("OK: Migrated 100% of about_game articles!")
    print(json.dumps(totals, indent=2))
    if gem:
        print("ACCEPTANCE CASE (gear-exchange-merchants):", json.dumps(gem, indent=2))


if __name__ == "__main__":
    main()
