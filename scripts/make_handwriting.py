"""Turns a plain handwriting font into one that looks written: rough ink, five drawings of every letter that take turns, and
now and then a letter that a hand has smeared. It stays an ordinary font, so the text can be read, searched and selected.

    uv run --with numpy --with scipy --with scikit-image --with pillow --with fonttools --with brotli \
        python scripts/make_handwriting.py source.ttf out.woff2 "Family" [pen=0] [smear=1] [size=1] [grain=0]

pen: how much thicker (units of 1/1000 em). smear: how strong. size: scales the letters.
grain: pencil on rough paper, 0 is none and 1 is dry: crumbly edges, and thin patches where the hand pressed less.
"""
import string, sys
from multiprocessing import get_context
import numpy as np
from fontTools.colorLib.builder import buildCOLR, buildCPAL
from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as nd
from skimage import measure

src, out, family = sys.argv[1:4]
opt = {"pen": 0.0, "smear": 1.0, "size": 1.0, "grain": 0.0, **{k: float(v) for k, v in (a.split("=") for a in sys.argv[4:])}}
CHARS = string.ascii_letters + string.digits + "!\"#$%&'()*+,-./:;=?@[]_~\u2019\u2018\u201c\u201d\u2013\u2026\u00b7\u00e9"
EM, PX, PAD, VARIANTS = 1000, 500, 170, 5  # drawn at half size, that is fine enough for ink
rng = np.random.default_rng(7)

font = TTFont(src)
cmap, upm = font.getBestCmap(), font["head"].unitsPerEm
chars = [c for c in CHARS if ord(c) in cmap]
print("missing:", "".join(c for c in CHARS if ord(c) not in cmap))
face = ImageFont.truetype(src, PX)
k = EM / PX * opt["size"]
up, down = int(PX * 1.15), int(PX * 0.55)


def noise(shape, size):
    """Smooth noise around 0, with bumps of this size (or of this height and width) in pixels."""
    size = np.broadcast_to(size, 2).astype(float)
    step = np.maximum(1, size // 3)  # broad bumps do not need every pixel
    small = [int(np.ceil(a / b)) + 2 for a, b in zip(shape, step)]
    n = nd.gaussian_filter(rng.standard_normal(small), size / step, mode="wrap", truncate=3)
    for axis in (0, 1):
        if step[axis] > 1:
            at = np.arange(shape[axis]) / step[axis]
            i, f = at.astype(int), at % 1
            f = f[:, None] if axis == 0 else f[None, :]
            n = np.take(n, i, axis) * (1 - f) + np.take(n, i + 1, axis) * f
        else: n = np.take(n, np.arange(shape[axis]), axis)
    return n / (n.std() + 1e-9)


def draw(c):
    w = int(face.getlength(c)) + 2 * PAD
    im = Image.new("L", (w, up + down), 0)
    ImageDraw.Draw(im).text((PAD, up), c, font=face, fill=255, anchor="ls")
    return np.asarray(im, float) / 255


def ink(a, v, small, dotted):
    """One time writing this letter: a slightly different movement, pressure and edge."""
    h, w = a.shape
    y, x = np.mgrid[0:h, 0:w].astype(float)
    turn, grow, hop = (0, 1, 0) if v == 0 else (rng.normal(0, 0.022), rng.normal(1, 0.022), rng.normal(0, 5))
    cy, cx = up - PX * 0.2, w / 2
    dy, dx = (y - cy + hop) / grow, (x - cx) / grow
    sy, sx = cy + dy * np.cos(turn) - dx * np.sin(turn), cx + dx * np.cos(turn) + dy * np.sin(turn)
    a = nd.map_coordinates(a, [sy + noise(a.shape, 70) * 4.5, sx + noise(a.shape, 70) * 4.5], order=1)
    d = nd.distance_transform_edt(a > 0.5) - nd.distance_transform_edt(a <= 0.5)
    if dotted:  # lift the dot, or a thick pen joins it to its stem
        part, n = nd.label(a > 0.5)
        if n > 1:
            tops = [np.nonzero(part == q + 1)[0].min() for q in range(n)]
            dot = part == int(np.argmin(tops)) + 1
            rise = int(6 + opt["pen"] * 0.55)
            a = np.where(dot, 0, a) + np.roll(np.where(dot, a, 0), -rise, 0)
            d = nd.distance_transform_edt(a > 0.5) - nd.distance_transform_edt(a <= 0.5)
    d += opt["pen"] / 2 * (0.75 if dotted else 1) + noise(a.shape, 45) * 1.6 + noise(a.shape, 9) * 0.9 + noise(a.shape, 3.5) * 0.55
    dry = noise(a.shape, (2.2, 9)) + noise(a.shape, 30) * 0.8  # where the pen ran dry
    if small: return nd.gaussian_filter(d, 0.8) + 1.2  # a full stop must not dry up
    d = np.where((dry > 3.1) & (d < 9 + opt["pen"]), -1, d)
    if opt["grain"]:  # the paper's tooth shows first at the edges, and further in where the hand pressed less
        tooth = noise(a.shape, 5.5) * 0.8 + noise(a.shape, (4, 9)) * 0.6
        soft = np.clip(noise(a.shape, 60), -1, 2)
        half = max(6.0, np.percentile(d[d > 0], 90)) if (d > 0).any() else 6.0
        held = 2.9 - 1.5 * opt["grain"] + 1.5 * np.clip(d / half, 0, 1) - 0.55 * soft
        d = np.minimum(d, (held - tooth) * 5)
    return nd.gaussian_filter(d, 1.0)


def smears(d, strong):
    """The side of a hand drags wet ink to the right: five fainter and longer layers, in streaks."""
    h, w = d.shape
    rows = np.nonzero((d > 0).any(1))[0]
    if not len(rows): return []
    top, tall = rows[0], np.ptp(rows) + 1
    y = np.arange(h)[:, None]
    mid = top + tall * rng.uniform(0.35, 0.75)
    band = 1 - ((y - mid) / (tall * rng.uniform(0.3, 0.42))) ** 2
    layers = []
    for far in (0.2, 0.4, 0.6, 0.8, 1.0):
        reach = int(95 * strong * far)
        streak = noise(d.shape, (2.6, 60)) * 0.45 + noise(d.shape, (10, 90)) * 0.35
        pulled = nd.maximum_filter1d((d > 0).astype(np.uint8), reach + 1, axis=1, origin=(reach) // 2 * 1)
        # how far each row was pulled varies
        s = np.where(pulled, band * 1.1 + streak - far * 0.25, -1.0)
        layers.append(nd.gaussian_filter(s, (0.9, 2.5)))
    return layers


def outline(f, tolerance, smallest):
    pen, some = TTGlyphPen(None), False
    f = np.pad(f, 1, constant_values=-1.0)
    for c in measure.find_contours(f, 0.0):
        x, y = c[:, 1], c[:, 0]
        area = 0.5 * np.sum(x[:-1] * y[1:] - x[1:] * y[:-1])
        if abs(area) < smallest: continue
        p = measure.approximate_polygon(c, tolerance)[:-1]
        if len(p) < 3: continue
        q = [(round((b - 1 - PAD) * k), round((up - (a - 1)) * k)) for a, b in p]
        pen.moveTo(q[0]); [pen.lineTo(t) for t in q[1:]]; pen.closePath(); some = True
    return pen.glyph() if some else TTGlyphPen(None).glyph()


names = {c: f"u{ord(c):04X}" for c in chars}


def write(c):
    """All drawings of one letter, as (name, glyph, layers or None)."""
    global rng
    rng = np.random.default_rng(ord(c))
    a, found = draw(c), []
    for v in range(VARIANTS):
        n, d = names[c] + (f".{v}" if v else ""), ink(a, v, c in ".,:;'\"\u2019\u2018\u201c\u201d\u00b7\u2026-", c in "ij")
        g = outline(d, 0.75, 14)
        strong = {2: 1.0, 4: 0.45}.get(v, 0) * opt["smear"]
        layers = smears(d, strong) if strong and c not in "'\".,-\u2019\u2018\u201c\u201d_~" else []
        found.append((n, g, [outline(s, 1.3, 60) for s in layers]))
    return c, found


glyphs, widths, colour, order, hold = {}, {}, {}, [".notdef", "space"], []
glyphs[".notdef"] = glyphs["space"] = TTGlyphPen(None).glyph()
widths[".notdef"] = widths["space"] = round(face.getlength(" ") * k)
with get_context("fork").Pool(4) as pool:
    for c, found in pool.imap(write, chars):
        wide = round(face.getlength(c) * k)
        for n, g, layers in found:
            glyphs[n], widths[n] = g, wide
            order.append(n)
            if not layers: continue
            parts = {f"{n}.s{j}": s for j, s in enumerate(layers)} | {f"{n}.ink": g}
            glyphs.update(parts); widths.update(dict.fromkeys(parts, wide)); hold += parts
            colour[n] = [(m, 0xFFFF if m.endswith("ink") else 0) for m in parts]
order += hold

fb = FontBuilder(EM, isTTF=True)
fb.setupGlyphOrder(order)
fb.setupCharacterMap({32: "space", 160: "space", **{ord(c): n for c, n in names.items()}})
fb.setupGlyf(glyphs)
fb.setupHorizontalMetrics({n: (widths[n], getattr(glyphs[n], "xMin", 0) or 0) for n in order})
asc, desc = round(font["hhea"].ascent * EM / upm), round(font["hhea"].descent * EM / upm)
fb.setupHorizontalHeader(ascent=asc, descent=desc)
# whose letters these are, and their licence if they have one, comes from the source font
told = {key: font["name"].getDebugName(n) for key, n in (("copyright", 0), ("licenseDescription", 13), ("licenseInfoURL", 14))}
fb.setupNameTable({"familyName": family, "styleName": "Regular", **{key: v for key, v in told.items() if v}})
fb.setupOS2(sTypoAscender=asc, sTypoDescender=desc, usWinAscent=asc, usWinDescent=-desc)
fb.setupPost()
sets = [[names[c] + (f".{v}" if v else "") for c in chars] for v in range(VARIANTS)]
fea = "".join(f"@v{v} = [{' '.join(s)}];\n" for v, s in enumerate(sets)) + "feature calt {\n"
for v in range(VARIANTS - 1):
    fea += f"  sub @v{v} space @v0' by @v{v + 1};\n  sub @v{v} @v0' by @v{v + 1};\n"
addOpenTypeFeaturesFromString(fb.font, fea + "} calt;")
fb.font["COLR"] = buildCOLR(colour, version=0)
fb.font["CPAL"] = buildCPAL([[(0.13, 0.115, 0.15, 0.1)]])
fb.font.flavor = "woff2"
fb.font.save(out)
print(out, len(chars), "characters")
