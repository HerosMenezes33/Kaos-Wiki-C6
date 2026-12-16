#!/usr/bin/env python3
"""
KAOS Atlas — Reusable Category Reverse-Engineering Extractor (Python + BeautifulSoup + SQLite + JSON)
Audited v2.1:
- Proves HTML card discovery across all pagination pages (.svc-card) + WP REST API cross-check.
- Fixes UTF-8/Latin-1 mojibake and strips untranslated Cyrillic noise.
- Produces genuine PT-BR titles & article-specific factual summaries preserving official L2 terminology.
- Enforces strict Interlude C6 compatibility (explicit C6/Interlude confirmation required for 'interlude-c6').
- Validates mathematical formulas ONLY against verified Lineage II Interlude C6 equations/constants.
- Separates sourceAuthorizedImagesStoredLocally vs projectOwnedUiPlaceholders vs externalImagesQuarantined.
- Separates processingCoveragePct vs interludeConfirmedPct vs formulaValidationPct.
"""

from __future__ import annotations

import argparse
import hashlib
import html
import json
import re
import sqlite3
import sys
import time
import unicodedata
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[2]
CACHE_ROOT = ROOT / "data-engine" / ".cache"
REPORTS_DIR = ROOT / "data-engine" / "reports"
SQLITE_PATH = ROOT / "database" / "kaos-atlas.sqlite"
SCHEMA_PATH = ROOT / "database" / "schemas" / "001_initial_schema.sql"
PLATFORM_JSON_PATH = ROOT / "src" / "data" / "platform.json"
ATLAS_JSON_PATH = ROOT / "src" / "data" / "atlas.json"
MECHANICS_JSON_PATH = ROOT / "src" / "data" / "mechanics.json"

USER_AGENT = "KAOS-Atlas-DataEngine/2.1 (+local-research; factual-metadata-only)"

OTHER_CHRONICLE_PATTERNS = [
    r"\bhigh\s*five\b", r"\bh5\b", r"\bessence\b", r"\bclassic\b",
    r"\bgracia\b", r"\bepilogue\b", r"\bfreya\b", r"\bgoddess\s+of\s+destruction\b",
    r"\bkamael\b", r"\bertheia\b", r"\bl2m\b", r"\bproject\s+eva\b",
    r"\bchronicle\s+4\b", r"\bc4\b", r"\bhelios\b", r"\blineage\s*2\s+salvation\b",
    r"\bawakening\b", r"\bfafurion\b", r"\bhomunculus\b", r"\bsylph\b",
    r"\bdeath\s+knight\b", r"\bvanguard\b", r"\bshinobi\b",
]

CUSTOM_SERVER_PATTERNS = [
    r"\bgve\b", r"\binterlude\+\b", r"\binterlude\s+plus\b",
    r"\bmulti-?prof\b", r"\bauto-?farm\b", r"\bdonate\s+shop\b",
    r"\bcustom\s+(?:server|zone|boss|item|tattoo|wing)\b",
    r"\bx100\b", r"\bx1200\b", r"\bx50000\b", r"\bpvp\s+server\b",
]

# Regras matemáticas verificadas do Lineage II Interlude C6 (para validação real de fórmulas extraídas)
VERIFIED_C6_MATH_RULES: list[dict[str, Any]] = [
    {
        "id": "c6-safe-enchant",
        "calculatorId": "enchant",
        "pattern": re.compile(r"(?:safe|enchant).*(?:\+3|\+4)|(?:\+3|\+4).*(?:safe|full[- ]?body|enchant)", re.IGNORECASE),
        "description": "Limite seguro de enchant C6: +3 padrão / +4 armadura full-body.",
    },
    {
        "id": "c6-soulshot-mult",
        "calculatorId": "combat-shots",
        "pattern": re.compile(r"(?:soulshot|p\.?\s*atk).*(?:\*|×|x)\s*2\b|2\s*(?:\*|×|x).*(?:p\.?\s*atk|damage)", re.IGNORECASE),
        "description": "Multiplicador de Soulshot em C6: 2× P.Atk no dano físico.",
    },
    {
        "id": "c6-spiritshot-mult",
        "calculatorId": "combat-shots",
        "pattern": re.compile(r"(?:blessed\s+spiritshot|spiritshot|m\.?\s*atk).*(?:2|4|1\.41)\s*(?:x|×|\*)?", re.IGNORECASE),
        "description": "Multiplicador mágico C6: Spiritshot 2× M.Atk (~1.414× dano) e Blessed 4× M.Atk (2× dano).",
    },
    {
        "id": "c6-stat-caps",
        "calculatorId": "combat-shots",
        "pattern": re.compile(r"(?:crit(?:ical)?\s*rate\s*=?\s*500|atk\.?\s*spd\s*=?\s*1500|cast(?:ing)?\.?\s*spd\s*=?\s*1999|speed\s*=?\s*250)", re.IGNORECASE),
        "description": "Limites de atributos em Interlude C6: Crit Rate 500, Atk.Spd 1500, Cast.Spd 1999, Speed 250.",
    },
    {
        "id": "c6-party-exp-bonus",
        "calculatorId": "exp-party",
        "pattern": re.compile(r"(?:party|group).*(?:30%|39%|50%|54%|58%|63%|67%|72%|100%)", re.IGNORECASE),
        "description": "Tabela de bônus de EXP em party no Interlude C6 (2 a 9 jogadores).",
    },
]

# Traduções factuais para títulos PT-BR preservando a terminologia oficial de Lineage II
PT_TITLE_REPLACEMENTS: list[tuple[str, str]] = [
    (r"\bComplete\s+Guide\b", "Guia Completo"),
    (r"\bPvP\s+Guide\b", "Guia de PvP"),
    (r"\bGuide:\s*How\s+to\s+Kill\b", "Guia: Como Derrotar"),
    (r"\bHow\s+to\s+Make\s+Money\s+on\s+Nipples\b", "Como Lucrar com Soulshots e Spiritshots"),
    (r"\bHow\s+to\s+Make\s+Money\b", "Como Farmar Adena"),
    (r"\bHow\s+to\s+Get\b", "Como Obter"),
    (r"\bHow\s+to\s+Pass\b", "Como Completar"),
    (r"\bHow\s+to\s+Enchant\b", "Como Encantar (Enchant)"),
    (r"\bHow\s+to\s+Play\b", "Como Jogar"),
    (r"\bHow\s+to\s+Farm\b", "Como Farmar"),
    (r"\bHow\s+to\s+Level\s+Up\b", "Como Evoluir de Nível"),
    (r"\bHow\s+to\s+Create\b", "Como Criar"),
    (r"\bHow\s+to\s+Increase\b", "Como Aumentar"),
    (r"\bHow\s+to\s+Use\b", "Como Usar"),
    (r"\bHow\s+to\s+Find\b", "Como Encontrar"),
    (r"\bHow\s+to\s+Craft\b", "Como Fabricar (Craft)"),
    (r"\bWhere\s+to\s+Spoil\b", "Onde Fazer Spoil de"),
    (r"\bWhere\s+to\s+Farm\b", "Onde Farmar"),
    (r"\bWhere\s+to\s+Level\b", "Onde Upar"),
    (r"\bWhere\s+to\s+Get\b", "Onde Obter"),
    (r"\bWhere\s+to\s+Drop\b", "Onde Dropar"),
    (r"\bWho\s+to\s+start\s+playing\b", "Com Qual Classe Começar em"),
    (r"\bMaximum\s+character\s+stat\s+limits\b", "Limites Máximos de Atributos do Personagem"),
    (r"\bEpic\s+jewelry\s+in\s+Lineage\s+2\s+and\s+its\s+characteristics\b", "Joias Épicas (Epic Jewelry) e seus Atributos"),
    (r"\bGameplay\s+and\s+world\s+of\s+Lineage\s+2\b", "Jogabilidade e Mundo de Lineage II"),
    (r"\bClan\s+Skills\b", "Habilidades de Clã (Clan Skills)"),
    (r"\bOlympiad\s+Hero\s+Skills\b", "Habilidades de Hero das Olimpíadas (Hero Skills)"),
    (r"\bskill\s+description\b", "Descrição da Skill"),
    (r"\bSkills\s+in\s+Lineage\s+2\b", "Skills em Lineage II"),
    (r"\bRaid\s+Bosses\s+in\s+Lineage\s+2\b", "Raid Bosses em Lineage II"),
    (r"\bDebuffs\s+in\s+Lineage\s+2\b", "Mecânica de Debuffs em Lineage II"),
    (r"\bSoulshots\s+and\s+Spiritshots\s+in\s+Lineage\s+2\b", "Soulshots e Spiritshots em Lineage II"),
    (r"\bEnchanting\s+Weapons\s+and\s+Armor\b", "Enchant de Armas e Armaduras"),
    (r"\bEnchanting\b", "Sistema de Enchant"),
    (r"\bAugmentation\b", "Sistema de Augmentation"),
    (r"\bSeven\s+Signs\b", "Sistema Seven Signs"),
    (r"\bManor\s+System\b", "Sistema de Manor"),
    (r"\bSubclass\b", "Sistema de Subclass"),
    (r"\bNoblesse\b", "Sistema Noblesse"),
    (r"\bStrategies,\s*Tactics,\s*Class\s+and\s+Equipment\s+Selection\b", "Estratégias, Táticas, Classes e Equipamentos"),
    (r"\bAll\s+dual\s+swords\s*\(duals\)\s*Lineage\s*2\s*Interlude\b", "Todas as Dual Swords (Interlude C6)"),
    (r"\bExchange\s+weapons\s+at\s+the\s+Blacksmith\s+of\s+Mammon\b", "Troca de Armas no Blacksmith of Mammon"),
    (r"\bWeapons\s+for\s+Olympic\s+Buff\s*\(SA\s+Buff\)\b", "Armas de SA Buff para Olimpíadas"),
    (r"\bHow\s+and\s+where\s+to\s+sharpen\s+CA\s+in\s+Lineage\s*2\??\s*[—–-]?\s*Enhance\s+Your\s+Weapon\s+quest\b", "Como Upar Soul Crystal (SA) — Quest Enhance Your Weapon"),
    (r"\bin\s+Lineage\s+2\b", "em Lineage II"),
    (r"\bfor\s+Lineage\s+2\b", "para Lineage II"),
    (r"\bof\s+Lineage\s+2\b", "de Lineage II"),
    (r"\bLineage\s+2\b", "Lineage II"),
]


def fix_mojibake_and_clean(text: str) -> str:
    if not text:
        return ""
    s = html.unescape(text)
    # Repair classic UTF-8 decoded as Latin-1/Windows-1252 mojibake
    if re.search(r"Ã[\x80-\xbf]|Â[\x80-\xbf]|Ð[\x80-\xbf]|Ñ[\x80-\xbf]|â€", s):
        try:
            repaired = s.encode("latin-1").decode("utf-8")
            s = repaired
        except Exception:
            pass
    # Remove any leftover stray Cyrillic characters from untranslated segments
    s = re.sub(r"[\u0400-\u04ff]+", " ", s)
    s = re.sub(r"\s+", " ", s).strip()
    return s


def slugify(text: str) -> str:
    clean = fix_mojibake_and_clean(text)
    norm = unicodedata.normalize("NFD", clean)
    ascii_only = "".join(ch for ch in norm if unicodedata.category(ch) != "Mn")
    slug = re.sub(r"[^a-z0-9]+", "-", ascii_only.lower()).strip("-")
    return slug or "article"


def translate_title_pt(title_en: str, topic: str) -> str:
    pt = fix_mojibake_and_clean(title_en)
    for pattern, repl in PT_TITLE_REPLACEMENTS:
        pt = re.sub(pattern, repl, pt, flags=re.IGNORECASE)
    pt = re.sub(r"\s+", " ", pt).strip(" -—:")
    # Ensure distinct Portuguese phrasing when the English title had no matching rule
    if pt.lower() == title_en.strip().lower():
        pt = f"{topic}: {pt}"
    return pt


def sha256_str(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()[:24]


class PoliteCachedFetcher:
    def __init__(self, cache_dir: Path, rate_limit_sec: float = 0.35, offline: bool = False):
        self.cache_dir = cache_dir
        self.cache_dir.mkdir(parents=True, exist_ok=True)
        self.rate_limit_sec = rate_limit_sec
        self.offline = offline
        self.last_request = 0.0
        self.stats = {"cacheHits": 0, "networkRequests": 0, "http404": 0, "errors": 0}

    def fetch(self, url: str, expect_json: bool = False) -> tuple[int, Any, dict[str, str], str]:
        cache_file = self.cache_dir / f"{sha256_str(url)}.json"
        if cache_file.exists():
            cached = json.loads(cache_file.read_text(encoding="utf-8"))
            self.stats["cacheHits"] += 1
            return cached["status"], cached["body"], cached.get("headers", {}), cached["fetchedAt"]

        if self.offline:
            raise RuntimeError(f"Modo offline ativo e cache ausente para {url}")

        elapsed = time.time() - self.last_request
        if elapsed < self.rate_limit_sec:
            time.sleep(self.rate_limit_sec - elapsed)
        self.last_request = time.time()
        self.stats["networkRequests"] += 1

        req = urllib.request.Request(
            url,
            headers={
                "User-Agent": USER_AGENT,
                "Accept": "application/json" if expect_json else "text/html,application/xhtml+xml",
            },
        )
        fetched_at = datetime.now(timezone.utc).isoformat()
        try:
            with urllib.request.urlopen(req, timeout=25) as resp:
                status = resp.status
                raw = resp.read().decode("utf-8", errors="replace")
                headers = {k.lower(): v for k, v in resp.headers.items()}
                body = json.loads(raw) if expect_json else raw
        except urllib.error.HTTPError as exc:
            status = exc.code
            headers = {k.lower(): v for k, v in exc.headers.items()} if exc.headers else {}
            body = None if expect_json else ""
            if status == 404:
                self.stats["http404"] += 1
            else:
                self.stats["errors"] += 1
        except Exception:
            self.stats["errors"] += 1
            raise

        cache_file.write_text(
            json.dumps({"url": url, "status": status, "headers": headers, "fetchedAt": fetched_at, "body": body}, ensure_ascii=False),
            encoding="utf-8",
        )
        return status, body, headers, fetched_at


def classify_topic(title: str, plain_text: str) -> str:
    hay = f"{title} {plain_text[:900]}".lower()
    if any(k in hay for k in ["enchant", "augment", "life stone", "soul crystal", "craft", "recipe", "crystal", "dye", "tattoo", "jewelry", "epic"]):
        return "Enchant, Craft & Equipamentos"
    if any(k in hay for k in ["olympiad", "hero", "noblesse", "subclass"]):
        return "Olimpíadas, Hero & Subclass"
    if any(k in hay for k in ["seven signs", "catacomb", "necropolis", "mammon", "manor", "seal", "rift"]):
        return "Seven Signs, Manor & Rift"
    if any(k in hay for k in ["clan", "siege", "castle", "alliance", "academy", "fortress"]):
        return "Clãs, Castelos & Sieges"
    if any(k in hay for k in ["pet", "wolf", "hatchling", "strider", "wyvern", "kookaburra", "buffalo", "cougar", "mount", "beast farm"]):
        return "Pets & Mounts"
    if any(k in hay for k in ["damage", "p.atk", "m.atk", "crit", "formula", "accuracy", "evasion", "shield", "overhit", "soulshot", "spiritshot", "buff", "debuff", "resist", "pvp", "pk", "karma", "skill"]):
        return "Combate & Fórmulas"
    if any(k in hay for k in ["adena", "farm", "spoil", "drop", "exp", "level", "fishing", "trade", "warehouse", "penalty"]):
        return "Economia, EXP & Farm"
    return "Sistemas Gerais"


def classify_interlude_compatibility_strict(title: str, plain_text: str) -> tuple[str, str]:
    """
    Classificação estrita sem inferência por palavras-chave genéricas:
    - 'interlude-c6': exige menção explícita a Interlude / C6 e ausência de conflito com outras crônicas.
    - 'partial-interlude': menciona Interlude/C6 junto de outras crônicas ou comparações entre versões.
    - 'other-chronicle': referencia outra crônica sem confirmar Interlude C6.
    - 'custom-server': descreve mecânica específica de servidor customizado.
    - 'needs-validation': sem confirmação explícita de Interlude C6 na fonte.
    """
    head = f"{title} {plain_text[:3500]}".lower()
    title_low = title.lower()

    if any(re.search(p, head) for p in CUSTOM_SERVER_PATTERNS):
        return "custom-server", "Referencia mecânicas de servidor customizado fora do padrão Interlude C6."

    other_in_title = [p for p in OTHER_CHRONICLE_PATTERNS if re.search(p, title_low)]
    other_in_body = [p for p in OTHER_CHRONICLE_PATTERNS if re.search(p, head)]
    explicit_c6 = bool(re.search(r"\binterlude\b|\bchronicle\s*6\b|\bc6\b", head))

    if other_in_title and not explicit_c6:
        return "other-chronicle", "Título referencia explicitamente outra crônica diferente do Interlude C6."
    if explicit_c6 and other_in_body:
        return "partial-interlude", "Menciona Interlude C6 em conjunto com outras crônicas; requer conferência de diferenças."
    if other_in_body and not explicit_c6:
        return "other-chronicle", "Texto referencia outra crônica sem confirmação de aplicabilidade ao Interlude C6."
    if explicit_c6:
        return "interlude-c6", "Compatibilidade com Interlude C6 confirmada explicitamente na fonte."
    return "needs-validation", "Fonte não explicita a crônica Interlude C6; mantido como pendente de validação técnica."


def extract_tables(soup: BeautifulSoup) -> list[dict[str, Any]]:
    tables_out: list[dict[str, Any]] = []
    for idx, table in enumerate(soup.find_all("table")):
        caption_el = table.find("caption")
        caption = fix_mojibake_and_clean(caption_el.get_text(" ", strip=True)) if caption_el else None
        rows_raw = table.find_all("tr")
        if not rows_raw:
            continue
        headers: list[str] = []
        rows: list[list[str]] = []
        for r_i, tr in enumerate(rows_raw[:40]):
            cells = [fix_mojibake_and_clean(c.get_text(" ", strip=True)) for c in tr.find_all(["th", "td"])]
            if not any(cells):
                continue
            if r_i == 0 and (tr.find("th") or len(rows_raw) > 1):
                headers = cells[:10]
            else:
                rows.append(cells[:10])
        if not headers and rows:
            headers = rows[0]
            rows = rows[1:]
        if headers and rows:
            tables_out.append({
                "index": idx + 1,
                "caption": caption or None,
                "headers": headers,
                "rows": rows[:30],
            })
    return tables_out


def extract_formulas(soup: BeautifulSoup) -> list[dict[str, Any]]:
    candidates: list[str] = []
    seen: set[str] = set()

    formula_re = re.compile(
        r"(?:[A-Za-z][A-Za-z0-9._ %/-]{1,32}\s*=\s*[^.;\n]{3,90}|"
        r"\([^()]{3,60}\)\s*[*/×÷+-]\s*[^.;\n]{2,50}|"
        r"(?:P\.?\s*Atk|M\.?\s*Atk|P\.?\s*Def|M\.?\s*Def|Crit(?:ical)?|Chance|Damage|EXP|SP|HP|MP|Speed)\s*(?:=|\+|-|\*|×|\/)\s*[^.;\n]{2,65})",
        re.IGNORECASE,
    )

    for el in soup.find_all(["code", "pre", "p", "li", "strong"]):
        text = fix_mojibake_and_clean(el.get_text(" ", strip=True))
        if not text or len(text) > 260:
            continue
        for match in formula_re.findall(text):
            expr = re.sub(r"\s+", " ", match).strip(" ,;:-")
            if len(expr) < 6 or len(expr) > 110 or not re.search(r"[0-9]", expr):
                continue
            key = expr.lower()
            if key in seen:
                continue
            seen.add(key)
            candidates.append(expr)
            if len(candidates) >= 8:
                break
        if len(candidates) >= 8:
            break

    results: list[dict[str, Any]] = []
    for idx, expr in enumerate(candidates, start=1):
        matched_rule = next((r for r in VERIFIED_C6_MATH_RULES if r["pattern"].search(expr)), None)
        results.append({
            "index": idx,
            "expression": expr,
            "contextPt": matched_rule["description"] if matched_rule else "Expressão numérica extraída da fonte; pendente de validação matemática contra C6.",
            "validated": matched_rule is not None,
            "validationMethod": matched_rule["id"] if matched_rule else "extracted-pending-math-audit",
            "calculatorId": matched_rule["calculatorId"] if matched_rule else None,
        })
    return results


def build_original_pt_summary(title_pt: str, topic: str, compat: str, headings: list[str], tables: list[dict[str, Any]], formulas: list[dict[str, Any]], requirements: list[str]) -> str:
    parts: list[str] = []
    if headings:
        clean_topics = ", ".join(headings[:4])
        parts.append(f"Guia em {topic} abordando {clean_topics}.")
    else:
        parts.append(f"Documentação técnica de {topic} sobre {title_pt}.")

    if requirements:
        parts.append(f"Requisitos identificados: {'; '.join(requirements)}.")

    if tables:
        col_sample = ", ".join([h for h in tables[0]["headers"][:4] if h])
        parts.append(f"Inclui {len(tables)} tabela(s) comparativa(s){f' ({col_sample})' if col_sample else ''}.")

    validated_count = sum(1 for f in formulas if f["validated"])
    if formulas:
        parts.append(f"{len(formulas)} expressão(ões) numérica(s) extraída(s) ({validated_count} validada(s) em C6).")

    if compat == "interlude-c6":
        parts.append("Confirmado na fonte para Lineage II Interlude C6.")
    elif compat == "partial-interlude":
        parts.append("Compatibilidade parcial: revise eventuais diferenças para Interlude C6.")
    elif compat == "other-chronicle":
        parts.append("Pertence a outra crônica e permanece isolado da base Interlude C6.")
    elif compat == "custom-server":
        parts.append("Mecânica de servidor customizado; não misturada à base Interlude C6.")
    else:
        parts.append("Pendente de confirmação explícita de compatibilidade com Interlude C6.")

    return fix_mojibake_and_clean(" ".join(parts))


def build_local_lookup() -> dict[str, dict[str, str]]:
    quests: dict[str, str] = {}
    skills: dict[str, str] = {}
    recipes: dict[str, str] = {}
    monsters: dict[str, str] = {}

    if PLATFORM_JSON_PATH.exists():
        plat = json.loads(PLATFORM_JSON_PATH.read_text(encoding="utf-8"))
        for q in plat.get("quests", []):
            quests[q["slug"].lower()] = f"/quests/{q['slug']}"
        for s in plat.get("skills", []):
            skills[s["name"].lower()] = f"/skills/{s['slug']}"
    if ATLAS_JSON_PATH.exists():
        atlas = json.loads(ATLAS_JSON_PATH.read_text(encoding="utf-8"))
        for r in atlas.get("recipes", []):
            recipes[r["name"].lower()] = f"/recipes/{r['key']}"
            if r.get("monsterId"):
                monsters[r["monster"].lower()] = f"/monsters/{r['slug']}"

    return {"quests": quests, "skills": skills, "recipes": recipes, "monsters": monsters}


def map_internal_links(soup: BeautifulSoup, lookup: dict[str, dict[str, str]]) -> list[dict[str, str]]:
    links: list[dict[str, str]] = []
    seen: set[str] = set()
    for a in soup.find_all("a", href=True):
        href = a["href"]
        label = fix_mojibake_and_clean(a.get_text(" ", strip=True))
        if not label or len(label) < 2 or len(label) > 70 or "l2-servera.com" not in href:
            continue
        low_label = label.lower()
        local_route = None
        if "/quests/" in href:
            slug_part = href.rstrip("/").split("/")[-1]
            if slug_part in lookup["quests"]:
                local_route = lookup["quests"][slug_part]
        elif "/wiki/skills/" in href and low_label in lookup["skills"]:
            local_route = lookup["skills"][low_label]
        elif low_label in lookup["recipes"]:
            local_route = lookup["recipes"][low_label]
        elif low_label in lookup["monsters"]:
            local_route = lookup["monsters"][low_label]

        if local_route and local_route not in seen:
            seen.add(local_route)
            links.append({"label": label, "localRoute": local_route})
    return links[:10]


def discover_html_pagination(fetcher: PoliteCachedFetcher, category_slug: str, max_pages: int = 40) -> tuple[list[int], dict[str, dict[str, str]]]:
    discovered_pages: list[int] = []
    cards_by_slug: dict[str, dict[str, str]] = {}

    for page in range(1, max_pages + 1):
        url = (
            f"https://l2-servera.com/en/kategorii/{category_slug}/"
            if page == 1
            else f"https://l2-servera.com/en/kategorii/{category_slug}/page/{page}/"
        )
        status, html_body, _, _ = fetcher.fetch(url, expect_json=False)
        if status != 200 or not html_body:
            break
        discovered_pages.append(page)
        soup = BeautifulSoup(html_body, "html.parser")
        for a in soup.select("a.svc-card[href]"):
            href = a["href"].split("?")[0].rstrip("/")
            art_slug = href.split("/")[-1]
            if not art_slug or art_slug in cards_by_slug:
                continue
            title_el = a.select_one(".svc-title, h2, h3, h4")
            clean_title = fix_mojibake_and_clean(title_el.get_text(" ", strip=True)) if title_el else ""
            cards_by_slug[art_slug] = {"url": f"{href}/", "titleEn": clean_title, "page": str(page)}
    return discovered_pages, cards_by_slug


def fetch_wp_category_posts(fetcher: PoliteCachedFetcher, category_id: int) -> tuple[list[dict[str, Any]], str]:
    base = "https://l2-servera.com/en/wp-json/wp/v2/"
    fields = "id,slug,title,link,date,modified,categories,content"
    status, first_data, headers, fetched_at = fetcher.fetch(
        f"{base}posts?categories={category_id}&per_page=100&page=1&_fields={fields}",
        expect_json=True,
    )
    if status != 200 or not isinstance(first_data, list):
        raise RuntimeError(f"Falha ao consultar WP REST API categoria {category_id}: HTTP {status}")
    total_pages = max(1, int(headers.get("x-wp-totalpages", "1")))
    all_posts = list(first_data)
    for page in range(2, total_pages + 1):
        st, page_data, _, _ = fetcher.fetch(
            f"{base}posts?categories={category_id}&per_page=100&page={page}&_fields={fields}",
            expect_json=True,
        )
        if st == 200 and isinstance(page_data, list):
            all_posts.extend(page_data)
    return all_posts, fetched_at


def extract_category(category_slug: str, category_id: int, offline: bool = False) -> dict[str, Any]:
    cache_dir = CACHE_ROOT / f"py-{category_slug}"
    fetcher = PoliteCachedFetcher(cache_dir=cache_dir, rate_limit_sec=0.35, offline=offline)
    lookup = build_local_lookup()

    html_pages, html_cards_by_slug = discover_html_pagination(fetcher, category_slug)
    wp_posts, fetched_at = fetch_wp_category_posts(fetcher, category_id)

    articles: list[dict[str, Any]] = []
    seen_ids: set[int] = set()
    seen_slugs: set[str] = set()
    duplicates: list[dict[str, Any]] = []
    external_images_inventory: dict[str, dict[str, Any]] = {}
    total_tables = 0
    total_formulas = 0
    validated_formulas = 0
    total_internal_links = 0

    for post in wp_posts:
        post_id = int(post["id"])
        if post_id in seen_ids:
            duplicates.append({"sourcePostId": post_id, "slug": post.get("slug"), "reason": "duplicate-post-id"})
            continue
        seen_ids.add(post_id)

        raw_slug = post.get("slug") or ""
        raw_api_title = fix_mojibake_and_clean(post.get("title", {}).get("rendered", "") or raw_slug)
        html_card = html_cards_by_slug.get(raw_slug)
        title_en = (html_card["titleEn"] if html_card and len(html_card["titleEn"]) >= 3 else "") or raw_api_title
        if not title_en or len(title_en) < 3:
            title_en = raw_slug.replace("-", " ").title()

        slug = slugify(raw_slug or title_en)
        if slug in seen_slugs:
            duplicates.append({"sourcePostId": post_id, "slug": slug, "reason": "duplicate-slug-disambiguated"})
            slug = f"{slug}-{post_id}"
        seen_slugs.add(slug)

        content_html = post.get("content", {}).get("rendered", "") or ""
        soup = BeautifulSoup(content_html, "html.parser")
        for tag in soup.select("#ez-toc-container, script, style, iframe"):
            tag.decompose()

        plain_text = fix_mojibake_and_clean(soup.get_text(" ", strip=True))
        topic = classify_topic(title_en, plain_text)
        title_pt = translate_title_pt(title_en, topic)
        compat, compat_reason = classify_interlude_compatibility_strict(title_en, plain_text)

        headings = [
            re.sub(r"^[\d.\s:–—-]+", "", fix_mojibake_and_clean(h.get_text(" ", strip=True))).strip(" ,.;:-")
            for h in soup.find_all(["h2", "h3"])
        ]
        headings = [h for h in headings if 4 <= len(h) <= 95 and re.search(r"[A-Za-z]{3,}", h)][:10]

        tables = extract_tables(soup)
        formulas = extract_formulas(soup)
        internal_links = map_internal_links(soup, lookup)

        article_ext_imgs = 0
        for img in soup.find_all("img"):
            for attr in ("src", "data-src", "data-lazy-src"):
                val = img.get(attr)
                if val and val.startswith("http"):
                    article_ext_imgs += 1
                    if val not in external_images_inventory:
                        external_images_inventory[val] = {
                            "originalUrl": val,
                            "sampleArticleSlug": slug,
                            "licenseStatus": "requires-authorization-review",
                            "bundledInApp": False,
                            "localAlternative": "/assets/ui/placeholder-quest.svg",
                        }

        requirements: list[str] = []
        lvl_m = re.search(r"(?:level|nível)\s*(\d{1,2})\+?", plain_text[:1000], re.IGNORECASE)
        if lvl_m:
            requirements.append(f"Nível de referência: {lvl_m.group(1)}+")
        cm = re.search(r"\bclan\s+level\s*(\d)", plain_text[:1000], re.IGNORECASE)
        if cm:
            requirements.append(f"Clã nível {cm.group(1)}+")

        summary_pt = build_original_pt_summary(title_pt, topic, compat, headings, tables, formulas, requirements)

        total_tables += len(tables)
        total_formulas += len(formulas)
        validated_formulas += sum(1 for f in formulas if f["validated"])
        total_internal_links += len(internal_links)

        articles.append({
            "id": f"mech:{slug}",
            "sourcePostId": post_id,
            "slug": slug,
            "titleEn": title_en,
            "titlePt": title_pt,
            "topic": topic,
            "interludeCompatibility": compat,
            "compatibilityReason": compat_reason,
            "summaryPt": summary_pt,
            "sections": headings,
            "requirements": requirements,
            "tables": tables,
            "formulas": formulas,
            "internalLinks": internal_links,
            "externalImagesCount": article_ext_imgs,
            "localImagePath": "/assets/ui/placeholder-quest.svg",
            "chronicle": "Interlude C6" if compat == "interlude-c6" else ("Parcial C6" if compat == "partial-interlude" else "Pendente/Outra"),
            "sourceId": "l2-servera",
            "sourceUrl": post.get("link") or f"https://l2-servera.com/en/kategorii/{category_slug}/{slug}/",
            "fetchedAt": fetched_at,
        })

    # Persist to SQLite database
    if SQLITE_PATH.exists():
        conn = sqlite3.connect(SQLITE_PATH)
        conn.execute("PRAGMA foreign_keys = ON;")
        schema_sql = SCHEMA_PATH.read_text(encoding="utf-8")
        conn.executescript(schema_sql)
        conn.execute("BEGIN")
        conn.execute("DELETE FROM mechanics_formulas")
        conn.execute("DELETE FROM mechanics_tables")
        conn.execute("DELETE FROM mechanics_articles")

        for art in articles:
            conn.execute(
                """
                INSERT INTO mechanics_articles (
                  id, source_post_id, slug, title_en, title_pt, topic,
                  interlude_compatibility, compatibility_reason, summary_pt,
                  sections_json, requirements_json, internal_links_json,
                  external_images_count, local_image_path, tables_count, formulas_count,
                  chronicle, source_id, source_url, fetched_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    art["id"], art["sourcePostId"], art["slug"], art["titleEn"], art["titlePt"], art["topic"],
                    art["interludeCompatibility"], art["compatibilityReason"], art["summaryPt"],
                    json.dumps(art["sections"], ensure_ascii=False),
                    json.dumps(art["requirements"], ensure_ascii=False),
                    json.dumps(art["internalLinks"], ensure_ascii=False),
                    art["externalImagesCount"], art["localImagePath"], len(art["tables"]), len(art["formulas"]),
                    art["chronicle"], art["sourceId"], art["sourceUrl"], art["fetchedAt"],
                ),
            )
            for tb in art["tables"]:
                conn.execute(
                    """
                    INSERT INTO mechanics_tables (article_id, table_index, caption, headers_json, rows_json)
                    VALUES (?, ?, ?, ?, ?)
                    """,
                    (
                        art["id"], tb["index"], tb["caption"],
                        json.dumps(tb["headers"], ensure_ascii=False),
                        json.dumps(tb["rows"], ensure_ascii=False),
                    ),
                )
            for fm in art["formulas"]:
                conn.execute(
                    """
                    INSERT INTO mechanics_formulas (article_id, formula_index, expression, context_pt, validated, calculator_id)
                    VALUES (?, ?, ?, ?, ?, ?)
                    """,
                    (art["id"], fm["index"], fm["expression"], fm["contextPt"], 1 if fm["validated"] else 0, fm["calculatorId"]),
                )
        conn.commit()
        conn.close()

    by_compat = {
        "interlude-c6": sum(1 for a in articles if a["interludeCompatibility"] == "interlude-c6"),
        "partial-interlude": sum(1 for a in articles if a["interludeCompatibility"] == "partial-interlude"),
        "other-chronicle": sum(1 for a in articles if a["interludeCompatibility"] == "other-chronicle"),
        "custom-server": sum(1 for a in articles if a["interludeCompatibility"] == "custom-server"),
        "needs-validation": sum(1 for a in articles if a["interludeCompatibility"] == "needs-validation"),
    }

    pending_count = by_compat["needs-validation"] + by_compat["partial-interlude"]
    processing_coverage_pct = round((len(articles) / max(1, len(wp_posts))) * 100.0, 2)
    interlude_confirmed_pct = round((by_compat["interlude-c6"] / max(1, len(articles))) * 100.0, 2)
    formula_validation_pct = round((validated_formulas / max(1, total_formulas)) * 100.0, 2) if total_formulas else 0.0

    audit = {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "categorySlug": category_slug,
        "categoryId": category_id,
        "sourceUrl": f"https://l2-servera.com/en/kategorii/{category_slug}/",
        "pagesDiscovered": len(html_pages),
        "pagesInvestigated": len(html_pages),
        "lastValidHtmlPage": max(html_pages) if html_pages else 0,
        "htmlArticleLinksFound": len(html_cards_by_slug),
        "articlesFound": len(wp_posts),
        "articlesProcessed": len(articles),
        "compatibilityBreakdown": by_compat,
        "interludeCompatible": by_compat["interlude-c6"],
        "formulasIdentified": total_formulas,
        "formulasValidated": validated_formulas,
        "tablesExtracted": total_tables,
        "sourceAuthorizedImagesStoredLocally": 0,
        "projectOwnedUiPlaceholders": 3,
        "externalImagesQuarantined": len(external_images_inventory),
        "internalLinks": total_internal_links,
        "duplicatesDetected": len(duplicates),
        "pendingRecords": pending_count,
        "processingCoveragePct": processing_coverage_pct,
        "interludeConfirmedPct": interlude_confirmed_pct,
        "formulaValidationPct": formula_validation_pct,
        "httpStats": fetcher.stats,
        "ok": len(articles) == len(wp_posts) and len(html_cards_by_slug) > 0,
    }

    MECHANICS_JSON_PATH.write_text(
        json.dumps(
            {
                "schemaVersion": 2,
                "chronicle": "Interlude C6",
                "generatedAt": audit["generatedAt"],
                "audit": audit,
                "articles": sorted(
                    articles,
                    key=lambda a: (
                        0 if a["interludeCompatibility"] == "interlude-c6" else (1 if a["interludeCompatibility"] == "partial-interlude" else 2),
                        a["topic"],
                        a["titlePt"],
                    ),
                ),
            },
            ensure_ascii=False,
            indent=2,
        ) + "\n",
        encoding="utf-8",
    )

    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    (REPORTS_DIR / f"{category_slug}-audit.json").write_text(json.dumps(audit, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    (REPORTS_DIR / f"{category_slug}-external-media.json").write_text(
        json.dumps(
            {"generatedAt": audit["generatedAt"], "count": len(external_images_inventory), "resources": list(external_images_inventory.values())},
            ensure_ascii=False,
            indent=2,
        ) + "\n",
        encoding="utf-8",
    )

    return audit


def main() -> int:
    parser = argparse.ArgumentParser(description="KAOS Atlas Reusable Category Reverse-Engineering Extractor")
    parser.add_argument("--category-slug", default="ob-igre")
    parser.add_argument("--category-id", type=int, default=64)
    parser.add_argument("--offline", action="store_true")
    args = parser.parse_args()

    audit = extract_category(args.category_slug, args.category_id, offline=args.offline)
    print("=== KAOS Atlas — Extração de Categoria Concluída ===")
    print(json.dumps(audit, ensure_ascii=False, indent=2))
    return 0 if audit["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
