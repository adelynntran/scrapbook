// The journal and the letter, held in your hands instead of opened as a page. The pictures on them are photographs of the
// real scrapbook (pages.mjs), so both always say the same. Loose pieces lie on the paper and can be moved here too.
import * as T from "three";
import { HELLO, K, LETTER, TABLE, vplN } from "./scene.js";

const V = (...a) => new T.Vector3(...a), rad = (x) => (x * Math.PI) / 180;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const files = import.meta.glob("./pages/*.webp", { eager: true, query: "?url", import: "default" });
const url = (name) => files[`./pages/${name}.webp`];
/** Points on a page: a spread is 1200 by 760. */
const WIDE = 600, TALL = 760, U = 2.6 / WIDE;
/** These stand off the paper, like the real ones do. In set units. */
const RAISED = { "percy-puppet": 0.1, cane: 0.09, cone: 0.07, moth: 0.05, portrait: 0.04, film: 0.04 };

export function createReader(room, pages, still) {
  const { cam, journal, renderer, scene } = room, B = journal.group, loader = new T.TextureLoader();
  // ---------- a reading light: what you hold is bright enough to read, whatever the lamp does
  const uRead = { value: 0 }, uTint = { value: new T.Color(1, 1, 1) };
  /** read: how much of the reading light there is on it, from 0 to 1. */
  function readable(m, read = uRead) {
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { vplN: { value: vplN }, read, readTint: uTint });
      s.fragmentShader = s.fragmentShader
        .replace("void main() {", `uniform float read; uniform vec3 readTint;
          vec3 byReadingLight(vec3 paint, vec3 n) { return paint * readTint * (.36 + .76 * max(dot(normalize(n), normalize(vec3(-.45, .55, .8))), 0.)); }
          void main() {`)
        // in your hands the lamp does not count, so it is not worked out either
        .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
          if (read >= 1.) { gl_FragColor = linearToOutputTexel(vec4(byReadingLight(diffuseColor.rgb, normal), diffuseColor.a)); return; }`)
        .replace("#include <tonemapping_fragment>", `#include <tonemapping_fragment>
          gl_FragColor.rgb = mix(gl_FragColor.rgb, byReadingLight(diffuseColor.rgb, normal), read);`);
    };
    m.customProgramCacheKey = () => "readable";
    m.needsUpdate = true;
    return m;
  }
  const seen = new Set();
  B.traverse((o) => { if (o.isMesh && !seen.has(o.material)) { seen.add(o.material); readable(o.material); } });
  const blank = new T.Color("#e9e0cd");
  const textures = {};
  const picture = (name) => (textures[name] ??= loader.loadAsync(url(name)).then((t) => { Object.assign(t, { colorSpace: T.SRGBColorSpace, anisotropy: 8 }); renderer.initTexture(t); return t; }));
  const paper = (name, side) => {
    // a hair behind where it is, so that what lies on a bent page never sinks into it
    const m = readable(new T.MeshPhysicalMaterial({ color: blank.clone(), roughness: 0.92, side, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 }));
    if (name) picture(name).then((t) => { m.map = t; m.color.set(1, 1, 1); m.needsUpdate = true; });
    return m;
  };

  // ---------- leaves. Each is a chain of short strips, so it bends and never stretches
  const N = 30, M = 8, H = journal.H - 0.05, W = journal.W - 0.04;
  const along = Array.from({ length: N + 1 }, (_, i) => W * (i / N) ** 1.5);
  const ids = pages.spreads.map((s) => s.id), last = ids.length;
  const strip = () => {
    const g = new T.BufferGeometry(), at = new Float32Array((N + 1) * (M + 1) * 3), uv = [], back = [], index = [];
    for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) {
      uv.push(along[i] / W, 1 - j / M); back.push(1 - along[i] / W, 1 - j / M);
      if (i < N && j < M) { const a = j * (N + 1) + i, b = a + N + 1; index.push(a, b, a + 1, a + 1, b, b + 1); }
    }
    g.setAttribute("position", new T.BufferAttribute(at, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setIndex(index);
    const g2 = new T.BufferGeometry(); g2.setAttribute("position", g.attributes.position); g2.setIndex(index); g2.setAttribute("uv", new T.Float32BufferAttribute(back, 2));
    return [g, g2];
  };
  /** Leaf n carries the right page of spread n - 1 on its front and the left page of spread n on its back. */
  const leaves = Array.from({ length: last + 1 }, (_, n) => {
    const [g, g2] = strip(), group = new T.Group();
    const front = new T.Mesh(g, paper(n ? `${ids[n - 1]}-right` : null, T.FrontSide)), back = new T.Mesh(g2, paper(n < last ? `${ids[n]}-left` : null, T.BackSide));
    for (const m of [front, back]) { m.frustumCulled = false; m.receiveShadow = true; group.add(m); }
    group.visible = false;
    B.add(group);
    return { group, g, g2, t: 0, goal: 0, wait: 0, curl: 0 };
  });
  const REST = (s) => 0.95 * Math.exp(-s / 0.17);
  function bend(leaf, topR, topL) {
    const { t, g, g2 } = leaf, at = g.attributes.position, lift = Math.sin(Math.PI * t);
    for (let j = 0; j <= M; j++) {
      const z = (j / M - 0.5) * H, tz = clamp(t + 0.05 * lift * (j / M - 0.5));
      let x = 0.012, y = topR + (topL - topR) * smooth(t) + 0.1 * lift - 0.128, // in the air it is clear of both piles
         before = 0;
      for (let i = 0; i <= N; i++) {
        const s = along[i], p = smooth(clamp(tz * 1.4 - 0.4 * (1 - s / W))), a = REST(s), d = s - before;
        // the corner you point at comes up towards you
        const corner = leaf.curl && leaf.curl * smooth((s / W - 0.62) / 0.38) * (0.35 + 0.65 * (j / M)), phi = a + (Math.PI - 2 * a) * p + (t < 0.5 ? corner : -corner);
        x += Math.cos(phi) * d; y += Math.sin(phi) * d; before = s;
        at.setXYZ(j * (N + 1) + i, x, y, z);
      }
    }
    at.needsUpdate = true;
    g.computeVertexNormals(); // both sides share the paper, so also which way it faces
    if (!g2.attributes.normal) g2.setAttribute("normal", g.attributes.normal);
  }
  for (const l of leaves) bend(l, 0.4, 0.2);
  /** A point on a leaf, up above the paper: s from the spine, z along it. Writes the place and which way is up. */
  const at4 = V(), up4 = V(), one = V();
  function on(leaf, s, z, up, back) {
    const i = Math.min(N - 1e-4, N * clamp(s / W) ** (2 / 3)), j = Math.min(M - 1e-4, clamp(z / H + 0.5) * M), i0 = Math.floor(i), j0 = Math.floor(j), a = i - i0, b = j - j0, { position: P, normal: Q } = leaf.g.attributes;
    at4.set(0, 0, 0); up4.set(0, 0, 0);
    for (const [q, w] of [[0, (1 - a) * (1 - b)], [1, a * (1 - b)], [N + 1, (1 - a) * b], [N + 2, a * b]]) { const k = j0 * (N + 1) + i0 + q; at4.addScaledVector(one.fromBufferAttribute(P, k), w); up4.addScaledVector(one.fromBufferAttribute(Q, k), w); }
    up4.normalize(); if (back) up4.negate();
    at4.z = z;
    return at4.addScaledVector(up4, up);
  }

  // ---------- loose pieces
  const pieces = pages.spreads.flatMap((s, n) => s.pieces.map((p) => {
    const g = new T.PlaneGeometry(p.w + 2 * pages.pad, p.h + 2 * pages.pad, Math.ceil(p.w / 18) + 1, Math.ceil(p.h / 90) + 1);
    const m = readable(new T.MeshPhysicalMaterial({ transparent: true, roughness: 0.85, depthWrite: false, opacity: 0, side: T.DoubleSide }));
    picture(p.id).then((t) => { m.map = t; m.opacity = 1; m.needsUpdate = true; });
    const mesh = new T.Mesh(g, m); mesh.castShadow = false;
    mesh.visible = mesh.frustumCulled = false; B.add(mesh);
    return { ...p, n, cx: p.x + p.w / 2, cy: p.y + p.h / 2, up: 0, mesh, flat: g.attributes.position.array.slice() };
  }));
  pages.spreads.forEach((_, n) => pieces.filter((p) => p.n === n).sort((a, b) => a.z - b.z).forEach((p, i) => { p.order = i; }));

  // ---------- the letter: three panels
  const LW = 2.9, LH = (LW * pages.letter.h) / pages.letter.w, lu = LW / pages.letter.w;
  const letter = new T.Group(), folds = [];
  {
    const m = readable(new T.MeshPhysicalMaterial({ transparent: true, roughness: 0.9, side: T.DoubleSide, alphaTest: 0.02 }));
    picture("letter").then((t) => { m.map = t; m.needsUpdate = true; });
    const pad = pages.pad * lu, tall = LH + 2 * pad, cuts = [0, pad + LH / 3, pad + (2 * LH) / 3, tall];
    let parent = letter;
    for (let i = 0; i < 3; i++) { // the middle panel first, the others hang on it
      const n = [1, 0, 2][i], h = cuts[n + 1] - cuts[n], g = new T.PlaneGeometry(LW + 2 * pad, h), uv = g.attributes.uv;
      for (let q = 0; q < 4; q++) uv.setY(q, 1 - (cuts[n] + (1 - uv.getY(q)) * h) / tall);
      const hinge = new T.Group(); hinge.position.y = n === 0 ? LH / 6 : n === 2 ? -LH / 6 : 0; g.translate(0, n === 0 ? h / 2 : n === 2 ? -h / 2 : 0, 0);
      hinge.add(Object.assign(new T.Mesh(g, m), { renderOrder: 10 })); parent.add(hinge); folds[n] = hinge;
      if (i === 0) parent = hinge;
    }
    letter.visible = false;
    room.set.add(letter);
  }

  // ---------- the card that Percy hands you. It is one of the loose things as well
  const card = room.hello, uCard = { value: 0 }, cardFrom = { p: V(), q: new T.Quaternion() };
  let lent = null, offer = 0;
  readable(card.children[0].material, uCard);

  // ---------- a shade between your hands and the room
  const veil = new T.Mesh(new T.PlaneGeometry(6, 4), new T.MeshBasicMaterial({ color: "#050507", transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
  veil.renderOrder = 5; veil.visible = false; veil.frustumCulled = false;
  scene.add(veil);

  // ---------- holding
  const home = { p: B.position.clone(), q: B.quaternion.clone() }, env = { p: V(LETTER.x, 0.12, LETTER.z), q: new T.Quaternion().setFromEuler(new T.Euler(-Math.PI / 2, 0, LETTER.turn)) };
  let what = null, spread = 0, hold = 0, open = 0, peel = 0, pulled = null, drag = null, sway = V(), changed = true;
  const p = V(), q = new T.Quaternion(), off = V(), tilt = new T.Quaternion(), X = V(1, 0, 0), Y = V(0, 1, 0);
  function place(o, from, k, offset, spin) {
    const half = Math.tan(rad(cam.fov / 2)), d = Math.max((TALL * U * K) / (0.785 * 2 * half), (WIDE * 2.18 * U * K) / (0.93 * 2 * half * cam.aspect));
    const far = o === card ? Math.max((HELLO.h * K) / (0.56 * 2 * half), (HELLO.w * K) / (0.62 * 2 * half * cam.aspect)) : o === letter ? d * 0.86 : d;
    off.set(offset, 0.016 * (far / 0.375), -far).applyQuaternion(cam.quaternion).add(cam.position);
    p.set(off.x / K, (off.y - TABLE) / K, off.z / K);
    q.copy(cam.quaternion).multiply(tilt.setFromAxisAngle(Y, sway.x)).multiply(tilt.setFromAxisAngle(X, spin + sway.y));
    const e = smooth(k);
    o.position.lerpVectors(from.p, p, e); o.position.y += Math.sin(Math.PI * e) * 0.8;
    o.quaternion.slerpQuaternions(from.q, q, e);
    return far;
  }
  function show(n) {
    n = clamp(n, 0, last - 1);
    const step = Math.sign(n - spread) || 1;
    let i = 0;
    for (let k = step > 0 ? 0 : last; k >= 0 && k <= last; k += step) { const l = leaves[k], goal = k <= n ? 1 : 0; if (l.goal !== goal) { l.goal = goal; l.wait = i++ * 0.13; } }
    spread = n;
  }
  const project = (v) => { v.project(cam); return [((v.x + 1) * innerWidth) / 2, ((1 - v.y) * innerHeight) / 2]; };
  /** Where a point of the open spread is, in the room. */
  const spot = (x, y, up = 0) => {
    const left = x < WIDE;
    return on(leaves[left ? spread : spread + 1], Math.abs(x - WIDE) * U, (y - TALL / 2) * U, up, left).clone();
  };
  const plane = new T.Plane(), hit = V();
  /** The point of the spread under a ray, or null. */
  function pointed(ray, up = 0) {
    B.updateMatrixWorld(true);
    const a = B.localToWorld(spot(900, 380, up)), n = Y.clone().transformDirection(B.matrixWorld);
    plane.setFromNormalAndCoplanarPoint(n, a);
    if (!ray.intersectPlane(plane, hit)) return null;
    const l = B.worldToLocal(hit.clone());
    return { x: WIDE + l.x / U, y: l.z / U + TALL / 2 };
  }
  const inside = (s, x, y, m = 0) => { const a = rad(-s.turn), dx = x - s.cx, dy = y - s.cy, u = dx * Math.cos(a) - dy * Math.sin(a), v = dx * Math.sin(a) + dy * Math.cos(a); return Math.abs(u) <= s.w / 2 + m && Math.abs(v) <= s.h / 2 + m ? { x: u + s.w / 2, y: v + s.h / 2 } : null; };
  const within = (l, a) => a.x >= l.x - 4 && a.x <= l.x + l.w + 4 && a.y >= l.y - 4 && a.y <= l.y + l.h + 4;

  const reader = {
    get what() { return what; },
    get spread() { return spread; },
    get id() { return what === "journal" ? ids[spread] : what; },
    get last() { return last - 1; },
    get hold() { return hold; },
    get settled() { return hold > 0.999 && leaves.every((l) => l.t === l.goal); },
    get dragging() { return Boolean(drag || pulled); },
    pieces,
    /** thing: a spread of the journal, "letter" or "hello". give: puts the card back among the loose things. */
    take(thing, give) {
      const next = thing === "letter" || thing === "hello" ? thing : "journal";
      const shown = lent ? "hello" : letter.visible ? "letter" : hold > 0 || open > 0 ? "journal" : null;
      if (shown && shown !== next) { // what you held before is back in its place at once
        lent?.(); lent = what = null; letter.visible = false; hold = open = 0;
        reader.step(0, { x: 0, y: 0 }, true, false, false);
      }
      if (next === "hello") { if (!lent) { cardFrom.p.copy(card.position); cardFrom.q.copy(card.quaternion); } lent = give; }
      what = next;
      drag = pulled = null;
      if (what === "journal") show(ids.indexOf(thing));
    },
    turn(by) { if (what === "journal" && spread + by >= 0 && spread + by < last) { show(spread + by); return true; } return false; },
    putBack() { what = null; drag = pulled = null; },
    /** Everything on this page that leads somewhere, with its box in the window. */
    links() {
      if (what === "letter") {
        letter.updateMatrixWorld(true);
        return pages.letter.links.map((l) => ({ ...l, box: box([[l.x, l.y], [l.x + l.w, l.y + l.h]].map(([x, y]) => project(letter.localToWorld(V((x - pages.letter.w / 2) * lu, (pages.letter.h / 2 - y) * lu, 0))))) }));
      }
      if (what !== "journal") return [];
      B.updateMatrixWorld(true);
      const at = (x, y) => project(B.localToWorld(spot(x, y)));
      return [
        ...pieces.filter((k) => k.n === spread).flatMap((k) => k.links.map((l) => {
          const a = rad(k.turn), f = (x, y) => { x -= k.w / 2; y -= k.h / 2; return at(k.cx + x * Math.cos(a) - y * Math.sin(a), k.cy + x * Math.sin(a) + y * Math.cos(a)); };
          return { ...l, box: box([f(l.x, l.y), f(l.x + l.w, l.y), f(l.x, l.y + l.h), f(l.x + l.w, l.y + l.h)]) };
        })),
      ];
    },
    /** What is under the pointer: a link, a loose piece, the edge of a page, the paper, or nothing. */
    under(ray, px, py) {
      if (hold < 0.9) return { kind: "paper" };
      const link = reader.links().find(({ box: b }) => px >= b.x - 3 && px <= b.x + b.w + 3 && py >= b.y - 3 && py <= b.y + b.h + 3);
      if (what === "hello") {
        card.updateMatrixWorld(true);
        plane.setFromNormalAndCoplanarPoint(V(0, 0, 1).transformDirection(card.matrixWorld), card.getWorldPosition(V()));
        const l = ray.intersectPlane(plane, hit) && card.worldToLocal(hit.clone());
        return l && Math.abs(l.x) < HELLO.w / 2 && Math.abs(l.y) < HELLO.h / 2 ? { kind: "paper" } : null;
      }
      if (what === "letter") {
        letter.updateMatrixWorld(true);
        if (link) return { kind: "link", link };
        plane.setFromNormalAndCoplanarPoint(V(0, 0, 1).transformDirection(letter.matrixWorld), letter.getWorldPosition(V()));
        const l = ray.intersectPlane(plane, hit) && letter.worldToLocal(hit.clone());
        return l && Math.abs(l.x) < LW / 2 && Math.abs(l.y) < LH / 2 ? { kind: "paper" } : null;
      }
      const a = pointed(ray);
      if (!a || a.x < -50 || a.x > 1250 || a.y < -30 || a.y > TALL + 40) return null;
      if (a.x > 1150 && spread < last - 1) return { kind: "edge", by: 1 };
      if (a.x < 50 && spread > 0) return { kind: "edge", by: -1 };
      const top = pieces.filter((k) => k.n === spread).sort((s, t) => t.order - s.order).filter((k) => !k.fixed || k.links.length).find((k) => { const f = a.x < WIDE ? pointed(ray, RAISED[k.id] ?? 0) : a; return inside(k, f.x, f.y); });
      if (top?.fixed) { const l = inside(top, a.x, a.y), inn = l && top.links.find((i) => within(i, l)); return inn ? { kind: "link", link: inn } : { kind: "paper" }; }
      if (top) { const l = inside(top, a.x, a.y), inn = l && top.links.find((i) => within(i, l)); return { kind: "piece", piece: top, link: inn }; }
      return link ? { kind: "link", link } : { kind: "paper" };
    },
    /** Pointer down on what under() found. */
    press(found, ray, px) {
      if (found?.kind === "piece") { const a = pointed(ray); drag = { piece: found.piece, dx: found.piece.cx - a.x, dy: found.piece.cy - a.y, live: false }; }
      if (found?.kind === "edge") pulled = { by: found.by, leaf: leaves[found.by > 0 ? spread + 1 : spread], from: px, moved: 0 };
    },
    move(ray, px, far) {
      if (drag && (drag.live || far)) {
        if (!drag.live) { drag.live = true; const mine = pieces.filter((k) => k.n === drag.piece.n), o = drag.piece.order; mine.forEach((k) => { if (k.order > o) k.order--; }); drag.piece.order = mine.length - 1; }
        const a = pointed(ray);
        if (a) { drag.piece.cx = clamp(a.x + drag.dx, 0, 1200); drag.piece.cy = clamp(a.y + drag.dy, 0, TALL); }
      }
      if (pulled) { pulled.moved = Math.max(pulled.moved, Math.abs(px - pulled.from)); const k = clamp(((pulled.from - px) * pulled.by) / (innerWidth * 0.55)); pulled.leaf.t = pulled.by > 0 ? k : 1 - k; }
    },
    /** Pointer up. Says whether it was a drag. */
    release() {
      const was = Boolean(drag?.live) || (pulled && pulled.moved > 5);
      if (pulled) { const far = pulled.by > 0 ? pulled.leaf.t : 1 - pulled.leaf.t; if (far > 0.25 || pulled.moved <= 5) show(spread + pulled.by); }
      drag = pulled = null;
      return was;
    },
    hover(found) { peel = found?.kind === "edge" && !pulled ? found.by : 0; },
    /** Moves the things in your hands. Says whether anything changed. */
    step(dt, mouse, lit, hot, offered) {
      const jump = still, go = (a, b, v) => (jump ? b : a < b ? Math.min(b, a + dt * v) : Math.max(b, a - dt * v));
      const held = what ? 1 : 0, was = hold;
      if (!what && open > 0.25 && !letter.visible) hold = go(hold, 0.75, 1.2); // it shuts on the way down
      else hold = go(hold, held, held ? 1.7 : 2);
      const book = !letter.visible && !lent && what !== "letter";
      if (what === "letter" && !letter.visible) { letter.visible = true; hold = 0; }
      open = go(open, what === "journal" ? smooth(Math.min(1, hold * 1.6)) > 0.75 ? 1 : 0 : book && hot && !hold ? 0.07 : 0, what === "journal" ? 1.8 : 2.6);
      const sx = still || !what ? 0 : mouse.x * 0.09, sy = still || !what ? 0 : -mouse.y * 0.05, e = still ? 1 : 1 - Math.exp(-dt * 6);
      sway.x += (sx - sway.x) * e; sway.y += (sy - sway.y) * e;
      uRead.value = smooth(hold * 1.5 - 0.3);
      uTint.value.lerp(new T.Color(...(lit ? [1.02, 0.955, 0.85] : [0.66, 0.74, 0.88])), still ? 1 : 1 - Math.exp(-dt * 7));
      veil.visible = hold > 0.01;
      if (hold === 0) { letter.visible = letter.visible && what === "letter"; for (const l of leaves) l.group.visible = false; }
      // Percy holds it out to be read, and lamplight does not reach that side
      offer = go(offer, offered ? 1 : 0, 1.3);
      uCard.value = Math.max(0.72 * smooth(offer), lent ? smooth(hold * 1.5 - 0.3) : 0);
      if (lent) {
        if (!what) cardFrom.p.copy(lent.home.p), cardFrom.q.copy(lent.home.q); // you put it where it belongs
        const far = place(card, cardFrom, hold, 0, rad(-7));
        veilAt(far);
        if (!what && hold === 0) { lent(); lent = null; }
        return true;
      }
      if (letter.visible) {
        const far = place(letter, env, hold, 0, rad(-7)), shut = 1 - smooth(hold * 1.8 - 0.75);
        letter.scale.setScalar(0.72 + 0.28 * smooth(hold));
        folds[0].rotation.x = shut * 3.0; folds[2].rotation.x = -shut * 2.9;
        veilAt(far);
        return true;
      }
      const far = place(B, home, hold, -(1 - smooth(open)) * 1.3 * K * smooth(hold), rad(90 - 9));
      veilAt(far);
      const cover = smooth(open);
      journal.front.rotation.z = Math.PI * cover;
      Object.assign(journal.spine.rotation, { z: (Math.PI / 2) * cover }); journal.spine.scale.x = 1 - 0.8 * cover; journal.spine.position.y = 0.245 - 0.19 * cover;
      // pages move from the right pile to the left one
      const gone = leaves.reduce((n, l) => n + smooth(l.t), 0) / (last + 1) * smooth(open * 1.2), R = 0.36 * (1 - gone * 0.8), L = 0.36 * gone * 0.8;
      journal.right.scale.y = R; journal.left.scale.y = Math.max(0.001, L); journal.left.visible = L > 0.01;
      const topR = 0.085 + R, topL = 0.085 + L;
      let busy = hold !== was || open > 0 && open < 1;
      leaves.forEach((l, n) => {
        if (n === 0) { if (!what) l.goal = 0; l.t = clamp(open * 1.12 - 0.12); if (what) l.goal = 1; }
        else if (pulled?.leaf !== l) {
          const goal = what ? l.goal : l.t;
          if (l.wait > 0 && open > 0.6) l.wait -= dt;
          const tip = peel > 0 && n === spread + 1 ? 0.07 : peel < 0 && n === spread ? 0.93 : null, up = tip !== null && l.wait <= 0 ? 1.25 : 0, to = l.wait > 0 || open < 0.6 ? l.t : tip !== null && Math.abs(l.t - goal) < 0.09 ? tip : goal;
          if (l.curl !== up) { l.curl = go(l.curl, up, 5); busy = true; }
          if (l.t !== to) { l.t = go(l.t, to, tip !== null ? 0.5 : 1.55); busy = true; }
        } else busy = true;
        l.group.visible = open > 0.02;
      });
      if (open > 0.02) {
        // of the pages that lie still only the top one on each side can be seen
        let r = null, q2 = null;
        leaves.forEach((l, n) => { if (l.t >= 1) q2 = n; if (l.t <= 0 && r === null) r = n; });
        leaves.forEach((l, n) => { l.group.visible = (l.t > 0 && l.t < 1) || n === r || n === q2; if (l.group.visible) bend(l, topR + (l.t > 0 && l.t < 1 ? 0.012 : 0), topL + (l.t > 0 && l.t < 1 ? 0.012 : 0)); });
      }
      for (const k of pieces) {
        const left = k.cx < WIDE, mine = leaves[left ? k.n : k.n + 1], other = leaves[left ? k.n + 1 : k.n], { mesh } = k;
        mesh.visible = open > 0.02 && mine.group.visible && (left ? mine.t > 0.4 : mine.t < 0.6);
        k.up += ((drag?.live && drag.piece === k ? 0.16 : 0) - k.up) * (still ? 1 : 1 - Math.exp(-dt * 16));
        if (!mesh.visible) continue;
        // it lies on the paper and bends with it, also over the fold
        const lies = mine.t === (left ? 1 : 0) && other.group.visible && other.t === (left ? 0 : 1);
        // while a page lies over it, a piece keeps under that page and is painted before what is on it
        const under = other.group.visible && (left ? other.t > 0.5 : other.t < 0.5);
        const rise = 0.006 + k.order * 0.0032 + (RAISED[k.id] ?? 0) * smooth(open) + k.up, a = rad(k.turn), c = Math.cos(a), d = Math.sin(a), big = 1 + k.up * 0.25, { position: P, normal: Q } = mesh.geometry.attributes;
        for (let i = 0; i < P.count; i++) {
          const x = k.flat[i * 3] * big, y = -k.flat[i * 3 + 1] * big, px = k.cx + x * c - y * d, py = k.cy + x * d + y * c, here = left ? px <= WIDE : px >= WIDE, l = here || !lies ? mine : other;
          const s = here || lies ? Math.abs(px - WIDE) * U : 0, z = (py - TALL / 2) * U;
          let high = rise;
          if (under) { const above = on(other, s, z, 0, left).clone(), below = on(mine, s, z, 0, left); high = Math.min(rise, Math.max(0, above.sub(below).dot(up4) * 0.6)); }
          on(l, s, z, high, here ? left : !left);
          P.setXYZ(i, at4.x, at4.y, at4.z); Q.setXYZ(i, up4.x, up4.y, up4.z);
        }
        P.needsUpdate = Q.needsUpdate = true;
        mesh.renderOrder = (under ? 10 : 100) + k.order + (drag?.piece === k ? 60 : 0);
      }
      B.traverse((o) => {
        if (!o.isMesh || o.material.transparent) return;
        o.castShadow = hold < 0.05;
        o.renderOrder = hold > 0.05 ? -5 : 0; // first, so that the room behind it need not be drawn
      });
      return busy || hold > 0 || open > 0 || (offer > 0 && offer < 1);
    },
  };
  function veilAt(far) {
    veil.position.set(0, 0, -far - 0.3).applyQuaternion(cam.quaternion).add(cam.position);
    veil.quaternion.copy(cam.quaternion);
    veil.material.opacity = 0.62 * smooth(hold);
  }
  const box = (a) => { const xs = a.map((i) => i[0]), ys = a.map((i) => i[1]), x = Math.min(...xs), y = Math.min(...ys); return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }; };
  /** When every picture is there, the graphics card gets everything ready, so that the first page turns as smoothly as the last. */
  reader.ready = async () => {
    await Promise.all(Object.values(textures));
    await renderer.compileAsync(scene, cam);
  };
  return reader;
}
