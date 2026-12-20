"""KAOS WIKI - Portal V2 hero flags V1.4: register AI-inpainted emblem crops and composite
them back ONLY inside the flag-cloth emblem masks. Everything outside the masks is byte-identical.

python scripts/kaos-portal-flags-ai-composite-v14.py --src <pre-flags.webp> --left <ai.jpg> --right <ai.jpg> --out <png>
"""
from __future__ import annotations

import argparse
import json

import cv2
import numpy as np
from PIL import Image

LEFT_CROP = (400, 80, 760, 480)      # crop sent to the AI editor (4K coords)
LEFT_CLOTH = (434, 100, 660, 452)    # blue cloth interior, gold borders excluded
RIGHT_CROP = (2980, 180, 3420, 420)
RIGHT_CLOTH = (3010, 200, 3370, 400)
# red awning cloth inside the fringes, in RIGHT_CROP coordinates
RIGHT_CLOTH_POLY = [(16, 120), (55, 72), (398, 2), (403, 166), (14, 222)]


def register(ai: np.ndarray, ref: np.ndarray, protect: np.ndarray) -> np.ndarray:
    """Warp the AI crop onto the reference crop geometry (SIFT + RANSAC homography)."""
    h, w = ref.shape[:2]
    s = max(w / ai.shape[1], h / ai.shape[0]) * 1.0
    ai_s = cv2.resize(ai, (round(ai.shape[1] * s), round(ai.shape[0] * s)), interpolation=cv2.INTER_AREA)
    sift = cv2.SIFT_create(4000)
    g1 = cv2.cvtColor(ai_s, cv2.COLOR_RGB2GRAY)
    g2 = cv2.cvtColor(ref, cv2.COLOR_RGB2GRAY)
    m2 = (~protect).astype(np.uint8) * 255     # match only on unchanged scenery
    k1, d1 = sift.detectAndCompute(g1, None)
    k2, d2 = sift.detectAndCompute(g2, m2)
    matches = cv2.BFMatcher().knnMatch(d1, d2, k=2)
    good = [m for m, n in matches if m.distance < 0.75 * n.distance]
    p1 = np.float32([k1[m.queryIdx].pt for m in good])
    p2 = np.float32([k2[m.trainIdx].pt for m in good])
    H, inl = cv2.findHomography(p1, p2, cv2.RANSAC, 2.0)
    print(json.dumps({"matches": len(good), "inliers": int(inl.sum())}))
    return cv2.warpPerspective(ai_s, H, (w, h), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)


def color_match(warped, ref, region):
    """Low-frequency per-channel gain so the AI cloth tone equals the original cloth tone."""
    r = region.astype(np.float32)
    out = warped.astype(np.float32).copy()
    for c in range(3):
        num = cv2.GaussianBlur(ref[..., c].astype(np.float32) * r, (0, 0), 25)
        den = cv2.GaussianBlur(warped[..., c].astype(np.float32) * r, (0, 0), 25)
        gain = np.clip(num / np.maximum(den, 1), 0.7, 1.4)
        out[..., c] *= gain
    return np.clip(out, 0, 255)


def do_flag(img, ai_path, crop_box, cloth_box, cloth_fn, emblem_fn):
    x0, y0, x1, y1 = crop_box
    ref = img[y0:y1, x0:x1].copy()
    h, w = ref.shape[:2]
    cloth = np.zeros((h, w), bool)
    cx0, cy0, cx1, cy1 = cloth_box
    sub = ref[cy0 - y0:cy1 - y0, cx0 - x0:cx1 - x0]
    cloth[cy0 - y0:cy1 - y0, cx0 - x0:cx1 - x0] = cloth_fn(sub)
    old = cloth & emblem_fn(ref)
    protect = cv2.dilate(cloth.astype(np.uint8), np.ones((15, 15), np.uint8)) > 0
    ai = np.asarray(Image.open(ai_path).convert("RGB"))
    warped = register(ai, ref, protect)
    new = cloth & emblem_fn(warped)
    clean = cloth & ~cv2.dilate((old | new).astype(np.uint8), np.ones((9, 9), np.uint8)).astype(bool)
    warped = color_match(warped, ref, clean)
    foot = cv2.dilate((old | new).astype(np.uint8), np.ones((13, 13), np.uint8)) > 0
    inner = cv2.erode(cloth.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
    m = cv2.GaussianBlur((foot & inner).astype(np.float32), (0, 0), 2.5)
    m = np.where(old & inner, 1.0, m) * inner
    res = ref * (1 - m[..., None]) + warped * m[..., None]
    return (x0, y0), np.clip(np.round(res), 0, 255).astype(np.uint8), m > 0


def fill_holes(m):
    cs, _ = cv2.findContours(m.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    out = np.zeros(m.shape, np.uint8)
    cv2.drawContours(out, [max(cs, key=cv2.contourArea)], -1, 1, -1)
    return out.astype(bool)


def c_lum(a):
    a = a.astype(np.float32)
    return a[..., 0] * 0.299 + a[..., 1] * 0.587 + a[..., 2] * 0.114


def do_awning_layer(img, ai_path, scale=0.86, lift=4):
    """Right awning: remove book+laurels from the original cloth, then lay the embroidered
    KAOS emblem (extracted from the registered AI edit) on it, scaled to sit inside the cloth."""
    x0, y0, x1, y1 = RIGHT_CROP
    ref = img[y0:y1, x0:x1].copy()
    h, w = ref.shape[:2]
    cloth = np.zeros((h, w), np.uint8)
    cv2.fillPoly(cloth, [np.int32(RIGHT_CLOTH_POLY)], 1)
    cloth = cloth.astype(bool)
    inner = cv2.erode(cloth.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
    bbox = np.zeros((h, w), bool)
    bbox[30:212, 75:300] = True
    cloth_x = cloth  # never touch the fringe
    old = cloth_x & bbox & (cream_or_gold(ref))
    n, lab, st, _ = cv2.connectedComponentsWithStats(old.astype(np.uint8), 8)
    old = np.isin(lab, [i for i in range(1, n) if st[i, cv2.CC_STAT_AREA] >= 6])
    old = cv2.morphologyEx(old.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8))
    cs, _ = cv2.findContours(old, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    cv2.drawContours(old, cs, -1, 1, -1)       # fill the book pages completely
    old = old.astype(bool) & cloth_x
    hole = cv2.dilate(old.astype(np.uint8) * 255, np.ones((9, 9), np.uint8))
    base = cv2.inpaint(ref, hole, 7, cv2.INPAINT_TELEA).astype(np.float32)
    # re-inject cloth grain into the inpainted strokes
    rng = np.random.default_rng(14)
    grain = cv2.GaussianBlur(rng.normal(0, 6, (h, w)).astype(np.float32), (0, 0), 0.8)[..., None]
    base = np.where((hole > 0)[..., None], base + grain, base)

    protect = cv2.dilate(cloth.astype(np.uint8), np.ones((15, 15), np.uint8)) > 0
    ai = np.asarray(Image.open(ai_path).convert("RGB"))
    warped = register(ai, ref, protect).astype(np.float32)
    wa = warped.astype(int)
    lw_ = c_lum(warped)
    lb_ = c_lum(cv2.GaussianBlur(base, (0, 0), 4))
    em = ((lw_ - lb_) > 28) & (wa[..., 1] > 85) & (wa[..., 0] > wa[..., 2] + 40)
    em &= inner & bbox
    n, lab, st, _ = cv2.connectedComponentsWithStats(em.astype(np.uint8), 8)
    em = np.isin(lab, [i for i in range(1, n) if st[i, cv2.CC_STAT_AREA] >= 15]).astype(np.uint8)
    em = cv2.morphologyEx(em, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
    # where the book/laurels were, prefer the AI's clean cloth (real folds) over flat inpainting
    emd = cv2.dilate(em, np.ones((13, 13), np.uint8)) > 0
    core = cv2.erode(cloth.astype(np.uint8), np.ones((17, 17), np.uint8)) > 0
    cm = color_match(warped, ref, cloth & (hole == 0) & ~emd)
    hm = cv2.GaussianBlur(((hole > 0) & ~emd & core).astype(np.float32), (0, 0), 2.5)[..., None]
    base = base * (1 - hm) + cm * hm
    # include the dark outline stitches drawn by the AI around the thread
    alpha = cv2.GaussianBlur(cv2.dilate(em, np.ones((3, 3), np.uint8)).astype(np.float32), (0, 0), 0.8)
    ys, xs = np.nonzero(em)
    cx, cy = xs.mean(), ys.mean()
    M = np.float32([[scale, 0, cx * (1 - scale)], [0, scale, cy * (1 - scale) - lift]])
    lay = cv2.warpAffine(warped, M, (w, h), flags=cv2.INTER_AREA)
    alpha = cv2.warpAffine(alpha, M, (w, h), flags=cv2.INTER_LINEAR)
    # soft raised-thread shadow (lantern lower-right, sky above)
    sh = cv2.GaussianBlur(np.roll(np.roll(alpha, 2, 0), -1, 1), (0, 0), 1.8)
    base *= (1 - 0.35 * sh * (1 - alpha))[..., None]
    alpha *= inner
    out = base * (1 - alpha[..., None]) + lay * alpha[..., None]
    m = cv2.dilate(((hole > 0) | (alpha > 0.01) | (sh > 0.02)).astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
    m &= cloth | (hole > 0)
    res = np.where(m[..., None], out, ref)
    return (x0, y0), np.clip(np.round(res), 0, 255).astype(np.uint8), m


def blue_cloth(sub):
    b = sub[..., 2].astype(int) > sub[..., 0].astype(int) + 6
    b = cv2.morphologyEx(b.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    b = cv2.morphologyEx(b, cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8))
    return fill_holes(b)


def gold(a):
    a = a.astype(int)
    return (a[..., 0] > a[..., 2] + 25) & (a[..., 0] > 80)


def red_cloth(sub):
    s = sub.astype(int)
    r = (s[..., 0] > s[..., 1] + 35) & (s[..., 0] < 215)
    r = cv2.morphologyEx(r.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    r = cv2.morphologyEx(r, cv2.MORPH_CLOSE, np.ones((25, 25), np.uint8)).astype(bool)
    n, lab, st, _ = cv2.connectedComponentsWithStats(r.astype(np.uint8), 8)
    big = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
    return fill_holes(lab == big)


def cream_or_gold(a):
    a = a.astype(int)
    return ((a[..., 1] > 118) & (a[..., 2] > 80) & (a[..., 0] > 165)) | \
           ((a[..., 0] > a[..., 2] + 60) & (a[..., 1] > 100) & (a[..., 0] > 170))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", required=True)
    ap.add_argument("--left")
    ap.add_argument("--right")
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    img = np.asarray(Image.open(a.src).convert("RGB"))
    out = img.copy()
    roi = np.zeros(img.shape[:2], bool)
    jobs = []
    if a.left:
        jobs.append((a.left, LEFT_CROP, LEFT_CLOTH, blue_cloth, gold))
    results = [do_flag(img, *j) for j in jobs]
    if a.right:
        results.append(do_awning_layer(img, a.right))
    for (x0, y0), patch, m in results:
        h, w = patch.shape[:2]
        out[y0:y0 + h, x0:x0 + w] = np.where(m[..., None], patch, img[y0:y0 + h, x0:x0 + w])
        roi[y0:y0 + h, x0:x0 + w] |= m
    Image.fromarray(out).save(a.out)
    d = np.abs(out.astype(int) - img.astype(int)).max(-1)
    print(json.dumps({"roi_pixels": int(roi.sum()), "outside_roi_max_diff": int(d[~roi].max())}))


if __name__ == "__main__":
    main()
