import { profile } from "../src/content/profile";
import { projects } from "../src/content/projects";
import { scraps } from "../src/content/scraps";
import { createBehaviour, gazeFrom, pointFrom } from "./behaviour";
import lights from "./plates/lights.json";
import lampUrl from "./plates/lamp.webp";
import lampStraightUrl from "./plates/lamp-straight.webp";
import streetUrl from "./plates/street.webp";
import streetStraightUrl from "./plates/street-straight.webp";
import pages from "./pages/pages.json";

const $ = (id) => document.getElementById(id);
const place = $("room"), hint = $("hint"), card = $("card"), dial = $("dial");
const query = new URLSearchParams(location.search);
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

// The room needs a mouse and some space. Everybody else gets the scrapbook.
if (!matchMedia("(min-width: 1000px) and (hover: hover) and (pointer: fine)").matches) location.replace("/");

// ---------- a card, for as long as the room is not there (yet)
const el = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
};
const link = (href, text) => el("a", { href, textContent: text });
const project = (p, picture) =>
  el("section", {}, el("h2", { textContent: p.title }), el("p", { className: "quiet", textContent: p.subtitle }), el("img", { src: `/textures/${picture}.webp`, alt: "" }),
    ...p.text.map((t) => el("p", { textContent: t })), el("p", { className: "quiet", textContent: p.stack }), el("p", {}, link(p.link.url, p.link.label)));
const short = (url) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
const percy = () => project(projects.percy, "puppet"), cane = () => project(projects.smartcane, "cane");
const CARDS = {
  projects: () => [percy(), cane()],
  smartcane: () => [cane(), percy()],
  contact: () => [el("h2", { textContent: "Contact" }), el("ul", {},
    ...[["email", `mailto:${profile.email}`, profile.email], ["github", profile.github, short(profile.github)], ["linkedin", profile.linkedin, short(profile.linkedin)]]
      .map(([name, href, text]) => el("li", {}, el("span", { className: "quiet", textContent: name }), el("br"), link(href, text))))],
};
let opened = null, cameFrom = null;
function open(name, from) {
  $("card-body").replaceChildren(...CARDS[name]());
  $("card-body").querySelector("h2").id = "card-title";
  opened = name;
  cameFrom = from ?? document.querySelector(`[data-goes="${name === "contact" ? "contact" : "projects"}"]`);
  card.hidden = false;
  document.body.classList.add("card-open");
  card.scrollTop = 0;
  $("close").focus({ preventScroll: true });
}
function close() {
  if (!opened) return;
  opened = null;
  card.hidden = true;
  document.body.classList.remove("card-open");
  cameFrom?.focus();
}
$("close").onclick = close;
addEventListener("keydown", (e) => e.key === "Escape" && close());
/** Once the room is there, everything opens in your hands instead of on a card. */
let hands = null;
const go = {
  projects: (from) => (hands ? hands.take("projects", from) : open("projects", from)),
  cube: () => go.projects(),
  smartcane: () => go.projects(),
  contact: (from) => (hands ? hands.take("letter", from) : open("contact", from)),
  about: (from) => (hands ? hands.take("about", from) : location.assign("/#about")),
  resume: () => location.assign(profile.resumeUrl),
};
for (const b of document.querySelectorAll("[data-goes]")) b.onclick = (e) => {
  // links stay links: with a key held down, or before the room is there
  if (b.dataset.goes === "resume" || e.metaKey || e.ctrlKey || e.shiftKey || (b.tagName === "A" && !hands)) return;
  e.preventDefault();
  go[b.dataset.goes](b);
};

/** What a screen reader finds on a page of the journal. The pages themselves are pictures of the scrapbook. */
function words(id) {
  if (id === "letter") return [el("h2", { textContent: "Contact" }), el("p", { textContent: `${profile.email}, ${short(profile.github)}, ${short(profile.linkedin)}` })];
  if (id === "cover") return [el("h2", { textContent: `${profile.firstName} ${profile.lastName}` }), el("p", { textContent: profile.intro })];
  const p = (t) => el("p", { textContent: t }), h = (t) => el("h2", { textContent: t }), out = [h(id === "about" ? "About me" : "Projects")];
  for (const { spreadId, content: c } of scraps) {
    if (spreadId !== id) continue;
    if (c.type === "bio") out.push(...profile.bio.map(p));
    if (c.type === "ticket") out.push(p(`${c.company}: ${c.job}, ${c.team}, ${c.dates}`));
    if (c.type === "research") out.push(p(`Undergraduate research: ${profile.research.title}. ${profile.research.where}, ${profile.research.dates}`));
    if (c.type === "postage") out.push(p(c.name));
    if (c.type === "project") { const q = projects[c.id]; out.push(el("h3", { textContent: `${q.title}, ${q.subtitle}` }), ...q.text.map(p), p(`Made with ${q.stack}`)); }
  }
  return out;
}

// ---------- the lamp: off, flicker or steady
const saved = () => { try { return localStorage.getItem("steady-lamp") === "yes"; } catch { return false; } };
const MODES = still ? ["off", "steady"] : ["off", "flicker", "steady"], ANGLE = { off: 58, flicker: 0, steady: -58 };
let mode = still || saved() ? "steady" : "flicker", lit = mode;
const life = createBehaviour({ random: Math.random, steady: mode === "steady", still });
function setMode(next) {
  if (next === mode) return;
  mode = next;
  if (mode !== "off") {
    lit = mode;
    life.setSteady(mode === "steady");
    try { localStorage.setItem("steady-lamp", mode === "steady" ? "yes" : "no"); } catch { /* it still works, only without memory */ }
  }
  label();
}
const label = () => dial.setAttribute("aria-label", `Lamp switch: ${mode}. Press to turn it to ${MODES[(MODES.indexOf(mode) + 1) % MODES.length]}`);
dial.onclick = () => setMode(MODES[(MODES.indexOf(mode) + 1) % MODES.length]);
label();

// ---------- the room
const NAMES = { projects: "projects", cube: "projects", smartcane: "SmartCane", about: "about me", resume: "resume", contact: "contact" };

async function start() {
  const [{ openRoom, loadPlate, Vector3, EYES, K, TABLE }, { createToys }, { createMoth }, { createReader }, { createTidy }] = await Promise.all([import("./live.js"), import("./toys.js"), import("./moth.js"), import("./book.js"), import("./tidy.js")]);
  const [lamp, lampStraight, street, streetStraight] = await Promise.all([lampUrl, lampStraightUrl, streetUrl, streetStraightUrl].map(loadPlate));
  const room = await openRoom(place, { lamp, lampStraight, street, streetStraight }, lights);
  const { cam } = room, canvas = room.renderer.domElement, rad = Math.PI / 180;
  const toys = createToys(room), moth = createMoth(room.bug, Math.random, still), reader = createReader(room, pages, still), tidy = createTidy(toys);
  const units = (v) => new Vector3(v.x / K, (v.y - TABLE) / K, v.z / K), world = ([x, y, z]) => [x * K, TABLE + y * K, z * K];

  // ---------- in your hands
  const panel = $("reader"), links = $("reader-links"), text = $("reader-text"), back = $("back"), next = $("next");
  let page = null, asked = null;
  function follow(href) { if (href.startsWith("#")) reader.take(href.slice(1)); else location.assign(href); }
  function putBack() {
    if (!reader.what) return;
    reader.putBack();
    panel.hidden = true;
    document.body.classList.remove("reading");
    page = null;
    (asked ?? document.querySelector('[data-goes="about"]')).focus({ preventScroll: true });
  }
  hands = {
    take(thing, from) {
      if (opened) close();
      asked = from ?? null;
      reader.take(thing);
      panel.hidden = false;
      document.body.classList.add("reading");
      $("put").focus({ preventScroll: true });
    },
  };
  $("put").onclick = putBack;
  back.onclick = () => reader.turn(-1);
  next.onclick = () => reader.turn(1);
  addEventListener("keydown", (e) => {
    if (!reader.what) return;
    if (e.key === "Escape") putBack();
    if (e.key === "ArrowRight") reader.turn(1);
    if (e.key === "ArrowLeft") reader.turn(-1);
  });
  /** Keeps the invisible links on top of the drawn ones. */
  function leaf() {
    if (!reader.what) return;
    if (page !== reader.id) {
      page = reader.id;
      text.replaceChildren(...words(page));
      links.replaceChildren(...reader.links().map((l) => el("a", { href: l.href, ariaLabel: l.text, onclick: (e) => { if (l.href.startsWith("#")) { e.preventDefault(); follow(l.href); } } })));
      const active = document.activeElement;
      back.hidden = page === "letter" || !reader.spread;
      next.hidden = page === "letter" || reader.spread === reader.last;
      if (active?.hidden) $("put").focus({ preventScroll: true });
    }
    reader.links().forEach(({ box: b }, i) => Object.assign(links.children[i].style, { transform: `translate(${b.x}px, ${b.y}px)`, width: `${b.w}px`, height: `${b.h}px` }));
  }

  // ---------- the visitor
  const mouse = { x: 0, y: 0, px: 0, py: 0, in: false };
  let press = null, hot = null, focused = null, glow = 0, yaw = 0, pitch = -9, tried = false, tidied = 0, found = null;
  const track = (e) => {
    Object.assign(mouse, { px: e.clientX, py: e.clientY, x: (e.clientX / innerWidth) * 2 - 1, y: 1 - (e.clientY / innerHeight) * 2, in: e.target === canvas });
  };
  const grab = () => { tidy.robbed(press.toy); toys.grab(press.toy); press.held = true; tried = true; };
  /** The direction from the middle of the knob to the pointer, in degrees. */
  const round = () => { const v = room.knob.getWorldPosition(new Vector3()).project(cam); return Math.atan2(mouse.px - ((v.x + 1) * innerWidth) / 2, ((1 - v.y) * innerHeight) / 2 - mouse.py) / rad; };
  addEventListener("pointermove", (e) => {
    track(e);
    if (!press) return;
    const far = Math.hypot(e.clientX - press.x, e.clientY - press.y) > 5;
    if (far) press.moved = true;
    if (press.reading) reader.move(room.ray(mouse.x, mouse.y), e.clientX, far);
    else if (press.name === "dial" && press.moved) {
      const d = ((round() - press.angle + 540) % 360) - 180;
      press.turned = Math.max(-66, Math.min(66, ANGLE[press.mode] - d));
      setMode(MODES.reduce((a, m) => (Math.abs(ANGLE[m] - press.turned) < Math.abs(ANGLE[a] - press.turned) ? m : a)));
    } else if (press.toy && !press.held && far) grab();
  });
  document.addEventListener("pointerleave", () => { mouse.in = false; });
  canvas.addEventListener("pointerdown", (e) => {
    if (e.button) return;
    track(e);
    if (opened) return close();
    if (reader.what) {
      const ray = room.ray(mouse.x, mouse.y);
      press = { reading: true, x: e.clientX, y: e.clientY, found: reader.under(ray, e.clientX, e.clientY) };
      reader.press(press.found, ray, e.clientX);
    } else {
      const thing = room.under(mouse.x, mouse.y);
      press = { x: e.clientX, y: e.clientY, name: thing?.name, toy: thing?.loose && toys.find(thing.loose), mode };
      if (press.name === "dial") press.angle = round();
    }
    canvas.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  const release = (cancelled) => {
    const p = press;
    press = null;
    if (!p) return;
    if (p.reading) {
      const dragged = reader.release();
      if (dragged || cancelled || p.moved) return;
      if (p.found?.link) follow(p.found.link.href);
      else if (!p.found) putBack();
      return;
    }
    if (p.held) { toys.drop(); return; }
    if (cancelled) return;
    if (p.name === "dial") { if (!p.moved) dial.click(); }
    else if (p.name === "lamp") setMode(mode === "off" ? lit : "off");
    else if (p.name === "percy") { if (life.on && !life.poke()) setMode("off"); }
    else if (p.name === "moth") moth.scare();
    else if (go[p.name]) go[p.name]();
    else if (p.toy) { // a click that is not a pick-up: it jumps
      tidy.robbed(p.toy); toys.grab(p.toy); toys.drop();
      p.toy.body.velocity.set((Math.random() - 0.5) * 3, 13, 1.5); p.toy.body.angularVelocity.set(Math.random() * 6 - 3, Math.random() * 6 - 3, Math.random() * 6 - 3);
    }
  };
  canvas.addEventListener("pointerup", (e) => { track(e); release(false); });
  canvas.addEventListener("pointercancel", () => release(true));
  for (const b of document.querySelectorAll("[data-goes]")) {
    b.addEventListener("pointerenter", () => { focused = b.dataset.goes; });
    b.addEventListener("focus", () => { focused = b.matches(":focus-visible") ? b.dataset.goes : null; });
    for (const e of ["pointerleave", "blur"]) b.addEventListener(e, () => { focused = null; });
  }
  addEventListener("resize", room.resize);
  dial.hidden = false;

  const eyes = EYES.toArray();
  let holding = false, wantYaw = 0, wantPitch = -9, x = 0, y = 0;
  function look(dt) {
    const half = Math.atan(Math.tan((cam.fov / 2) * rad) * cam.aspect) / rad;
    // as far as the photographs go, with a little to spare
    const right = Math.max(0, Math.min(34, 78 - half)), left = Math.max(0, Math.min(22, 58 - half));
    // over the links the view keeps still
    if (mouse.in || press?.held) { x = still ? 0 : mouse.x; y = still ? 0 : mouse.y; }
    // the middle of the window hardly turns you, and pointing at something holds you still, so that things are easy to click
    const curve = Math.sign(x) * Math.abs(x) ** 2;
    if (!holding) { wantYaw = (x > 0 ? curve * right : curve * left) * (press?.held ? 0.6 : 1); wantPitch = -9 + y * 5; }
    if (reader.what) { wantYaw = 0; wantPitch = -9; }
    if (opened) { wantYaw = Math.min(right, still ? 0 : 13); wantPitch = -9; }
    const k = still ? 1 : 1 - Math.exp(-dt * 3.2);
    yaw += (wantYaw - yaw) * k;
    pitch += (wantPitch - pitch) * k;
    cam.rotation.set(pitch * rad, -yaw * rad, 0);
    cam.updateMatrixWorld(true);
  }
  /** Lays the invisible button over the switch. */
  const corner = new Vector3();
  function overlay() {
    const b = room.boxes.dial, xs = [], ys = [];
    for (let i = 0; i < 8; i++) { corner.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).project(cam); xs.push(((corner.x + 1) * innerWidth) / 2); ys.push(((1 - corner.y) * innerHeight) / 2); }
    const l = Math.min(...xs), t = Math.min(...ys);
    Object.assign(dial.style, { transform: `translate(${l}px, ${t}px)`, width: `${Math.max(...xs) - l}px`, height: `${Math.max(...ys) - t}px` });
  }

  let t = 0, state = { asleep: true, wake: 0, open: 0 }, head = units(room.eyeAt()), flipped = -9, offFor = 0, before = "", knob = ANGLE[mode], spin = 0, wasOn = true;
  function frame(dt) {
    t += dt;
    look(dt);
    const held = toys.held, reading = Boolean(reader.what);
    const under = opened || reading || !mouse.in || press ? null : room.under(mouse.x, mouse.y);
    hot = opened || reading ? null : (focused ?? under?.name ?? null);
    const loose = under?.loose;
    if (!press?.held) { if (under && under.name !== "percy" && !holding) { wantYaw = yaw; wantPitch = pitch; } holding = Boolean(under) && under.name !== "percy"; } else holding = false;
    if (press?.name === "dial") holding = true;
    if (reading && !press) { found = mouse.in ? reader.under(room.ray(mouse.x, mouse.y), mouse.px, mouse.py) : null; reader.hover(found); }
    canvas.style.cursor = held || reader.dragging || (press?.name === "dial" && press.moved) ? "grabbing" : reading ? (found?.link || found?.kind === "edge" || (mouse.in && !found) ? "pointer" : found?.kind === "piece" ? "grab" : "") : loose || under?.name === "dial" ? "grab" : under && under.name !== "moth" ? "pointer" : "";
    const say = held ? (toys.over ? "shh..." : "") : reading ? (found?.kind === "edge" ? "turn the page" : mouse.in && !found && reader.settled ? "put it back" : "") : focused ? "" : under?.name === "dial" ? "turn me" : under?.name === "lamp" ? (life.on ? "turn off" : "turn on") : (NAMES[under?.name] ?? (loose && !tried ? "pick me up" : under?.name === "percy" && state.asleep ? "zzz" : ""));
    if (hint.textContent !== say) hint.textContent = say;
    if (say) hint.style.transform = `translate(${Math.min(innerWidth - 190, mouse.px + 18)}px, ${Math.min(innerHeight - 50, mouse.py + 16)}px) rotate(-3deg)`;
    glow += ((hot ? 1 : 0) - glow) * (1 - Math.exp(-dt * 12));
    room.highlight(hot === "cube" ? "projects" : hot, glow);

    // ---------- the switch and the lamp. However fast the knob turns, the light never becomes a strobe
    if ((mode !== "off") !== life.on && t - flipped > 0.5) { life.toggle(); flipped = t; if (life.on) tidy.stop(); }
    const goal = press?.turned ?? ANGLE[mode];
    if (still) knob = goal;
    else for (let i = 0; i < 4; i++) { spin += ((goal - knob) * 420 - spin * 24) * (dt / 4); knob += spin * (dt / 4); }
    room.knob.rotation.y = knob * rad;
    overlay();

    // ---------- Percy
    const eye = room.eyeAt().toArray(), busy = reading || Boolean(opened);
    const arm = still ? null : tidy.step(dt, { awake: !life.on && state.wake > 0.9, asleep: life.on && state.wake < 0.05, still: busy || Boolean(held), frozen: life.on && state.open > 0.3 });
    toys.ghost = tidy.busy;
    const lean = mouse.in || held ? new Vector3(mouse.x, mouse.y, 0.5).unproject(cam).sub(cam.position).normalize().multiplyScalar(still ? 0 : 0.28).add(cam.position).toArray() : eyes;
    state = life.step({ dt, busy: busy || Boolean(held), you: gazeFrom(eye, arm?.look && !life.on ? world(arm.look) : lean) });
    if (life.on !== wasOn) { wasOn = life.on; offFor = 0; }
    offFor += life.on ? 0 : dt;
    if (state.dark || (!life.on && offFor >= 0.3 && offFor - dt < 0.3)) toys.dark(Math.random, still ? undefined : tidy.within);
    // what Percy cannot reach comes back after a while, also without a dark moment
    if (life.on && !held && t - tidied > 10) { tidied = t; toys.dark(() => 1, still ? undefined : tidy.within); }
    if (toys.hat && state.wake > 0.55) toys.shake();
    room.setLamp(state.level);
    const rest = 1 - (arm?.much ?? 0), breath = still ? 0 : (1 - Math.min(1, Math.max(0, state.wake))) * Math.sin(t * 1.5);
    const sway = still ? undefined : [state.grumble * 3, breath * 0.9, breath * 1.5, state.grumble * 5 - breath, state.wake * Math.sin(t * 0.9) * 1.5 + (toys.hat && state.wake > 0.1 ? Math.sin(t * 30) * 9 : 0)];
    room.pose({ wake: state.wake, open: state.open, wide: life.on ? 0.92 : 1.22, look: pointFrom(eye, state.gaze), sway, arm });
    head = units(room.eyeAt());

    // ---------- toys, the moth and what you are holding
    const ray = room.ray(mouse.x, mouse.y);
    if (held) toys.drag(units(ray.origin), ray.direction, head, state.asleep && rest > 0.95);
    const moved = toys.step(dt, head, Math.sin(t * 1.5) * 0.02);
    const m = room.bug.mesh.position, o = units(ray.origin), along = new Vector3().subVectors(m, o).dot(ray.direction);
    moth.step(dt, { lit: life.on, head: state.asleep && rest > 0.95 && !toys.hat ? head : null, near: mouse.in && !reading ? o.addScaledVector(ray.direction, along).distanceTo(m) : 99 });
    const turned = reader.step(dt, mouse, life.on, hot === "about");
    leaf();
    const now = still ? `${state.wake}${state.open}${knob}` : "";
    room.draw(still ? 0 : t, !still || moved || turned || now !== before);
    before = now;
  }

  // tests move time themselves
  if (query.has("test")) window.room = Object.defineProperties({ ...room, frame, toys, moth, life, reader, tidy }, { state: { get: () => state }, yaw: { get: () => yaw }, hot: { get: () => hot }, head: { get: () => head }, mode: { get: () => mode, set: setMode } });
  frame(1 / 60);
  frame(1 / 60);
  place.classList.add("ready");
  document.documentElement.dataset.room = "ready";
  reader.ready().then(() => { document.documentElement.dataset.pages = "ready"; });
  if (query.get("test") === "still") return;
  let last = performance.now();
  // the browser stops these calls while the tab is hidden, so the room rests too
  room.renderer.setAnimationLoop((now) => {
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    frame(dt);
  });
  canvas.addEventListener("webglcontextlost", () => { room.renderer.setAnimationLoop(null); putBack(); hands = null; sorry(); });
}
function sorry() {
  place.classList.remove("ready");
  document.documentElement.dataset.room = "failed";
  hint.className = "said";
  hint.textContent = "Your browser can't draw the room, but all the links work.";
  dial.hidden = true;
}
start().catch((e) => { console.error(e); sorry(); });
