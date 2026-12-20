"""
KAOS Quest Screenshot Brand Tool (V1.3 Standard)
Applies the official KAOS + II logo (100% opaque, bottom-right, integrated natural shadow)
ONLY to owned/authorized original Lineage II Interlude C6 client screenshots.
Never strips third-party watermarks from unauthorized sources.
"""
import argparse
import shutil
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(r"D:\Projetos\KAOS-Atlas")
LOGO_SRC = ROOT / "public/assets/brand/kaos-wiki/originals/kaos-wiki-logo-official-source.png"


def brand_quest_screenshot(src_path: Path, dst_path: Path, logo_tight: Image.Image):
    base = Image.open(src_path).convert("RGBA")
    w, h = base.size

    # Bottom-right official KAOS + II logo: clear visibility, 100% opacity, never covering map/UI center
    logo_h = max(44, min(int(h * 0.16), int(w * 0.12)))
    logo_w = int(logo_h * (logo_tight.width / logo_tight.height))
    logo_res = logo_tight.resize((logo_w, logo_h), Image.Resampling.LANCZOS)

    pad_x = max(10, int(w * 0.018))
    pad_y = max(10, int(h * 0.022))
    x = w - logo_w - pad_x
    y = h - logo_h - pad_y

    # Subtle natural dark shadow behind 100%-opaque logo
    sh_pad = 8
    sh_mask = Image.new("L", (logo_w + sh_pad * 2, logo_h + sh_pad * 2), 0)
    sh_mask.paste(logo_res.split()[3], (sh_pad + 2, sh_pad + 3))
    sh_mask = sh_mask.filter(ImageFilter.GaussianBlur(radius=3.5))
    sh_arr = np.zeros((sh_mask.height, sh_mask.width, 4), dtype=np.uint8)
    sh_arr[:, :, 3] = (np.array(sh_mask, dtype=np.float32) * 0.72).astype(np.uint8)
    base.alpha_composite(Image.fromarray(sh_arr, mode="RGBA"), (x - sh_pad, y - sh_pad))
    base.alpha_composite(logo_res, (x, y))

    dst_path.parent.mkdir(parents=True, exist_ok=True)
    if dst_path.suffix.lower() == ".webp":
        base.convert("RGB").save(dst_path, format="WEBP", quality=92, method=4)
    elif dst_path.suffix.lower() == ".png":
        base.save(dst_path, format="PNG", optimize=True)
    else:
        base.convert("RGB").save(dst_path, format="JPEG", quality=92)


def main():
    parser = argparse.ArgumentParser(description="Apply KAOS + II bottom-right branding to owned L2 C6 quest screenshots.")
    parser.add_argument("--input-dir", required=True, help="Directory with clean original L2 C6 screenshots")
    parser.add_argument("--output-dir", default=str(ROOT / "public/assets/quest-media"), help="Target quest-media dir")
    args = parser.parse_args()

    logo_raw = Image.open(LOGO_SRC).convert("RGBA")
    bbox = logo_raw.getbbox()
    logo_tight = logo_raw.crop(bbox) if bbox else logo_raw

    in_dir = Path(args.input_dir)
    out_dir = Path(args.output_dir)
    count = 0
    for f in sorted(in_dir.rglob("*")):
        if f.is_file() and f.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"}:
            brand_quest_screenshot(f, out_dir / f.name, logo_tight)
            count += 1
    print(f"QUEST_SCREENSHOTS_BRANDED={count}")


if __name__ == "__main__":
    main()
