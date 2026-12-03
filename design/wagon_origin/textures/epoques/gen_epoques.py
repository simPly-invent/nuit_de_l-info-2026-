"""Generate era texture sets (wall / curtain / carpet) for wagons 2006-2045, 5-year slices.
Run: uv run --with numpy --with pillow gen_epoques.py <out_dir>
All textures tile seamlessly (wall: both axes, curtain: horizontally, carpet: lengthwise).
"""
import os, sys, math
import numpy as np
from PIL import Image, ImageDraw, ImageFont

OUT = sys.argv[1]
WALL, CW, CH = 1024, 512, 1024          # wall tile, curtain/carpet size (w x h)


# ---------------------------------------------------------------- helpers
def C(h):
    return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)], dtype=np.float32)

def grid(w, h):
    v, u = np.mgrid[0:h, 0:w].astype(np.float32)
    return (u + 0.5) / w, 1 - (v + 0.5) / h          # v=0 at bottom

def fill(shape, c):
    return np.broadcast_to(c, (*shape, 3)).astype(np.float32).copy()

def mix(a, b, t):
    t = np.clip(t, 0, 1)[..., None]
    return a * (1 - t) + b * t

def ss(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)

def wd(a):                       # wrapped difference -> [-0.5, 0.5]
    return a - np.round(a)

def tnoise(u, v, seed, n=6, fmax=6, ax=1, ay=1):
    """smooth tileable noise in [0,1] (integer frequencies)"""
    r = np.random.default_rng(seed)
    acc = np.zeros_like(u)
    for _ in range(n):
        fx, fy = r.integers(-fmax, fmax + 1, 2)
        if fx == 0 and fy == 0:
            fx = 1
        acc += np.cos(2 * np.pi * (fx * ax * u + fy * ay * v) + r.uniform(0, 6.28)) / math.hypot(fx, fy)
    acc -= acc.min(); acc /= acc.max()
    return acc

def grain(img, seed, amt=0.012):
    r = np.random.default_rng(seed)
    return img + r.normal(0, amt, img.shape[:2])[..., None]

def palette(t, a=(0.5, 0.5, 0.5), b=(0.5, 0.5, 0.5), c=(1, 1, 1), d=(0, 0.33, 0.67)):
    t = t[..., None]
    return np.array(a) + np.array(b) * np.cos(2 * np.pi * (np.array(c) * t + np.array(d)))

def folds(u, n=8):               # curtain fold shading
    return 0.5 + 0.5 * np.cos(2 * np.pi * u * n)

def seg_dist(u, v, a, b):
    """distance to segment a->b, wrapped (tileable); b given relative to a"""
    px, py = wd(u - a[0]), wd(v - a[1])
    bx, by = b
    t = np.clip((px * bx + py * by) / (bx * bx + by * by), 0, 1)
    return np.hypot(px - t * bx, py - t * by)

def save(img, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    a = (np.clip(img, 0, 1) * 255 + 0.5).astype(np.uint8)
    Image.fromarray(a).save(path)               # row 0 = top (v=1)


# ================================================================ 2006-2010
# Inspiration : rame francilienne - tissus a picots multicolores (magenta, violet,
# orange, vert anis, bordeaux, gris), parois blanches, sol gris a taches bleues
SEAT = {k: C(h) for k, h in dict(magenta="#D81B6A", violet="#7B2A8E", orange="#F2561D",
                                  anis="#8CC63F", bordeaux="#A3172F", gris="#4B4D52", rouge="#D0263A").items()}

def dots_fabric(u, v, base, n, rad=0.27, seed=0):
    """studded seat fabric: grid of raised square-ish dots, darker body + top highlight"""
    cu, cv = (u * n) % 1 - 0.5, (v * n) % 1 - 0.5
    d = np.maximum(np.abs(cu), np.abs(cv)) * 0.6 + np.hypot(cu, cv) * 0.4
    dot = ss(rad, rad - 0.05, d)
    img = fill(u.shape, base) * (0.96 + 0.04 * np.cos(2 * np.pi * u * n * 6)[..., None])
    img = mix(img, fill(u.shape, base * 0.62), dot)
    img = mix(img, fill(u.shape, np.minimum(base * 1.35 + 0.08, 1)), dot * ss(0.0, -0.18, cv) * 0.6)
    return grain(img, seed, 0.015)

def w0_mur():
    u, v = grid(WALL, WALL)
    # white moulded panels, soft vertical gradient + seams
    img = mix(fill(u.shape, C("#F3F4F6")), fill(u.shape, C("#DADDE2")), 0.5 + 0.5 * np.cos(2 * np.pi * u * 2))
    # two dotted-fabric strips per tile, each split into 2 colour blocks (mosaic of seat backs)
    blocks = [((0.10, 0.30), (0.0, 0.5), "magenta"), ((0.10, 0.30), (0.5, 1.0), "violet"),
              ((0.60, 0.80), (0.0, 0.5), "orange"),  ((0.60, 0.80), (0.5, 1.0), "anis")]
    for (x0, x1), (y0, y1), name in blocks:
        m = (u >= x0) & (u < x1) & (v >= y0) & (v < y1)
        fab = dots_fabric(u, v, SEAT[name], 48, seed=hash(name) % 100)
        img = np.where(m[..., None], fab, img)
        # grey moulded frame around each block (like seat shells)
        frame = (((np.abs(u - x0) < 0.008) | (np.abs(u - x1) < 0.008)) & (v >= y0) & (v < y1)) | \
                (((np.abs(v - y0) < 0.008) | (np.abs(v - y1) < 0.008)) & (u >= x0) & (u < x1))
        img = np.where(frame[..., None], C("#B9BDC4"), img)
    seam = (np.abs(wd(u * 2 - 0.5 * 0)) < 0.002)
    img = np.where(seam[..., None], C("#C4C8CE"), img)
    return grain(img, 1, 0.004)

def w0_rideau():
    u, v = grid(CW, CH)
    f = folds(u, 6)
    img = np.where((v > 0.55)[..., None], dots_fabric(u, v, SEAT["magenta"], 40, seed=3),
                   np.where((v > 0.12)[..., None], dots_fabric(u, v, SEAT["violet"], 40, seed=4),
                            dots_fabric(u, v, SEAT["gris"], 40, seed=5)))
    sep = (np.abs(v - 0.55) < 0.006) | (np.abs(v - 0.12) < 0.006)
    img = np.where(sep[..., None], C("#B9BDC4"), img)
    return img * (0.8 + 0.2 * f[..., None])

def w0_moquette():
    u, v = grid(CW, CH)
    img = mix(fill(u.shape, C("#C7CBD1")), fill(u.shape, C("#D6D9DE")), tnoise(u, v, 6, fmax=16))
    img = grain(img, 7, 0.02)
    # blue floor patches on both sides, alternating along the length
    for x0, x1, off in ((0.0, 0.28, 0.0), (0.72, 1.0, 0.5)):
        m = (u >= x0) & (u < x1) & (((v + off) % 1) < 0.32)
        img = np.where(m[..., None], mix(fill(u.shape, C("#3C5CC8")), fill(u.shape, C("#4A6BD8")), tnoise(u, v, 8, fmax=10)), img)
    return img


# ================================================================ 2011-2015
# Flat / Material design : bold flat colours, icon tiles, long shadows
MAT = [C(h) for h in ("#F44336", "#2196F3", "#4CAF50", "#FFC107", "#9C27B0", "#00BCD4", "#FF5722", "#3F51B5")]

def w1_mur():
    u, v = grid(WALL, WALL)
    n = 4
    cu, cv = (u * n) % 1, (v * n) % 1
    iu, iv = np.floor(u * n).astype(int), np.floor(v * n).astype(int)
    cid = (iu * 3 + iv * 5) % len(MAT)
    sid = (iu + iv * 2) % 3
    bg = np.stack([MAT[i] for i in range(len(MAT))])[cid]
    x, y = cu - 0.5, cv - 0.5

    def shape(x, y, k):
        if k == 0: return np.hypot(x, y) < 0.2
        if k == 1: return (np.abs(x) < 0.17) & (np.abs(y) < 0.17)
        return (y > -0.17) & (y < 0.2 - 0) & (np.abs(x) < (0.2 - y) * 0.55)
    shadow = np.zeros_like(u, bool)
    for t in np.linspace(0, 0.7, 36):
        for k in range(3):
            shadow |= (sid == k) & shape(x - t, y + t, k)
    icon = np.zeros_like(u, bool)
    for k in range(3):
        icon |= (sid == k) & shape(x, y, k)
    img = bg.copy()
    img = np.where(shadow[..., None], bg * 0.78, img)
    img = np.where(icon[..., None], C("#FAFAFA"), img)
    gap = (cu < 0.012) | (cu > 0.988) | (cv < 0.012) | (cv > 0.988)
    img = np.where(gap[..., None], C("#ECEFF1"), img)
    return img

def w1_rideau():
    u, v = grid(CW, CH)
    img = fill(u.shape, C("#009688"))
    img = np.where((folds(u, 6) > 0.5)[..., None], C("#00897B"), img)     # flat 2-tone folds
    for i, (a, b, c) in enumerate(((0.0, 0.05, "#FFC107"), (0.05, 0.08, "#FF5722"), (0.08, 0.095, "#ECEFF1"))):
        img = np.where(((v >= a) & (v < b))[..., None], C(c), img)
    return img

def w1_moquette():
    u, v = grid(CW, CH)
    img = fill(u.shape, C("#37474F"))
    edge = np.minimum(u, 1 - u)
    img = np.where((edge < 0.07)[..., None], C("#FFC107"), img)
    img = np.where(((edge >= 0.07) & (edge < 0.09))[..., None], C("#263238"), img)
    dash = (np.abs(u - 0.5) < 0.02) & (((v * 8) % 1) < 0.5)
    img = np.where(dash[..., None], C("#ECEFF1"), img)
    return img


# ================================================================ 2016-2020
# Pastel gradients, organic blobs, glassmorphism, terrazzo
def w2_mur():
    u, v = grid(WALL, WALL)
    t = tnoise(u, v, 11, n=5, fmax=2)
    img = mix(mix(fill(u.shape, C("#FFD6C9")), fill(u.shape, C("#D9C8F5")), ss(0.2, 0.6, t)),
              fill(u.shape, C("#C6EFE4")), ss(0.6, 0.95, t))
    # organic blobs (metaballs, tileable)
    r = np.random.default_rng(12)
    cols = [C("#FFB4A2"), C("#B5A4F0"), C("#8FD9C4"), C("#FFE0A3")]
    for i in range(7):
        field = np.zeros_like(u)
        cx, cy = r.uniform(0, 1, 2)
        for _ in range(4):
            ox, oy, rr = r.uniform(-0.07, 0.07), r.uniform(-0.07, 0.07), r.uniform(0.04, 0.08)
            field += rr ** 2 / (wd(u - cx - ox) ** 2 + wd(v - cy - oy) ** 2 + 1e-5)
        m = ss(0.9, 1.1, field)
        img = mix(img, fill(u.shape, cols[i % 4]), m * 0.85)
    # frosted glass discs
    for _ in range(5):
        cx, cy, rad = *r.uniform(0, 1, 2), r.uniform(0.06, 0.11)
        d = np.hypot(wd(u - cx), wd(v - cy))
        g = ss(rad, rad - 0.004, d)
        img = mix(img, img * 0.6 + 0.42, g * 0.75)
        img = mix(img, fill(u.shape, C("#FFFFFF")), ss(0.004, 0.0, np.abs(d - rad)) * 0.9)
    return grain(img, 13, 0.01)

def w2_rideau():
    u, v = grid(CW, CH)
    f = folds(u, 5)
    img = mix(fill(u.shape, C("#F7C6D0")), fill(u.shape, C("#C9B8F2")), v)
    img = img * (0.86 + 0.14 * f[..., None])
    img = np.where((v < 0.05)[..., None], C("#F2A391"), img)
    return grain(img, 14, 0.008)

def w2_moquette():
    u, v = grid(CW, CH)
    img = fill(u.shape, C("#EADFD0"))
    r = np.random.default_rng(15)
    chips = [C("#E07A5F"), C("#3D405B"), C("#81B29A"), C("#F2CC8F"), C("#FFFFFF"), C("#B8A99A")]
    for _ in range(260):
        cx, cy = r.uniform(0, 1, 2); rad = r.uniform(0.008, 0.035)
        dx, dy = wd(u - cx), wd(v - cy) * 2
        th = np.arctan2(dy, dx); ph = r.uniform(0, 6.28, 3)
        rr = rad * (1 + 0.25 * np.cos(3 * th + ph[0]) + 0.15 * np.cos(5 * th + ph[1]))
        img = np.where((np.hypot(dx, dy) < rr)[..., None], chips[r.integers(len(chips))], img)
    edge = np.minimum(u, 1 - u)
    img = np.where((edge < 0.05)[..., None], C("#E07A5F"), img)
    return grain(img, 16, 0.01)


# ================================================================ 2021-2025
# Generative AI : neural networks, glowing nodes, indigo -> cyan
def w3_mur():
    u, v = grid(WALL, WALL)
    img = mix(fill(u.shape, C("#0E0B24")), fill(u.shape, C("#241A55")), tnoise(u, v, 21, fmax=2))
    n = 6; r = np.random.default_rng(22)
    P = {(i, j): ((i + 0.5 + r.uniform(-0.3, 0.3)) / n, (j + 0.5 + r.uniform(-0.3, 0.3)) / n) for i in range(n) for j in range(n)}
    glow = np.zeros_like(u); core = np.zeros_like(u)
    for (i, j), a in P.items():
        for di, dj in ((1, 0), (0, 1), (1, 1), (1, -1)):
            if r.random() < (0.85 if di * dj == 0 else 0.45):
                b = P[((i + di) % n, (j + dj) % n)]
                rel = (wd(b[0] - a[0]), wd(b[1] - a[1]))
                d = seg_dist(u, v, a, rel)
                core = np.maximum(core, ss(0.003, 0.0, d))
                glow = np.maximum(glow, np.exp(-d / 0.012) * 0.5)
    t = 0.5 + 0.5 * np.sin(2 * np.pi * (u + v))
    linec = mix(fill(u.shape, C("#7B5CFF")), fill(u.shape, C("#22D3EE")), t)
    img = img + linec * glow[..., None] * 0.6
    img = mix(img, linec, core * 0.9)
    for a in P.values():
        d = np.hypot(wd(u - a[0]), wd(v - a[1]))
        img = img + linec * np.exp(-d / 0.02)[..., None] * 0.7
        img = mix(img, fill(u.shape, C("#FFFFFF")), ss(0.012, 0.007, d))
    return grain(img, 23, 0.008)

def w3_rideau():
    u, v = grid(CW, CH)
    f = folds(u, 6)
    img = mix(fill(u.shape, C("#1B1340")), fill(u.shape, C("#3B2A85")), f)
    r = np.random.default_rng(24)
    for _ in range(40):                                  # data streams
        x = r.uniform(0, 1); y0 = r.uniform(0, 1); ln = r.uniform(0.1, 0.4)
        on = (np.abs(wd(u - x)) < 0.0035) & (((v - y0) % 1) < ln)
        fade = 1 - ((v - y0) % 1) / ln
        img = np.where(on[..., None], mix(img, fill(u.shape, C("#22D3EE")), fade), img)
    img = np.where((v < 0.04)[..., None], mix(fill(u.shape, C("#7B5CFF")), fill(u.shape, C("#22D3EE")), u), img)
    return grain(img, 25, 0.01)

def w3_moquette():
    u, v = grid(CW, CH)
    img = fill(u.shape, C("#0B0A18"))
    r = np.random.default_rng(26)
    lines = np.zeros_like(u)
    for _ in range(14):                                  # circuit traces (tileable along v)
        x0 = r.uniform(0.15, 0.85); y0 = r.uniform(0, 1); ln = r.uniform(0.15, 0.4); jog = r.choice([-0.08, 0.08])
        d1 = np.where(((v - y0) % 1) < ln, np.abs(u - x0), 9)
        d2 = np.where((((v - y0) % 1) >= ln) & (((v - y0) % 1) < ln + 0.25), np.abs(u - x0 - jog), 9)
        lines = np.maximum(lines, ss(0.006, 0.002, np.minimum(d1, d2)))
        pad = np.hypot(u - x0, wd(v - y0) * 2)
        lines = np.maximum(lines, ss(0.022, 0.015, pad))
    img = mix(img, fill(u.shape, C("#22D3EE")), lines * 0.8)
    edge = np.minimum(u, 1 - u)
    img = mix(img, fill(u.shape, C("#7B5CFF")), ss(0.04, 0.03, edge))
    return grain(img, 27, 0.01)


# ================================================================ 2026-2030
# Solarpunk / eco : hexagons of moss, light wood and solar cells, leaves
def w4_mur():
    u, v = grid(WALL, WALL)
    nx, ny = 5, 6
    centers = []
    for j in range(ny):
        for i in range(nx):
            centers.append(((i + 0.5 * (j % 2)) / nx, j / ny))
    sx = 1.0; sy = (1 / ny) / (1.5 / math.sqrt(3) / nx)       # isotropic metric for hexes
    F1 = np.full(u.shape, 9.0, np.float32); F2 = F1.copy(); ID = np.zeros(u.shape, int)
    for k, (cx, cy) in enumerate(centers):
        d = np.hypot(wd(u - cx) * sx, wd(v - cy) / sy)
        closer = d < F1
        F2 = np.where(closer, F1, np.minimum(F2, d)); ID = np.where(closer, k, ID); F1 = np.where(closer, d, F1)
    border = F2 - F1
    r = np.random.default_rng(31)
    kind = r.choice(3, len(centers), p=[0.45, 0.35, 0.2])[ID]
    moss = mix(fill(u.shape, C("#5E8C4A")), fill(u.shape, C("#88B06A")), tnoise(u, v, 32, fmax=12))
    wood_t = (np.sin((u * 40 + tnoise(u, v, 33, fmax=4) * 3) * np.pi) * 0.5 + 0.5) ** 2
    wood = mix(fill(u.shape, C("#C9A574")), fill(u.shape, C("#E3C79A")), wood_t)
    cell = ((np.abs(wd(u * 30)) < 0.06) | (np.abs(wd(v * 30)) < 0.06))
    solar = np.where(cell[..., None], C("#9FB8D0"), mix(fill(u.shape, C("#1D3557")), fill(u.shape, C("#2E5A88")), v))
    img = np.where((kind == 0)[..., None], moss, np.where((kind == 1)[..., None], wood, solar))
    img = mix(img, fill(u.shape, C("#F1EBDD")), ss(0.012, 0.006, border))
    return grain(img, 34, 0.01)

def leaf_layer(img, u, v, seed, n, size, cols, sy=1.0):
    r = np.random.default_rng(seed)
    for _ in range(n):
        cx, cy = r.uniform(0, 1, 2); a = r.uniform(0, np.pi); L = r.uniform(*size)
        dx, dy = wd(u - cx), wd(v - cy) * sy
        x = dx * np.cos(a) + dy * np.sin(a); y = -dx * np.sin(a) + dy * np.cos(a)
        t = (x + L) / (2 * L)
        inside = (t > 0) & (t < 1) & (np.abs(y) < L * 0.38 * np.sin(np.pi * np.clip(t, 0, 1)) ** 0.8)
        col = cols[r.integers(len(cols))]
        img = np.where(inside[..., None], col, img)
        vein = inside & (np.abs(y) < L * 0.025)
        img = np.where(vein[..., None], col * 1.25, img)
    return img

def w4_rideau():
    u, v = grid(CW, CH)
    img = mix(fill(u.shape, C("#E9E1CF")), fill(u.shape, C("#F5F0E3")), folds(u, 6))
    weave = 0.97 + 0.03 * np.cos(2 * np.pi * u * 180) * np.cos(2 * np.pi * v * 360)
    img = img * weave[..., None]
    img = leaf_layer(img, u, v, 35, 34, (0.05, 0.1), [C("#5E8C4A"), C("#88B06A"), C("#3F6B3A")], sy=2.0)
    img = np.where((v < 0.045)[..., None], C("#C9A574"), img)
    return grain(img, 36, 0.008)

def w4_moquette():
    u, v = grid(CW, CH)
    img = mix(fill(u.shape, C("#4E7A3E")), fill(u.shape, C("#6E9A52")), tnoise(u, v, 37, fmax=20))
    img = img * (0.92 + 0.08 * np.random.default_rng(38).random(u.shape))[..., None]
    edge = np.minimum(u, 1 - u)
    plank = (np.sin((v * 60 + tnoise(u, v, 39, fmax=3) * 2) * np.pi) * 0.5 + 0.5)
    wood = mix(fill(u.shape, C("#9C7448")), fill(u.shape, C("#C9A574")), plank)
    img = np.where((edge < 0.1)[..., None], wood, img)
    return img


# ================================================================ 2031-2035
# Space age : deep space, stars, holographic / iridescent foil
def w5_mur():
    u, v = grid(WALL, WALL)
    img = mix(fill(u.shape, C("#05060F")), fill(u.shape, C("#14183A")), tnoise(u, v, 41, fmax=3) ** 2)
    neb = tnoise(u, v, 42, n=8, fmax=4)
    img = img + palette(neb * 0.6 + 0.55) * (ss(0.55, 1.0, neb) * 0.35)[..., None]
    r = np.random.default_rng(43)
    for _ in range(220):
        cx, cy = r.uniform(0, 1, 2); b = r.uniform(0.3, 1.0) ** 2
        d = np.hypot(wd(u - cx), wd(v - cy))
        img = img + b * np.exp(-d / r.uniform(0.0008, 0.0025))[..., None]
    # holographic horizontal bands
    k = 3; s = (v * k) % 1
    band = (s > 0.46) & (s < 0.54)
    holo = palette(u * 2 + s * 4 + tnoise(u, v, 44, fmax=3))
    img = np.where(band[..., None], mix(img, holo, 0.85), img)
    img = np.where((np.abs(s - 0.46) < 0.003)[..., None] | (np.abs(s - 0.54) < 0.003)[..., None], C("#E8ECFF"), img)
    return img

def w5_rideau():
    u, v = grid(CW, CH)
    f = folds(u, 7)
    img = palette(u * 3 + f * 0.35 + v * 0.6, a=(0.72, 0.72, 0.78), b=(0.28, 0.28, 0.25))
    img = img * (0.8 + 0.2 * f[..., None])
    img = mix(img, fill(u.shape, C("#FFFFFF")), f ** 14 * 0.6)
    img = np.where((v < 0.04)[..., None], C("#C0C6D8"), img)
    return img

def w5_moquette():
    u, v = grid(CW, CH)
    img = fill(u.shape, C("#15171F"))
    img = img * (0.9 + 0.1 * np.random.default_rng(45).random(u.shape))[..., None]
    for k, y in enumerate((0.25, 0.75)):                 # orbit ellipses
        d = np.abs(np.hypot((u - 0.5) / 0.38, wd(v - y) / 0.2) - 1)
        img = mix(img, palette(u + v * 2 + k * 0.3), ss(0.03, 0.0, d))
        img = mix(img, fill(u.shape, C("#FFFFFF")), ss(0.03, 0.0, np.hypot(u - 0.5, wd(v - y) * 2)))
    edge = np.minimum(u, 1 - u)
    img = np.where((edge < 0.05)[..., None], palette(v * 4), img)
    return img


# ================================================================ 2036-2040
# Quantum / minimal : pearl white, wave interference, luminous lines
def w6_mur():
    u, v = grid(WALL, WALL)
    waves = [(5, 1), (-3, 4), (1, -5), (4, 3)]
    f = sum(np.cos(2 * np.pi * (a * u + b * v)) for a, b in waves) / len(waves)
    img = mix(fill(u.shape, C("#F4F6FA")), fill(u.shape, C("#E3E9F2")), f * 0.5 + 0.5)
    lines = np.zeros_like(u)
    for lev in np.linspace(-0.8, 0.8, 9):
        lines = np.maximum(lines, ss(0.018, 0.004, np.abs(f - lev)))
    hue = mix(fill(u.shape, C("#7FB6FF")), fill(u.shape, C("#B79CFF")), 0.5 + 0.5 * f)
    img = mix(img, hue, lines * 0.55)
    return grain(img, 61, 0.004)

def w6_rideau():
    u, v = grid(CW, CH)
    f = folds(u, 6)
    img = mix(fill(u.shape, C("#E6EAF0")), fill(u.shape, C("#FBFCFE")), f)
    thr = ((u * 64) % 1) < 0.06
    img = np.where(thr[..., None], mix(img, fill(u.shape, C("#9CC8FF")), 0.35 + 0.35 * np.sin(2 * np.pi * (v * 2 + u * 8)) ** 2), img)
    img = np.where((np.abs(v - 0.03) < 0.004)[..., None], C("#7FB6FF"), img)
    return grain(img, 62, 0.004)

def w6_moquette():
    u, v = grid(CW, CH)
    img = mix(fill(u.shape, C("#D9DEE6")), fill(u.shape, C("#E8ECF2")), tnoise(u, v, 63, fmax=8))
    for x, w in ((0.5, 0.006), (0.06, 0.004), (0.94, 0.004)):
        d = np.abs(u - x)
        img = img + C("#7FB6FF") * np.exp(-d / 0.02)[..., None] * 0.25
        img = mix(img, fill(u.shape, C("#5FA0FF")), ss(w, 0, d))
    pulse = (np.abs(u - 0.5) < 0.02) & (((v * 6) % 1) < 0.08)
    img = np.where(pulse[..., None], C("#FFFFFF"), img)
    return grain(img, 64, 0.004)


# ================================================================ 2041-2045
# Bio-numerique : architecture vivante, cellules bioluminescentes, mycelium
def voronoi(u, v, n, seed, aspect=1.0):
    r = np.random.default_rng(seed)
    pts = r.uniform(0, 1, (n, 2))
    F1 = np.full(u.shape, 9.0, np.float32); F2 = F1.copy(); ID = np.zeros(u.shape, int)
    for k, (cx, cy) in enumerate(pts):
        d = np.hypot(wd(u - cx), wd(v - cy) * aspect)
        c = d < F1
        F2 = np.where(c, F1, np.minimum(F2, d)); ID = np.where(c, k, ID); F1 = np.where(c, d, F1)
    return F1, F2, ID

def w7_mur():
    u, v = grid(WALL, WALL)
    F1, F2, ID = voronoi(u, v, 38, 71)
    r = np.random.default_rng(72)
    hue = r.uniform(0, 1, 38)[ID]
    cellc = mix(fill(u.shape, C("#0B3B3A")), fill(u.shape, C("#145C4E")), hue)
    img = mix(cellc, fill(u.shape, C("#041A1C")), ss(0.0, 0.06, F1))           # dark cell cores
    edge = F2 - F1
    glow = np.exp(-edge / 0.008)
    gc = mix(fill(u.shape, C("#3CF2C4")), fill(u.shape, C("#9BFF6A")), hue)
    img = img + gc * glow[..., None] * 0.8
    spores = ss(0.012, 0.004, F1) * (r.random(38)[ID] > 0.6)
    img = mix(img, fill(u.shape, C("#D9FFF2")), spores)
    return grain(img, 73, 0.006)

def w7_rideau():
    u, v = grid(CW, CH)
    f = folds(u, 6)
    img = mix(fill(u.shape, C("#06302F")), fill(u.shape, C("#0F5A52")), v * 0.7 + f * 0.3)
    F1, F2, ID = voronoi(u, v, 30, 74, aspect=2.0)
    img = img + C("#3CF2C4") * np.exp(-(F2 - F1) / 0.006)[..., None] * 0.55 * (0.4 + 0.6 * v)[..., None]
    img = np.where((v < 0.04)[..., None], mix(fill(u.shape, C("#3CF2C4")), fill(u.shape, C("#9BFF6A")), u), img)
    return grain(img, 75, 0.008)

def w7_moquette():
    u, v = grid(CW, CH)
    img = mix(fill(u.shape, C("#10201A")), fill(u.shape, C("#1C3426")), tnoise(u, v, 76, fmax=14))
    r = np.random.default_rng(77)
    veins = np.zeros_like(u)
    for _ in range(18):                                    # mycelium filaments, tileable along v
        x0, ph, amp, fr = r.uniform(0.1, 0.9), r.uniform(0, 6.28), r.uniform(0.03, 0.12), r.integers(1, 4)
        xc = x0 + amp * np.sin(2 * np.pi * fr * v + ph) + 0.02 * np.sin(2 * np.pi * 7 * v + ph * 2)
        veins = np.maximum(veins, np.exp(-np.abs(u - xc) / 0.006))
    img = img + C("#3CF2C4") * veins[..., None] * 0.7
    edge = np.minimum(u, 1 - u)
    img = mix(img, fill(u.shape, C("#9BFF6A")), ss(0.03, 0.015, edge) * 0.8)
    return grain(img, 78, 0.008)


ERAS = [
    ("wagon0_2006-2010", "Rame francilienne - tissus a picots multicolores", w0_mur, w0_rideau, w0_moquette),
    ("wagon1_2011-2015", "Flat & Material design", w1_mur, w1_rideau, w1_moquette),
    ("wagon2_2016-2020", "Pastels, blobs & terrazzo", w2_mur, w2_rideau, w2_moquette),
    ("wagon3_2021-2025", "IA generative - reseaux de neurones", w3_mur, w3_rideau, w3_moquette),
    ("wagon4_2026-2030", "Solarpunk - eco & solaire", w4_mur, w4_rideau, w4_moquette),
    ("wagon5_2031-2035", "Ere spatiale - holographique", w5_mur, w5_rideau, w5_moquette),
    ("wagon6_2036-2040", "Quantique - minimal lumineux", w6_mur, w6_rideau, w6_moquette),
    ("wagon7_2041-2045", "Bio-numerique - bioluminescence", w7_mur, w7_rideau, w7_moquette),
]

if __name__ == "__main__":
    only = sys.argv[2:] or None
    for name, label, fm, fr, fc in ERAS:
        if only and not any(name.startswith(o) for o in only):
            continue
        d = os.path.join(OUT, name)
        save(fm(), os.path.join(d, "mur.png"))
        save(fr(), os.path.join(d, "rideau.png"))
        save(fc(), os.path.join(d, "moquette.png"))
        print("ok", name, flush=True)

    # contact sheet
    T = 256; pad = 16; lab = 200
    sheet = Image.new("RGB", (lab + 3 * T + pad * 4, len(ERAS) * (T + pad) + pad + 30), (34, 36, 44))
    dr = ImageDraw.Draw(sheet)
    try:
        font = ImageFont.truetype("/usr/share/fonts/TTF/DejaVuSans.ttf", 15)
        fontb = ImageFont.truetype("/usr/share/fonts/TTF/DejaVuSans-Bold.ttf", 17)
    except OSError:
        font = fontb = ImageFont.load_default()
    for col, t in enumerate(("mur", "rideau", "moquette")):
        dr.text((lab + pad * (col + 1) + T * col + (0 if col == 0 else T // 4), 6), t, fill=(220, 220, 230), font=fontb)
    for row, (name, label, *_ ) in enumerate(ERAS):
        y = 30 + pad + row * (T + pad)
        w, yrs = name.split("_")
        dr.text((pad, y + 8), w, fill=(255, 255, 255), font=fontb)
        dr.text((pad, y + 32), yrs, fill=(255, 200, 90), font=fontb)
        words, line, ly = label.split(), "", y + 64
        for wd_ in words:
            if dr.textlength(line + " " + wd_, font=font) > lab - pad * 2:
                dr.text((pad, ly), line.strip(), fill=(200, 205, 215), font=font); ly += 20; line = ""
            line += " " + wd_
        dr.text((pad, ly), line.strip(), fill=(200, 205, 215), font=font)
        for col, f in enumerate(("mur", "rideau", "moquette")):
            im = Image.open(os.path.join(OUT, name, f + ".png"))
            im = im.resize((T, T)) if f == "mur" else im.resize((T // 2, T))
            sheet.paste(im, (lab + pad * (col + 1) + T * col + (0 if f == "mur" else T // 4), y))
    sheet.save(os.path.join(OUT, "planche_epoques.png"))
    print("sheet ok")
