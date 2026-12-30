import { profile } from "../src/content/profile";
import { projects } from "../src/content/projects";
import { createBehaviour, gazeFrom, pointFrom } from "./behaviour";
import lights from "./plates/lights.json";
import lampUrl from "./plates/lamp.webp";
import straightUrl from "./plates/straight.webp";
import streetUrl from "./plates/street.webp";

const $ = (id) => document.getElementById(id);
const place = $("room"), hint = $("hint"), card = $("card"), power = $("power"), steady = $("steady");
const query = new URLSearchParams(location.search);
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

// The room needs a mouse and some space. Everybody else gets the scrapbook.
if (!matchMedia("(min-width: 1000px) and (hover: hover) and (pointer: fine)").matches) location.replace("/");

$("intro").textContent = `is a ${profile.intro[0].toLowerCase()}${profile.intro.slice(1)} She interned at Shopify and RBC.`;

// ---------- cards
const el = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
};
const link = (href, text) => el("a", { href, textContent: text });
const project = (p, id) =>
  el("section", { id: `card-${id}` }, el("h2", { textContent: p.title }), el("p", { className: "quiet", textContent: p.subtitle }),
    ...p.text.map((t) => el("p", { textContent: t })), el("p", { className: "quiet", textContent: p.stack }), el("p", {}, link(p.link.url, p.link.label)));
const short = (url) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
const CARDS = {
  projects: () => [project(projects.percy, "percy"), project(projects.smartcane, "smartcane")],
  smartcane: () => [project(projects.smartcane, "smartcane"), project(projects.percy, "percy")],
  contact: () => [el("h2", { textContent: "Contact" }), el("ul", {},
    ...[["Email", `mailto:${profile.email}`, profile.email], ["GitHub", profile.github, short(profile.github)], ["LinkedIn", profile.linkedin, short(profile.linkedin)]]
      .map(([name, href, text]) => el("li", {}, el("span", { className: "quiet", textContent: `${name} ` }), el("br"), link(href, text))))],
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
  percy: () => open("projects"),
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
  power.textContent = life.toggle() ? "Turn the lamp off" : "Turn the lamp on";
};

// ---------- the room
const NAMES = {
  projects: "Projects", percy: "Percy, a robot arm", smartcane: "SmartCane", about: "About Adelynn", resume: "Resume", contact: "Contact",
};
const nameOf = (n) => (n === "lamp" ? power.textContent : (NAMES[n] ?? ""));

async function start() {
  const { openRoom, loadPlate, Vector3 } = await import("./live.js");
  const [lamp, straight, street] = await Promise.all([lampUrl, straightUrl, streetUrl].map(loadPlate));
  const room = await openRoom(place, { lamp, straight, street }, lights);
  const { cam } = room;
  const canvas = room.renderer.domElement;

  // ---------- Percy picks up the cube while the projects are open
  const home = room.cube.getWorldPosition(new Vector3()), down = new Vector3(0, -1, 0);
  const at = (x, y, z, dir, from) => room.reach(new Vector3(x, y, z), dir, from).joints;
  const touch = room.reach(home, down);
  const above = at(home.x, home.y + 0.1, home.z, down, touch.joints);
  const show = at(-0.02, 1.14, 0.0, new Vector3(0.75, 0.6, 0.1).normalize(), room.REST);
  // seconds, joints, how closed the hand is, whether it holds the cube
  const PATH = [[0, room.REST, 0, 0], [1.1, above, 0, 0], [1.7, touch.joints, 0, 0], [2.0, touch.joints, 1, 0], [2.01, touch.joints, 1, 1], [2.6, above, 1, 1], [3.7, show, 1, 1]];
  const END = PATH.at(-1)[0];
  let fetch = 0;
  function arm(dt) {
    const wants = opened === "projects" && !still;
    fetch = Math.min(END, Math.max(0, fetch + (wants ? dt : -dt * 1.15)));
    const k = Math.max(1, PATH.findIndex((p) => p[0] >= fetch)), a = PATH[k - 1], b = PATH[k];
    let f = (fetch - a[0]) / (b[0] - a[0]);
    f = f * f * (3 - 2 * f);
    const mix = (x, y) => x + (y - x) * f;
    return { joints: a[1].map((x, i) => mix(x, b[1][i])), grip: mix(a[2], b[2]), holds: mix(a[3], b[3]) };
  }

  // ---------- the visitor
  const mouse = { x: 0, y: 0, in: false };
  let hot = null, focused = null, glow = 0, yaw = 0, pitch = 0;
  addEventListener("pointermove", (e) => {
    mouse.x = (e.clientX / innerWidth) * 2 - 1;
    mouse.y = 1 - (e.clientY / innerHeight) * 2;
    mouse.in = e.target === canvas;
  });
  document.addEventListener("pointerleave", () => { mouse.in = false; });
  for (const b of document.querySelectorAll("[data-goes]")) {
    b.addEventListener("pointerenter", () => { focused = b.dataset.goes; });
    b.addEventListener("focus", () => { focused = b.matches(":focus-visible") ? b.dataset.goes : null; });
    for (const e of ["pointerleave", "blur"]) b.addEventListener(e, () => { focused = null; });
  }
  canvas.addEventListener("click", (e) => {
    if (opened) return close();
    const { name } = room.under((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
    go[name]?.();
  });
  addEventListener("resize", room.resize);

  const rad = Math.PI / 180;
  const eyes = cam.position.toArray(), mirrored = room.youInTheGlass.toArray();
  let holding = false, wantYaw = 0, wantPitch = -10.2;
  function look(dt) {
    const half = Math.atan(Math.tan((cam.fov / 2) * rad) * cam.aspect) / rad;
    // as far as the photographs go, with a little to spare
    const right = Math.max(0, Math.min(34, 78 - half)), left = Math.max(0, Math.min(24, 58 - half));
    const x = still ? 0 : mouse.x, y = still ? 0 : mouse.y;
    // with a card open the room slides over, so that Percy stays in view beside it
    // the middle of the window hardly turns you, and pointing at something holds you still, so that things are easy to click
    const curve = Math.sign(x) * Math.abs(x) ** 1.8;
    if (!holding) { wantYaw = x > 0 ? curve * right : curve * left; wantPitch = -10.2 + y * 6; }
    if (opened) { wantYaw = Math.min(right, 11); wantPitch = -10.2; }
    const k = still ? 1 : 1 - Math.exp(-dt * 3.2);
    yaw += (wantYaw - yaw) * k;
    pitch += (wantPitch - pitch) * (pitch === 0 ? 1 : k);
    cam.rotation.set(pitch * rad, -yaw * rad, 0);
    cam.updateMatrixWorld(true);
  }

  let t = 0, state;
  function frame(dt) {
    t += dt;
    look(dt);
    const under = opened || !mouse.in ? { name: null } : room.under(mouse.x, mouse.y);
    hot = opened ? null : (focused ?? under.name);
    if (under.name && under.name !== "percy" && !holding) { wantYaw = yaw; wantPitch = pitch; }
    holding = Boolean(under.name) && under.name !== "percy";
    canvas.style.cursor = under.name ? "pointer" : "";
    if (hint.textContent !== nameOf(hot)) hint.textContent = nameOf(hot);
    glow += ((hot ? 1 : 0) - glow) * (1 - Math.exp(-dt * 12));
    room.highlight(hot, glow);
    room.liftCube(hot === "projects" ? 0.005 * glow : 0);

    // Percy looks at whatever the visitor points at, otherwise at the visitor, a little towards the mouse
    const eye = room.eyeAt().toArray();
    const box = room.boxes[hot];
    const v = new Vector3();
    const aim = hot === "projects" ? home.toArray() : box && hot !== "lamp" ? box.getCenter(v).toArray()
      : mouse.in || focused ? v.set(mouse.x, mouse.y, 0.5).unproject(cam).sub(cam.position).normalize().multiplyScalar(0.3).add(cam.position).toArray() : eyes;
    const pose = arm(dt);
    state = life.step({
      dt, busy: Boolean(opened) || fetch > 0,
      target: gazeFrom(eye, opened === "projects" && fetch < 2.6 ? home.toArray() : opened || still ? eyes : aim),
      outOfTheGlass: gazeFrom(eye, mirrored),
      atTheGlass: gazeFrom(eye, [eye[0], eye[1], 2 * room.GZ - eye[2]]),
    });
    room.setLamp(state.level, state.dip);
    const point = (g) => new Vector3(...pointFrom(eye, g));
    room.pose({ ...pose, look: point(state.gaze) }, { ...pose, look: point(state.reflection) });
    room.draw(still ? 20 : t + 20);
  }

  // tests move time themselves
  if (query.has("test")) window.room = Object.defineProperties({ ...room, frame, touch }, { state: { get: () => state }, fetch: { get: () => fetch }, yaw: { get: () => yaw }, hot: { get: () => hot } });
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
  hint.textContent = "Your browser can't draw the room, but all the links work.";
  document.querySelector(".switches").hidden = true;
}
start().catch((e) => { console.error(e); sorry(); });
