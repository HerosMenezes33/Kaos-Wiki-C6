"""KAOS WIKI - Portal V2 hero: artistic integration of the two flag emblems (V1.4).

Localized, mask-confined re-render of:
  * LEFT  flag (blue banner): official KAOS + II logo rendered as gold-thread embroidery
  * RIGHT awning (red cloth): existing book + laurels symbol re-rendered as gold/cream thread

Everything outside the two emblem masks is copied byte-for-byte from the source.

Usage:
  python scripts/kaos-portal-flags-embroidery-v14.py --src <pre-flags-v14.webp> --out <png> [--debug-dir DIR]
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
LOGO = ROOT / "public/assets/brand/kaos-wiki/logos/kaos-ii-logo-master.png"

# ---- geometry (3840x1280 hero) -------------------------------------------------
LEFT_BOX = (434, 100, 660, 452)        # blue cloth interior (x0, y0, x1, y1), borders excluded
LEFT_CENTER = (546, 268)               # emblem centre
LEFT_WIDTH = 172                       # emblem width in px (4K)
LEFT_LANTERN = (795, 270)
RIGHT_BOX = (3050, 205, 3285, 395)     # book + laurels area on the red awning
RIGHT_LANTERN = (3395, 455)

GOLD_RAMP = np.array([  # shadow -> highlight, sampled from the flag's own gold border
    [38, 16, 6], [92, 50, 16], [150, 92, 32], [196, 132, 50], [230, 168, 78], [248, 208, 128]], float)
CREAM_RAMP = np.array([
    [92, 40, 22], [150, 92, 56], [196, 138, 88], [224, 170, 112], [242, 196, 140], [252, 222, 170]], float)


def ramp(v: np.ndarray, pal: np.ndarray, steps: int | None = 7) -> np.ndarray:
    v = np.clip(v, 0, 1)
    if steps:  # hand-painted cel quantisation, matches the retro painterly art
        v = np.round(v * (steps - 1)) / (steps - 1)
    x = v * (len(pal) - 1)
    i = np.clip(np.floor(x).astype(int), 0, len(pal) - 2)
    f = (x - i)[..., None]
    return pal[i] * (1 - f) + pal[i + 1] * f


def lum(a: np.ndarray) -> np.ndarray:
    return a[..., 0] * 0.299 + a[..., 1] * 0.587 + a[..., 2] * 0.114


def relief(mask: np.ndarray, light=(0.75, -0.55), sigma=2.2, k=0.9) -> np.ndarray:
    h = cv2.GaussianBlur(mask.astype(np.float32), (0, 0), sigma)
    gy, gx = np.gradient(h)
    n = np.sqrt(gx ** 2 + gy ** 2 + 0.02)
    d = (-gx * light[0] - gy * light[1]) / n          # surface facing the light
    return 1.0 + k * d * np.clip(h * 3, 0, 1)


def satin(shape, angle_deg: float, period: float, amp: float) -> np.ndarray:
    yy, xx = np.mgrid[0:shape[0], 0:shape[1]].astype(np.float32)
    t = np.deg2rad(angle_deg)
    s = np.sin(2 * np.pi * (xx * np.cos(t) + yy * np.sin(t)) / period)
    return 1.0 + amp * s


def lantern_light(shape, origin, pos, sigma, gain):
    yy, xx = np.mgrid[0:shape[0], 0:shape[1]].astype(np.float32)
    d2 = (xx + origin[0] - pos[0]) ** 2 + (yy + origin[1] - pos[1]) ** 2
    return 1.0 + gain * np.exp(-d2 / (2 * sigma ** 2))


def clean_cloth(crop: np.ndarray, mask: np.ndarray, donor_rows: tuple[int, int]) -> np.ndarray:
    """Inpaint the emblem away and re-inject real cloth grain from clean donor rows."""
    m = cv2.dilate(mask.astype(np.uint8) * 255, np.ones((5, 5), np.uint8))
    base = cv2.inpaint(crop.astype(np.uint8), m, 6, cv2.INPAINT_TELEA).astype(np.float32)
    low = cv2.GaussianBlur(base, (0, 0), 3)
    donor = crop[donor_rows[0]:donor_rows[1]].astype(np.float32)
    hp = donor - cv2.GaussianBlur(donor, (0, 0), 3)
    reps = int(np.ceil(crop.shape[0] / hp.shape[0])) + 1
    tile = np.concatenate([hp if i % 2 == 0 else hp[::-1] for i in range(reps)], 0)[: crop.shape[0]]
    grain = np.where((m > 0)[..., None], low + tile * 0.9, base)
    return np.clip(grain, 0, 255)


# ---------------------------------------------------------------------------------
def left_flag(img: np.ndarray, dbg: Path | None):
    x0, y0, x1, y1 = LEFT_BOX
    crop = img[y0:y1, x0:x1].astype(np.float32)
    H, W = crop.shape[:2]
    blue = (crop[..., 2] > crop[..., 0] + 6)
    cloth = cv2.morphologyEx(blue.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((41, 41), np.uint8)) > 0
    cloth = cloth | blue
    old_logo = cloth & ~blue
    base = clean_cloth(crop, old_logo, (8, 70))

    # vertical folds: column luminance profile from the clean rows above/below the emblem
    rows = np.r_[8:70, 290:330]
    prof = lum(base[rows]).mean(0)
    prof = cv2.GaussianBlur(prof[None].astype(np.float32), (0, 0), 6)[0]
    fold = prof / prof.mean()
    fold_map = np.tile(fold, (H, 1))

    # official logo -> target size, gentle cloth warp
    logo = Image.open(LOGO).convert("RGBA")
    lw = LEFT_WIDTH
    lh = round(logo.height * lw / logo.width)
    logo = np.asarray(logo.resize((lw, lh), Image.LANCZOS)).astype(np.float32)
    canvas = np.zeros((H, W, 4), np.float32)
    cx, cy = LEFT_CENTER[0] - x0, LEFT_CENTER[1] - y0
    ox, oy = cx - lw // 2, cy - lh // 2
    canvas[oy:oy + lh, ox:ox + lw] = logo
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    dfold = np.gradient(fold)
    map_x = xx - np.tile(dfold, (H, 1)) * 60.0            # threads follow the folds
    map_y = yy - 2.5 * np.sin((xx - ox) / lw * np.pi) * ((yy - oy) / lh)   # slight sag of hanging cloth
    canvas = cv2.remap(canvas, map_x, map_y, cv2.INTER_LINEAR, borderValue=0)

    a = np.clip(canvas[..., 3] / 255.0, 0, 1)
    L = lum(canvas[..., :3]) / 255.0
    gold = (a > 0.5) & (L > 0.30)
    gold_s = cv2.GaussianBlur(gold.astype(np.float32), (0, 0), 0.8)
    disc = (a > 0.5) & ~gold

    # gold thread
    v = np.clip((L - 0.25) / 0.65, 0, 1) ** 0.9
    v = v * relief(gold, light=(0.8, -0.5), k=0.55)
    v = v * fold_map ** 1.2 * lantern_light((H, W), (x0, y0), LEFT_LANTERN, 150, 0.22)
    v = v - 0.10 * np.clip((cx - xx) / lw, 0, 1)          # side away from lantern
    gcol = ramp(v, GOLD_RAMP, 8)
    gcol *= satin((H, W), 38, 3.0, 0.06)[..., None]

    # inner disc: dense dark-navy fill stitch, cloth folds still visible
    dcol = base * 0.42 + np.array([6, 6, 14]) * 0.58
    dcol *= satin((H, W), -52, 3.4, 0.08)[..., None]

    out = base.copy()
    # raised-thread cast shadow on the cloth (lantern on the right -> shadow down-left)
    sh = cv2.GaussianBlur(np.roll(np.roll((a > 0.4).astype(np.float32), 3, 0), -3, 1), (0, 0), 2.0)
    out *= (1 - 0.45 * sh)[..., None]
    dm = cv2.GaussianBlur(disc.astype(np.float32), (0, 0), 0.7)[..., None]
    out = out * (1 - dm) + dcol * dm
    # dark outline stitches
    ol = cv2.dilate(gold.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
    olm = cv2.GaussianBlur((ol & ~gold).astype(np.float32), (0, 0), 0.6)[..., None]
    out = out * (1 - 0.75 * olm) + np.array([30, 14, 6]) * 0.75 * olm
    gm = gold_s[..., None]
    out = out * (1 - gm) + gcol * gm

    # painterly chunkiness: same pixel granularity as the 2000px source upscaled to 4K
    small = cv2.resize(out, (W // 2, H // 2), interpolation=cv2.INTER_AREA)
    out = cv2.resize(small, (W, H), interpolation=cv2.INTER_CUBIC) * 0.55 + out * 0.45

    # final mask: emblem footprint (+shadow) inside cloth only
    foot = cv2.dilate(((a > 0.02) | (sh > 0.05) | old_logo).astype(np.uint8), np.ones((7, 7), np.uint8))
    m = cv2.GaussianBlur(foot.astype(np.float32), (0, 0), 1.5) * cloth
    m = np.where(old_logo, 1.0, m)[..., None]
    res = crop * (1 - m) + np.clip(out, 0, 255) * m
    if dbg:
        Image.fromarray(base.astype(np.uint8)).save(dbg / "left_clean_cloth.png")
    return (x0, y0), np.clip(res, 0, 255), (m[..., 0] > 0)


def right_awning(img: np.ndarray, dbg: Path | None):
    x0, y0, x1, y1 = RIGHT_BOX
    crop = img[y0:y1, x0:x1].astype(np.float32)
    H, W = crop.shape[:2]
    sym = (crop[..., 1] > 118) & (crop[..., 2] > 88) & (crop[..., 0] > 170)
    sym = cv2.morphologyEx(sym.astype(np.uint8), cv2.MORPH_OPEN, np.ones((2, 2), np.uint8)) > 0
    # keep only the big connected symbol components (ignore fringe/edge highlights)
    n, lab, stats, _ = cv2.connectedComponentsWithStats(sym.astype(np.uint8), 8)
    keep = np.zeros_like(sym)
    for i in range(1, n):
        if stats[i, cv2.CC_STAT_AREA] >= 25:
            keep |= lab == i
    sym = keep
    base = cv2.inpaint(crop.astype(np.uint8), cv2.dilate(sym.astype(np.uint8) * 255, np.ones((5, 5), np.uint8)), 5,
                       cv2.INPAINT_TELEA).astype(np.float32)

    cl = lum(base)
    fold = cv2.GaussianBlur(cl, (0, 0), 5) / cv2.GaussianBlur(cl, (0, 0), 40)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)

    Lsym = lum(crop) / 255.0
    v = np.clip((Lsym - 0.55) / 0.40, 0, 1) * 0.55 + 0.38
    v = v * relief(sym, light=(0.65, 0.6), sigma=1.6, k=0.6)          # lantern below-right
    v = v * fold ** 1.3 * lantern_light((H, W), (x0, y0), RIGHT_LANTERN, 170, 0.20)
    v = v - 0.08 * (1 - xx / W)
    col = ramp(v, CREAM_RAMP, 8) * satin((H, W), 60, 2.8, 0.06)[..., None]

    out = base.copy()
    sh = cv2.GaussianBlur(np.roll(np.roll(sym.astype(np.float32), 2, 0), -2, 1), (0, 0), 1.6)
    out *= (1 - 0.35 * sh)[..., None]
    ol = cv2.dilate(sym.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
    olm = cv2.GaussianBlur((ol & ~sym).astype(np.float32), (0, 0), 0.6)[..., None]
    out = out * (1 - 0.55 * olm) + np.array([58, 18, 10]) * 0.55 * olm
    sm = cv2.GaussianBlur(sym.astype(np.float32), (0, 0), 0.7)[..., None]
    out = out * (1 - sm) + col * sm
    small = cv2.resize(out, (W // 2, H // 2), interpolation=cv2.INTER_AREA)
    out = cv2.resize(small, (W, H), interpolation=cv2.INTER_CUBIC) * 0.5 + out * 0.5

    foot = cv2.dilate(sym.astype(np.uint8), np.ones((9, 9), np.uint8))
    m = cv2.GaussianBlur(foot.astype(np.float32), (0, 0), 1.5)
    m = np.where(sym, 1.0, m)[..., None]
    res = crop * (1 - m) + np.clip(out, 0, 255) * m
    if dbg:
        Image.fromarray((sym * 255).astype(np.uint8)).save(dbg / "right_symbol_mask.png")
    return (x0, y0), np.clip(res, 0, 255), (m[..., 0] > 0)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--debug-dir")
    a = ap.parse_args()
    dbg = Path(a.debug_dir) if a.debug_dir else None
    if dbg:
        dbg.mkdir(parents=True, exist_ok=True)
    img = np.asarray(Image.open(a.src).convert("RGB"))
    out = img.copy()
    roi = np.zeros(img.shape[:2], bool)
    for fn in (left_flag, right_awning):
        (x0, y0), patch, m = fn(img, dbg)
        h, w = patch.shape[:2]
        out[y0:y0 + h, x0:x0 + w] = np.where(m[..., None], np.round(patch).astype(np.uint8), img[y0:y0 + h, x0:x0 + w])
        roi[y0:y0 + h, x0:x0 + w] |= m
    Image.fromarray(out).save(a.out)
    diff = np.abs(out.astype(int) - img.astype(int)).max(-1)
    print(json.dumps({"size": img.shape[1::-1], "roi_pixels": int(roi.sum()),
                      "outside_roi_max_diff": int(diff[~roi].max()), "inside_roi_mean_diff": float(diff[roi].mean())}))


if __name__ == "__main__":
    main()
