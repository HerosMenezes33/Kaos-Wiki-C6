#!/usr/bin/env python3
"""
Prepares sanitized public read-only assets for Vercel deployment:
1. database/kaos-public-c6.sqlite (strictly public C6 canonical tables, zero private/admin/session/user rows)
2. database/public-cache/{classes,spellbooks,multisells}.json
3. public/assets/l2-icons/ (all item & skill icons for Vercel Edge CDN)
4. public/assets/creatures/ (Grand Bosses & key Raid/monster portraits for Vercel Edge CDN)
5. public/assets/3d-pilot/ (compact 3D WebGL subset for Draconic Bow #7575 + iconic S/A/B gear)
"""
import json, os, re, shutil, sqlite3

ATLAS = r"D:\Projetos\KAOS-Atlas"
SRC_DB = os.path.join(ATLAS, "database", "kaos-atlas.sqlite")
PUB_DB = os.path.join(ATLAS, "database", "kaos-public-c6.sqlite")

PRIVATE_TABLES = {
    "admin_audit_log",
    "admin_sessions",
    "admin_settings",
    "admin_users",
    "authorized_leaders",
    "cms_posts",
    "community_comments",
    "community_submissions",
    "community_votes",
    "oauth_states",
    "share_admin_config",
    "share_snapshots",
    "user_favorites",
    "user_sessions",
    "users",
    "wiki_overrides",
    "wiki_revisions",
}

def build_public_sqlite():
    if os.path.exists(PUB_DB):
        os.remove(PUB_DB)
    shutil.copy2(SRC_DB, PUB_DB)
    conn = sqlite3.connect(PUB_DB)
    conn.execute("PRAGMA journal_mode=DELETE")
    tables = [r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()]
    dropped = []
    for t in tables:
        if t in PRIVATE_TABLES:
            conn.execute(f'DROP TABLE IF EXISTS "{t}"')
            dropped.append(t)
    # Also ensure sponsor tables contain zero private emails/contacts
    for st in ("sponsor_servers", "sponsor_clans", "sponsor_banners"):
        if st in tables:
            conn.execute(f'DELETE FROM "{st}"')
    conn.commit()
    conn.execute("VACUUM")
    conn.close()

    # Security scan on generated public sqlite
    raw = open(PUB_DB, "rb").read()
    for name, rx in [
        ("ghp_", rb"ghp_[A-Za-z0-9]{20,}"),
        ("github_pat_", rb"github_pat_[A-Za-z0-9_]{20,}"),
        ("discord_webhook", rb"discord\.com/api/webhooks/\d+/"),
        ("google_api", rb"AIzaSy[0-9A-Za-z_-]{30,}"),
        ("private_key", rb"BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY"),
        ("pg_uri", rb"postgresql://[^@\s]+:[^@\s]+@"),
    ]:
        if re.search(rx, raw):
            raise RuntimeError(f"SECURITY ABORT: Pattern {name} found in public SQLite!")

    sz_mb = round(os.path.getsize(PUB_DB) / (1024 * 1024), 2)
    print(f"[1/5] kaos-public-c6.sqlite built: {sz_mb} MB | dropped {len(dropped)} private tables | 0 secrets")

def copy_public_cache():
    src_dir = os.path.join(ATLAS, "data-engine", "cache", "l2api", "interlude")
    dst_dir = os.path.join(ATLAS, "database", "public-cache")
    os.makedirs(dst_dir, exist_ok=True)
    copied = 0
    for fn in ("classes.json", "spellbooks.json", "multisells.json"):
        sp = os.path.join(src_dir, fn)
        if os.path.exists(sp):
            shutil.copy2(sp, os.path.join(dst_dir, fn))
            copied += 1
    print(f"[2/5] public-cache copied: {copied} JSON files")

def sync_l2_icons():
    dst_dir = os.path.join(ATLAS, "public", "assets", "l2-icons")
    os.makedirs(dst_dir, exist_ok=True)
    copied = 0
    for src_dir in (
        os.path.join(ATLAS, "data-engine", "cache", "icons"),
        os.path.join(ATLAS, "public", "assets", "items"),
    ):
        if not os.path.exists(src_dir):
            continue
        for fn in os.listdir(src_dir):
            fl = fn.lower()
            if not fl.endswith((".png", ".webp", ".jpg")):
                continue
            dst = os.path.join(dst_dir, fl)
            if not os.path.exists(dst):
                shutil.copy2(os.path.join(src_dir, fn), dst)
                copied += 1
    tot_files = len(os.listdir(dst_dir))
    tot_mb = round(sum(os.path.getsize(os.path.join(dst_dir, f)) for f in os.listdir(dst_dir)) / (1024 * 1024), 2)
    print(f"[3/5] public/assets/l2-icons synced: {tot_files} files ({tot_mb} MB, +{copied} new)")

def sync_creature_portraits():
    dst_dir = os.path.join(ATLAS, "public", "assets", "creatures")
    os.makedirs(dst_dir, exist_ok=True)
    # Include all Grand Bosses + top Raid Bosses & iconic monsters (< 12 MB total)
    conn = sqlite3.connect(PUB_DB)
    boss_ids = {
        str(r[0]) for r in conn.execute(
            "SELECT id FROM l2_npcs WHERE is_raid_boss = 1 OR id IN (29001,29006,29014,29019,29020,29022,29028,29045,29046,29047,20001,30086,30097,30098,31126,31113)"
        ).fetchall()
    }
    conn.close()
    src_dirs = [
        r"D:\KAOS-Research\L2Servera-Local\assets\monsters",
        r"D:\KAOS-Research\extraction\assets\images",
    ]
    copied = 0
    total_bytes = 0
    for sd in src_dirs:
        if not os.path.exists(sd):
            continue
        for fn in os.listdir(sd):
            if not fn.endswith(".webp"):
                continue
            stem = fn.split("__")[0].replace(".webp", "")
            if stem in boss_ids:
                dst = os.path.join(dst_dir, f"{stem}.webp")
                if not os.path.exists(dst):
                    sp = os.path.join(sd, fn)
                    shutil.copy2(sp, dst)
                    copied += 1
    for fn in os.listdir(dst_dir):
        total_bytes += os.path.getsize(os.path.join(dst_dir, fn))
    print(f"[4/5] public/assets/creatures synced: {len(os.listdir(dst_dir))} boss/key portraits ({round(total_bytes/1024/1024, 2)} MB, +{copied} new)")

def build_3d_pilot():
    mroot = r"D:\KAOS-Research\L2Tools-Local\recovered-assets\models\builder\v1"
    dst_root = os.path.join(ATLAS, "public", "assets", "3d-pilot")
    os.makedirs(dst_root, exist_ok=True)
    if not os.path.exists(mroot):
        print("[5/5] 3d-pilot skipped (models root absent)")
        return

    weapons_all = json.load(open(os.path.join(mroot, "weapons.json"), encoding="utf-8")).get("items", {})
    pilot_weapons = ["7575", "6367", "6579", "6372", "6594", "81", "1", "6364", "6365", "6366", "6369", "6370", "6371"]
    out_weapons = {"items": {}}
    needed_files = set()

    for wid in pilot_weapons:
        entry = weapons_all.get(wid)
        if not entry:
            continue
        out_weapons["items"][wid] = entry
        for p in entry.get("parts", []):
            if p.get("model"):
                needed_files.add(p["model"])
            for m in p.get("materials", []):
                if m.get("file"):
                    needed_files.add(m["file"])

    # Also include MFighter iconic armors (Imperial Crusader #6373, Draconic #6379, Major Arcana #6383, Avadon #2376)
    mf_path = os.path.join(mroot, "MFighter", "manifest.json")
    if os.path.exists(mf_path):
        mf = json.load(open(mf_path, encoding="utf-8"))
        pilot_armors = {"6373", "6379", "6383", "2376", "358", "2381"}
        items_obj = mf.get("items")
        filtered_items = {}
        if isinstance(items_obj, dict):
            for aid in pilot_armors:
                if aid in items_obj:
                    filtered_items[aid] = items_obj[aid]
                    entry = items_obj[aid]
                    parts = entry if isinstance(entry, list) else entry.get("parts", [])
                    for p in parts:
                        if isinstance(p, dict):
                            if p.get("model"):
                                needed_files.add(p["model"])
                            for m in p.get("materials", []):
                                if isinstance(m, dict) and m.get("file"):
                                    needed_files.add(m["file"])
        if filtered_items:
            mf_out = {
                "prefix": mf.get("prefix"),
                "defaults": {},
                "items": filtered_items,
                "unavailable": [],
                "face": [],
                "rig": None,
                "clips": [],
            }
            os.makedirs(os.path.join(dst_root, "MFighter"), exist_ok=True)
            json.dump(mf_out, open(os.path.join(dst_root, "MFighter", "manifest.json"), "w", encoding="utf-8"))

    json.dump(out_weapons, open(os.path.join(dst_root, "weapons.json"), "w", encoding="utf-8"))

    copied = 0
    total_b = 0
    for rel in sorted(needed_files):
        sp = os.path.join(mroot, rel)
        if not os.path.exists(sp):
            continue
        dp = os.path.join(dst_root, rel)
        os.makedirs(os.path.dirname(dp), exist_ok=True)
        if not os.path.exists(dp):
            shutil.copy2(sp, dp)
            copied += 1
        total_b += os.path.getsize(dp)
    print(f"[5/5] public/assets/3d-pilot built: {len(out_weapons['items'])} weapons + MFighter iconic armors | {len(needed_files)} files ({round(total_b/1024/1024, 2)} MB)")

if __name__ == "__main__":
    build_public_sqlite()
    copy_public_cache()
    sync_l2_icons()
    sync_creature_portraits()
    build_3d_pilot()
