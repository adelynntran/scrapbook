"""Renders the placeholder paper, cloth, wax and photo textures in public/.

Everything here is generated from noise, so nothing is copied from anyone. Any file can be
replaced by a real scan with the same name and roughly the same proportions.

    uv run --with numpy --with scipy --with pillow python scripts/make_textures.py [name ...]
"""

import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from scipy import ndimage as nd

ROOT = Path(__file__).resolve().parent.parent
TEX, PHOTO = ROOT / "public/textures", ROOT / "public/photos"
FONT = ROOT / "scripts/monogram.ttf"

CREAM = (241, 234, 218)
WHITE = (252, 249, 242)
BLACK = (33, 32, 34)
SEA = (146, 163, 168)
KRAFT = (196, 166, 124)
RED = (124, 26, 30)


# ---------- noise and light ----------

def noise(h, w, cell, seed, wrap=False):
    """Smooth noise in about [-1, 1] with features roughly `cell` pixels wide."""
    rng = np.random.default_rng(seed)
    if wrap:
        n = nd.gaussian_filter(rng.standard_normal((h, w)), cell / 2, mode="wrap")
    else:
        gh, gw = int(h / cell) + 4, int(w / cell) + 4
        n = nd.zoom(rng.standard_normal((gh, gw)), cell, order=3)
        oy, ox = int(cell), int(cell)
        n = n[oy:oy + h, ox:ox + w]
    return n / (2.2 * n.std() + 1e-9)


def fbm(h, w, cell, octaves, seed, wrap=False):
    out, amp, total = np.zeros((h, w)), 1.0, 0.0
    for i in range(octaves):
        c = max(cell / 2**i, 1.5)
        out += amp * noise(h, w, c, seed + 101 * i, wrap)
        total += amp
        amp *= 0.5
    return out / total


def light(height, lx=-0.6, ly=-0.8):
    gy, gx = np.gradient(height)
    return gx * -lx + gy * -ly


def grain(h, w, seed, size=0.6):
    g = nd.gaussian_filter(np.random.default_rng(seed).standard_normal((h, w)), size, mode="wrap")
    return g / g.std()


def crumple(h, w, seed, strength=1.0, cell=170):
    """Soft creases: ridged noise lit from the top left."""
    n = 1 - np.abs(fbm(h, w, cell, 3, seed))
    return light(nd.gaussian_filter(n, 2.5)) * 420 / cell * 20 * strength


def smooth(a, lo, hi):
    t = np.clip((a - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


def flat(h, w, rgb):
    return np.ones((h, w, 3)) * np.array(rgb, float)


def save(rgb, alpha, path, q=80):
    rgb = np.clip(rgb, 0, 255).astype(np.uint8)
    if alpha is None:
        im = Image.fromarray(rgb, "RGB")
    else:
        a = (np.clip(alpha, 0, 1) * 255).astype(np.uint8)
        im = Image.fromarray(np.dstack([rgb, a]), "RGBA")
    im.save(path, "WEBP", quality=q, alpha_quality=88, method=6)


# ---------- paper ----------

def paper_surface(h, w, style, seed):
    base = {"cream": CREAM, "grid": (244, 239, 226), "black": BLACK, "kraft": KRAFT,
            "sea": SEA, "script": (232, 219, 192)}[style]
    img = flat(h, w, base)
    tone = fbm(h, w, 260, 4, seed + 1) * 5 + grain(h, w, seed + 2) * (2.2 if style != "black" else 3)
    tone = tone + crumple(h, w, seed + 3, 0.8)
    if style in ("kraft", "script"):
        tone = tone + nd.gaussian_filter1d(grain(h, w, seed + 5), 7, axis=1) * 9
        tone = tone + smooth(fbm(h, w, 120, 3, seed + 6), 0.15, 0.8) * -12
    img += tone[..., None]
    if style == "grid":
        yy, xx = np.mgrid[0:h, 0:w].astype(float)
        yy += noise(h, w, 300, seed + 7) * 2
        xx += noise(h, w, 300, seed + 8) * 2
        step = 34
        d = np.minimum(np.abs((xx + 9) % step - step / 2), np.abs((yy + 13) % step - step / 2))
        ink = (1 - smooth(d, 0.5, 1.7)) * (0.42 + 0.16 * noise(h, w, 40, seed + 9))
        img = img * (1 - ink[..., None]) + np.array((132, 152, 160)) * ink[..., None]
    if style == "script":
        ink = scribble(h, w, seed + 10)
        img = img * (1 - ink[..., None]) + np.array((88, 66, 52)) * ink[..., None]
    return img


def scribble(h, w, seed):
    """Lines of looping pen strokes that look like old handwriting and say nothing."""
    rng = np.random.default_rng(seed)
    im = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(im)
    y = 40
    while y < h + 30:
        x = rng.uniform(-40, 30)
        while x < w:
            n = rng.integers(3, 9)
            t = np.linspace(0, n * 2 * np.pi, n * 26)
            letter = np.interp(t, np.arange(n + 1) * 2 * np.pi, rng.choice([0.5, 0.6, 0.8, 1.7, -1.4], n + 1))
            px = x + t * 3.0 + 6.5 * np.cos(t) - letter * np.sin(t) * 3
            py = y - letter * 9 * (np.sin(t) + 0.35) - t * 0.03
            pts = list(zip(px, py))
            for i in range(len(pts) - 1):
                wide = 1 + 1.6 * max(0, np.cos(t[i] + 0.7))
                d.line([pts[i], pts[i + 1]], fill=int(120 + 60 * (wide - 1)), width=int(round(wide)))
            x = px[-1] + rng.uniform(16, 30)
        y += rng.uniform(43, 47)
    return np.asarray(im.filter(ImageFilter.GaussianBlur(0.7)), float) / 255 * 0.62


def torn(name, w, h, style, seed, torn_edges="tlbr", rough=1.0):
    """A strip of paper. Edges listed in `torn_edges` are ripped, the others are cut."""
    w, h = w * 2, h * 2
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    m = 13.0
    wob = fbm(h, w, 90, 3, seed) * 9 * rough + fbm(h, w, 14, 3, seed + 20) * 4.5 * rough
    d_out = np.full((h, w), 1e9)
    d_in = np.full((h, w), 1e9)
    for e, dist in {"l": xx, "r": w - 1 - xx, "t": yy, "b": h - 1 - yy}.items():
        if e in torn_edges:
            lip = 5 + 6 * (noise(h, w, 60, seed + ord(e)) + 0.5) + 2.5 * noise(h, w, 7, seed + ord(e) + 1)
            d_out = np.minimum(d_out, dist - m + wob)
            d_in = np.minimum(d_in, dist - m + wob - np.clip(lip, 1, 16) * rough)
        else:
            cut = dist - 5 + noise(h, w, 400, seed + ord(e)) * 1.2
            d_out = np.minimum(d_out, cut)
            d_in = np.minimum(d_in, cut + 3)
    fibre = grain(h, w, seed + 40, 0.8)
    alpha = smooth(d_out + fibre * 0.9, -0.8, 1.6)
    printed = smooth(d_in + fibre * 0.8, -0.7, 1.4)[..., None]
    core = flat(h, w, WHITE if style != "kraft" else (226, 204, 170))
    core += (fibre * 4 + light(nd.gaussian_filter(d_out, 1.2)) * 7 - 4)[..., None]
    img = core * (1 - printed) + paper_surface(h, w, style, seed) * printed
    save(img, alpha, TEX / f"{name}.webp", 78)


def page():
    """Seamless tile of notebook grid paper."""
    n = 640
    img = flat(n, n, (240, 233, 217))
    img += (fbm(n, n, 90, 3, 11, True) * 3.2 + grain(n, n, 12) * 1.8)[..., None]
    yy, xx = np.mgrid[0:n, 0:n].astype(float)
    step = 40
    d = np.minimum(np.abs(xx % step - step / 2), np.abs(yy % step - step / 2))
    ink = (1 - smooth(d, 0.4, 1.5)) * (0.24 + 0.09 * noise(n, n, 30, 13, True))
    img = img * (1 - ink[..., None]) + np.array((128, 148, 156)) * ink[..., None]
    save(img, None, TEX / "page.webp", 72)


def leather():
    n = 400
    cells = fbm(n, n, 9, 2, 21, True)
    img = flat(n, n, (30, 29, 31)) + (light(cells) * 26 + grain(n, n, 22) * 1.5)[..., None]
    save(img, None, TEX / "leather.webp", 70)


def linen():
    """Rumpled white cloth under the notebook."""
    h, w = 1250, 2000
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    height = np.zeros((h, w))
    for i, (cell, size, soft) in enumerate(((520, 46, 5), (260, 22, 3), (120, 7, 2))):
        wy, wx = noise(h, w, cell * 1.3, 31 + i) * cell * 0.55, noise(h, w, cell * 1.3, 41 + i) * cell * 0.55
        n = noise(h + 900, w + 900, cell, 51 + i)
        f = nd.map_coordinates(n, [yy + wy + 450, xx + wx + 450], order=1, mode="reflect")
        height += nd.gaussian_filter((1 - np.clip(np.abs(f), 0, 1)) ** 3, soft) * size
    lit = 20 * np.tanh(light(height) * 34 / 20)
    occl = (height - nd.gaussian_filter(height, 50)) * 0.35
    weave = np.sin(xx * 1.9 + noise(h, w, 160, 35) * 5) * np.sin(yy * 1.9 + noise(h, w, 160, 36) * 5) * 3.4
    img = flat(h, w, (212, 207, 198)) + (lit + occl + weave + grain(h, w, 37) * 2)[..., None]
    img *= np.array((1.0, 0.995, 0.985))
    save(img, None, TEX / "linen.webp", 58)


# ---------- the torn window on the cover ----------

def window():
    w, h = 1200, 1520
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    quad = [(64, 236), (1128, 92), (1150, 1172), (46, 1312)]
    d = np.full((h, w), 1e9)
    side = np.zeros((h, w), int)
    for i in range(4):
        (x0, y0), (x1, y1) = quad[i], quad[(i + 1) % 4]
        ln = np.hypot(x1 - x0, y1 - y0)
        s = ((x1 - x0) * (yy - y0) - (y1 - y0) * (xx - x0)) / ln
        side = np.where(s < d, i, side)
        d = np.minimum(d, s)
    d += fbm(h, w, 230, 3, 51) * 46 + fbm(h, w, 26, 3, 52) * 9
    fibre = grain(h, w, 53, 0.8)
    out = -d  # distance into the page, positive outside the hole
    # white torn layer, wide on some sides and thin on others
    lip = np.clip(17 + 26 * noise(h, w, 190, 54) + 7 * noise(h, w, 24, 55), 3, 60)
    edge = smooth(out + fibre * 1.3, -1.2, 1.4)
    core = edge * (1 - smooth(out - lip + fibre * 1.2, -1.4, 1.6))
    rgb = np.zeros((h, w, 3))
    a = np.zeros((h, w))
    # shadow the page casts on the picture underneath
    inner = (1 - edge) * np.exp(-np.clip(d + light(nd.gaussian_filter(d, 9)) * 26, 0, None) / 30) * 0.62
    a = np.maximum(a, inner)
    # lifted paper throws a soft shadow back on the page
    lift = smooth(out, lip - 1, lip + 2) * np.exp(-np.clip(out - lip, 0, None) / 13) * 0.26
    lift *= smooth(noise(h, w, 190, 54), -0.4, 0.8)
    a = np.maximum(a, lift)
    rgb += np.array((26, 24, 26))
    relief = light(nd.gaussian_filter(out, 1.5)) * 5 + fibre * 4 + fbm(h, w, 40, 3, 56) * 6
    curl = -26 * smooth(lip - out, 0, 26) * (lip > 26) + 8
    white = np.array((250, 246, 238)) + (relief + curl)[..., None]
    rgb = rgb * (1 - core[..., None]) + white * core[..., None]
    a = np.maximum(a, core)
    save(rgb, a, TEX / "window.webp", 82)
    save(np.zeros((h, w, 3)), smooth(d, -8, -5), TEX / "window-mask.webp", 60)


# ---------- photos ----------

def sea_image(w, h, seed, horizon=0.47, moon=(0.62, 0.22), boat=True):
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    y, x = yy / h, xx / h
    aspect = w / h
    mx, my = moon[0] * aspect, moon[1]
    r = np.hypot(x - mx, (y - my) * 1.15)
    # sky
    clouds = nd.map_coordinates(fbm(h, w, 300, 5, seed), [np.clip(yy * 1.7, 0, h - 1), xx], order=1)
    v = 0.17 + 0.2 * smooth(y, 0, horizon) + 0.36 * np.exp(-r / 0.16) + 0.1 * np.exp(-r / 0.5)
    v += clouds * (0.075 + 0.17 * np.exp(-r / 0.3))
    v = np.maximum(v, (1 - smooth(r, 0.026, 0.031)) * (0.93 - 0.25 * smooth(clouds, -0.1, 0.7)))
    # water in rough perspective
    depth = np.clip(y - horizon, 1e-4, None)
    vv = 0.11 / (depth + 0.035)
    uu = (x - aspect / 2) * vv * 9
    field = fbm(1400, 1400, 44, 4, seed + 7)

    def look(sx, sy, ox):
        return nd.map_coordinates(field, [(vv * sy + ox) % 1399, (uu * sx + ox * 1.7) % 1399], order=1)

    wave = look(38, 330, 90) * 0.55 + look(90, 760, 500) * 0.35 + look(170, 1400, 900) * 0.45
    fade = smooth(depth, 0.0, 0.10)
    glow = np.exp(-((x - mx) / (0.045 + depth * 0.5)) ** 2)
    water = 0.15 + 0.10 * np.exp(-depth / 0.07) - 0.05 * smooth(depth, 0.1, 0.5)
    water = water + wave * (0.035 + 0.085 * fade)
    water += glow * (0.07 + 0.85 * smooth(wave, 0.10, 0.62)) * np.exp(-depth / 0.45)
    img = np.where(y < horizon + noise(h, w, 200, seed + 9) * 0.0008, v, water)
    img = nd.gaussian_filter(img, 0.8)
    if boat:
        im = Image.new("L", (w * 2, h * 2), 0)
        dr = ImageDraw.Draw(im)
        bx, by, s = w * 2 * 0.36, h * 2 * (horizon + 0.012), h * 2 * 0.001

        def P(pts):
            return [(bx + px * s, by + py * s) for px, py in pts]

        dr.polygon(P([(-46, -10), (50, -14), (36, 6), (-34, 6)]), fill=255)
        dr.line(P([(4, -10), (2, -128)]), fill=255, width=max(2, int(3 * s)))
        dr.polygon(P([(8, -20), (4, -124), (26, -74), (44, -22)]), fill=215)
        dr.polygon(P([(-2, -20), (0, -112), (-20, -58), (-40, -17)]), fill=190)
        mask = np.asarray(im.resize((w, h), Image.LANCZOS).filter(ImageFilter.GaussianBlur(0.9)), float) / 255
        img = img * (1 - mask) + 0.055 * mask
        refl = nd.gaussian_filter(np.roll(mask[::-1], int(2 * (horizon + 0.017) * h) - h, axis=0), (5, 2.5))
        refl *= (y > horizon + 0.012) * (0.55 + 0.35 * wave)
        img = img * (1 - 0.6 * np.clip(refl, 0, 1))
    return img


def film(img, seed, tint=((20, 25, 31), (118, 134, 140), (238, 230, 212))):
    h, w = img.shape
    yy, xx = np.mgrid[0:h, 0:w]
    vig = 1 - 0.42 * (((xx / w - 0.5) * 1.3) ** 2 + ((yy / h - 0.5) * 1.3) ** 2) * 1.6
    v = np.clip(img * vig, 0, 1) + grain(h, w, seed, 0.8) * 0.021
    v = np.clip(v, 0, 1)
    return np.dstack([np.interp(v, [0.0, 0.42, 1.0], [c[i] for c in tint]) for i in range(3)])


def sea():
    save(film(sea_image(1200, 1300, 61), 62), None, PHOTO / "sea.webp", 74)


def moon_image(n, seed):
    yy, xx = np.mgrid[0:n, 0:n] / n
    r = np.hypot(xx - 0.5, yy - 0.5) / 0.33
    z = np.sqrt(np.clip(1 - r**2, 0, 1))
    surf = fbm(n, n, n / 5, 5, seed) * 0.5 + 0.55
    rng = np.random.default_rng(seed)
    bump = fbm(n, n, n / 9, 4, seed + 1) * 2
    for _ in range(80):
        cx, cy, cr = rng.uniform(0.18, 0.82), rng.uniform(0.18, 0.82), 0.008 + 0.035 * rng.random() ** 3
        q = np.hypot(xx - cx, yy - cy) / cr
        bump += np.where(q < 1.3, (q**2 - 1) * 1.2 * (q < 1) + np.exp(-((q - 1) / 0.2) ** 2), 0) * cr * 60
    lit = np.clip((xx - 0.5) / 0.33 * 0.62 + z * 0.72, 0, 1) + light(bump, 0.9, -0.3) * 0.5
    disc = np.clip(surf * lit, 0, 1) * (1 - smooth(r, 0.985, 1.01))
    return 0.07 + disc * 0.95


def filmstrip():
    fw, fh, m, gap = 300, 220, 46, 22
    n = 3
    w, h = fw + 2 * m, n * (fh + gap) + gap
    img = flat(h, w, (24, 22, 23)) + (grain(h, w, 71) * 2)[..., None]
    alpha = np.ones((h, w))
    s = sea_image(fw, fh, 72, 0.6, (0.3, 0.25), False)
    moon = moon_image(300, 75)[40:260]
    st = 0.12 + 0.1 * (fbm(fh, fw, 90, 4, 76) + 0.4)
    rng = np.random.default_rng(77)
    for _ in range(170):
        st[rng.integers(1, fh - 1), rng.integers(1, fw - 1)] += rng.random() ** 3 * 3.4
    st = nd.gaussian_filter(st, 0.75) + nd.gaussian_filter(np.clip(st - 0.5, 0, None), 3)
    for i, f in enumerate([moon, st, s]):
        y = gap + i * (fh + gap)
        corner = Image.new("L", (fw, fh), 0)
        ImageDraw.Draw(corner).rounded_rectangle((0, 0, fw - 1, fh - 1), 9, fill=255)
        c = (np.asarray(corner, float) / 255)[..., None]
        img[y:y + fh, m:m + fw] = img[y:y + fh, m:m + fw] * (1 - c) + film(f, 80 + i) * c
    holes = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(holes)
    for y in range(8, h, 36):
        for x in (12, w - 12 - 20):
            d.rounded_rectangle((x, y, x + 20, y + 15), 4, fill=255)
    alpha -= np.asarray(holes, float) / 255
    sheen = np.linspace(-1, 1, w)[None, :] ** 2 * 9
    save(img + sheen[..., None], alpha, PHOTO / "filmstrip.webp", 78)


# ---------- stickers and hardware ----------

def seal():
    n = 420
    yy, xx = np.mgrid[0:n, 0:n].astype(float) - n / 2
    th = np.arctan2(yy, xx)
    wob = 9 * np.sin(3 * th + 1) + 7 * np.sin(5 * th + 2.2) + 4 * np.sin(8 * th)
    r = np.hypot(xx, yy) + noise(n, n, 110, 111) * 6
    edge = 184 + wob
    height = 26 * np.sqrt(np.clip(1 - (np.clip(r - 142, 0, None) / (edge - 142)) ** 2, 0, 1))
    height -= 13 * (1 - smooth(r, 128, 141))
    height += 4 * np.exp(-((r - 116) / 3.2) ** 2)
    glyph = Image.new("L", (n, n), 0)
    d = ImageDraw.Draw(glyph)
    font = ImageFont.truetype(str(FONT), 158)
    d.text((n / 2 - 34, n / 2 - 8), "A", font=font, fill=255, anchor="mm")
    d.text((n / 2 + 42, n / 2 + 8), "T", font=font, fill=255, anchor="mm")
    height += nd.gaussian_filter(np.asarray(glyph, float) / 255, 2.2) * 10
    height += noise(n, n, 50, 112) * 1.6
    height = nd.gaussian_filter(height, 1.5)
    gy, gx = np.gradient(height)
    nz = 1 / np.sqrt(gx**2 + gy**2 + 1)
    nx, ny = -gx * nz, -gy * nz
    diff = np.clip(-0.5 * nx - 0.62 * ny + 0.62 * nz, 0, 1)
    spec = np.clip(-0.33 * nx - 0.42 * ny + 0.845 * nz, 0, 1) ** 38
    img = np.array((150, 27, 32)) * (0.28 + 0.95 * diff[..., None]) + 120 * spec[..., None] * np.array((1, 0.78, 0.72))
    img += (grain(n, n, 113) * 1.6)[..., None]
    save(img, smooth(edge - r, -1, 1), TEX / "seal.webp", 84)


def tape(name, rgb, seed, w=300, h=78, opacity=0.8, stripe=None):
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    zig = np.abs((yy + seed * 3) % 11 - 5.5) * 1.05
    left, right = xx - 4 - zig, w - 5 - xx - zig * 0.9
    side = np.minimum(yy, h - 1 - yy) - 2 + noise(h, w, 80, seed) * 0.8
    a = smooth(np.minimum(np.minimum(left, right), side), -0.6, 0.8)
    wr = crumple(h, w, seed + 1, 0.8, 60)
    fibre = nd.gaussian_filter1d(grain(h, w, seed + 2), 12, axis=1) * 9
    img = flat(h, w, rgb) + (wr + fibre)[..., None]
    if stripe:
        k = (((xx + yy) % 26) < 9).astype(float)[..., None] * 0.75
        img = img * (1 - k) + np.array(stripe) * k
    a = a * (opacity + noise(h, w, 45, seed + 3) * 0.05 + 0.1 * (side < 5))
    save(img, a, TEX / f"{name}.webp", 80)


def ribbon():
    """Seamless strip of ribbed cloth."""
    w, h = 480, 120
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    ribs = np.sin(xx * 2 * np.pi / 6) * 7
    fold = nd.gaussian_filter1d(noise(h, w, 60, 121, True), 14, axis=0, mode="nearest") * 9
    edge = np.minimum(yy, h - 1 - yy)
    selvage = np.where(edge < 7, -16 + 9 * np.sin(yy * 2.2), 0)
    img = np.array(RED) + (ribs + fold + selvage + grain(h, w, 122) * 3.4)[..., None] * np.array((1.1, 0.6, 0.6))
    save(img, None, TEX / "ribbon.webp", 76)


def star():
    n = 200
    yy, xx = np.mgrid[0:n, 0:n].astype(float) - n / 2
    yy -= 5
    th = (np.arctan2(xx, -yy)) % (2 * np.pi)
    k = th % (2 * np.pi / 5)
    f = np.abs(k - np.pi / 5)  # 0 at notches, pi/5 at points
    r = np.hypot(xx, yy)
    R, rr = 90, 40
    # straight edge between notch (angle 0) and point (angle pi/5)
    ax, ay = rr, 0.0
    bx, by = R * np.cos(np.pi / 5), R * np.sin(np.pi / 5)
    px, py = r * np.cos(f), r * np.sin(f)
    d = ((bx - ax) * (py - ay) - (by - ay) * (px - ax)) / np.hypot(bx - ax, by - ay)
    facet = np.floor(th / (np.pi / 5)).astype(int) % 10
    tone = np.array([0.95, 0.35, 0.72, 0.18, 0.5, 0.42, 0.3, 0.85, 0.22, 1.0])[facet]
    tone = nd.gaussian_filter(tone, 0.9) + noise(n, n, 34, 131) * 0.14 + grain(n, n, 132) * 0.03
    img = np.dstack([np.interp(tone, [0, 0.5, 1], c) for c in ((150, 206, 250), (104, 160, 222), (36, 82, 158))])
    save(img, smooth(d, -0.8, 0.9), TEX / "star.webp", 84)


def curve(pts, steps=24):
    """Closed Catmull-Rom curve through the points."""
    p, out = np.array(pts, float), []
    for i in range(len(p)):
        a, b, c, d = p[i - 1], p[i], p[(i + 1) % len(p)], p[(i + 2) % len(p)]
        for t in np.linspace(0, 1, steps, endpoint=False):
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t**2 + (3 * b - a - 3 * c + d) * t**3))
    return [tuple(q) for q in out]


def moth():
    """A paper cutout of a made-up moth, with the white edge scissors leave behind."""
    w, h = 640, 480
    c = w // 2
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    x = np.abs(xx - c)
    warp = fbm(h, w, 60, 4, 141)
    warp = (warp + warp[:, ::-1]) / 2
    rgb, cover = flat(h, w, (250, 247, 240)), np.zeros((h, w))

    def wing(pts, root, length, colours, spot):
        nonlocal rgb, cover
        im = Image.new("L", (w * 2, h * 2), 0)
        ImageDraw.Draw(im).polygon([((c + a) * 2, b * 2) for a, b in curve(pts)], fill=255)
        m = np.asarray(im.resize((w, h), Image.LANCZOS), float) / 255
        m = np.maximum(m, m[:, ::-1])
        dx, dy = x - root[0], yy - root[1]
        u = np.hypot(dx, dy) / length + warp * 0.045
        ang = np.arctan2(dy, dx)
        v = np.interp(u, *zip(*colours))
        veins = np.abs(np.sin(ang * 13)) ** 24 * smooth(u, 0.12, 0.4) * 0.16
        v = v - veins + warp * 0.10 + nd.gaussian_filter(grain(h, w, 142), 0.6) * 0.05
        inside = nd.distance_transform_edt(m > 0.5)
        v = v * (0.72 + 0.28 * smooth(inside, 0, 11))
        col = np.dstack([np.interp(v, [0, 0.35, 0.7, 1], ch) for ch in
                         ((40, 98, 176, 240), (36, 88, 166, 231), (38, 84, 152, 212))])
        q = np.hypot(x - spot[0], yy - spot[1]) / spot[2] + warp * 0.10
        for lim, rgbs in ((1.0, (46, 40, 42)), (0.76, (214, 196, 164)), (0.56, RED), (0.27, (28, 26, 30))):
            k = (1 - smooth(q, lim - 0.05, lim + 0.05))[..., None]
            col = col * (1 - k) + np.array(rgbs) * k
        shade = nd.gaussian_filter(m, 7) * (1 - m) * 0.55
        rgb = rgb * (1 - shade[..., None] * cover[..., None])
        rgb = rgb * (1 - m[..., None]) + col * m[..., None]
        cover = np.maximum(cover, m)

    wing([(8, 214), (70, 206), (168, 236), (206, 300), (186, 372), (128, 402), (66, 366), (22, 290)], (8, 214), 215,
         [(0, 0.35), (0.35, 0.62), (0.5, 0.3), (0.6, 0.78), (0.78, 0.7), (0.86, 0.3), (1, 0.6)], (112, 318, 25))
    wing([(6, 168), (60, 118), (160, 70), (262, 52), (290, 74), (272, 142), (232, 208), (150, 246), (60, 240), (8, 222)],
         (6, 190), 300, [(0, 0.3), (0.2, 0.5), (0.3, 0.2), (0.36, 0.72), (0.62, 0.6), (0.72, 0.9), (0.77, 0.25), (0.9, 0.55), (1, 0.35)],
         (168, 142, 21))
    # body, with fuzz
    fuzz = nd.gaussian_filter1d(grain(h, w, 143), 3, axis=0)
    for cy, ry, rx, tone in ((276, 88, 17, 118), (188, 42, 24, 92), (142, 17, 14, 70)):
        q = np.hypot(x / rx, (yy - cy) / ry) + fuzz * 0.05
        m = (1 - smooth(q, 0.9, 1.04))[..., None]
        bands = 16 * np.sin(yy / 5.2) * (cy == 276)
        t = tone * (1.18 - 0.55 * q**2) + bands + fuzz * 10
        rgb = rgb * (1 - m) + np.dstack([t * 1.08, t * 0.97, t * 0.88]) * m
        cover = np.maximum(cover, m[..., 0])
    im = Image.new("L", (w, h), 0)
    dr = ImageDraw.Draw(im)
    for s in (-1, 1):
        pts = [(c + s * (5 + 62 * t**1.3), 134 - 78 * t**0.75) for t in np.linspace(0, 1, 30)]
        dr.line(pts, fill=255, width=4)
        for i in range(4, 28):
            px, py = pts[i]
            dr.line([(px, py), (px + s * 8, py + 5)], fill=170, width=1)
    ant = np.asarray(im, float) / 255
    rgb = rgb * (1 - ant[..., None]) + np.array((46, 38, 36)) * ant[..., None]
    cover = np.maximum(cover, (ant > 0.3).astype(float))
    dist = nd.distance_transform_edt(cover < 0.5)
    outline = nd.gaussian_filter((dist < 13 + noise(h, w, 90, 144) * 3).astype(float), 3)
    save(rgb, smooth(outline, 0.42, 0.58), TEX / "moth.webp", 84)


def postage():
    w, h = 260, 320
    im = Image.new("L", (w * 2, h * 2), 0)
    d = ImageDraw.Draw(im)
    d.rectangle((16, 16, w * 2 - 17, h * 2 - 17), fill=255)
    for n, length, horiz in ((10, w * 2 - 32, True), (12, h * 2 - 32, False)):
        for i in range(n + 1):
            p = 16 + i * length / n
            for q in (16, (h * 2 if horiz else w * 2) - 17):
                cx, cy = (p, q) if horiz else (q, p)
                d.ellipse((cx - 13, cy - 13, cx + 13, cy + 13), fill=0)
    a = np.asarray(im.resize((w, h), Image.LANCZOS), float) / 255
    img = flat(h, w, (246, 240, 226)) + (grain(h, w, 151) * 2.2 + fbm(h, w, 90, 3, 152) * 4)[..., None]
    save(img, a, TEX / "postage.webp", 80)


def tag():
    """Manila luggage tag, blank."""
    w, h = 540, 190
    im = Image.new("L", (w * 2, h * 2), 0)
    d = ImageDraw.Draw(im)
    W, H = w * 2, h * 2
    d.polygon([(110, 8), (W - 10, 8), (W - 10, H - 10), (110, H - 10), (10, H - 100), (10, 100)], fill=255)
    a = np.asarray(im.filter(ImageFilter.GaussianBlur(5)).point(lambda v: 255 if v > 127 else 0).resize((w, h), Image.LANCZOS), float) / 255
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    r = np.hypot(xx - 44, yy - h / 2)
    img = paper_surface(h, w, "kraft", 161) + 22
    ring = (1 - smooth(r, 21, 23))[..., None]
    img = img * (1 - ring) + (np.array((139, 44, 40)) + (light(-np.abs(r - 15)) * 16)[..., None]) * ring
    edge = nd.distance_transform_edt(a > 0.5)
    img -= (14 * np.exp(-edge / 3))[..., None]
    save(img, a * smooth(r, 8.5, 10), TEX / "tag.webp", 80)


def ticket(name, rgb, seed):
    w, h = 560, 250
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    img = flat(h, w, rgb) + (grain(h, w, seed) * 2.6 + fbm(h, w, 140, 4, seed + 1) * 7 + crumple(h, w, seed + 2, 0.7))[..., None]
    a = np.ones((h, w))
    for cx, cy, rad in ((0, h / 2, 24), (w - 1, h / 2, 24), (0, 0, 13), (w, 0, 13), (0, h, 13), (w, h, 13)):
        a *= smooth(np.hypot(xx - cx, yy - cy), rad - 0.7, rad + 0.7)
    hole = np.hypot(xx - 128, (yy % 16) - 8)
    a *= smooth(hole, 2.6, 4)
    a *= smooth(np.minimum(np.minimum(xx, w - 1 - xx), np.minimum(yy, h - 1 - yy)), 0, 1.5)
    save(img, a, TEX / f"{name}.webp", 80)


class Collage:
    """Pieces of paper cut out and glued on top of each other."""

    def __init__(self, w, h, seed):
        self.w, self.h, self.seed = w, h, seed
        self.rgb, self.alpha = np.zeros((h, w, 3)), np.zeros((h, w))

    def mask(self, draw):
        im = Image.new("L", (self.w * 2, self.h * 2), 0)
        draw(ImageDraw.Draw(im))
        m = np.asarray(im.resize((self.w, self.h), Image.LANCZOS), float) / 255
        d = nd.distance_transform_edt(m > 0.5) - nd.distance_transform_edt(m <= 0.5)
        self.seed += 7
        return d + noise(self.h, self.w, 60, self.seed) * 1.8

    def glue(self, d, surface, shadow=7, on=None):
        """Adds paper where d > 0. With `on`, only over that shape, like a strip wrapped around it."""
        a = smooth(d, -0.8, 0.8)
        if on is not None:
            a = a * smooth(on, -0.8, 0.8)
        if shadow:
            s = nd.shift(nd.gaussian_filter(a, shadow), (shadow * 0.9, shadow * 0.4), order=1) * 0.5
            self.rgb = self.rgb * (1 - s[..., None] * self.alpha[..., None])
        edge = np.exp(-np.clip(d, 0, None) / 1.6) * 16
        light_ = light(nd.gaussian_filter(np.clip(d, 0, 9), 2)) * 9
        face = surface + (edge + light_)[..., None]
        self.rgb = self.rgb * (1 - a[..., None]) + face * a[..., None]
        self.alpha = np.maximum(self.alpha, a)

    def paper(self, style, tint=None):
        s = paper_surface(self.h, self.w, style, self.seed + 900)
        return s if tint is None else s - s.mean((0, 1)) + np.array(tint, float)

    def brad(self, x, y, r=15):
        """A brass paper fastener."""
        yy, xx = np.mgrid[0:self.h, 0:self.w].astype(float)
        q = np.hypot(xx - x, yy - y) / r
        self.shade(np.hypot(xx - x - 3, yy - y - 5) / r)
        tone = np.clip(1 - 0.35 * q**2 - 0.38 * ((xx - x) * 0.6 + (yy - y) * 0.8) / r, 0, 1.4)[..., None]
        a = (1 - smooth(q, 0.93, 1.03))[..., None]
        self.rgb = self.rgb * (1 - a) + np.array((206, 162, 84)) * tone * a

    def shade(self, q):
        self.rgb *= 1 - (0.42 * (1 - smooth(q, 0.8, 1.35)))[..., None]

    def save(self, name):
        save(self.rgb, self.alpha, TEX / f"{name}.webp", 84)


def poly(*pts):
    return lambda d: d.polygon([(x * 2, y * 2) for x, y in pts], fill=255)


def bar(a, b, wa, wb):
    """A strip from a to b with round ends, wa wide at one end and wb at the other."""
    (x0, y0), (x1, y1) = a, b
    n = np.hypot(x1 - x0, y1 - y0)
    ux, uy = (y1 - y0) / n, -(x1 - x0) / n

    def draw(d):
        poly((x0 + ux * wa, y0 + uy * wa), (x1 + ux * wb, y1 + uy * wb),
             (x1 - ux * wb, y1 - uy * wb), (x0 - ux * wa, y0 - uy * wa))(d)
        for x, y, r in ((x0, y0, wa), (x1, y1, wb)):
            d.ellipse(((x - r) * 2, (y - r) * 2, (x + r) * 2, (y + r) * 2), fill=255)

    return draw


def along(a, b, t, half, wide):
    """A short band across the strip from a to b."""
    a, b = np.array(a, float), np.array(b, float)
    u = (b - a) / np.linalg.norm(b - a)
    v, c = np.array((-u[1], u[0])), a + (b - a) * t
    return poly(c - u * half - v * wide, c + u * half - v * wide, c + u * half + v * wide, c - u * half + v * wide)


# Percy as a jointed paper puppet. The board underneath uses the same coordinates.
SHOULDER, ELBOW, WRIST, HAND = (262, 600), (392, 214), (716, 268), (742, 424)


def puppet():
    c = Collage(1000, 860, 211)
    c.glue(c.mask(poly((150, 786), (178, 700), (346, 700), (374, 786))), c.paper("kraft"))
    c.glue(c.mask(bar((262, 706), SHOULDER, 74, 62)), c.paper("cream", (222, 212, 192)))
    # fingers and the cube they hold
    c.glue(c.mask(poly((700, 470), (724, 470), (718, 566), (692, 552))), c.paper("cream", (214, 204, 184)))
    c.glue(c.mask(poly((764, 470), (790, 470), (796, 552), (770, 566))), c.paper("cream", (214, 204, 184)))
    c.glue(c.mask(poly((708, 516), (782, 512), (784, 588), (710, 592))), c.paper("cream", RED))
    hand = c.mask(bar(WRIST, HAND, 38, 62))
    c.glue(hand, c.paper("sea"))
    fore = c.mask(bar(ELBOW, WRIST, 52, 42))
    c.glue(fore, c.paper("grid"))
    c.glue(c.mask(along(ELBOW, WRIST, 0.62, 13, 70)), c.paper("cream", RED), 0, fore)
    upper = c.mask(bar(SHOULDER, ELBOW, 58, 52))
    c.glue(upper, c.paper("cream"))
    c.glue(c.mask(along(SHOULDER, ELBOW, 0.44, 13, 70)), c.paper("cream", RED), 0, upper)
    c.glue(c.mask(along(SHOULDER, ELBOW, 0.55, 5, 70)), c.paper("black"), 0, upper)
    for x, y in (SHOULDER, ELBOW, WRIST):
        c.brad(x, y)
    # one eye, looking at the cube
    c.glue(c.mask(lambda d: d.ellipse((2 * 712, 2 * 398, 2 * 772, 2 * 458), fill=255)), c.paper("cream", (252, 250, 244)), 4)
    c.glue(c.mask(lambda d: d.ellipse((2 * 730, 2 * 424, 2 * 758, 2 * 452), fill=255)), c.paper("black"), 0)
    c.save("puppet")


def pencil(w, h, strokes, seed, width=5):
    """Hand-drawn lines. Each stroke is (points, dashed). Returns how much pencil is on each pixel."""
    im = Image.new("L", (w * 2, h * 2), 0)
    d = ImageDraw.Draw(im)
    wob_x, wob_y = noise(h, w, 70, seed) * 3, noise(h, w, 70, seed + 1) * 3
    for pts, dashed in strokes:
        pts = np.array(pts, float)
        seg = np.hypot(*np.diff(pts, axis=0).T)
        run = np.concatenate([[0], np.cumsum(seg)])
        t = np.arange(0, run[-1], 2.0)
        x, y = np.interp(t, run, pts[:, 0]), np.interp(t, run, pts[:, 1])
        for i in range(len(t) - 1):
            if dashed and t[i] % 30 > 18:
                continue
            j = min(max(int(y[i]), 0), h - 1), min(max(int(x[i]), 0), w - 1)
            ox, oy = wob_x[j], wob_y[j]
            d.line([((x[i] + ox) * 2, (y[i] + oy) * 2), ((x[i + 1] + ox) * 2, (y[i + 1] + oy) * 2)], fill=255, width=width)
    line = np.asarray(im.resize((w, h), Image.LANCZOS), float) / 255
    return line * np.clip(0.78 + grain(h, w, seed + 2, 0.7) * 0.3, 0, 1)


def arc(cx, cy, rx, ry, a0, a1):
    t = np.deg2rad(np.linspace(a0, a1, 60))
    return list(zip(cx + rx * np.cos(t), cy + ry * np.sin(t)))


def drawn_on(name, w, h, style, strokes, rgb, seed):
    """Torn paper with pencil lines on it."""
    torn(name, w // 2, h // 2, style, seed)
    im = np.asarray(Image.open(TEX / f"{name}.webp").convert("RGBA"), float)
    line = pencil(w, h, strokes, seed + 5)[..., None]
    save(im[..., :3] * (1 - line) + np.array(rgb, float) * line, im[..., 3] / 255, TEX / f"{name}.webp", 80)


def percy_board():
    box = [(838, 700), (924, 700), (924, 786), (838, 786), (838, 700)]
    drawn_on("percy-board", 1000, 860, "black", [
        ([(60, 788), (944, 788)], False),
        (box, True),
        (arc(812, 640, 70, 130, 215, 350), True),
        ([(868, 632), (882, 662), (898, 634)], False),
        (arc(*SHOULDER, 112, 112, 188, 262), False),
        (arc(*ELBOW, 98, 98, 186, 262), False),
        ([(70, 120), (70, 60)], False), ([(62, 72), (70, 58), (78, 72)], False),
        ([(70, 120), (130, 120)], False), ([(118, 112), (132, 120), (118, 128)], False),
    ], (226, 224, 216), 311)


# SmartCane: a white cane with a camera, and something in its way.
def cane():
    c = Collage(920, 700, 401)
    top, tip = (770, 70), (356, 640)
    shaft = c.mask(bar(top, tip, 13, 10))
    c.glue(shaft, c.paper("cream", (250, 248, 242)))
    c.glue(c.mask(along(top, tip, 0.80, 62, 40)), c.paper("cream", (166, 34, 36)), 0, shaft)
    c.glue(c.mask(bar(top, (706, 158), 19, 17)), c.paper("black"))
    c.glue(c.mask(bar(tip, (350, 648), 15, 15)), c.paper("cream", (222, 212, 192)))
    c.glue(c.mask(poly((560, 262), (634, 316), (590, 378), (516, 324))), c.paper("sea"))
    c.glue(c.mask(lambda d: d.ellipse((2 * 528, 2 * 288, 2 * 580, 2 * 340), fill=255)), c.paper("black"), 4)
    c.brad(554, 314, 10)
    c.save("cane")


def cone():
    c = Collage(260, 300, 451)
    c.glue(c.mask(poly((20, 252), (240, 246), (244, 280), (18, 284))), c.paper("cream", (150, 34, 32)))
    body = c.mask(poly((112, 20), (148, 20), (206, 254), (54, 254)))
    c.glue(body, c.paper("cream", (178, 50, 40)))
    c.glue(c.mask(poly((0, 96), (260, 92), (260, 134), (0, 138))), c.paper("cream"), 0, body)
    c.glue(c.mask(poly((0, 178), (260, 174), (260, 214), (0, 218))), c.paper("cream"), 0, body)
    c.save("cone")


def cane_sheet():
    b, k = (86, 330, 330, 640), 46  # detection box and the length of its corners
    x0, y0, x1, y1 = b
    corners = [([(x, y + sy * k), (x, y), (x + sx * k, y)], False)
               for x, y, sx, sy in ((x0, y0, 1, 1), (x1, y0, -1, 1), (x0, y1, 1, -1), (x1, y1, -1, -1))]
    drawn_on("cane-sheet", 920, 700, "grid", [
        *corners,
        ([(516, 300), (346, 322)], True), ([(530, 352), (346, 610)], True),
        *[(arc(770, 70, r, r, 20, 80), False) for r in (62, 92, 122)],
        ([(60, 662), (850, 656)], False),
    ], (52, 66, 74), 471)


def ink():
    """Mask that makes rubber-stamp ink patchy."""
    n = 360
    v = fbm(n, n, 26, 4, 171, True) * 0.8 + grain(n, n, 172, 1.0) * 0.22
    save(np.zeros((n, n, 3)), 0.30 + 0.70 * smooth(v, -0.62, -0.05), TEX / "ink.webp", 60)


JOBS = {
    "page": (page,), "leather": (leather,), "linen": (linen,), "window": (window,),
    "sea": (sea,), "filmstrip": (filmstrip,), "puppet": (puppet,), "percy-board": (percy_board,), "cane": (cane,), "cone": (cone,), "cane-sheet": (cane_sheet,),
    "seal": (seal,), "ribbon": (ribbon,), "star": (star,), "moth": (moth,), "postage": (postage,),
    "tag": (tag,), "ink": (ink,),
    "ticket-sea": (ticket, "ticket-sea", (172, 187, 190), 181),
    "ticket-cream": (ticket, "ticket-cream", (233, 220, 192), 191),
    "tape-cream": (tape, "tape-cream", (226, 212, 176), 3),
    "tape-sea": (tape, "tape-sea", (138, 158, 166), 5, 300, 78, 0.84),
    "tape-stripe": (tape, "tape-stripe", (240, 233, 218), 9, 300, 78, 0.9, RED),
    "torn-name": (torn, "torn-name", 470, 170, "cream", 201),
    "torn-black": (torn, "torn-black", 330, 130, "black", 211),
    "torn-grid": (torn, "torn-grid", 440, 170, "grid", 221),
    "torn-grid-tall": (torn, "torn-grid-tall", 460, 330, "grid", 231, "tb"),
    "torn-note": (torn, "torn-note", 210, 110, "cream", 241, "b"),
    "torn-script": (torn, "torn-script", 330, 420, "script", 251),
    "torn-sea": (torn, "torn-sea", 380, 260, "sea", 261, "trb"),
    "torn-label": (torn, "torn-label", 300, 84, "cream", 271, "lr", 0.8),
    "torn-black-label": (torn, "torn-black-label", 300, 84, "black", 281, "lr", 0.8),
    "card-cream": (torn, "card-cream", 400, 300, "cream", 291, "b"),
    "card-grid": (torn, "card-grid", 400, 300, "grid", 301, "rb"),
}


def run(name):
    fn, *args = JOBS[name]
    fn(*args)
    return name


if __name__ == "__main__":
    TEX.mkdir(parents=True, exist_ok=True)
    PHOTO.mkdir(parents=True, exist_ok=True)
    wanted = sys.argv[1:] or list(JOBS)
    with ProcessPoolExecutor(max_workers=4) as pool:
        for done in pool.map(run, wanted):
            print("made", done)
