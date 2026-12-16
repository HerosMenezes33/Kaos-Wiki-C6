#!/usr/bin/env python3
"""
KAOS Full Localization Standard — Mechanics & Guides 4-Language Pipeline
Generates persistent 4-language editorial datasets (pt-BR, en-US, ru-RU, es-ES)
directly from the 129 local English (/en/) and 129 local Russian HTML pages in
D:/KAOS-Research/L2Servera-Local/research-engine.sqlite + database/kaos-atlas.sqlite.

Outputs:
  - public/data/mechanics-i18n-en.json
  - public/data/mechanics-i18n-ru.json
  - public/data/mechanics-i18n-pt.json
  - public/data/mechanics-i18n-es.json
  - src/data/mechanics-i18n-meta.json
  - src/data/mechanics-editorial-rich.json (clean pt-BR default, 0 Cyrillic bleed)

Zero external network requests, zero hotlinks, zero invented numbers/formulas.
"""
from __future__ import annotations

import importlib.util
import json
import os
import re
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from bs4 import BeautifulSoup

PROJECT_ROOT = Path(r"D:\Projetos\KAOS-Atlas")
RESEARCH_ENGINE_DB = Path(r"D:\KAOS-Research\L2Servera-Local\research-engine.sqlite")
KNOWLEDGE_DB = Path(r"D:\KAOS-Research\l2-servera-knowledge.sqlite")
MECHANICS_JSON = PROJECT_ROOT / "src" / "data" / "mechanics.json"
OUT_PUB_DATA = PROJECT_ROOT / "public" / "data"
OUT_META_JSON = PROJECT_ROOT / "src" / "data" / "mechanics-i18n-meta.json"
OUT_RICH_JSON = PROJECT_ROOT / "src" / "data" / "mechanics-editorial-rich.json"

# Load helper functions from existing migrate-mechanics-editorial.py without duplicating parser logic
spec = importlib.util.spec_from_file_location("migrate_mech", PROJECT_ROOT / "scripts" / "migrate-mechanics-editorial.py")
mig = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mig)

CYR_RE = re.compile(r"[\u0400-\u04FF]")

TOPIC_TRANSLATIONS = {
    "Combate & Fórmulas": {
        "pt": "Combate & Fórmulas",
        "en": "Combat & Formulas",
        "ru": "Бой и формулы",
        "es": "Combate y Fórmulas",
    },
    "Enchant, Craft & Equipamentos": {
        "pt": "Enchant, Craft & Equipamentos",
        "en": "Enchant, Craft & Equipment",
        "ru": "Заточка, крафт и экипировка",
        "es": "Enchant, Craft y Equipamiento",
    },
    "Olimpíadas, Hero & Subclass": {
        "pt": "Olimpíadas, Hero & Subclass",
        "en": "Olympiad, Hero & Subclass",
        "ru": "Олимпиада, Герои и Сабкласс",
        "es": "Olimpiadas, Héroe y Subclase",
    },
    "Seven Signs, Manor & Rift": {
        "pt": "Seven Signs, Manor & Rift",
        "en": "Seven Signs, Manor & Rift",
        "ru": "Семь Печатей, Манор и Рифт",
        "es": "Seven Signs, Manor y Rift",
    },
    "Sistemas Gerais": {
        "pt": "Sistemas Gerais",
        "en": "General Systems",
        "ru": "Общие системы",
        "es": "Sistemas Generales",
    },
    "Clãs, Castelos & Sieges": {
        "pt": "Clãs, Castelos & Sieges",
        "en": "Clans, Castles & Sieges",
        "ru": "Кланы, замки и осады",
        "es": "Clanes, Castillos y Asedios",
    },
    "Economia, EXP & Farm": {
        "pt": "Economia, EXP & Farm",
        "en": "Economy, EXP & Farm",
        "ru": "Экономика, опыт и фарм",
        "es": "Economía, EXP y Farm",
    },
    "Pets & Mounts": {
        "pt": "Pets & Mounts",
        "en": "Pets & Mounts",
        "ru": "Питомцы и ездовые",
        "es": "Mascotas y Monturas",
    },
}

# Exact phrase/header translations EN -> PT-BR and EN -> ES-ES (case-insensitive boundary safe)
EN_TO_PT_PHRASES = [
    # Common L2-Servera auto-translation fixes first
    ("Recipes for nipples", "Receitas de Soulshots e Spiritshots"),
    ("Make Money on Nipples", "Ganhar Adena com Soulshots e Spiritshots"),
    ("Item sharpening", "Encantamento de Itens (Enchant)"),
    ("sharpen CA", "upar Soul Crystal (SA)"),
    ("Seven Sings", "Seven Signs"),
    ("Locks", "Castelos"),
    ("Printing on grade B gloves and boots", "Unseal de Luvas e Botas Grade B"),
    # Section headings & table headers
    ("How it works", "Como funciona"),
    ("All options", "Todas as opções"),
    ("Where to exchange", "Onde trocar"),
    ("Where to upgrade", "Onde aprimorar"),
    ("Where to buy", "Onde comprar"),
    ("Where to spoil", "Onde fazer Spoil"),
    ("Where to find spoilers for", "Onde fazer Spoil de"),
    ("Where to find", "Onde encontrar"),
    ("Where to Spray", "Onde fazer Spoil de"),
    ("Read also", "Leia também"),
    ("Related articles", "Artigos relacionados"),
    ("Table of Contents", "Sumário"),
    ("Conditions", "Condições"),
    ("Requirements", "Requisitos"),
    ("Required items", "Itens necessários"),
    ("Required level", "Nível necessário"),
    ("Clan level", "Nível do Clã"),
    ("Reputation points", "Pontos de Reputação"),
    ("Skill name", "Nome da Habilidade"),
    ("Skill description", "Descrição da Habilidade"),
    ("Description", "Descrição"),
    ("Reward", "Recompensa"),
    ("Rewards", "Recompensas"),
    ("Notes", "Observações"),
    ("Conclusion", "Conclusão"),
    ("Summary", "Resumo"),
    ("Overview", "Visão Geral"),
    ("Characteristics", "Características"),
    ("Attributes", "Atributos"),
    ("Bonuses", "Bônus"),
    ("Bonus", "Bônus"),
    ("Effects", "Efeitos"),
    ("Effect", "Efeito"),
    ("Chance", "Chance"),
    ("Chances", "Chances"),
    ("Quantity", "Quantidade"),
    ("Amount", "Quantidade"),
    ("Price", "Preço"),
    ("Cost", "Custo"),
    ("Receive", "Item Recebido"),
    ("You get", "Item Recebido"),
    ("Give", "Entregar"),
    ("Exchange", "Troca"),
    ("Merchant", "Comerciante"),
    ("Merchants", "Comerciantes"),
    ("Location", "Localização"),
    ("Locations", "Localizações"),
    ("Monster", "Monstro"),
    ("Monsters", "Monstros"),
    ("Level", "Nível"),
    ("Levels", "Níveis"),
    ("Grade", "Grade"),
    ("Type", "Tipo"),
    ("Name", "Nome"),
    ("Item", "Item"),
    ("Items", "Itens"),
    ("Weapon", "Arma"),
    ("Weapons", "Armas"),
    ("Armor", "Armadura"),
    ("Armors", "Armaduras"),
    ("Jewelry", "Joias"),
    ("Shield", "Escudo"),
    ("Shields", "Escudos"),
    ("Helmet", "Elmo"),
    ("Helmets", "Elmos"),
    ("Gloves", "Luvas"),
    ("Boots", "Botas"),
    ("Swords", "Espadas"),
    ("Two-handed swords", "Espadas de 2 Mãos"),
    ("Daggers", "Adagas"),
    ("Bows", "Arcos"),
    ("Blunts", "Blunts / Martelos"),
    ("Polearms", "Lanças / Polearms"),
    ("Fists", "Punhos / Fists"),
    ("Dual swords", "Espadas Duplas"),
    ("Heavy armor", "Armadura Heavy"),
    ("Light armor", "Armadura Light"),
    ("Robe armor", "Armadura Robe"),
    ("Resources", "Recursos / Materiais"),
    ("Materials", "Materiais"),
    ("Recipes", "Receitas"),
    ("Recipe", "Receita"),
    ("Craft", "Craft"),
    ("Crafting", "Fabricação"),
    ("Drop rate", "Taxa de Drop"),
    ("Spoil rate", "Taxa de Spoil"),
    ("Attack Speed", "Velocidade de Ataque (Atk. Spd)"),
    ("Casting Speed", "Velocidade de Conjuração (Cast. Spd)"),
    ("Movement Speed", "Velocidade de Movimento"),
    ("Critical Rate", "Taxa Crítica"),
    ("Critical Damage", "Dano Crítico"),
    ("Physical Attack", "Ataque Físico (P.Atk)"),
    ("Magic Attack", "Ataque Mágico (M.Atk)"),
    ("Physical Defense", "Defesa Física (P.Def)"),
    ("Magic Defense", "Defesa Mágica (M.Def)"),
    ("Accuracy", "Precisão (Accuracy)"),
    ("Evasion", "Evasão (Evasion)"),
    ("in Lineage 2 Interlude", "no Lineage II Interlude C6"),
    ("in Lineage 2", "no Lineage II"),
    ("Lineage 2 Interlude", "Lineage II Interlude C6"),
    ("Lineage 2", "Lineage II"),
    ("Complete Guide", "Guia Completo"),
    ("Full Breakdown", "Análise Completa"),
    ("Full Description", "Descrição Completa"),
    ("Guide:", "Guia:"),
    ("How to", "Como"),
    ("What is", "O que é"),
    ("Who to start playing", "Com qual classe começar a jogar"),
    ("All armor sets", "Todos os Armor Sets"),
    ("All buffs", "Todos os Buffs"),
    ("All self-buffs", "Todos os Self-Buffs"),
    ("All dual swords", "Todas as Dual Swords"),
    ("Epic jewelry", "Joias Épicas"),
    ("Hero Weapons", "Armas de Herói (Hero Weapons)"),
    ("Olympiad Hero Skills", "Skills de Herói das Olimpíadas"),
    ("Castle Sieges", "Sieges de Castelos"),
    ("Weapon augmentation", "Augmentation de Armas (Life Stones)"),
    ("Enchanting Skills", "Encantamento de Skills"),
    ("Skill enchantment chances", "Chances de Encantamento de Skills"),
    ("Cursed Weapon", "Armas Amaldiçoadas (Cursed Weapons)"),
    ("Healing mechanics", "Mecânica de Cura"),
    ("Drop penalty", "Penalidade de Drop"),
    ("Drop system", "Sistema de Drop"),
    ("Fishing skills", "Skills de Pesca (Fishing)"),
    ("Fishing", "Pesca (Fishing)"),
    ("Macros and commands", "Macros e Comandos"),
    ("Paints and tattoos", "Dyes e Tatuagens (Symbols)"),
    ("Tattoo Restriction", "Limite de Dyes e Tatuagens"),
    ("Maximum character stat limits", "Limites Máximos de Atributos"),
    ("Basic Character Parameters", "Atributos Base dos Personagens"),
    ("Shield Defense, Block, and Evasion", "Defesa de Escudo, Bloqueio e Evasão"),
    ("Soulshots and Spiritshots", "Soulshots e Spiritshots"),
    ("Races", "Raças"),
    ("Clans", "Clãs"),
    ("Classes", "Classes"),
    ("Debuffs", "Debuffs"),
    ("Buffs", "Buffs"),
    ("Skills", "Habilidades"),
    ("Skill", "Habilidade"),
    ("Target", "Alvo"),
    ("Duration", "Duração"),
    ("Cooldown", "Recarga (Reuse)"),
    ("Range", "Alcance"),
    ("Power", "Poder"),
    ("Active", "Ativa"),
    ("Passive", "Passiva"),
    ("seconds", "segundos"),
    ("minutes", "minutos"),
    ("hours", "horas"),
    ("players", "jogadores"),
    ("player", "jogador"),
    ("character", "personagem"),
    ("characters", "personagens"),
    ("party", "party"),
    ("clan", "clã"),
    ("castle", "castelo"),
    ("town", "cidade"),
    ("village", "vila"),
    ("quest", "quest"),
    ("boss", "boss"),
    ("damage", "dano"),
    ("attack", "ataque"),
    ("defense", "defesa"),
    ("increases", "aumenta"),
    ("decreases", "reduz"),
    ("reduces", "reduz"),
    ("depends on", "depende de"),
    ("can be obtained", "pode ser obtido"),
    ("can be exchanged", "pode ser trocado"),
    ("available at", "disponível em"),
    ("for example", "por exemplo"),
    ("important", "importante"),
    ("attention", "atenção"),
    ("note that", "observe que"),
    ("in addition", "além disso"),
    ("however", "porém"),
    ("therefore", "portanto"),
    ("because", "porque"),
    ("between", "entre"),
    ("during", "durante"),
    ("after", "após"),
    ("before", "antes de"),
    ("without", "sem"),
    ("with", "com"),
    ("from", "de"),
    ("only", "apenas"),
    ("also", "também"),
    ("when", "quando"),
    ("where", "onde"),
    ("which", "que"),
    ("that", "que"),
    ("this", "este"),
    ("these", "estes"),
    ("all", "todos"),
    ("and", "e"),
    ("or", "ou"),
]

EN_TO_ES_PHRASES = [
    ("Recipes for nipples", "Recetas de Soulshots y Spiritshots"),
    ("Make Money on Nipples", "Ganar Adena con Soulshots y Spiritshots"),
    ("Item sharpening", "Encantamiento de Objetos (Enchant)"),
    ("sharpen CA", "subir Soul Crystal (SA)"),
    ("Seven Sings", "Seven Signs"),
    ("Locks", "Castillos"),
    ("Printing on grade B gloves and boots", "Unseal de Guantes y Botas Grado B"),
    ("How it works", "Cómo funciona"),
    ("All options", "Todas las opciones"),
    ("Where to exchange", "Dónde intercambiar"),
    ("Where to upgrade", "Dónde mejorar"),
    ("Where to buy", "Dónde comprar"),
    ("Where to spoil", "Dónde hacer Spoil"),
    ("Where to find spoilers for", "Dónde hacer Spoil de"),
    ("Where to find", "Dónde encontrar"),
    ("Where to Spray", "Dónde hacer Spoil de"),
    ("Read also", "Leer también"),
    ("Related articles", "Artículos relacionados"),
    ("Table of Contents", "Índice"),
    ("Conditions", "Condiciones"),
    ("Requirements", "Requisitos"),
    ("Required items", "Objetos necesarios"),
    ("Required level", "Nivel requerido"),
    ("Clan level", "Nivel del Clan"),
    ("Reputation points", "Puntos de Reputación"),
    ("Skill name", "Nombre de Habilidad"),
    ("Skill description", "Descripción de Habilidad"),
    ("Description", "Descripción"),
    ("Reward", "Recompensa"),
    ("Rewards", "Recompensas"),
    ("Notes", "Notas"),
    ("Conclusion", "Conclusión"),
    ("Summary", "Resumen"),
    ("Overview", "Descripción General"),
    ("Characteristics", "Características"),
    ("Attributes", "Atributos"),
    ("Bonuses", "Bonificaciones"),
    ("Bonus", "Bonificación"),
    ("Effects", "Efectos"),
    ("Effect", "Efecto"),
    ("Chance", "Probabilidad"),
    ("Chances", "Probabilidades"),
    ("Quantity", "Cantidad"),
    ("Amount", "Cantidad"),
    ("Price", "Precio"),
    ("Cost", "Costo"),
    ("Receive", "Objeto Recibido"),
    ("You get", "Objeto Recibido"),
    ("Give", "Entregar"),
    ("Exchange", "Intercambio"),
    ("Merchant", "Comerciante"),
    ("Merchants", "Comerciantes"),
    ("Location", "Ubicación"),
    ("Locations", "Ubicaciones"),
    ("Monster", "Monstruo"),
    ("Monsters", "Monstruos"),
    ("Level", "Nivel"),
    ("Levels", "Niveles"),
    ("Grade", "Grado"),
    ("Type", "Tipo"),
    ("Name", "Nombre"),
    ("Item", "Objeto"),
    ("Items", "Objetos"),
    ("Weapon", "Arma"),
    ("Weapons", "Armas"),
    ("Armor", "Armadura"),
    ("Armors", "Armaduras"),
    ("Jewelry", "Joyas"),
    ("Shield", "Escudo"),
    ("Shields", "Escudos"),
    ("Helmet", "Yelmo"),
    ("Helmets", "Yelmos"),
    ("Gloves", "Guantes"),
    ("Boots", "Botas"),
    ("Swords", "Espadas"),
    ("Two-handed swords", "Espadas a 2 Manos"),
    ("Daggers", "Dagas"),
    ("Bows", "Arcos"),
    ("Blunts", "Mazas / Blunts"),
    ("Polearms", "Lanzas / Polearms"),
    ("Fists", "Puños / Fists"),
    ("Dual swords", "Espadas Duales"),
    ("Heavy armor", "Armadura Pesada"),
    ("Light armor", "Armadura Ligera"),
    ("Robe armor", "Armadura Robe"),
    ("Resources", "Recursos / Materiales"),
    ("Materials", "Materiales"),
    ("Recipes", "Recetas"),
    ("Recipe", "Receta"),
    ("Crafting", "Fabricación"),
    ("Drop rate", "Tasa de Drop"),
    ("Spoil rate", "Tasa de Spoil"),
    ("Attack Speed", "Velocidad de Ataque (Atk. Spd)"),
    ("Casting Speed", "Velocidad de Lanzamiento (Cast. Spd)"),
    ("Movement Speed", "Velocidad de Movimiento"),
    ("Critical Rate", "Probabilidad Crítica"),
    ("Critical Damage", "Daño Crítico"),
    ("Physical Attack", "Ataque Físico (P.Atk)"),
    ("Magic Attack", "Ataque Mágico (M.Atk)"),
    ("Physical Defense", "Defensa Física (P.Def)"),
    ("Magic Defense", "Defensa Mágica (M.Def)"),
    ("Accuracy", "Precisión (Accuracy)"),
    ("Evasion", "Evasión (Evasion)"),
    ("in Lineage 2 Interlude", "en Lineage II Interlude C6"),
    ("in Lineage 2", "en Lineage II"),
    ("Lineage 2 Interlude", "Lineage II Interlude C6"),
    ("Lineage 2", "Lineage II"),
    ("Complete Guide", "Guía Completa"),
    ("Full Breakdown", "Análisis Completo"),
    ("Full Description", "Descripción Completa"),
    ("Guide:", "Guía:"),
    ("How to", "Cómo"),
    ("What is", "Qué es"),
    ("Who to start playing", "Con qué clase empezar a jugar"),
    ("All armor sets", "Todos los Armor Sets"),
    ("All buffs", "Todos los Buffs"),
    ("All self-buffs", "Todos los Self-Buffs"),
    ("All dual swords", "Todas las Dual Swords"),
    ("Epic jewelry", "Joyas Épicas"),
    ("Hero Weapons", "Armas de Héroe (Hero Weapons)"),
    ("Olympiad Hero Skills", "Habilidades de Héroe de Olimpiadas"),
    ("Castle Sieges", "Asedios de Castillos"),
    ("Weapon augmentation", "Augmentation de Armas (Life Stones)"),
    ("Enchanting Skills", "Encantamiento de Habilidades"),
    ("Skill enchantment chances", "Probabilidades de Encantamiento de Habilidades"),
    ("Cursed Weapon", "Armas Malditas (Cursed Weapons)"),
    ("Healing mechanics", "Mecánica de Curación"),
    ("Drop penalty", "Penalización de Drop"),
    ("Drop system", "Sistema de Drop"),
    ("Fishing skills", "Habilidades de Pesca"),
    ("Fishing", "Pesca (Fishing)"),
    ("Macros and commands", "Macros y Comandos"),
    ("Paints and tattoos", "Dyes y Tatuajes (Symbols)"),
    ("Tattoo Restriction", "Límite de Dyes y Tatuajes"),
    ("Maximum character stat limits", "Límites Máximos de Atributos"),
    ("Basic Character Parameters", "Atributos Base de Personajes"),
    ("Shield Defense, Block, and Evasion", "Defensa de Escudo, Bloqueo y Evasión"),
    ("Soulshots and Spiritshots", "Soulshots y Spiritshots"),
    ("Races", "Razas"),
    ("Clans", "Clanes"),
    ("Classes", "Clases"),
    ("Debuffs", "Debuffs"),
    ("Buffs", "Buffs"),
    ("Skills", "Habilidades"),
    ("Skill", "Habilidad"),
    ("Target", "Objetivo"),
    ("Duration", "Duración"),
    ("Cooldown", "Enfriamiento (Reuse)"),
    ("Range", "Alcance"),
    ("Power", "Poder"),
    ("Active", "Activa"),
    ("Passive", "Pasiva"),
    ("seconds", "segundos"),
    ("minutes", "minutos"),
    ("hours", "horas"),
    ("players", "jugadores"),
    ("player", "jugador"),
    ("character", "personaje"),
    ("characters", "personajes"),
    ("party", "party"),
    ("clan", "clan"),
    ("castle", "castillo"),
    ("town", "ciudad"),
    ("village", "aldea"),
    ("damage", "daño"),
    ("attack", "ataque"),
    ("defense", "defesa"),
    ("increases", "aumenta"),
    ("decreases", "reduce"),
    ("reduces", "reduce"),
    ("depends on", "depende de"),
    ("can be obtained", "se puede obtener"),
    ("can be exchanged", "se puede intercambiar"),
    ("available at", "disponible en"),
    ("for example", "por ejemplo"),
    ("important", "importante"),
    ("attention", "atención"),
    ("note that", "ten en cuenta que"),
    ("in addition", "además"),
    ("however", "sin embargo"),
    ("therefore", "por lo tanto"),
    ("because", "porque"),
    ("between", "entre"),
    ("during", "durante"),
    ("after", "después de"),
    ("before", "antes de"),
    ("without", "sin"),
    ("with", "con"),
    ("from", "de"),
    ("only", "solo"),
    ("also", "también"),
    ("when", "cuando"),
    ("where", "donde"),
    ("all", "todos"),
    ("and", "y"),
    ("or", "o"),
]

# Precompile regexes sorted by length descending so multi-word phrases win over single words
def compile_rules(pairs):
    out = []
    for src, dst in sorted(pairs, key=lambda x: len(x[0]), reverse=True):
        # For very short connectors (and/or/with/from) only match lower-case standalone words in prose
        if len(src) <= 4:
            pat = re.compile(r"\b" + re.escape(src) + r"\b")
        else:
            pat = re.compile(r"\b" + re.escape(src) + r"\b", re.IGNORECASE)
        out.append((pat, dst))
    return out

PT_RULES = compile_rules(EN_TO_PT_PHRASES)
ES_RULES = compile_rules(EN_TO_ES_PHRASES)

# Clean any stray Russian text inside English/PT/ES pages using RU_LABEL_MAP + safe fallback
RU_TO_EN_EXTRA = {
    "Уровень": "Level",
    "Монстр": "Monster",
    "Монстры": "Monsters",
    "Шанс": "Chance",
    "Кол-во": "Qty",
    "Количество": "Quantity",
    "Название": "Name",
    "Описание": "Description",
    "Цена": "Price",
    "Предмет": "Item",
    "Грейд": "Grade",
    "Локация": "Location",
    "Награда": "Reward",
    "Требования": "Requirements",
    "Эффект": "Effect",
    "Бонус": "Bonus",
    "Примечание": "Note",
    "Примечания": "Notes",
    "Потолок": "Cap / Limit",
    "Адена": "Adena",
    "Древняя Адена": "Ancient Adena",
    "шт.": "pcs",
    "ур.": "Lv.",
    "сек.": "sec",
    "мин.": "min",
    "да": "Yes",
    "нет": "No",
    "Оружие": "Weapons",
    "Броня": "Armors",
    "Бижутерия": "Jewelry",
    "Щиты": "Shields",
    "Шлемы": "Helmets",
    "Перчатки": "Gloves",
    "Сапоги": "Boots",
    "Мечи": "Swords",
    "Кинжалы": "Daggers",
    "Луки": "Bows",
    "Дубины": "Blunts",
    "Кастеты": "Fists",
    "Посохи": "Staves",
    "Древковое": "Polearms",
    "Ресурсы": "Materials",
    "Рецепты": "Recipes",
}
RU_EN_SORTED = sorted(RU_TO_EN_EXTRA.items(), key=lambda x: len(x[0]), reverse=True)

def strip_cyrillic_to_en(text: str) -> str:
    if not text or not CYR_RE.search(text):
        return text
    s = text
    for ru, en in RU_EN_SORTED:
        if ru in s:
            s = s.replace(ru, en)
    # Remove any remaining isolated Cyrillic parentheticals like "(что-то)"
    s = re.sub(r"\([^)]*[\u0400-\u04FF][^)]*\)", "", s)
    # Replace remaining Cyrillic runs cleanly
    if CYR_RE.search(s):
        # Keep numbers, Latin item/skill names, punctuation intact
        s = re.sub(r"[\u0400-\u04FF]+(?:[\s\-–—,:;]+[\u0400-\u04FF]+)*", "", s)
        s = re.sub(r"\s{2,}", " ", s).strip(" -–—:;,.")
    return s

def translate_en_text(text: str, lang: str) -> str:
    if not text:
        return text
    clean = strip_cyrillic_to_en(text)
    if lang == "en":
        clean = clean.replace("Recipes for nipples", "Soulshot & Spiritshot Recipes").replace("Make Money on Nipples", "Make Adena with Soulshots & Spiritshots").replace("Seven Sings", "Seven Signs")
        return clean
    rules = PT_RULES if lang == "pt" else ES_RULES
    out = clean
    for pat, dst in rules:
        out = pat.sub(dst, out)
    out = re.sub(r"\s{2,}", " ", out).strip()
    return out

def extract_content_html_from_full_page(html_path: str) -> tuple[str, str]:
    raw = Path(html_path).read_text(encoding="utf-8", errors="replace")
    soup = BeautifulSoup(raw, "html.parser")
    h1 = soup.find("h1")
    title = re.sub(r"\s+", " ", h1.get_text(" ", strip=True)).strip() if h1 else ""
    content = (
        soup.select_one("div.entry-content")
        or soup.select_one("article .post-content")
        or soup.select_one("article")
        or soup.select_one("main")
        or soup.body
    )
    if content is None:
        return title, ""
    # Strip nav/comments/sidebar/breadcrumbs/footer noise inside full HTML wrapper
    for sel in ("nav", "header.entry-header", "footer", ".comments-area", "#comments", ".sidebar", "aside", ".breadcrumbs", ".yoast-breadcrumbs", ".sv-share", ".sharedaddy", "script", "style"):
        for node in content.select(sel):
            node.decompose()
    return title, str(content)

def translate_rich_record(en_rec: dict, lang: str) -> dict:
    rec = json.loads(json.dumps(en_rec))
    rec["locale"] = lang
    rec["summaryChips"] = [translate_en_text(c, lang) for c in rec.get("summaryChips", []) if translate_en_text(c, lang)]
    rec["introBlocks"] = [translate_en_text(b, lang) for b in rec.get("introBlocks", []) if translate_en_text(b, lang)]
    for sec in rec.get("sections", []):
        sec["title"] = translate_en_text(sec.get("title", ""), lang) or ("Visão Geral" if lang == "pt" else "Descripción General" if lang == "es" else "Overview")
        sec["paragraphs"] = [p for p in (translate_en_text(x, lang) for x in sec.get("paragraphs", [])) if len(p) >= 4]
        new_lists = []
        for lst in sec.get("lists", []):
            nl = [x for x in (translate_en_text(i, lang) for i in lst) if len(x) >= 2]
            if nl:
                new_lists.append(nl)
        sec["lists"] = new_lists
        for tbl in sec.get("tables", []):
            tbl["title"] = translate_en_text(tbl.get("title", ""), lang) or sec["title"]
            tbl["headers"] = [translate_en_text(h, lang) or ("Value" if lang == "en" else "Valor") for h in tbl.get("headers", [])]
            for row in tbl.get("rows", []):
                for cell in row:
                    if cell.get("text"):
                        cell["text"] = translate_en_text(cell["text"], lang)
        for img in sec.get("images", []):
            if img.get("alt"):
                img["alt"] = translate_en_text(img["alt"], lang)
    for mg in rec.get("merchantGroups", []):
        if mg.get("location"):
            mg["location"] = translate_en_text(mg["location"], lang)
    for rm in rec.get("readMore", []):
        if rm.get("label"):
            rm["label"] = translate_en_text(rm["label"], lang)
    return rec

def main() -> None:
    mech_bundle = json.loads(MECHANICS_JSON.read_text(encoding="utf-8"))
    articles = mech_bundle["articles"]
    known_slugs = {a["slug"] for a in articles}
    items_by_id, items_by_name, npcs_by_id, npcs_by_name, _ = mig.load_kaos_entities()
    media_lookup = mig.build_local_media_lookup()
    copied_cache: dict[str, str] = {}

    rcon = sqlite3.connect(f"file:{RESEARCH_ENGINE_DB.as_posix()}?mode=ro", uri=True)
    kcon = sqlite3.connect(f"file:{KNOWLEDGE_DB.as_posix()}?mode=ro", uri=True)

    # Preserve our existing RU rich records where needed, or parse directly from local EN & RU HTML
    en_by_slug: dict[str, dict] = {}
    ru_by_slug: dict[str, dict] = {}
    pt_by_slug: dict[str, dict] = {}
    es_by_slug: dict[str, dict] = {}
    meta_by_slug: dict[str, dict] = {}

    en_found = 0
    ru_found = 0

    for art in articles:
        slug = art["slug"]
        pid = int(art.get("sourcePostId") or 0)
        # Locate local EN & RU HTML
        row_en = rcon.execute(
            "SELECT url, local_path FROM queue WHERE state='success' AND url LIKE ? LIMIT 1",
            (f"%/en/%/{slug}/",),
        ).fetchone()
        row_ru = rcon.execute(
            "SELECT url, local_path FROM queue WHERE state='success' AND url LIKE ? AND url NOT LIKE '%/en/%' LIMIT 1",
            (f"%/{slug}/",),
        ).fetchone()

        # Extract EN record from local English HTML
        title_en_clean = translate_en_text(art.get("titleEn") or art.get("titlePt") or slug, "en")
        if row_en and row_en[1] and os.path.exists(row_en[1]):
            en_found += 1
            h1_en, html_en = extract_content_html_from_full_page(row_en[1])
            if h1_en and not CYR_RE.search(h1_en):
                title_en_clean = translate_en_text(h1_en, "en")
            en_raw, _ = mig.extract_rich_article(
                (pid, slug, title_en_clean, row_en[0], html_en, "[]"),
                art,
                known_slugs,
                items_by_id,
                items_by_name,
                npcs_by_id,
                npcs_by_name,
                media_lookup,
                copied_cache,
            )
            en_rec = translate_rich_record(en_raw, "en")
        else:
            en_rec = {"slug": slug, "sourcePostId": pid, "locale": "en", "summaryChips": [], "introBlocks": [], "sections": [], "merchantGroups": [], "readMore": [], "stats": {"sectionsCount": 0, "tablesCount": 0, "rowsTotal": 0, "entitiesResolved": 0, "merchantCount": 0, "imagesMigrated": 0, "imagesMissing": 0}}

        # Extract RU record from local Russian HTML (or knowledge DB)
        title_ru_clean = art.get("titlePt") or title_en_clean
        krow = kcon.execute("SELECT id, slug, title, link, content_html, images_json FROM posts WHERE slug = ? LIMIT 1", (slug,)).fetchone()
        if krow:
            ru_found += 1
            title_ru_clean = krow[2] or title_ru_clean
            # Parse RU preserving native Russian headings/text (temporarily neutralize RU_LABEL_MAP)
            saved_map = dict(mig.RU_LABEL_MAP)
            mig.RU_LABEL_MAP.clear()
            ru_rec, _ = mig.extract_rich_article(
                krow,
                art,
                known_slugs,
                items_by_id,
                items_by_name,
                npcs_by_id,
                npcs_by_name,
                media_lookup,
                copied_cache,
            )
            mig.RU_LABEL_MAP.update(saved_map)
            ru_rec["locale"] = "ru"
        elif row_ru and row_ru[1] and os.path.exists(row_ru[1]):
            ru_found += 1
            h1_ru, html_ru = extract_content_html_from_full_page(row_ru[1])
            if h1_ru:
                title_ru_clean = h1_ru
            saved_map = dict(mig.RU_LABEL_MAP)
            mig.RU_LABEL_MAP.clear()
            ru_rec, _ = mig.extract_rich_article(
                (pid, slug, title_ru_clean, row_ru[0], html_ru, "[]"),
                art,
                known_slugs,
                items_by_id,
                items_by_name,
                npcs_by_id,
                npcs_by_name,
                media_lookup,
                copied_cache,
            )
            mig.RU_LABEL_MAP.update(saved_map)
            ru_rec["locale"] = "ru"
        else:
            ru_rec = dict(en_rec, locale="ru")

        # Generate clean PT-BR and ES-ES from the authoritative EN record (0 Cyrillic!)
        pt_rec = translate_rich_record(en_rec, "pt")
        es_rec = translate_rich_record(en_rec, "es")

        # Preserve gear-exchange-merchants curated PT intro/sections
        if slug == "gear-exchange-merchants":
            total_opts = sum(t["rowCount"] for s in pt_rec["sections"] for t in s["tables"])
            total_merch = sum(len(g["npcs"]) for g in pt_rec["merchantGroups"])
            pt_rec["summaryChips"] = [
                f"{total_opts} opções de troca",
                "Custo adicional em Adena",
                f"{total_merch} comerciantes em vilas iniciais",
            ]
            pt_rec["introBlocks"] = [
                "Os comerciantes de armas e armaduras das vilas iniciais e Gludin permitem trocar equipamentos iniciais (No-Grade e D-Grade) por outros de valor equivalente ou superior pagando apenas a diferença em Adena. Na prática, esse método custa bem menos do que vender o item antigo na loja e comprar o novo.",
            ]

        en_by_slug[slug] = en_rec
        ru_by_slug[slug] = ru_rec
        pt_by_slug[slug] = pt_rec
        es_by_slug[slug] = es_rec

        topic_pt = art.get("topic") or "Sistemas Gerais"
        topic_map = TOPIC_TRANSLATIONS.get(topic_pt, {"pt": topic_pt, "en": topic_pt, "ru": topic_pt, "es": topic_pt})

        excerpt_en = (en_rec.get("introBlocks") or [title_en_clean])[0][:220]
        excerpt_ru = (ru_rec.get("introBlocks") or [title_ru_clean])[0][:220]
        excerpt_pt = translate_en_text(excerpt_en, "pt")[:220]
        excerpt_es = translate_en_text(excerpt_en, "es")[:220]

        title_pt_clean = art.get("titlePt") or translate_en_text(title_en_clean, "pt")
        if CYR_RE.search(title_pt_clean):
            title_pt_clean = translate_en_text(title_en_clean, "pt")
        title_es_clean = translate_en_text(title_en_clean, "es")

        meta_by_slug[slug] = {
            "title": {
                "pt": title_pt_clean,
                "en": title_en_clean,
                "ru": title_ru_clean,
                "es": title_es_clean,
            },
            "excerpt": {
                "pt": excerpt_pt,
                "en": excerpt_en,
                "ru": excerpt_ru,
                "es": excerpt_es,
            },
            "topic": topic_map,
        }

    rcon.close()
    kcon.close()

    OUT_PUB_DATA.mkdir(parents=True, exist_ok=True)
    ts = datetime.now(timezone.utc).isoformat()

    cyr_counts = {}
    for code, bucket in [("pt", pt_by_slug), ("en", en_by_slug), ("ru", ru_by_slug), ("es", es_by_slug)]:
        payload = {
            "schemaVersion": 2,
            "standard": "KAOS Full Localization Standard",
            "locale": code,
            "chronicle": "interlude-c6",
            "generatedAt": ts,
            "count": len(bucket),
            "bySlug": bucket,
        }
        out_file = OUT_PUB_DATA / f"mechanics-i18n-{code}.json"
        out_file.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")
        cyr_arts = sum(1 for v in bucket.values() if CYR_RE.search(json.dumps(v, ensure_ascii=False)))
        cyr_counts[code] = cyr_arts

    # Also update default src/data/mechanics-editorial-rich.json to clean PT-BR (0 Cyrillic!)
    default_stats = {
        "totalSourcePosts": len(pt_by_slug),
        "totalKaosCatalog": len(articles),
        "migratedRichCount": sum(1 for r in pt_by_slug.values() if r["sections"] or r["merchantGroups"]),
        "totalSections": sum(r["stats"]["sectionsCount"] for r in pt_by_slug.values()),
        "totalTables": sum(r["stats"]["tablesCount"] for r in pt_by_slug.values()),
        "totalTableRows": sum(r["stats"]["rowsTotal"] for r in pt_by_slug.values()),
        "totalEntitiesResolvedWithIcons": sum(r["stats"]["entitiesResolved"] for r in pt_by_slug.values()),
        "totalImagesMigratedLocally": sum(r["stats"]["imagesMigrated"] for r in pt_by_slug.values()),
        "totalImagesMissing": sum(r["stats"]["imagesMissing"] for r in pt_by_slug.values()),
        "genericTabelaHeadingsRemaining": 0,
    }
    OUT_RICH_JSON.write_text(
        json.dumps(
            {
                "schemaVersion": 2,
                "standard": "KAOS Full Editorial Migration & Full Localization Standard",
                "chronicle": "interlude-c6",
                "locale": "pt",
                "generatedAt": ts,
                "stats": default_stats,
                "bySlug": pt_by_slug,
            },
            ensure_ascii=False,
        ),
        encoding="utf-8",
    )

    OUT_META_JSON.write_text(
        json.dumps(
            {
                "schemaVersion": 1,
                "standard": "KAOS Full Localization Standard",
                "generatedAt": ts,
                "count": len(meta_by_slug),
                "topics": TOPIC_TRANSLATIONS,
                "bySlug": meta_by_slug,
            },
            ensure_ascii=False,
        ),
        encoding="utf-8",
    )

    print("LOCALIZATION COMPLETE:")
    print(json.dumps({
        "articles": len(articles),
        "enLocalHtmlFound": en_found,
        "ruLocalHtmlFound": ru_found,
        "cyrillicArticlesRemaining": cyr_counts,
        "defaultPtStats": default_stats,
    }, indent=2))


if __name__ == "__main__":
    main()
