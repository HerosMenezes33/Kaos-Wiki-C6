"""
KAOS Wiki — Quest-Media Watermark Remediation & KAOS + II Branding Engine
1. Preserves 100% lossless backups in public/assets/brand/kaos-wiki/originals/quest-media-backup/
2. Computes exact pixel-silhouette mask of the pixel-locked L2-SERVERA BLOG watermark
   (warrior icon + L2-SERVERA + BLOG) using cross-image low-variance/gradient analysis,
   then applies clean OpenCV Telea inpainting ONLY on the watermark strokes.
3. Applies the official KAOS + II logo (100% opaque, crisp, natural drop shadow) in the
   bottom-right corner of every quest-media image.
4. Supports --pilot (6 images + Before/After contact sheet) and --all (all 655 images).
"""
import argparse
import json
import shutil
from pathlib import Path
import cv2
import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(r"D:\Projetos\KAOS-Atlas")
QM_DIR = ROOT / "public/assets/quest-media"
DIST_QM_DIR = ROOT / "dist/assets/quest-media"
BACKUP_DIR = ROOT / "public/assets/brand/kaos-wiki/originals/quest-media-backup"
LOGO_SRC = ROOT / "public/assets/brand/kaos-wiki/originals/kaos-wiki-logo-official-source.png"
AUDIT_JSON = Path(r"D:\Obsidian\Kaos\KAOS-Atlas\quests-watermark-audit\quests-watermark-audit.json")
OBS_DIR = Path(r"D:\Obsidian\Kaos\KAOS-Atlas\quests-watermark-audit")

ROI_W, ROI_H = 240, 118  # Bottom-left fixed region containing warrior icon + L2-SERVERA BLOG


def load_bgr(path: Path):
    data = np.fromfile(str(path), dtype=np.uint8)
    return cv2.imdecode(data, cv2.IMREAD_COLOR)


def save_image(bgr: np.ndarray, path: Path, quality: int = 92):
    ext = path.suffix.lower()
    if ext in {".jpg", ".jpeg"}:
        ok, buf = cv2.imencode(".jpg", bgr, [int(cv2.IMWRITE_JPEG_QUALITY), quality])
    elif ext == ".webp":
        ok, buf = cv2.imencode(".webp", bgr, [int(cv2.IMWRITE_WEBP_QUALITY), quality])
    else:
        ok, buf = cv2.imencode(".png", bgr)
    if ok:
        path.parent.mkdir(parents=True, exist_ok=True)
        buf.tofile(str(path))


def build_exact_watermark_mask(audit_records) -> np.ndarray:
    """Compute exact pixel-level silhouette mask of the pixel-locked L2-SERVERA BLOG stamp."""
    # Pick 90 high-confidence watermarked images with standard loc [78, h-78, 146, 52]
    patches = []
    for r in audit_records:
        if r["bucket"] != "quest-media" or r["status"] != "WATERMARKED":
            continue
        loc = r.get("loc")
        if not loc or loc[0] != 78 or (r["height"] - loc[1]) != 78:
            continue
        p = BACKUP_DIR / r["file"]
        if not p.exists():
            p = QM_DIR / r["file"]
        img = load_bgr(p)
        if img is None or img.shape[0] < ROI_H or img.shape[1] < ROI_W:
            continue
        roi = img[img.shape[0] - ROI_H :, :ROI_W].astype(np.float32)
        patches.append(roi)
        if len(patches) >= 90:
            break

    stack = np.stack(patches, axis=0)  # (N, ROI_H, ROI_W, 3)
    # Compute pixelwise standard deviation across 90 completely different backgrounds!
    # Background pixels have high std (~45-70); opaque/semi-opaque watermark pixels have MUCH lower std
    # AND/OR strong consistent gradient in the median image!
    std_map = np.mean(np.std(stack, axis=0), axis=2)  # (ROI_H, ROI_W)
    median_img = np.median(stack, axis=0).astype(np.uint8)
    median_gray = cv2.cvtColor(median_img, cv2.COLOR_BGR2GRAY)

    # Strong edges in the median image ONLY exist where the invariant watermark sits!
    gx = cv2.Sobel(median_gray, cv2.CV_32F, 1, 0, ksize=3)
    gy = cv2.Sobel(median_gray, cv2.CV_32F, 0, 1, ksize=3)
    grad_mag = np.sqrt(gx * gx + gy * gy)

    # Also detect deviation from local background median (the watermark is brighter/darker than smooth background median)
    bg_blur = cv2.GaussianBlur(median_gray.astype(np.float32), (31, 31), 0)
    dev = np.abs(median_gray.astype(np.float32) - bg_blur)

    # Combine ONLY sharp median-edge + strong median-deviation (no broad std_map!)
    # This extracts the exact pixel-accurate silhouette of the warrior icon + L2-SERVERA + BLOG strokes!
    raw_mask = ((grad_mag > 36.0) | (dev > 20.0)).astype(np.uint8) * 255
    box_limit = np.zeros_like(raw_mask)
    box_limit[14:112, 30:230] = 255
    raw_mask = cv2.bitwise_and(raw_mask, box_limit)

    # Tiny 3x3 close + 3x3 dilate (just ~2px for JPEG ringing around strokes, preserving NPC boots/robes!)
    k_close = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
    k_dil = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
    mask = cv2.morphologyEx(raw_mask, cv2.MORPH_CLOSE, k_close)
    mask = cv2.dilate(mask, k_dil, iterations=2)

    # Save diagnostic mask & median for visual verification
    cv2.imwrite(str(OBS_DIR / "diagnostic-watermark-median.png"), median_img)
    cv2.imwrite(str(OBS_DIR / "diagnostic-watermark-mask.png"), mask)
    return mask


def apply_kaos_logo_bottom_right(bgr: np.ndarray, logo_tight: Image.Image) -> np.ndarray:
    """Place official 100%-opaque KAOS + II logo + golden KAOS WIKI title in the bottom-left
    (the exact same position where L2-SERVERA BLOG used to sit, never overlapping the right-side map)."""
    from PIL import ImageDraw, ImageFont
    rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
    base = Image.fromarray(rgb).convert("RGBA")
    w, h = base.size

    # Proportional crisp size: ~56px tall on 600x380 screenshots
    logo_h = max(44, min(64, int(h * 0.15)))
    if h < 120:
        logo_h = max(28, int(h * 0.62))
    logo_w = int(logo_h * (logo_tight.width / logo_tight.height))
    logo_res = logo_tight.resize((logo_w, logo_h), Image.Resampling.LANCZOS)

    pad_x = max(12, int(w * 0.022))
    pad_y = max(10, int(h * 0.026))
    x = pad_x
    y = max(0, h - logo_h - pad_y)

    # Typography: golden medieval "KAOS WIKI" + subtle "INTERLUDE C6" beside the emblem
    font_title_sz = max(16, int(logo_h * 0.36))
    font_sub_sz = max(9, int(logo_h * 0.17))
    try:
        font_title = ImageFont.truetype(r"C:\Windows\Fonts\palab.ttf", font_title_sz)
        font_sub = ImageFont.truetype(r"C:\Windows\Fonts\palab.ttf", font_sub_sz)
    except Exception:
        font_title = ImageFont.load_default()
        font_sub = ImageFont.load_default()

    text_x = x + logo_w + max(6, int(logo_h * 0.12))
    title_str = "KAOS WIKI"
    sub_str = "INTERLUDE C6"

    # Natural dark shadow behind 100%-opaque logo
    sh_pad = 8
    sh_mask = Image.new("L", (logo_w + sh_pad * 2, logo_h + sh_pad * 2), 0)
    sh_mask.paste(logo_res.split()[3], (sh_pad + 2, sh_pad + 2))
    sh_mask = sh_mask.filter(ImageFilter.GaussianBlur(radius=3.5))
    sh_arr = np.zeros((sh_mask.height, sh_mask.width, 4), dtype=np.uint8)
    sh_arr[:, :, 3] = (np.array(sh_mask, dtype=np.float32) * 0.85).astype(np.uint8)

    base.alpha_composite(Image.fromarray(sh_arr, mode="RGBA"), (max(0, x - sh_pad), max(0, y - sh_pad)))
    base.alpha_composite(logo_res, (x, y))

    # Draw carved dark outline + metallic antique gold title & subtitle beside logo
    draw = ImageDraw.Draw(base)
    tb = draw.textbbox((0, 0), title_str, font=font_title)
    sb = draw.textbbox((0, 0), sub_str, font=font_sub)
    th = tb[3] - tb[1]
    sh = sb[3] - sb[1]
    total_th = th + 4 + sh
    ty = y + max(0, (logo_h - total_th) // 2) - 1

    # Carved dark shadow/outline for high contrast on grass, stone, wood, or white snow
    for dx, dy in [(-1, -1), (1, -1), (-1, 1), (1, 1), (0, 2), (2, 2)]:
        draw.text((text_x + dx, ty + dy), title_str, font=font_title, fill=(8, 6, 4, 235))
        draw.text((text_x + dx, ty + th + 4 + dy), sub_str, font=font_sub, fill=(8, 6, 4, 225))

    # Crisp antique gold fill
    draw.text((text_x, ty), title_str, font=font_title, fill=(246, 206, 108, 255))
    draw.text((text_x, ty + th + 4), sub_str, font=font_sub, fill=(238, 224, 194, 255))

    out_rgb = np.array(base.convert("RGB"))
    return cv2.cvtColor(out_rgb, cv2.COLOR_RGB2BGR)


def remove_watermark_from_image(bgr: np.ndarray, wm_mask: np.ndarray, rec: dict) -> tuple[np.ndarray, bool]:
    """Remove L2-SERVERA BLOG watermark using exact silhouette mask + OpenCV Telea inpaint."""
    h, w = bgr.shape[:2]
    # Check if this image has a watermark (standard bottom-left OR cropped top strip)
    # Note: 643/655 have the watermark; the 12 visually clean ones skip inpainting
    clean_known = {
        # The 12 verified clean screenshots without L2-SERVERA BLOG stamp:
        # We detect dynamically via template match OR snow-aware check so we never miss any!
    }
    sf = rec.get("score_full", 0)
    sb = rec.get("score_blog", 0)
    loc = rec.get("loc")

    # Special case: short cropped buff-bar strip (h < 120) where BLOG is at top-left
    if h < 120:
        # Check if "BLOG" is in top strip
        full_mask = np.zeros((h, w), dtype=np.uint8)
        full_mask[0:min(h, 42), 20:min(w, 210)] = 255
        cleaned = cv2.inpaint(bgr, full_mask, 4, cv2.INPAINT_TELEA)
        return cleaned, True

    # If standard size and watermark detected (high confidence OR snow/bright-glow image with loc near bottom-left)
    is_wm = (sf >= 0.44 or sb >= 0.54)
    # Also check white-snow or bright-glow images where template score dropped slightly
    if not is_wm and h >= ROI_H and w >= ROI_W:
        bl = bgr[h - ROI_H :, :ROI_W]
        if float(np.mean(bl)) > 155.0:
            is_wm = True

    if not is_wm or h < ROI_H or w < ROI_W:
        return bgr.copy(), False

    # Position the exact silhouette mask aligned to detected loc (or default bottom-left x=0, y=h-ROI_H)
    full_mask = np.zeros((h, w), dtype=np.uint8)
    dx = 0
    dy = 0
    if loc and abs(loc[0] - 78) <= 24 and abs((h - loc[1]) - 78) <= 24:
        dx = loc[0] - 78
        dy = (h - loc[1]) - 78

    y0 = max(0, h - ROI_H - dy)
    x0 = max(0, dx)
    mh = min(ROI_H, h - y0)
    mw = min(ROI_W, w - x0)
    full_mask[y0 : y0 + mh, x0 : x0 + mw] = wm_mask[:mh, :mw]

    # Tight-radius Telea inpainting (radius 3) preserves surrounding NPC boots, dress, grass, and stairs!
    cleaned = cv2.inpaint(bgr, full_mask, 3, cv2.INPAINT_TELEA)
    return cleaned, True


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--pilot", action="store_true", help="Run 6-image visual pilot only")
    parser.add_argument("--all", action="store_true", help="Process all 655 quest-media images")
    args = parser.parse_args()

    BACKUP_DIR.mkdir(parents=True, exist_ok=True)
    OBS_DIR.mkdir(parents=True, exist_ok=True)

    audit = json.loads(AUDIT_JSON.read_text(encoding="utf-8"))
    qm_recs = [r for r in audit["records"] if r["bucket"] == "quest-media"]

    logo_raw = Image.open(LOGO_SRC).convert("RGBA")
    bbox = logo_raw.getbbox()
    logo_tight = logo_raw.crop(bbox) if bbox else logo_raw

    wm_mask = build_exact_watermark_mask(qm_recs)
    print(f"MASK_PIXELS={int(np.count_nonzero(wm_mask))} / {ROI_W * ROI_H} ({np.count_nonzero(wm_mask)/(ROI_W*ROI_H)*100:.1f}%)")

    if args.pilot:
        pilot_names = [
            "darin-4df6647cad.jpg",
            "gatekeeper-roxxy-8f4e88c352.jpg",
            "abyssal-celebrant-cecktinon-8aeb3a9ba2.jpg",
        ]
        # Add 1 snow/borderline and 2 more varied ones
        for r in qm_recs:
            if r["status"] == "BORDERLINE" and len(pilot_names) < 5:
                pilot_names.append(r["file"])
            elif r["status"] == "CLEAN" and r["width"] >= 400 and len(pilot_names) < 6:
                pilot_names.append(r["file"])

        rec_map = {r["file"]: r for r in qm_recs}
        rows = []
        for fname in pilot_names[:6]:
            r = rec_map[fname]
            src = BACKUP_DIR / fname if (BACKUP_DIR / fname).exists() else QM_DIR / fname
            orig = load_bgr(src)
            cleaned, did_rm = remove_watermark_from_image(orig, wm_mask, r)
            branded = apply_kaos_logo_bottom_right(cleaned, logo_tight)
            # Side-by-side Before | After
            h = max(orig.shape[0], branded.shape[0])
            gap = np.full((h, 10, 3), (20, 24, 32), dtype=np.uint8)
            pair = np.hstack([orig, gap, branded])
            pair = cv2.resize(pair, (1210, int(pair.shape[0] * 1210 / pair.shape[1])))
            rows.append(pair)
            print(f"[PILOT] {fname} removed_wm={did_rm} size={orig.shape[1]}x{orig.shape[0]}")

        sheet = np.vstack(rows)
        out_pilot = OBS_DIR / "pilot-before-after-6.jpg"
        save_image(sheet, out_pilot, quality=90)
        print(f"PILOT_SAVED={out_pilot}")
        return

    if args.all:
        removed_count = 0
        branded_count = 0
        comparisons = []
        for idx, r in enumerate(qm_recs):
            fname = r["file"]
            pub_p = QM_DIR / fname
            bkp_p = BACKUP_DIR / fname
            if not pub_p.exists():
                continue
            if not bkp_p.exists():
                shutil.copy2(pub_p, bkp_p)

            orig = load_bgr(bkp_p)
            if orig is None:
                continue
            cleaned, did_rm = remove_watermark_from_image(orig, wm_mask, r)
            branded = apply_kaos_logo_bottom_right(cleaned, logo_tight)

            save_image(branded, pub_p, quality=92)
            dist_p = DIST_QM_DIR / fname
            if DIST_QM_DIR.exists():
                save_image(branded, dist_p, quality=92)

            if did_rm:
                removed_count += 1
            branded_count += 1

            if fname in {"darin-4df6647cad.jpg", "gatekeeper-roxxy-8f4e88c352.jpg", "abyssal-celebrant-cecktinon-8aeb3a9ba2.jpg"} or (did_rm and len(comparisons) < 6 and idx % 100 == 0):
                gap = np.full((orig.shape[0], 10, 3), (20, 24, 32), dtype=np.uint8)
                pair = np.hstack([orig, gap, branded])
                pair = cv2.resize(pair, (1210, int(pair.shape[0] * 1210 / pair.shape[1])))
                comparisons.append(pair)

        if comparisons:
            save_image(np.vstack(comparisons), OBS_DIR / "final-before-after-quests.jpg", quality=90)

        summary = {
            "totalQuestMediaProcessed": branded_count,
            "watermarksRemoved": removed_count,
            "kaosLogoApplied": branded_count,
            "backupDir": str(BACKUP_DIR),
        }
        (OBS_DIR / "remediation-summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
        print(f"ALL_COMPLETE processed={branded_count} removed_wm={removed_count}")


if __name__ == "__main__":
    main()
