# Notes for working on the site

Adelynn Tran's personal website: an open notebook whose photos, stickers and cards can be moved around.
This is phase 1 of [the brief](BRIEF.md), following [the plan](PLAN.md).

## Run

    npm install
    npm run dev        # http://localhost:5173
    npm run build      # writes dist/
    npm run social     # photographs the cover again for link previews

## Test

    npx playwright install chromium webkit   # once
    npm test

Unit tests cover the grab functions and content. Browser tests run the real build in Chromium and WebKit, at desktop
and phone size, with mouse, touch, keyboard and reduced motion.

## The first room (prototype)

On a computer with a mouse and a window at least as wide as the two-page notebook, flip the switch called "the room" at
the top left. It opens a desk with a lamp, the journal, a mug and Percy, as decided in [docs/ROOM.md](ROOM.md).

- Click the lamp for the dark. The mouse is then a flashlight, and Percy only moves outside its light.
- Click the journal to open it. "back to the desk" is where the switch was.
- Drag the mug somewhere and wait. Take it back while Percy carries it.
- With a keyboard, Tab reaches the journal, the lamp and the mug.

None of this is downloaded until the switch is flipped.

| File in `src/room` | What it does |
|---|---|
| `arm.ts` | Percy's joints, and the inverse kinematics that move its hand to a point |
| `desk.ts` | Where things stand and where a mug can be put |
| `world.ts` | What Percy does and when. It draws nothing, and gets time, chance and the flashlight from outside |
| `Scene.tsx`, `Percy.tsx`, `paper.tsx` | The drawing |
| `Room.tsx` | The buttons, notes and announcements around it |

The inverse kinematics are ported from Adelynn's own [Percy](https://github.com/adelynntran/percy) project. The
models are all made in code. The room uses Three.js and React Three Fiber (both MIT).

## Change things

| To change | Edit |
|---|---|
| Facts, email, resume and profile links | `src/content/profile.ts` |
| Projects | `src/content/projects.ts` |
| Which pieces there are and where they sit | `src/content/scraps.ts` |
| Colours and fonts | `src/styles/tokens.css` |

The portrait is Adelynn's own drawing, cut out by `scripts/make_portrait.py`. The robot arm, the cane and the cone on the
projects spread are illustrations, not pictures of the real projects. `public/resume.pdf` must never be a version with a
phone number.

Before deploying, build with `SITE_URL=https://your-domain npm run build`, because link previews need a full address.

## How moving works

`src/interaction/grab.ts` holds plain `grab`, `move` and `release` functions. The mouse, touch and keyboard modules only
translate input into calls to them. Moves last until the page is reloaded.

On a phone, hold a piece for a moment to lift it. With a keyboard, Tab to a piece, then use Enter, the arrow keys and
Escape.

## Pictures and fonts

The drawings in `public/drawings/` are by Adelynn Tran. The characters are her own; do not reuse them.

Everything you see in the scrapbook is a photograph taken in a small studio of its own, `scripts/studio/`: each piece is
modelled as a height map (torn edges, folds, tape, wood) and lit by one window, so its shadow belongs to it. The results
are in `public/real/`, their sizes in `src/content/real.json`. To take them again, all or only some:

    node scripts/studio.mjs
    node scripts/studio.mjs torn-note moth

The studio starts from the flat textures in `public/textures/`, made by `scripts/make_textures.py`. Apart from the
portrait, no picture comes from anywhere else. After a change to the scrapbook, also run `node demo/pages.mjs`: the journal
in the [room](../demo/README.md) shows photographs of these pages.

    uv run --with numpy --with scipy --with pillow python scripts/make_textures.py

The handwriting is Adelynn's own, from one handwritten page. The clean letters are `scripts/handwriting/AdelynnPen.ttf` and
`AdelynnPencil.ttf` (`seg.py` and `build.py` beside them took the letters from that page, which is not in this project).
`scripts/make_handwriting.py` turns them into the fonts in `demo/fonts/`: rough ink with a bit of pencil grain, five drawings of each letter that take
turns, and some smeared ones. It is real text, not a picture.

    ... make_handwriting.py scripts/handwriting/AdelynnPen.ttf demo/fonts/felt-pen.woff2 "Felt Pen" pen=0 smear=0.5 size=1.03 grain=0.85
    ... make_handwriting.py scripts/handwriting/AdelynnPen.ttf demo/fonts/pen.woff2 "Pen" pen=-18 smear=0.15 size=1.12 grain=0.48
    ... make_handwriting.py scripts/handwriting/AdelynnPencil.ttf demo/fonts/pencil.woff2 "Pencil" pen=-2 smear=0.15 grain=0.7

The capital I has a dot on purpose: that is how Adelynn writes it. Pencil is for scribbles only, because its c looks like an l.
There is no licence for this handwriting: do not reuse these fonts. After a change to a font, also run `node demo/pages.mjs`,
`node demo/bake.mjs 300` and `npm run social`.

Her wooden name uses outlines from Londrina Solid (SIL Open Font License), the rubber stamps Special Elite (Apache 2.0), and the old computer DotGothic16 (SIL Open Font License).
The photos of Shopify, RBC, SmartCane and Hack Canada are Adelynn's own; `scripts/studio/photos/` holds them, cut out, without location data. Other people in them must not be recognisable: that is why the Hack Canada crew is only 150 pixels wide.
The licences are in `demo/fonts/` and `src/assets/fonts/licences/`. `scripts/monogram.ttf` is IM Fell Double Pica Italic in
another format.
