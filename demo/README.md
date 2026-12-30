# The room at night (demo)

A first try at Adelynn's 3D site: you sit at a desk with Percy, a robot arm, on a snowy night. When the lamp dips,
Percy's reflection turns to look at you. Percy only notices a few seconds later.

`npm run dev`, then open http://localhost:5173/demo/. It needs a mouse and a window of at least 1000 px; everybody
else is sent to the scrapbook at `/`, which is also what "Recruiter mode" opens.

| File | What it does |
| --- | --- |
| `scene.js` | the shapes, surfaces and lamp, in real units |
| `bake.mjs`, `bake.js`, `bake.html` | photograph the still room into `plates/` (about 10 s): `node demo/bake.mjs 300` |
| `live.js` | shows those photographs, and draws Percy, the cube, the snow and Percy's reflection live |
| `behaviour.ts` | when the lamp dips and where Percy looks, without drawing. Tested in `tests/unit/behaviour.test.ts` |
| `main.js` | links, cards, switches, mouse |

Change anything in `scene.js` and the photographs have to be made again. Percy's arm and the cube are never in them.

The lamp never dips more than twice in a second, can be kept steady (remembered), and is steady with reduced motion.
In that case the view and Percy stay still too.

`?test=still` stops the clock, so that tests can move it with `room.frame(seconds)`.

Fonts: Atkinson Hyperlegible Next and Nanum Pen Script, both under the SIL Open Font License, see `fonts/`.
