import { profile } from "../src/content/profile";
import { projects } from "../src/content/projects";
import { createBehaviour, gazeFrom, pointFrom } from "./behaviour";
import lights from "./plates/lights.json";
import lampUrl from "./plates/lamp.webp";
import lampStraightUrl from "./plates/lamp-straight.webp";
import streetUrl from "./plates/street.webp";
import streetStraightUrl from "./plates/street-straight.webp";

const $ = (id) => document.getElementById(id);
const place = $("room"), hint = $("hint"), card = $("card"), power = $("power"), steady = $("steady");
const query = new URLSearchParams(location.search);
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

// The room needs a mouse and some space. Everybody else gets the scrapbook.
if (!matchMedia("(min-width: 1000px) and (hover: hover) and (pointer: fine)").matches) location.replace("/");

// ---------- cards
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
const go = {
  projects: (from) => open("projects", from),
  cube: () => open("projects"),
  smartcane: () => open("smartcane"),
  contact: (from) => open("contact", from),
  about: () => document.querySelector('[data-goes="about"]').click(),
  resume: () => document.querySelector('[data-goes="resume"]').click(),
  lamp: () => power.click(),
};
for (const b of document.querySelectorAll("button[data-goes]")) b.onclick = () => go[b.dataset.goes](b);

// ---------- switches
const saved = () => { try { return localStorage.getItem("steady-lamp") === "yes"; } catch { return false; } };
let isSteady = still || saved();
const life = createBehaviour({ random: Math.random, steady: isSteady, still });
const label = () => { power.textContent = life.on ? "turn the lamp off" : "turn the lamp on"; };
steady.setAttribute("aria-pressed", String(isSteady));
steady.onclick = () => {
  isSteady = !isSteady;
  steady.setAttribute("aria-pressed", String(isSteady));
  life.setSteady(isSteady);
  try { localStorage.setItem("steady-lamp", isSteady ? "yes" : "no"); } catch { /* it still works, only without memory */ }
};
let switched = -Infinity;
power.onclick = () => {
  // hammering the switch must not turn it into a strobe
  if (performance.now() - switched < 600) return;
  switched = performance.now();
  life.toggle();
  label();
};

// ---------- the room
const NAMES = { projects: "projects", cube: "projects", smartcane: "SmartCane", about: "about me", resume: "resume", contact: "contact" };

async function start() {
  const [{ openRoom, loadPlate, Vector3, EYES, K, TABLE }, { createToys }, { createMoth }] = await Promise.all([import("./live.js"), import("./toys.js"), import("./moth.js")]);
  const [lamp, lampStraight, street, streetStraight] = await Promise.all([lampUrl, lampStraightUrl, streetUrl, streetStraightUrl].map(loadPlate));
  const room = await openRoom(place, { lamp, lampStraight, street, streetStraight }, lights);
  const { cam } = room, canvas = room.renderer.domElement;
  const toys = createToys(room), moth = createMoth(room.bug, Math.random, still);
  const units = (v) => new Vector3(v.x / K, (v.y - TABLE) / K, v.z / K);

  // ---------- the visitor
  const mouse = { x: 0, y: 0, px: 0, py: 0, in: false };
  let press = null, hot = null, focused = null, glow = 0, yaw = 0, pitch = -9, tried = false, tidied = 0;
  const track = (e) => {
    Object.assign(mouse, { px: e.clientX, py: e.clientY, x: (e.clientX / innerWidth) * 2 - 1, y: 1 - (e.clientY / innerHeight) * 2, in: e.target === canvas });
  };
  const grab = () => { toys.grab(press.toy); press.held = true; tried = true; };
  addEventListener("pointermove", (e) => {
    track(e);
    if (press?.toy && !press.held && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 5) grab();
  });
  document.addEventListener("pointerleave", () => { mouse.in = false; });
  canvas.addEventListener("pointerdown", (e) => {
    if (e.button) return;
    track(e);
    if (opened) return close();
    const found = room.under(mouse.x, mouse.y);
    press = { x: e.clientX, y: e.clientY, name: found?.name, toy: found?.loose && toys.find(found.loose) };
    canvas.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  const release = (cancelled) => {
    const p = press;
    press = null;
    if (!p) return;
    if (p.held) { toys.drop(); return; }
    if (cancelled) return;
    if (p.name === "percy") { life.poke(); label(); }
    else if (p.name === "moth") moth.scare();
    else if (go[p.name]) go[p.name]();
    else if (p.toy) { // a click that is not a pick-up: it jumps
      toys.grab(p.toy); toys.drop();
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

  const rad = Math.PI / 180, eyes = EYES.toArray();
  let holding = false, wantYaw = 0, wantPitch = -9, x = 0, y = 0;
  function look(dt) {
    const half = Math.atan(Math.tan((cam.fov / 2) * rad) * cam.aspect) / rad;
    // as far as the photographs go, with a little to spare
    const right = Math.max(0, Math.min(34, 78 - half)), left = Math.max(0, Math.min(22, 58 - half));
    // over the links and switches the view keeps still
    if (mouse.in || press?.held) { x = still ? 0 : mouse.x; y = still ? 0 : mouse.y; }
    // the middle of the window hardly turns you, and pointing at something holds you still, so that things are easy to click
    const curve = Math.sign(x) * Math.abs(x) ** 2;
    if (!holding) { wantYaw = (x > 0 ? curve * right : curve * left) * (press?.held ? 0.6 : 1); wantPitch = -9 + y * 5; }
    if (opened) { wantYaw = Math.min(right, still ? 0 : 13); wantPitch = -9; }
    const k = still ? 1 : 1 - Math.exp(-dt * 3.2);
    yaw += (wantYaw - yaw) * k;
    pitch += (wantPitch - pitch) * k;
    cam.rotation.set(pitch * rad, -yaw * rad, 0);
    cam.updateMatrixWorld(true);
  }

  let t = 0, state = { asleep: true, wake: 0 }, head = units(room.eyeAt()), wasOn = true, offFor = 0, before = "";
  function frame(dt) {
    t += dt;
    look(dt);
    const held = toys.held;
    const under = opened || !mouse.in || press ? null : room.under(mouse.x, mouse.y);
    hot = opened ? null : (focused ?? under?.name ?? null);
    const loose = under?.loose;
    if (!press?.held) { if (under && under.name !== "percy" && !holding) { wantYaw = yaw; wantPitch = pitch; } holding = Boolean(under) && under.name !== "percy"; } else holding = false;
    canvas.style.cursor = held ? "grabbing" : loose ? "grab" : under && under.name !== "moth" ? "pointer" : "";
    const words = held ? (toys.over ? "shh..." : "") : focused ? "" : under?.name === "lamp" ? power.textContent : (NAMES[under?.name] ?? (loose && !tried ? "pick me up" : under?.name === "percy" && state.asleep ? "zzz" : ""));
    if (hint.textContent !== words) hint.textContent = words;
    if (words) hint.style.transform = `translate(${Math.min(innerWidth - 190, mouse.px + 18)}px, ${mouse.py + 16}px) rotate(-3deg)`;
    glow += ((hot ? 1 : 0) - glow) * (1 - Math.exp(-dt * 12));
    room.highlight(hot === "cube" ? "projects" : hot, glow);

    // ---------- lamp and Percy
    const eye = room.eyeAt().toArray();
    const lean = mouse.in || held ? new Vector3(mouse.x, mouse.y, 0.5).unproject(cam).sub(cam.position).normalize().multiplyScalar(still ? 0 : 0.28).add(cam.position).toArray() : eyes;
    state = life.step({ dt, busy: Boolean(opened) || Boolean(held), you: gazeFrom(eye, lean) });
    if (life.on !== wasOn) { wasOn = life.on; offFor = 0; label(); }
    offFor += life.on ? 0 : dt;
    if (state.dark || (!life.on && offFor >= 0.3 && offFor - dt < 0.3)) toys.dark(Math.random);
    // a steady lamp has no dark moments, so things on the floor come back after a while
    if (isSteady && life.on && !held && t - tidied > 10) { tidied = t; toys.dark(() => 1); }
    if (toys.hat && state.wake > 0.55) toys.shake();
    room.setLamp(state.level);
    const breath = still ? 0 : (1 - Math.min(1, Math.max(0, state.wake))) * Math.sin(t * 1.5);
    const sway = still ? undefined : [state.grumble * 3, breath * 0.9, breath * 1.5, state.grumble * 5 - breath, state.wake * Math.sin(t * 0.9) * 1.5 + (toys.hat && state.wake > 0.1 ? Math.sin(t * 30) * 9 : 0)];
    room.pose({ wake: state.wake, open: state.open, wide: life.on ? 0.92 : 1.22, look: pointFrom(eye, state.gaze), sway });
    head = units(room.eyeAt());

    // ---------- toys and the moth
    const ray = room.ray(mouse.x, mouse.y);
    if (held) toys.drag(units(ray.origin), ray.direction, head, state.asleep);
    const moved = toys.step(dt, head, Math.sin(t * 1.5) * 0.02);
    const m = room.bug.mesh.position, o = units(ray.origin), along = new Vector3().subVectors(m, o).dot(ray.direction);
    moth.step(dt, { lit: life.on, head: state.asleep && !toys.hat ? head : null, near: mouse.in ? o.addScaledVector(ray.direction, along).distanceTo(m) : 99 });
    const now = still ? `${state.wake}${state.open}` : "";
    room.draw(still ? 0 : t, !still || moved || now !== before);
    before = now;
  }

  // tests move time themselves
  if (query.has("test")) window.room = Object.defineProperties({ ...room, frame, toys, moth, life }, { state: { get: () => state }, yaw: { get: () => yaw }, hot: { get: () => hot }, head: { get: () => head } });
  frame(1 / 60);
  frame(1 / 60);
  place.classList.add("ready");
  document.documentElement.dataset.room = "ready";
  if (query.get("test") === "still") return;
  let last = performance.now();
  // the browser stops these calls while the tab is hidden, so the room rests too
  room.renderer.setAnimationLoop((now) => {
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    frame(dt);
  });
  canvas.addEventListener("webglcontextlost", () => { room.renderer.setAnimationLoop(null); sorry(); });
}
function sorry() {
  place.classList.remove("ready");
  document.documentElement.dataset.room = "failed";
  hint.className = "said";
  hint.textContent = "Your browser can't draw the room, but all the links work.";
  document.querySelector(".switches").hidden = true;
}
start().catch((e) => { console.error(e); sorry(); });
