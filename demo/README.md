# The room at night (demo)

Adelynn's 3D site: you sit at a table in a room built like a stage set, with a painted moon and sea, her name in wooden
letters, and Percy, a robot arm with one eye, halfway through being repaired. The desk and the lamp are the ones she has at home (IKEA LINNMON / ADILS and
SKURUP; the desk is 140 x 60 x 74 cm), modelled here from their published measurements; no IKEA files are used.

| The lamp | Percy |
| --- | --- |
| is on | sleeps |
| flickers | the eye blinks open, and shuts just too late |
| is off | gets up and looks at you |

The box on the table is the lamp's switch: off, flicker, steady. Click it, turn the knob, or use the keyboard.

Percy hands whoever comes in a card with who Adelynn is, in its sleep if the lamp is on. Click it to read it, or wait and Percy
puts it on the desk. It does this once for every visit. The words are the ones in `index.html`, which show in the corner until
the room is there, and stay there with reduced motion or without 3D.

The old computer at the back of the desk is always on. Click it and you lean in until its screen fills the view. "about me" and
"projects" open as windows ("projects" holds a folder for each project, also the two that are only here), "resume" opens the PDF in
a new tab, and "drawings" walks you to the wall. START has the same four, and "shut down". Escape, or a click beside the screen,
leans you back.

What you see on the screen is drawn on one sheet and shown through round glass (`pc.js`). The real buttons and words lie over it,
unseen, so a keyboard and a screen reader can use them. Anything new in a window must therefore also be drawn in `mirror()` in
`pc.js`, or nobody sees it. The two windows that are open already are only a picture. No numbers about Percy there: a visitor could
take them for results.

The journal is picked up and opens in your hands, and "contact" is a letter that unfolds. Turn pages by dragging or
clicking their edge, with the arrow keys or with the buttons; loose pieces can be moved, links work. Escape, or a click
beside it, puts it back.

"Drawings", a click on the wall, the wheel or the up arrow walks you to Adelynn's own drawings, and from there round the
corner. There are three places to stand and no free walking. A second lamp comes on when you get close. Click a drawing to
take it off the wall, and again to tape it back up. Left and right arrows go through all 25.

The books are ones she has read. Their spines are plain and made up here, not the real covers.

Also: pick up and throw the cube, cone, mug, tape, pencil, screwdriver, spare finger, loose screws, top book and
letters. Percy puts them back: in its sleep when the
lamp is on, wide awake when it is off. Letters it throws back up to the shelf. You can take things out of its hand. Put
something on its head while it sleeps. Poke it three times. Chase the moth.

`npm run dev`, then open http://localhost:5173/demo/. It needs a mouse and a window of at least 1000 px; everybody
else is sent to the scrapbook at `/`, which is also what "recruiter mode" opens.

| File | What it does |
| --- | --- |
| `scene.js` | the shapes, surfaces and lights, in real units |
| `letters.json` | outlines of the letters of her name, from Londrina Solid |
| `bake.mjs`, `bake.js`, `bake.html` | photograph the still room from all three places into `plates/` (about a minute): `node demo/bake.mjs 300`, or one place: `node demo/bake.mjs 300 wall` |
| `panorama.js` | the three places, and how much is photographed from each |
| `walk.js` | your steps from one place to the next, and the second lamp. No drawing |
| `drawings.js` | the list of drawings: where each hangs, its paper and tape, and the words for screen readers |
| `wall.js` | taking a drawing off the wall and taping it back |
| `live.js` | shows those photographs, and draws Percy, the moth and the loose things live, with their shadows |
| `behaviour.ts` | when the lamp dips and what Percy does, without drawing. Tested in `tests/unit/behaviour.test.ts` |
| `book.js` | the journal and the letter: bending pages, loose pieces, the reading light |
| `pages.mjs` | photographs the pages and pieces of the real scrapbook into `pages/`: `node demo/pages.mjs` |
| `oldpc.js` | the old computer itself: monitor, case, keyboard and mouse |
| `pc.js` | what is on its screen, the round glass, and leaning in |
| `tidy.js` | how Percy reaches for a thing and brings it back |
| `toys.js` | picking up, throwing and putting back, with cannon-es (MIT) |
| `moth.js` | where the moth flies and rests |
| `main.js` | links, mouse, keyboard, the switch, and a plain card for when 3D does not work |

Change anything in `scene.js` and the photographs have to be made again. Things that move are never in them. Change the
scrapbook, its texts included, and `pages.mjs` has to run again, or the journal in the room still shows the old one.

The lamp never dips more than twice in a second, can be kept steady (remembered), and is steady with reduced motion.
In that case the view, Percy and the moth stay still too, things simply return to their places, and you are at the drawings at
once instead of walking. The second lamp dips once when it comes on.

`?test=still` stops the clock, so that tests can move it with `room.frame(seconds)`.

Fonts: see "Pictures and fonts" in the [main README](../README.md). The licences are in `fonts/`.
