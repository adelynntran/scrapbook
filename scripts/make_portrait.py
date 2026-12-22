"""Cuts Adelynn's drawn portrait out like a sticker. The drawing itself is not changed.

    uv run --with numpy --with scipy --with pillow python scripts/make_portrait.py portrait.png
"""

import sys

import numpy as np
from PIL import Image
from scipy import ndimage as nd

from make_textures import PHOTO, fbm, grain, noise, save, smooth

# The file has a white background, so the ink is whatever is dark.
im = Image.open(sys.argv[1]).convert("RGBA")
im = Image.alpha_composite(Image.new("RGBA", im.size, "white"), im).convert("L").point(lambda v: 255 - v)
im = im.crop(im.point(lambda v: 255 * (v > 100)).getbbox())
im.thumbnail((640, 700), Image.LANCZOS)
pad = 34
w, h = im.width + 2 * pad, im.height + 2 * pad
sheet = Image.new("L", (w, h))
sheet.paste(im, (pad, pad))
ink = np.asarray(sheet, float) / 255

# Everything the drawing encloses, with the gaps between strands closed, plus a margin.
solid = nd.binary_fill_holes(nd.binary_closing(ink > 0.4, iterations=26))
out = nd.distance_transform_edt(~solid)
edge = nd.gaussian_filter((out < 17 + noise(h, w, 120, 5) * 3).astype(float), 3)
paper = np.ones((h, w, 3)) * (250, 247, 240) + (grain(h, w, 6) * 2 + fbm(h, w, 120, 3, 7) * 3)[..., None]
rgb = paper * (1 - ink[..., None]) + np.array((22, 21, 23)) * ink[..., None]
save(rgb, smooth(edge, 0.42, 0.58), PHOTO / "portrait.webp", 86)
print(w, h)
