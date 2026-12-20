"""KAOS WIKI - Knowledge/Mechanics banners V1.5 (16 orders, 2026-12-20).

Reuses the approved V1.3 renderer (scripts/kaos-knowledge-banners-v13.py) without re-running its batch:
  * branded (burned) banners for /mechanics thematic menu  -> public/assets/knowledge-banners/sec-mech-*.webp
  * UNBRANDED crops for the HTML-overlay banners          -> public/assets/knowledge-banners/v15/*.webp
Backups of replaced files go to public/assets/brand/kaos-wiki/originals/v15-orders-backups/.

python scripts/kaos-knowledge-banners-v15.py --art-dir <dir with generated png> [--only name1,name2]
"""
import argparse
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
V13 = ROOT / "scripts/kaos-knowledge-banners-v13.py"
src = V13.read_text(encoding="utf-8")
ns: dict = {"__name__": "kaos_v13_lib"}
exec(compile(src.split("\nmanifest = []")[0], str(V13), "exec"), ns)   # defs + constants only
cover_crop = ns["cover_crop"]
render = ns["render_editorial_banner"]

KB = ROOT / "public/assets/knowledge-banners"
BK = ROOT / "public/assets/brand/kaos-wiki/originals/v15-orders-backups/knowledge-banners"

BRANDED = {  # name -> (art file, focus_y, title, desc)
    "sec-mech-enchant": ("mech-enchant.png", 0.42, "ENCHANT SYSTEM",
                         "Probabilidades reais C6, Safe Enchant, Over-Enchant, Blessed Scrolls e bônus de arma/set."),
    "sec-mech-augmentation": ("mech-augmentation.png", 0.45, "AUGMENTATION",
                              "Life Stones, skills ativas e passivas, glows especiais e combinações competitivas C6."),
}
UNBRANDED = {  # name -> (art file, size, focus_y)
    "hero-seven-signs": ("hero-seven-signs.png", (2400, 800), 0.45),
    "sec-ss-seals-stones": ("sec-ss-seals-stones.png", (1600, 360), 0.55),
    "sec-ss-catacombs": ("sec-ss-catacombs.png", (1600, 360), 0.45),
    "sec-oly-hero-skills": ("sec-oly-hero-skills.png", (1600, 360), 0.42),
    "sec-clan-reputation": ("sec-clan-reputation.png", (1600, 360), 0.45),
    "sec-clan-academy": ("sec-clan-academy.png", (1600, 360), 0.45),
    "sec-clan-royal-guards": ("sec-clan-royal-guards.png", (1600, 360), 0.45),
    "sec-clan-alliances": ("sec-clan-alliances.png", (1600, 360), 0.45),
    "footer-library": ("footer-library.png", (1200, 300), 0.5),
}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--art-dir", required=True)
    ap.add_argument("--only", default="")
    a = ap.parse_args()
    art = Path(a.art_dir)
    only = {x for x in a.only.split(",") if x}
    BK.mkdir(parents=True, exist_ok=True)
    (KB / "v15").mkdir(parents=True, exist_ok=True)
    for name, (f, fy, title, desc) in BRANDED.items():
        if (only and name not in only) or not (art / f).exists():
            continue
        out = KB / f"{name}.webp"
        if out.exists() and not (BK / out.name).exists():
            shutil.copy2(out, BK / out.name)
        render(art / f, (1600, 360), fy, title, desc).save(out, "WEBP", quality=92, method=6)
        print("[branded]", out.relative_to(ROOT))
    from PIL import Image
    # unbranded versions of the approved V1.3 section art that is NOT replaced this round
    for b in ns["BANNERS"]:
        name = b["out"].removesuffix(".webp")
        if name in UNBRANDED or name.startswith("hero-") or name.startswith("sec-mech") or name == "sec-ss-mammons":
            continue
        if only and name not in only:
            continue
        out = KB / "v15" / f"{name}.webp"
        cover_crop(Image.open(ROOT / b["src"]).convert("RGB"), *b["size"], b["focus_y"]).save(out, "WEBP", quality=90, method=6)
        print("[legacy-art]", out.relative_to(ROOT))
    for name, (f, size, fy) in UNBRANDED.items():
        if (only and name not in only) or not (art / f).exists():
            continue
        out = KB / "v15" / f"{name}.webp"
        if name == "footer-library":
            out = ROOT / "public/assets/brand/kaos-wiki/footer/footer-institutional-c6.webp"
            out.parent.mkdir(parents=True, exist_ok=True)
        cover_crop(Image.open(art / f).convert("RGB"), *size, fy).save(out, "WEBP", quality=90, method=6)
        print("[art]", out.relative_to(ROOT), size)


if __name__ == "__main__":
    main()
