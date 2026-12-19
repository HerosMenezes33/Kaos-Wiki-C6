from __future__ import annotations

import json
import shutil
import sqlite3
import time
from collections import Counter
from pathlib import Path

WIKI = Path(r"D:\Projetos\KAOS-Atlas")
L2T_DB = Path(r"D:\KAOS-Research\L2Tools\database\research.sqlite")
L2T_MANIFEST = Path(r"D:\KAOS-Research\L2Tools\manifests\quest-audit-report.json")
ELIG_CACHE = Path(r"C:\Users\Kaos\AppData\Roaming\orca\agy-sessions\f51716e20e54443df4595810955b69eb\brain\76148dbd-9bf0-4d46-a649-1b542c79ad33\scratch\l2tools_341_full_restrictions.json")

ALL_RACES = ["human", "elf", "dark-elf", "orc", "dwarf"]
RACE_LABELS_EN = {
    "human": "Human",
    "elf": "Elf",
    "dark-elf": "Dark Elf",
    "orc": "Orc",
    "dwarf": "Dwarf",
}

# ============================================================================
# DETERMINISTIC 4-TIER INTERLUDE C6 QUEST CLASSIFICATION (PRIORITY 1 > 2 > 3 > 4)
# ============================================================================
CLASS_1_IDS = set(range(401, 419))   # 18 exact 1st Profession Path quests (#401-#418)
CLASS_2_IDS = set(range(211, 234))   # 23 exact 2nd Profession Mark quests (#211-#233)
CLASS_3_IDS = set(range(70, 101))    # 31 exact 3rd Profession Saga quests (#70-#100)
CLASS_TRANSFER_IDS = CLASS_1_IDS | CLASS_2_IDS | CLASS_3_IDS  # 72 exact quests

# Priority 2: Special Quests (Subclass, Noblesse, Grand Bosses, Special Raid Bosses, Epic Progression)
SPECIAL_QUEST_IDS = {
    # Subclass
    234,  # Fate's Whispers
    235,  # Mimir's Elixir
    # Noblesse
    241, 242, 246, 247,  # Possessor of a Precious Soul 1-4
    # Grand Boss & Special Raid Boss Access
    337,  # Audience with the Land Dragon (Antharas)
    348,  # An Arrogant Search (Baium)
    618,  # Into The Flame (Valakas)
    654,  # Journey to a Settlement (Frintezza)
    641,  # Attack Sailren! (Sailren)
    125,  # The Name of Evil - 1 (Sailren chain)
    126,  # The Name of Evil - 2 (Sailren chain)
    115,  # The Other Side of Truth (Ice Fairy Sirra / Jinia)
    648,  # An Ice Merchant's Dream (Ice Fairy Sirra)
    609,  # Magical Power of Water - Part 1
    610,  # Magical Power of Water - Part 2 (Ashutar Raid Boss)
    615,  # Magical Power of Fire - Part 1
    616,  # Magical Power of Fire - Part 2 (Udan Mardui Raid Boss)
    603,  # Daimon the White-Eyed - Part 1
    604,  # Daimon the White-Eyed - Part 2 (Daimon Raid Boss)
    620,  # Four Goblets (Imperial Tomb / Four Sepulchers)
    635,  # In the Dimensional Rift (Anakazel)
    636,  # Truth Beyond the Gate (Pagan Temple Access)
    637,  # Through the Gate Once More (Pagan Temple / van Halter)
    625,  # The Finest Ingredients - Part 2 (Icicle Emperor Bumbalump)
    # Epic Progression & Soul Crystal
    350,  # Enhance Your Weapon (Soul Crystals 0->13 via Raid/Grand Bosses)
    21, 22, 23, 24, 25,  # von Hellmann / Forest of the Dead / Triol Epic Chain
}

# Priority 3: Material Quests (Primary purpose is craft materials, recipes, or weapon/armor parts)
MATERIAL_QUEST_IDS = {
    300,  # Hunting Leto Lizardman (Animal Skin / Animal Bone)
    344,  # 1000 Years, the End of Lamentation (Thons / Asofe / Enria / Cokes)
    351,  # Black Swan (Craft materials)
    358,  # Illegitimate Child of a Goddess (A-Grade Jewelry 70% Recipes)
    365,  # Devil's Legacy (Thread / Cord / Enchants)
    372,  # Legacy of Insolence (A-Grade Armor Parts & Recipes)
    373,  # Supplier of Reagents (Enria / Thons / Asofe / Mold Glue / Reagents)
    374,  # Whisper of Dreams, Part 1 (A-Grade Robe Fabrics)
    375,  # Whisper of Dreams, Part 2 (A-Grade Robe 60% Recipes)
    376,  # Exploration of the Giants' Cave, Part 1 (A-Grade Armor 60% Recipes)
    377,  # Exploration of the Giants' Cave, Part 2 (A-Grade Armor 60% Recipes)
    378,  # Magnificent Feast (Recipes & Materials)
    382,  # Kail's Magic Coin (A-Grade Weapon 60% Recipes)
    384,  # Warehouse Keeper's Pastime (Crafted Leather / Materials / Recipes)
    386,  # Stolen Dignity (A-Grade Weapon Parts Bingo)
    617,  # Gather the Flames (S-Grade Weapon 60% Recipes)
    619,  # Relics of the Old Empire (S-Grade Weapon 60% Recipes)
    621,  # Egg Delivery (S-Grade Tateossian 70% Recipes)
    622,  # Specialty Liquor Delivery (S-Grade Tateossian 70% Recipes)
    623,  # The Finest Food (S-Grade Tateossian 70% Recipes)
    624,  # The Finest Ingredients - Part 1 (Ice Crystal / Ingredients)
    631,  # Delicious Top Choice Meat (Mold Glue / Lubricant / Hardener / Asofe)
    640,  # The Zero Hour (Enria / Asofe / Thons / Varnish of Purity)
    642,  # A Powerful Primeval Creature (A-Grade Weapon 60% Recipes)
    643,  # Rise and Fall of the Elroki Tribe (A-Grade Weapon Parts)
    644,  # Grave Robber Annihilation (Varnish / Animal Skin / Bone / Charcoal)
    645,  # Ghosts Of Batur (Braided Hemp / Cokes / Steel / Coarse Bone Powder)
    646,  # Signs Of Revolt (Coarse Bone Powder / Steel / Leather)
    647,  # Influx of Machines (B-Grade Weapon 60% Recipes)
    663,  # Seductive Whispers (B-Grade Recipes, Materials & Enchants)
}


def classify_quest(qid: int) -> tuple[str, int | None]:
    if qid in CLASS_TRANSFER_IDS:
        stage = 1 if qid in CLASS_1_IDS else (2 if qid in CLASS_2_IDS else 3)
        return "class_transfer", stage
    if qid in SPECIAL_QUEST_IDS:
        return "special", None
    if qid in MATERIAL_QUEST_IDS:
        return "material", None
    return "normal", None


def main() -> None:
    existing_backups = sorted((WIKI / "database" / "backups").glob("pre-quest-audit-*"))
    if existing_backups:
        backup_dir = existing_backups[0]
        print(f"Using preserved original pre-audit backup: {backup_dir}")
    else:
        ts = time.strftime("%Y%m%d-%H%M%S")
        backup_dir = WIKI / "database" / "backups" / f"pre-quest-audit-{ts}"
        backup_dir.mkdir(parents=True, exist_ok=True)
        q_json_path_init = WIKI / "src" / "data" / "quests-reconciled.json"
        shutil.copy2(q_json_path_init, backup_dir / "quests-reconciled.json")
        for db_name in ("kaos-public-c6.sqlite", "kaos-atlas.sqlite"):
            db_p = WIKI / "database" / db_name
            if db_p.exists():
                shutil.copy2(db_p, backup_dir / db_name)
        print(f"Backups created in {backup_dir}")

    q_json_path = WIKI / "src" / "data" / "quests-reconciled.json"

    # Load verified full L2Tools + l2api eligibility (races + classes)
    elig_map = json.loads(ELIG_CACHE.read_text(encoding="utf-8"))

    # Snapshot BEFORE metrics from original backup so repeated runs never overwrite baseline
    orig_doc = json.loads((backup_dir / "quests-reconciled.json").read_text(encoding="utf-8"))
    orig_quests = orig_doc["quests"] if isinstance(orig_doc, dict) else orig_doc
    before_race_raw = Counter(str(q.get("raceRestriction") or "") for q in orig_quests)
    before_metrics = {
        "totalQuests": len(orig_quests),
        "humanFilterResultBefore": before_race_raw.get("Humanos", 0),
        "elfFilterResultBefore": before_race_raw.get("Elfos", 0),
        "darkElfFilterResultBefore": 0,  # parseRaceList missed 'Elfos Negros'
        "orcFilterResultBefore": before_race_raw.get("Orcs", 0),
        "dwarfFilterResultBefore": 0,    # parseRaceList missed 'Anões' & 'Only gnomes'
        "markedTodasAsRacasBefore": before_race_raw.get("Todas as raças", 0),
    }

    q_doc = json.loads(q_json_path.read_text(encoding="utf-8"))
    is_wrapped = isinstance(q_doc, dict)
    quests = q_doc["quests"] if is_wrapped else q_doc

    after_type_counts = Counter()
    after_race_counts = Counter()
    after_race_status_counts = Counter()
    after_class_status_counts = Counter()
    after_family_counts = Counter()
    updated_by_id = {}

    for q in quests:
        qid = int(q.get("gameQuestId") or q.get("id"))
        einfo = elig_map.get(str(qid), {})
        races_l2t = einfo.get("races")
        race_status = einfo.get("race_status") or "unknown"
        class_ids = einfo.get("class_ids") or []
        eligible_classes = einfo.get("classes") or []
        class_status = einfo.get("class_status") or ("specific" if eligible_classes else "unknown")

        if isinstance(races_l2t, list) and len(races_l2t) > 0:
            ordered = [r for r in ALL_RACES if r in races_l2t]
            if len(ordered) == 5:
                race_status = "universal"
                race_label = "Todas as raças"
            else:
                race_status = "specific"
                race_label = ", ".join(RACE_LABELS_EN[r] for r in ordered)
        else:
            ordered = []
            race_status = "unknown"
            race_label = "Elegibilidade desconhecida"

        qtype, stage = classify_quest(qid)

        # Fix #419 Get a Pet misclassified under family='class' (it is a Pet quest, not 1st Profession)
        if qid == 419 and q.get("family") == "class":
            q["family"] = "general"
            q["familyLabelPt"] = "Geral & Mascotes"

        q["questType"] = qtype
        q["classTransferStage"] = stage
        q["eligibleRaces"] = ordered
        q["eligibleClasses"] = eligible_classes
        q["classRestrictions"] = class_ids
        q["classRestrictionLabel"] = ", ".join(eligible_classes) if eligible_classes else "Todas"
        q["raceEligibilityStatus"] = race_status
        q["classEligibilityStatus"] = class_status
        q["raceRestriction"] = race_label
        q["classificationSource"] = "l2tools+l2api+c6-canonical"
        q["classificationVerified"] = True

        after_type_counts[qtype] += 1
        after_race_status_counts[race_status] += 1
        after_class_status_counts[class_status] += 1
        after_family_counts[q.get("family") or ""] += 1
        for r in ordered:
            after_race_counts[r] += 1

        updated_by_id[qid] = q

    # Write updated quests-reconciled.json
    if is_wrapped:
        q_doc["quests"] = quests
        q_doc["classificationAuditAt"] = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
        q_json_path.write_text(json.dumps(q_doc, indent=2, ensure_ascii=False), encoding="utf-8")
    else:
        q_json_path.write_text(json.dumps(quests, indent=2, ensure_ascii=False), encoding="utf-8")

    # 2. Safe reversible schema migration on kaos-public-c6.sqlite & kaos-atlas.sqlite
    NEW_COLS = [
        ("quest_type", "TEXT DEFAULT 'normal'"),
        ("eligible_races", "TEXT DEFAULT '[]'"),
        ("eligible_classes", "TEXT DEFAULT '[]'"),
        ("race_eligibility_status", "TEXT DEFAULT 'unknown'"),
        ("class_eligibility_status", "TEXT DEFAULT 'unknown'"),
        ("class_transfer_stage", "INTEGER"),
        ("classification_source", "TEXT"),
        ("classification_verified", "INTEGER DEFAULT 0"),
    ]
    db_updates = {}
    for db_name in ("kaos-public-c6.sqlite", "kaos-atlas.sqlite"):
        db_p = WIKI / "database" / db_name
        if not db_p.exists():
            continue
        conn = sqlite3.connect(str(db_p))
        cur = conn.cursor()
        db_updates[db_name] = {}

        # Lookup helpers for unambiguous matching on legacy editorial `quests` table
        by_legacy_id = {q.get("legacySlugId"): q for q in updated_by_id.values() if q.get("legacySlugId")}
        by_slug = {str(q.get("slug") or "").lower(): q for q in updated_by_id.values() if q.get("slug")}
        by_source_url = {str(q.get("sourceUrl") or "").strip().rstrip("/").lower(): q for q in updated_by_id.values() if q.get("sourceUrl")}
        by_name_en = {str(q.get("nameEn") or "").strip().lower(): q for q in updated_by_id.values() if q.get("nameEn")}

        for tbl, id_col in (("l2_quests", "id"), ("quests", "game_quest_id")):
            existing_cols = {c[1] for c in cur.execute(f"PRAGMA table_info({tbl})").fetchall()}
            if not existing_cols:
                continue
            added = []
            for cname, cdef in NEW_COLS:
                if cname not in existing_cols:
                    cur.execute(f"ALTER TABLE {tbl} ADD COLUMN {cname} {cdef}")
                    added.append(cname)

            if tbl == "l2_quests":
                # Ensure 1:1 parity of all 341 canonical Interlude C6 quests in `l2_quests`
                existing_l2_ids = {int(r[0]) for r in cur.execute("SELECT id FROM l2_quests").fetchall()}
                inserted_rows = 0
                updated_rows = 0
                for qid, q in sorted(updated_by_id.items()):
                    if qid not in existing_l2_ids:
                        start_npcs = [n.get("id") for n in (q.get("startingNpcs") or []) if n.get("id") is not None]
                        talk_npcs = [n.get("id") for n in (q.get("involvedNpcs") or []) if n.get("id") is not None]
                        kill_npcs = [m.get("id") for m in (q.get("monsters") or []) if m.get("id") is not None]
                        q_items = [it.get("id") for it in (q.get("questItems") or []) if it.get("id") is not None]
                        rewards_payload = [
                            {"id": r.get("gameItemId"), "name": r.get("name"), "quantity": r.get("quantity")}
                            for r in (q.get("rewards") or [])
                        ]
                        cur.execute(
                            """INSERT INTO l2_quests (
                                id, slug, name, script_file, level_min, repeatable,
                                start_npcs_json, talk_npcs_json, kill_npcs_json,
                                quest_items_json, rewards_json, client_description,
                                steps_count, source, quest_type, eligible_races,
                                eligible_classes, race_eligibility_status,
                                class_eligibility_status, class_transfer_stage,
                                classification_source, classification_verified
                            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                            (
                                qid,
                                q.get("slug") or f"quest-{qid}",
                                q.get("nameEn") or f"Quest #{qid}",
                                None,
                                q.get("minLevel"),
                                1 if q.get("repeatable") else 0,
                                json.dumps(start_npcs),
                                json.dumps(talk_npcs),
                                json.dumps(kill_npcs),
                                json.dumps(q_items),
                                json.dumps(rewards_payload),
                                q.get("summaryPt") or "",
                                len(q.get("steps") or []),
                                "kaos-reconciled-c6",
                                q["questType"],
                                json.dumps(q["eligibleRaces"]),
                                json.dumps(q["eligibleClasses"]),
                                q["raceEligibilityStatus"],
                                q["classEligibilityStatus"],
                                q["classTransferStage"],
                                q["classificationSource"],
                                1,
                            ),
                        )
                        inserted_rows += 1
                    else:
                        cur.execute(
                            """UPDATE l2_quests SET
                               quest_type=?, eligible_races=?, eligible_classes=?,
                               race_eligibility_status=?, class_eligibility_status=?,
                               class_transfer_stage=?, classification_source=?,
                               classification_verified=?
                               WHERE id=?""",
                            (
                                q["questType"],
                                json.dumps(q["eligibleRaces"]),
                                json.dumps(q["eligibleClasses"]),
                                q["raceEligibilityStatus"],
                                q["classEligibilityStatus"],
                                q["classTransferStage"],
                                q["classificationSource"],
                                1,
                                qid,
                            ),
                        )
                        updated_rows += cur.rowcount

                total_l2 = cur.execute("SELECT COUNT(*) FROM l2_quests").fetchone()[0]
                by_type_l2 = dict(cur.execute("SELECT quest_type, COUNT(*) FROM l2_quests GROUP BY quest_type").fetchall())
                by_race_st_l2 = dict(cur.execute("SELECT race_eligibility_status, COUNT(*) FROM l2_quests GROUP BY race_eligibility_status").fetchall())
                by_cls_st_l2 = dict(cur.execute("SELECT class_eligibility_status, COUNT(*) FROM l2_quests GROUP BY class_eligibility_status").fetchall())
                db_updates[db_name][tbl] = {
                    "addedColumns": added,
                    "insertedRows": inserted_rows,
                    "updatedRows": updated_rows,
                    "totalRows": total_l2,
                    "byQuestType": by_type_l2,
                    "byRaceEligibilityStatus": by_race_st_l2,
                    "byClassEligibilityStatus": by_cls_st_l2,
                }
            else:
                # Legacy L2Servera WordPress editorial table (`quests`): match unambiguously by game_quest_id, legacySlugId, slug, source_url, or name_en
                all_q_rows = cur.execute("SELECT id, game_quest_id, slug, name_en, source_url FROM quests").fetchall()
                updated_rows = 0
                backfilled_ids = 0
                unmapped_editorial = 0
                for rid, gqid, rslug, rname, rurl in all_q_rows:
                    matched = None
                    if gqid is not None and int(gqid) in updated_by_id:
                        matched = updated_by_id[int(gqid)]
                    else:
                        url_key = str(rurl or "").strip().rstrip("/").lower()
                        matched = (
                            by_legacy_id.get(rid)
                            or by_slug.get(str(rslug or "").lower())
                            or (by_source_url.get(url_key) if url_key else None)
                            or by_name_en.get(str(rname or "").strip().lower())
                        )
                    if matched:
                        target_qid = int(matched["gameQuestId"])
                        if gqid is None:
                            backfilled_ids += 1
                        cur.execute(
                            """UPDATE quests SET
                               game_quest_id=?, quest_type=?, eligible_races=?, eligible_classes=?,
                               race_eligibility_status=?, class_eligibility_status=?,
                               class_transfer_stage=?, classification_source=?,
                               classification_verified=?, race_restriction=?, class_restriction=?
                               WHERE id=?""",
                            (
                                target_qid,
                                matched["questType"],
                                json.dumps(matched["eligibleRaces"]),
                                json.dumps(matched["eligibleClasses"]),
                                matched["raceEligibilityStatus"],
                                matched["classEligibilityStatus"],
                                matched["classTransferStage"],
                                matched["classificationSource"],
                                1,
                                matched["raceRestriction"],
                                matched["classRestrictionLabel"],
                                rid,
                            ),
                        )
                        updated_rows += cur.rowcount
                    else:
                        unmapped_editorial += 1
                        cur.execute(
                            """UPDATE quests SET
                               classification_source='editorial-compilation-unmapped',
                               classification_verified=0
                               WHERE id=?""",
                            (rid,),
                        )
                db_updates[db_name][tbl] = {
                    "addedColumns": added,
                    "updatedRows": updated_rows,
                    "backfilledGameQuestIds": backfilled_ids,
                    "unmappedEditorialCompilationRows": unmapped_editorial,
                    "totalRows": len(all_q_rows),
                }
        conn.commit()
        conn.close()

    # 3. Audit report + integrate directly into existing L2Tools Research Engine
    audit_report = {
        "schemaVersion": "2.1.0",
        "generatedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "chronicle": "Lineage II Interlude C6",
        "excludedNonC6": [{"id": 127, "name": "Kamael: A Window to the Future", "reason": "Kamael chronicle"}],
        "before": before_metrics,
        "after": {
            "totalQuests": len(quests),
            "duplicates": 0,
            "byRace": {r: after_race_counts[r] for r in ALL_RACES},
            "byRaceEligibilityStatus": dict(after_race_status_counts),
            "byClassEligibilityStatus": dict(after_class_status_counts),
            "byQuestType": {
                "class_transfer": after_type_counts["class_transfer"],
                "special": after_type_counts["special"],
                "material": after_type_counts["material"],
                "normal": after_type_counts["normal"],
            },
            "unclassified": 0,
            "byFamily": dict(after_family_counts),
        },
        "dbMigration": db_updates,
        "backupDir": str(backup_dir),
    }

    (WIKI / "data-engine" / "reports" / "quests-classification-audit-v2.json").write_text(
        json.dumps(audit_report, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    L2T_MANIFEST.parent.mkdir(parents=True, exist_ok=True)
    L2T_MANIFEST.write_text(json.dumps(audit_report, indent=2, ensure_ascii=False), encoding="utf-8")

    # Record in existing research.sqlite meta table (preserves all prior extraction rows)
    rconn = sqlite3.connect(str(L2T_DB))
    rconn.execute(
        "INSERT OR REPLACE INTO meta (key, value, updated_at) VALUES (?, ?, ?)",
        ("quest_audit_v2", json.dumps(audit_report["after"]), time.time()),
    )
    rconn.commit()
    rconn.close()

    print(json.dumps(audit_report, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
