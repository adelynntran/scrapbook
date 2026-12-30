import { profile } from "../src/content/profile";
import { otherProjects, projects } from "../src/content/projects";
import { scraps } from "../src/content/scraps";
import { createBehaviour, gazeFrom, pointFrom } from "./behaviour";
import lights from "./plates/lights.json";
import pages from "./pages/pages.json";

const photos = import.meta.glob("./plates/*.webp", { eager: true, query: "?url", import: "default" });
/** Where the photographs of a place are. */
const platesOf = (place) => Object.fromEntries(["lamp", "street", "second", "lamp-straight", "street-straight"].map((part) => [part, photos[`./plates/${place}-${part}.webp`]]));
const $ = (id) => document.getElementById(id);
const h1 = document.querySelector(".note h1");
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
  resume: () => window.open(profile.resumeUrl, "_blank", "noopener"),
  hello: (from) => hands?.take("hello", from),
  drawings: () => {}, // set when the room is there, like the next one
  pc: () => {},
};
for (const b of document.querySelectorAll("[data-goes]")) b.onclick = (e) => {
  // links stay links: with a key held down, or before the room is there
  if (b.dataset.goes === "resume" || e.metaKey || e.ctrlKey || e.shiftKey || (b.tagName === "A" && !hands)) return;
  e.preventDefault();
  go[b.dataset.goes](b);
};

/** What a screen reader finds on a page of the journal. The pages themselves are pictures of the scrapbook. */
function words(id) {
  if (id === "hello") return [h1.textContent, h1.nextElementSibling.textContent].map((t, i) => el(i ? "p" : "h2", { textContent: t }));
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
const NAMES = { projects: "projects", cube: "projects", smartcane: "SmartCane", about: "about me", resume: "resume", contact: "contact", books: "books I've read", hello: "hello!", pc: "use my computer" };

async function start() {
  const [{ openRoom, loadPlates, Box3, Vector3, K, TABLE }, { createToys }, { createMoth }, { createReader }, { createTidy }, { createWall }, { createWalk, eyesAt }, { STOPS }, { createPC, FOLDERS, HIGH, seen, START, WIDE }] = await Promise.all([import("./live.js"), import("./toys.js"), import("./moth.js"), import("./book.js"), import("./tidy.js"), import("./wall.js"), import("./walk.js"), import("./panorama.js"), import("./pc.js")]);
  const room = await openRoom(place, await loadPlates(platesOf("desk")), lights);
  // with reduced motion Percy does not come to you, so the words stay on the page and there is no card
  if (still) { room.set.remove(room.hello); room.loose.splice(room.loose.findIndex((l) => l.mesh === room.hello), 1); }
  const { cam } = room, canvas = room.renderer.domElement, rad = Math.PI / 180;
  const toys = createToys(room), moth = createMoth(room.bug, Math.random, still), reader = createReader(room, pages, still), tidy = createTidy(toys), wall = createWall(room, still), walk = createWalk(still), pc = await createPC(room, still);
  const units = (v) => new Vector3(v.x / K, (v.y - TABLE) / K, v.z / K), world = ([x, y, z]) => [x * K, TABLE + y * K, z * K];

  // ---------- in your hands
  const panel = $("reader"), links = $("reader-links"), text = $("reader-text"), back = $("back"), next = $("next");
  let page = null, asked = null;
  function follow(href) { if (href.startsWith("#")) reader.take(href.slice(1)); else if (href.endsWith(".pdf")) go.resume(); else location.assign(href); }
  function putBack() {
    if (!reader.what) return;
    reader.putBack();
    panel.hidden = true;
    document.body.classList.remove("reading");
    page = null;
    (asked ?? document.querySelector('[data-goes="about"]')).focus({ preventScroll: true });
  }
  // ---------- the card that Percy hands to whoever comes in, once for every visit
  const helloCard = toys.toys.find((x) => x.name === "hello"), cardButton = $("take-card");
  const met = () => { try { return sessionStorage.getItem("met") === "yes"; } catch { return false; } };
  const remember = () => { try { sessionStorage.setItem("met", "yes"); } catch { /* Percy says hello again, that is all */ } };
  if (!still && !met()) tidy.greet(helloCard);
  // from now on the words are on the card
  document.body.classList.toggle("handed", !still);
  cardButton.hidden = still;
  cardButton.onclick = () => hands.take("hello", cardButton);
  hands = {
    take(thing, from) {
      if (opened) close();
      if (pc.on) leanBack(false);
      asked = from ?? null;
      if (thing === "hello") { remember(); tidy.robbed(helloCard); toys.lift(helloCard); }
      reader.take(thing, thing === "hello" ? Object.assign(() => toys.settle(helloCard), { home: helloCard.home }) : undefined);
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
      links.replaceChildren(...reader.links().map((l) => el("a", { href: l.href, ariaLabel: l.text, ...(l.href.endsWith(".pdf") && { target: "_blank", rel: "noopener" }), onclick: (e) => { if (l.href.startsWith("#")) { e.preventDefault(); follow(l.href); } } })));
      const active = document.activeElement;
      const one = page === "letter" || page === "hello";
      back.hidden = one || !reader.spread;
      next.hidden = one || reader.spread === reader.last;
      if (active?.hidden) $("put").focus({ preventScroll: true });
    }
    reader.links().forEach(({ box: b }, i) => Object.assign(links.children[i].style, { transform: `translate(${b.x}px, ${b.y}px)`, width: `${b.w}px`, height: `${b.h}px` }));
  }

  // ---------- the old computer: you lean in, and the folders on its screen open
  const desk = $("pc"), glass = $("screen"), folders = $("folders"), win = $("window"), up = $("up"), inside = $("window-body"), sit = $("sit");
  let openFolder = null, fromSeat = null, landing = false;
  /** A picture as this computer would show it. */
  function pixels(src, alt, closer = 1, wide = 84, high = 84) {
    const c = el("canvas", { width: wide, height: high, role: "img", ariaLabel: alt }), i = new Image(), g = c.getContext("2d");
    i.onload = () => { const q = closer * Math.max(wide / i.width, high / i.height); g.drawImage(i, (wide - i.width * q) / 2, (high - i.height * q) / 2, i.width * q, i.height * q); changed(); };
    i.src = src;
    return c;
  }
  const part = (title, ...kids) => el("section", {}, ...(title ? [el("h3", { textContent: title })] : []), ...kids), line = (t) => el("p", { textContent: t });
  const WORK = [...Object.values(projects), ...otherProjects];
  const PICTURES = { Percy: () => [pixels("/textures/puppet.webp", "A paper robot arm")], SmartCane: () => [pixels("/real/smartcane-board.webp", "A hand holding a breadboard with a small microcontroller", 1.5)],
    // the photo of the crew is saved this small on purpose: nobody in it can be recognised
    "Hack Canada": () => [Object.assign(pixels("/photos/hackcanada-crew.webp", "The Hack Canada crew behind a desk, waving and making peace signs", 1, 150, 68), { className: "banner" }), pixels("/photos/hackcanada-stickers.webp", "A table covered in Hack Canada stickers, with an orange lanyard", 1, 128, 128)] };
  /** One project, in the same window. */
  function show(p) {
    $("window-title").textContent = p.title;
    $("path").textContent = `C:\\Adelynn\\projects\\${p.title}`;
    const pictures = PICTURES[p.title]?.() ?? [];
    inside.replaceChildren(part("", ...pictures, ...(p.subtitle ? [line(p.subtitle)] : []), ...p.text.map(line), line(`Made with ${p.stack}`), ...(p.link ? [el("p", {}, link(p.link.url, p.link.label))] : [])));
    inside.scrollTop = 0;
    up.hidden = false;
    up.onclick = () => { fill("projects", "projects"); [...inside.querySelectorAll("button")].find((b) => b.textContent === p.title).focus({ preventScroll: true }); };
    up.focus({ preventScroll: true });
  }
  const FILES = {
    about: () => [
      part("", pixels("/photos/portrait.webp", "Adelynn, drawn by hand"), ...profile.bio.map(line)),
      ...scraps.filter((s) => s.content.type === "ticket").map(({ content: c }) => part(c.company, line(`${c.job}, ${c.team}`), line(c.dates))),
      part("Research", line(profile.research.title), line(`${profile.research.where}, ${profile.research.dates}`)),
    ],
    // folders in a folder
    projects: () => [el("ul", { className: "files" }, ...WORK.map((p) => el("li", {}, el("button", { type: "button", textContent: p.title, onclick: () => show(p) }))))],
  };
  folders.append(...FOLDERS.map(({ id, name, x, y, w, h }) => {
    const b = id === "resume" ? Object.assign(link(profile.resumeUrl, name), { target: "_blank", rel: "noopener", ariaLabel: "resume (opens in a new tab)" }) : el("button", { type: "button", textContent: name });
    b.dataset.folder = id;
    b.style.cssText = `left:${(x / WIDE) * 100}%;top:${(y / HIGH) * 100}%;width:${(w / WIDE) * 100}%;height:${(h / HIGH) * 100}%`;
    if (id === "drawings") b.onclick = () => { leanBack(false); walkTo(1); };
    else if (id !== "resume") b.onclick = () => openWindow(id, name, b);
    return el("li", {}, b);
  }));
  // what you see is drawn again whenever something on the screen changes
  let stale = true, over = null;
  const point = (e) => { const now = e.type === "pointerleave" || e.pointerType === "touch" ? null : seen(glass, e.clientX, e.clientY); if (now !== over) { over = now; stale = true; glass.classList.toggle("on-button", !!over); } };
  glass.addEventListener("pointermove", point, { passive: true }); glass.addEventListener("pointerleave", point);
  // a click goes to what you see there
  glass.addEventListener("click", (e) => {
    if (!e.isTrusted || !e.detail) return;
    const meant = seen(glass, e.clientX, e.clientY);
    if (meant && !meant.contains(e.target)) { e.preventDefault(); e.stopImmediatePropagation(); meant.click(); }
  }, true);
  const changed = () => { stale = true; };
  for (const e of ["scroll", "pointerover", "pointerout", "pointerdown", "pointerup", "focusin", "focusout", "keyup", "transitionend"]) glass.addEventListener(e, changed, { capture: true, passive: true });
  new MutationObserver(changed).observe(glass, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["hidden"] });
  addEventListener("resize", changed);
  // START holds the same folders, and one way out
  const start = $("start"), menu = $("menu");
  start.style.cssText = `left:${(START.x / WIDE) * 100}%;top:${(START.y / HIGH) * 100}%;width:${(START.w / WIDE) * 100}%;height:${(START.h / HIGH) * 100}%`;
  const showMenu = (yes) => { menu.hidden = !yes; start.ariaExpanded = String(yes); };
  menu.append(...[...folders.querySelectorAll("button, a")].map((b) => el("li", {}, el("button", { type: "button", textContent: b.textContent, onclick: () => { showMenu(false); shut(); b.click(); } }))), el("li", {}, el("button", { type: "button", textContent: "shut down", onclick: () => leanBack() })));
  menu.querySelectorAll("button")[2].ariaLabel = "resume (opens in a new tab)";
  start.onclick = () => { showMenu(menu.hidden); if (!menu.hidden) menu.querySelector("button").focus({ preventScroll: true }); };
  glass.addEventListener("click", (e) => { if (!menu.hidden && !menu.contains(e.target) && e.target !== start) showMenu(false); });
  function fill(id, name) {
    $("window-title").textContent = name;
    $("path").textContent = `C:\\Adelynn\\${name}`;
    inside.replaceChildren(...FILES[id]());
    inside.scrollTop = 0;
    up.hidden = true;
  }
  function openWindow(id, name, from) {
    openFolder = from;
    fill(id, name);
    win.hidden = false;
    folders.inert = true;
    $("shut").focus({ preventScroll: true });
  }
  function shut() { if (win.hidden) return; win.hidden = true; folders.inert = false; openFolder?.focus({ preventScroll: true }); }
  function leanIn(from) {
    if (pc.on || walk.goal || walk.moving || reader.what) return;
    if (opened) close();
    fromSeat = from ?? sit;
    remember();
    pc.lean(true);
    desk.hidden = false;
    document.body.classList.add("seated");
    landing = true;
  }
  function leanBack(focus = true) {
    if (!pc.on) return;
    showMenu(false);
    shut();
    landing = false;
    pc.lean(false);
    desk.hidden = true;
    document.body.classList.remove("seated");
    if (focus) fromSeat.focus({ preventScroll: true });
  }
  go.pc = leanIn;
  sit.hidden = false;
  sit.onclick = () => leanIn(sit);
  $("shut").onclick = shut;
  $("stand").onclick = () => leanBack();
  addEventListener("keydown", (e) => { if (e.key === "Escape" && pc.on) { e.stopImmediatePropagation(); if (!menu.hidden) { showMenu(false); start.focus({ preventScroll: true }); } else if (win.hidden) leanBack(); else if (!up.hidden) up.click(); else shut(); } });

  // ---------- walking to the drawings, and taking one down
  const area = $("wall"), sheets = $("sheets"), [ways, inHand] = area.querySelectorAll("nav"), cornerButton = $("corner");
  let sheet = null, fromSheet = null;
  const others = Promise.all(STOPS.slice(1).map(async (s, i) => room.arrive(i + 1, await loadPlates(platesOf(s.name)))));
  sheets.append(...room.papers.map((d) => el("li", {}, el("button", { type: "button", ariaLabel: d.alt, onclick: () => take(d.n), onfocus: (e) => { sheet = e.target.matches(":focus-visible") ? d.n : null; }, onblur: () => { sheet = null; } }))));
  async function walkTo(n) {
    if (n < 0 || n >= STOPS.length || (n === walk.goal && !walk.moving)) return;
    if (opened) close();
    if (n) await others;
    if (reader.what || pc.on) return;
    putUp(false);
    const was = walk.goal;
    walk.go(n);
    document.body.classList.toggle("away", n > 0);
    area.hidden = n === 0;
    dial.hidden = n > 0;
    cornerButton.textContent = n === 2 ? "step back" : "round the corner";
    if (!n) $("to-wall").focus({ preventScroll: true }); else if (!was) cornerButton.focus({ preventScroll: true });
  }
  /** from: the button that gets the focus back. */
  function take(n) {
    fromSheet = sheets.children[n].firstChild;
    wall.take(n);
    $("sheet-text").textContent = room.papers[n].alt;
    ways.hidden = true; inHand.hidden = false;
    $("another").focus({ preventScroll: true });
    wall.fetch(order(n, 1));
  }
  const order = (n, by) => (n + by + room.papers.length) % room.papers.length;
  function putUp(focus = true) {
    if (wall.held === null) return;
    wall.putBack();
    $("sheet-text").textContent = "";
    ways.hidden = false; inHand.hidden = true;
    if (focus) fromSheet?.focus({ preventScroll: true });
  }
  go.drawings = () => walkTo(1);
  $("leave").onclick = () => walkTo(0);
  cornerButton.onclick = () => walkTo(walk.goal === 2 ? 1 : 2);
  $("tape-up").onclick = () => putUp();
  $("another").onclick = () => take(order(wall.held, 1));
  $("to-wall").hidden = false;
  addEventListener("keydown", (e) => {
    if (reader.what || opened || pc.on || e.metaKey || e.ctrlKey || e.altKey) return;
    if (wall.held !== null) { if (e.key === "Escape") putUp(); if (e.key === "ArrowRight") take(order(wall.held, 1)); if (e.key === "ArrowLeft") take(order(wall.held, -1)); return; }
    if (e.key === "ArrowUp") walkTo(walk.goal + 1);
    if (e.key === "ArrowDown") walkTo(walk.goal - 1);
    if (e.key === "Escape" && walk.goal) walkTo(0);
  });
  // one turn of the wheel is one place further, however long the wheel keeps spinning
  let quiet = 0;
  addEventListener("wheel", (e) => {
    const now = e.timeStamp, calm = now - quiet > 350;
    if (reader.what || opened || pc.on || wall.held !== null || press) return;
    if (walk.moving || !calm) { quiet = now; return; }
    if (Math.abs(e.deltaY) > 8) { quiet = now; walkTo(walk.goal + Math.sign(e.deltaY)); }
  }, { passive: true });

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
    if (pc.on) { if (pc.settled) leanBack(); return; }
    if (wall.held !== null) { if (wall.settled) putUp(); return; }
    if (reader.what) {
      const ray = room.ray(mouse.x, mouse.y);
      press = { reading: true, x: e.clientX, y: e.clientY, found: reader.under(ray, e.clientX, e.clientY) };
      reader.press(press.found, ray, e.clientX);
    } else {
      const thing = room.under(mouse.x, mouse.y);
      press = { x: e.clientX, y: e.clientY, name: thing?.name, paper: thing?.paper, toy: thing?.loose && toys.find(thing.loose), mode };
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
    else if (p.name === "drawing") { if (walk.goal) take(p.paper); else walkTo(1); }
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
    // away from the desk you look around less, and while you walk hardly at all
    if (walk.goal || walk.place) { const some = walk.moving ? 0.25 : wall.held !== null ? 0 : 1; if (!holding || walk.moving || !some) { wantYaw = x * 13 * some; wantPitch = y * 6 * some; } }
    if (pc.on) { wantYaw = -13; wantPitch = -9; }
    if (opened) { wantYaw = Math.min(right, still ? 0 : 13); wantPitch = -9; }
    const k = still ? 1 : 1 - Math.exp(-dt * 3.2);
    yaw += (wantYaw - yaw) * k;
    pitch += (wantPitch - pitch) * k;
    const eyes = eyesAt(walk.place), away = Math.min(1, walk.place * 4); // at the desk pitch already has its -9 in it
    cam.position.set(...eyes.at);
    cam.rotation.set((pitch + eyes.pitch + 9 * (1 - away)) * rad, -(yaw + eyes.yaw) * rad, 0);
    cam.updateMatrixWorld(true);
    pc.look();
  }
  /** Lays the invisible buttons over the switch and the card. */
  const corner = new Vector3();
  const paper = new Box3(), seat = new Box3().setFromObject(room.pc.group);
  function overlay() {
    lay(dial, room.boxes.dial);
    lay(sit, seat);
    if (still) return;
    lay(cardButton, paper.setFromObject(helloCard.mesh));
    const says = tidy.greeting ? "Take the card from Percy" : "Hello card";
    if (cardButton.ariaLabel !== says) cardButton.ariaLabel = says;
  }
  function lay(button, b) {
    const xs = [], ys = [];
    for (let i = 0; i < 8; i++) { corner.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).project(cam); xs.push(((corner.x + 1) * innerWidth) / 2); ys.push(((1 - corner.y) * innerHeight) / 2); }
    const l = Math.min(...xs), t = Math.min(...ys);
    Object.assign(button.style, { transform: `translate(${l}px, ${t}px)`, width: `${Math.max(...xs) - l}px`, height: `${Math.max(...ys) - t}px` });
  }

  /** The same for every sheet on the wall. Sheets that are out of view keep their button. */
  function cover() {
    for (const d of room.papers) {
      const xs = [], ys = [];
      let behind = false;
      for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { corner.set((u * d.w) / 2, (v * d.h) / 2, 0).applyMatrix4(d.matrix); behind ||= corner.clone().applyMatrix4(cam.matrixWorldInverse).z > -0.05; corner.project(cam); xs.push(((corner.x + 1) * innerWidth) / 2); ys.push(((1 - corner.y) * innerHeight) / 2); }
      const l = behind ? 0 : Math.min(...xs), t = behind ? 0 : Math.min(...ys);
      Object.assign(sheets.children[d.n].firstChild.style, { transform: `translate(${l}px, ${t}px)`, width: behind ? "1px" : `${Math.max(...xs) - l}px`, height: behind ? "1px" : `${Math.max(...ys) - t}px` });
    }
  }

  let t = 0, state = { asleep: true, wake: 0, open: 0 }, head = units(room.eyeAt()), flipped = -9, offFor = 0, before = "", knob = ANGLE[mode], spin = 0, wasOn = true;
  function frame(dt) {
    t += dt;
    walk.step(dt);
    room.walk(walk.place);
    pc.step(dt, hot === "pc");
    look(dt);
    if (pc.on) { const b = pc.box(); glass.style.cssText = `transform:translate(${b.x}px,${b.y}px);width:${b.w}px;height:${b.h}px;--px:${b.w / WIDE}px;visibility:${pc.settled ? "visible" : "hidden"}`; if (landing && pc.settled) { landing = false; folders.querySelector("button").focus({ preventScroll: true }); changed(); } if (stale && pc.settled) { stale = false; pc.show(glass, over); } } // not before: what is hidden cannot keep the focus
    room.setSecond(walk.light);
    const held = toys.held, reading = Boolean(reader.what);
    const taken = wall.held !== null, under = opened || reading || taken || pc.near || walk.moving || !mouse.in || press ? null : room.under(mouse.x, mouse.y);
    if (under?.name === "drawing" && walk.goal) wall.fetch(under.paper);
    hot = opened || reading || taken || pc.on ? null : (focused ?? sheet ?? (under?.name === "drawing" ? under.paper : under?.name) ?? null);
    const loose = under?.loose;
    if (!press?.held) { if (under && under.name !== "percy" && !holding) { wantYaw = yaw; wantPitch = pitch; } holding = Boolean(under) && under.name !== "percy"; } else holding = false;
    if (press?.name === "dial") holding = true;
    if (reading && !press) { found = mouse.in ? reader.under(room.ray(mouse.x, mouse.y), mouse.px, mouse.py) : null; reader.hover(found); }
    canvas.style.cursor = held || reader.dragging || (press?.name === "dial" && press.moved) ? "grabbing" : taken ? "pointer" : reading ? (found?.link || found?.kind === "edge" || (mouse.in && !found) ? "pointer" : found?.kind === "piece" ? "grab" : "") : loose || under?.name === "dial" ? "grab" : under && under.name !== "moth" && under.name !== "books" ? "pointer" : "";
    const say = held ? (toys.over ? "shh..." : "") : reading ? (found?.kind === "edge" ? "turn the page" : mouse.in && !found && reader.settled ? "put it back" : "") : taken || focused ? "" : under?.name === "drawing" ? (walk.goal ? "take it down" : "go and look") : under?.name === "dial" ? "turn me" : under?.name === "lamp" ? (life.on ? "turn off" : "turn on") : (under?.name === "hello" && tidy.greeting ? "for you" : NAMES[under?.name] ?? (loose && loose.name === "Project Hail Mary" ? NAMES.books : loose && !tried ? "pick me up" : under?.name === "percy" && state.asleep ? "zzz" : ""));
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
    if (!walk.goal) overlay();
    else if (!walk.moving) cover();

    // ---------- Percy
    const eye = room.eyeAt().toArray(), busy = reading || Boolean(opened) || pc.on;
    const arm = still ? null : tidy.step(dt, { awake: !life.on && state.wake > 0.9, asleep: life.on && state.wake < 0.05, still: busy || Boolean(held), tip: units(room.tip()).toArray(), frozen: life.on && state.open > 0.3 });
    toys.ghost = tidy.busy;
    if (tidy.greeting && (busy || held || walk.goal)) tidy.hurry();
    if (tidy.job?.step === "carry") remember();
    const lean = mouse.in || held ? new Vector3(mouse.x, mouse.y, 0.5).unproject(cam).sub(cam.position).normalize().multiplyScalar(still ? 0 : 0.28).add(cam.position).toArray() : cam.position.toArray();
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
    const turned = reader.step(dt, mouse, life.on, hot === "about", tidy.greeting && tidy.job.step !== "lower");
    leaf();
    wall.step(dt, mouse);
    const now = still ? `${state.wake}${state.open}${knob}` : "";
    room.draw(still ? 0 : t, !still || moved || turned || now !== before);
    before = now;
  }

  // tests move time themselves
  if (query.has("test")) window.room = Object.defineProperties({ ...room, frame, toys, moth, life, reader, tidy, wall, walk, pc }, { state: { get: () => state }, yaw: { get: () => yaw }, hot: { get: () => hot }, head: { get: () => head }, mode: { get: () => mode, set: setMode } });
  frame(1 / 60);
  frame(1 / 60);
  place.classList.add("ready");
  document.documentElement.dataset.room = "ready";
  others.then(() => { document.documentElement.dataset.places = "ready"; }).catch(() => { $("to-wall").hidden = true; });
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
  document.body.classList.remove("handed", "seated");
  $("take-card").hidden = $("sit").hidden = $("pc").hidden = true;
  place.classList.remove("ready");
  document.documentElement.dataset.room = "failed";
  hint.className = "said";
  hint.textContent = "Your browser can't draw the room, but all the links work.";
  dial.hidden = true;
}
start().catch((e) => { console.error(e); sorry(); });
