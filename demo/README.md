# The room at night (demo)

Adelynn's 3D site: you sit at a table in a room built like a stage set, with a painted moon and sea, her name in wooden
letters, and Percy, a robot arm with one eye.

| The lamp | Percy |
| --- | --- |
| is on | sleeps |
| flickers | the eye blinks open, and shuts just too late |
| is off | gets up and looks at you |

Also: pick up and throw the cube, cone, mug, tape, pencil, marble and letters. Put something on Percy's head while it
sleeps. Poke it three times. Chase the moth. What falls on the floor is back after the next dark moment, and sometimes a
letter has turned.

`npm run dev`, then open http://localhost:5173/demo/. It needs a mouse and a window of at least 1000 px; everybody
else is sent to the scrapbook at `/`, which is also what "recruiter mode" opens.

| File | What it does |
| --- | --- |
| `scene.js` | the shapes, surfaces and lights, in real units |
| `letters.json` | outlines of the letters of her name, from Londrina Solid |
| `bake.mjs`, `bake.js`, `bake.html` | photograph the still room into `plates/` (about 10 s): `node demo/bake.mjs 300` |
| `live.js` | shows those photographs, and draws Percy, the moth and the loose things live, with their shadows |
| `behaviour.ts` | when the lamp dips and what Percy does, without drawing. Tested in `tests/unit/behaviour.test.ts` |
| `toys.js` | picking up, throwing and putting back, with cannon-es (MIT) |
| `moth.js` | where the moth flies and rests |
| `main.js` | links, cards, switches, mouse |

Change anything in `scene.js` and the photographs have to be made again. Things that move are never in them.

The lamp never dips more than twice in a second, can be kept steady (remembered), and is steady with reduced motion.
In that case the view, Percy and the moth stay still too.

`?test=still` stops the clock, so that tests can move it with `room.frame(seconds)`.

Fonts: Londrina Solid, Atkinson Hyperlegible Next and Nanum Pen Script, all under the SIL Open Font License, see `fonts/`.
