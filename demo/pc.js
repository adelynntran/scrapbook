// The old computer: what is on its screen, and leaning in to use it. The desktop is drawn here; the buttons
// that lie over them, and the windows they open, are ordinary HTML in index.html.
import * as T from "three";
import { K, GLASS } from "./scene.js";

/** Everything on the screen is measured on a sheet of 512 by 384. DOTS says how many dots the tube has for each of those: few enough to see them from close by. */
export const WIDE = 512, HIGH = 384;
const DOTS = 1, BAR = 26;
export const FONT = 'Arial, "Liberation Sans", Helvetica, sans-serif';
/** Where each folder is, with its name under it. */
export const FOLDERS = [["about", "about me"], ["projects", "projects"], ["resume", "resume"], ["drawings", "drawings"]].map(([id, name], i) => ({ id, name, x: 10, y: 10 + i * 84, w: 80, h: 76 }));
/** Where the button in the corner is. */
export const START = { x: 3, y: HIGH - BAR + 3, w: 64, h: BAR - 6 };

/** How much the picture bends towards its corners. */
const ROUND = 0.038;
/** The button or link that you see at a point of the window: the picture bends, the page under it does not. */
export function seen(page, x, y) {
  const b = page.getBoundingClientRect(), u = ((x - b.left) / b.width) * 2 - 1, v = ((y - b.top) / b.height) * 2 - 1;
  const at = document.elementFromPoint(b.left + ((u * (1 + ROUND * v * v) + 1) / 2) * b.width, b.top + ((v * (1 + ROUND * u * u) + 1) / 2) * b.height);
  const e = at?.closest("a, button"); return e && page.contains(e) ? e : null;
}
const INK = "#14151c", GREY = "#c3c2bd", LIGHT = "#f7f6f1", MID = "#87867f", RED = "#a3282c", BLUE = ["#0a1f86", "#3f78c4"];

/** What everything on the screen is made of. Edges always fall on whole dots. */
const snap = (v) => Math.round(v * DOTS) / DOTS;
function kit(c) {
  const box = (colour, x, y, w, h) => { const l = snap(x), t = snap(y); c.fillStyle = colour; c.fillRect(l, t, Math.max(1 / DOTS, snap(x + w) - l), Math.max(1 / DOTS, snap(y + h) - t)); };
  const text = (words, x, y, colour, size = 11, more = "", middle) => { c.font = `${more} ${size}px ${FONT}`; c.textAlign = middle ? "center" : "left"; c.textBaseline = "alphabetic"; c.fillStyle = colour; c.fillText(words, x, snap(y)); };
  /** Grey plastic with a light and a dark edge, standing out or pushed in. */
  const raised = (x, y, w, h, fill = GREY) => { box(INK, x, y, w, h); box(LIGHT, x, y, w - 1, h - 1); box(MID, x + 1, y + 1, w - 2, h - 2); box(fill, x + 1, y + 1, w - 3, h - 3); };
  const sunken = (x, y, w, h, fill = "#fff") => { box(LIGHT, x, y, w, h); box(MID, x, y, w - 1, h - 1); box(INK, x + 1, y + 1, w - 3, h - 3); box(fill, x + 2, y + 2, w - 4, h - 4); };
  const blue = (x, y, w, h) => { const g = c.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, BLUE[0]); g.addColorStop(1, BLUE[1]); box(g, x, y, w, h); };
  const cross = (x, y, q) => { c.strokeStyle = INK; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x - q, y - q); c.lineTo(x + q, y + q); c.moveTo(x + q, y - q); c.lineTo(x - q, y + q); c.stroke(); };
  return { box, text, raised, sunken, blue, cross };
}
const sheet = () => { const c = Object.assign(document.createElement("canvas"), { width: WIDE * DOTS, height: HIGH * DOTS }); c.getContext("2d").scale(DOTS, DOTS); return c; };

/** The desktop with nothing open. */
function desktop() {
  const canvas = sheet(), c = canvas.getContext("2d"), { box, text, raised, sunken, blue, cross } = kit(c);
  const windowAt = (title, x, y, w, h) => {
    raised(x, y, w, h);
    blue(x + 3, y + 3, w - 7, 15); text(title, x + 8, y + 14, "#fff", 10, "bold");
    [["_", 40], ["o", 28], ["x", 16]].forEach(([k, at]) => {
      const l = x + w - at, t = y + 5; raised(l, t, 12, 11);
      if (k === "_") box(INK, l + 3, t + 7, 5, 1.5); else if (k === "o") { box(INK, l + 2.5, t + 2, 6.5, 6); box(GREY, l + 3.5, t + 4, 4.5, 3); } else cross(l + 5.5, t + 5, 2.5);
    });
  };

  const sea = c.createLinearGradient(0, 0, WIDE, HIGH); sea.addColorStop(0, "#0d6d68"); sea.addColorStop(0.55, "#148a80"); sea.addColorStop(1, "#0c6a66");
  box(sea, 0, 0, WIDE, HIGH);

  // two windows that somebody left open. Percy uses this computer as well
  windowAt("Command Prompt", 206, 24, 286, 128);
  sunken(210, 44, 277, 103, "#050507");
  ["C:\\> percy.exe", "", "waking up ......... ok", "finding red cube ... ok", "still learning", "", "C:\\> _"].forEach((l, i) => { c.font = '10.5px "DotGothic16", monospace'; c.textAlign = "left"; c.fillStyle = "#d9dcd6"; c.fillText(l, 217, 59 + i * 13.2); });
  windowAt("percy.exe", 270, 236, 206, 88);
  const eye = (x, y, q) => { for (const [k, colour] of [[1, INK], [0.88, RED], [0.52, INK]]) { c.fillStyle = colour; c.beginPath(); c.arc(x, y, q * k, 0, 7); c.fill(); } box("#fff", x + q * 0.05, y - q * 0.32, q * 0.28, q * 0.28); };
  eye(296, 277, 13);
  text("Still learning", 320, 273, INK);
  sunken(319, 281, 144, 15);
  for (let i = 7; i < 12; i++) box(BLUE[0], 322 + i * 7, 284, 6, 9); // some blocks on their way across, not a percentage: Percy has no such number

  // the bar along the bottom
  box(LIGHT, 0, HIGH - BAR, WIDE, 1); box(GREY, 0, HIGH - BAR + 1, WIDE, BAR - 1);
  raised(START.x, START.y, START.w, START.h); eye(START.x + 13, START.y + 10, 6.5); text("START", START.x + 24, START.y + 14, INK, 10.5, "bold");
  for (const x of [73, 75]) { box(MID, x, HIGH - BAR + 5, 0.7, BAR - 9); box(LIGHT, x + 0.7, HIGH - BAR + 5, 0.7, BAR - 9); }
  [["Command Prompt", 80, 112], ["percy.exe", 196, 90]].forEach(([l, x, w]) => { raised(x, START.y, w, START.h); text(l, x + 8, START.y + 14, INK, 10); });
  sunken(WIDE - 74, START.y, 71, START.h, GREY);
  text(new Date().toLocaleTimeString("en-CA", { hour: "numeric", minute: "2-digit" }), WIDE - 38, START.y + 14, INK, 10, "", true);

  for (const { id, name, x, y, w } of FOLDERS) {
    folder(c, x + (w - 48) / 2, y + 5);
    MARKS[id](box, x + w / 2 - 9, y + 23);
    c.shadowColor = "rgba(0,30,30,.8)"; c.shadowBlur = 3 * DOTS; c.shadowOffsetY = DOTS * 0.6;
    text(name, x + w / 2, y + 62, "#fff", 12.5, "bold", true);
    c.shadowColor = "transparent"; c.shadowBlur = c.shadowOffsetY = 0;
  }
  return canvas;
}

/** Draws the open window and the menu as they are in the page: the page itself is there but cannot be seen, so that a keyboard and a
 *  screen reader find real buttons, and all that you see goes through the same glass. */
function mirror(c, page, over) {
  const { box, text, raised, sunken, blue, cross } = kit(c), all = page.getBoundingClientRect(), k = WIDE / all.width;
  const at = (e) => { const b = e.getBoundingClientRect(); return [(b.left - all.left) * k, (b.top - all.top) * k, b.width * k, b.height * k]; };
  const $ = (id) => page.querySelector(id), hot = (e) => e === over, ring = (e, colour) => { if (!e.matches(":focus-visible")) return; const [x, y, w, h] = at(e); for (const f of [[x, y, w, 1.6], [x, y + h - 1.6, w, 1.6], [x, y, 1.6, h], [x + w - 1.6, y, 1.6, h]]) box(colour, ...f); };
  const range = document.createRange();
  /** Every word where the page has it. */
  const words = (root, colour) => {
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n; (n = walk.nextNode());) {
      const style = getComputedStyle(n.parentElement), size = parseFloat(style.fontSize) * k;
      const put = (from, to) => {
        range.setStart(n, from); range.setEnd(n, to);
        const spots = range.getClientRects();
        if (spots.length > 1 && to - from > 1) { for (let i = from; i < to; i++) put(i, i + 1); return; }
        if (!spots.length) return;
        const [b] = spots, y = (b.top - all.top) * k;
        if (y > HIGH || y + b.height * k < 0) return;
        c.font = `${style.fontWeight} ${size}px ${FONT}`; c.textAlign = "left"; c.textBaseline = "alphabetic"; c.fillStyle = colour ?? style.color;
        const m = c.measureText("x"), x = (b.left - all.left) * k, base = snap(y + (b.height * k + m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2);
        c.fillText(n.data.slice(from, to), x, base);
        if (n.parentElement.closest("a")) box(c.fillStyle, x, base + 1.6, b.width * k + 1, 0.8);
      };
      for (const w of n.data.matchAll(/\S+/g)) put(w.index, w.index + w[0].length);
    }
  };
  for (const b of page.querySelectorAll("#folders > li > *")) { if (hot(b)) { const [x, y, w, h] = at(b); box("rgba(10,31,134,.3)", x, y, w, h); } ring(b, "#fff"); }
  ring($("#start"), INK);

  const win = $("#window");
  if (!win.hidden) {
    const [x, y, w, h] = at(win), head = win.querySelector("header");
    box("rgba(0,30,30,.4)", x + 4, y + 4, w, h); raised(x, y, w, h); blue(...at(head)); words(win.querySelector("h2"), "#fff");
    [...head.querySelectorAll("i"), $("#shut")].forEach((b, i) => {
      const [l, t, a, e] = at(b), mx = l + a / 2 - 0.5, my = t + e / 2 - 0.5; (b.matches(":active") ? sunken : raised)(l, t, a, e, b.id && hot(b) ? "#dddcd6" : GREY);
      if (!i) box(INK, mx - 3.5, my + 2, 6, 1.6); else if (i === 1) { box(INK, mx - 4, my - 3.5, 8, 7); box(GREY, mx - 3.2, my - 1.8, 6.4, 4.5); } else cross(mx, my, 3);
    });
    ring($("#shut"), BLUE[0]);
    const up = $("#up"); if (!up.hidden) { const b = at(up); (up.matches(":active") ? sunken : raised)(...b, hot(up) ? "#dddcd6" : GREY); words(up, INK); text("\u2190", b[0] + 8, b[1] + b[3] / 2 + 3.8, INK, 11.5); ring(up, BLUE[0]); }
    sunken(...at($("#path"))); words($("#path"), INK);
    const body = $("#window-body"), b = at(body); sunken(...b);
    c.save(); c.beginPath(); c.rect(b[0] + 2, b[1] + 2, b[2] - 4, b[3] - 4); c.clip();
    for (const e of body.querySelectorAll("section + section")) { const q = at(e); box(GREY, q[0], q[1], q[2], 0.8); }
    for (const e of body.querySelectorAll(".files button")) { const q = at(e); if (hot(e)) box("#d5dcf2", ...q); folder(c, q[0] + (q[2] - 48) / 2, q[1] + 5); }
    c.imageSmoothingEnabled = false;
    for (const e of body.querySelectorAll("canvas")) { const q = at(e); sunken(...q); c.drawImage(e, q[0] + 2, q[1] + 2, q[2] - 4, q[3] - 4); }
    words(body);
    for (const e of body.querySelectorAll("a, button")) ring(e, BLUE[0]);
    c.restore();
    if (body.scrollHeight > body.clientHeight + 1) { // its scroll bar
      const wide = 12, l = b[0] + b[2] - wide - 2, t = b[1] + 2, long = b[3] - 4, part = body.clientHeight / body.scrollHeight, size = Math.max(18, long * part);
      box("#e4e3de", l, t, wide, long); raised(l, t + (long - size) * (body.scrollTop / (body.scrollHeight - body.clientHeight)), wide, size);
    }
    ring(body, BLUE[0]);
  }
  const menu = $("#menu");
  if (!menu.hidden) {
    raised(...at(menu));
    for (const b of menu.querySelectorAll("button")) { const on = hot(b) || b.matches(":focus-visible"); if (on) box(BLUE[0], ...at(b)); words(b, on ? "#fff" : INK); }
    const [x, y, w] = at(menu.lastElementChild); box(MID, x, y, w, 0.8);
  }
}
/** A yellow folder of 48 by 38, open a little. */
function folder(c, x, y) {
  const shape = (colour, pts) => { c.fillStyle = colour; c.strokeStyle = "#5c4a10"; c.lineWidth = 1; c.lineJoin = "round"; c.beginPath(); pts.forEach(([a, b]) => c.lineTo(x + a, y + b)); c.closePath(); c.fill(); c.stroke(); };
  shape("#c9a22e", [[1, 36], [1, 4], [4, 1], [17, 1], [20, 5], [45, 5], [45, 36]]);
  shape("#fbfaf4", [[5, 30], [5, 7], [42, 7], [42, 30]]);
  const g = c.createLinearGradient(0, y + 10, 0, y + 37); g.addColorStop(0, "#ffec86"); g.addColorStop(1, "#efc944");
  shape(g, [[1, 37], [4, 11], [47.5, 11], [45, 37]]);
}
/** What is in it, 18 by 12. */
const MARKS = {
  about: (box, x, y) => { box(INK, x + 5, y - 2, 9, 3); box(INK, x + 3, y, 13, 11); box("#fff", x + 6, y + 3, 7, 7); box(INK, x + 6, y + 3, 7, 1.5); box(INK, x + 7, y + 6, 1.5, 1); box(INK, x + 10.5, y + 6, 1.5, 1); },
  projects: (box, x, y) => { box(RED, x + 4, y - 2, 12, 12); box("#d0595a", x + 4, y - 2, 12, 2.5); box("#6f171b", x + 13.5, y + 0.5, 2.5, 9.5); },
  resume: (box, x, y) => { box(MID, x + 4, y - 3, 12, 14); box("#fff", x + 4.7, y - 2.3, 10.6, 12.6); for (const [k, w] of [[0, 5], [2.5, 8], [5, 8], [7.5, 5]]) box(INK, x + 6, y + k, w, 1); },
  drawings: (box, x, y) => { for (let k = 0; k < 10; k++) box(RED, x + 5 + k, y + 8 - k, 3, 3); box("#f2dfba", x + 4, y + 9, 3, 3); box(INK, x + 3, y + 11, 2, 2); },
};
export async function createPC({ pc, cam, sit }, still) {
  await document.fonts.load('16px "DotGothic16"');
  const still0 = desktop(), canvas = sheet(), c = canvas.getContext("2d");
  c.drawImage(still0, 0, 0, WIDE, HIGH);
  const map = Object.assign(new T.CanvasTexture(canvas), { colorSpace: T.SRGBColorSpace, minFilter: T.LinearMipmapLinearFilter, anisotropy: 8 });
  const u = { map: { value: map }, glow: { value: 0 }, near: { value: 0 }, stripe: { value: 1 } };
  pc.screen.material = new T.ShaderMaterial({
    uniforms: u, toneMapped: false,
    // the glass is round. From close by its middle would come towards you and slide off the real buttons, so there only the picture is round
    vertexShader: "uniform float near;varying vec2 v;varying vec3 n,e;void main(){v=uv;n=normalize(normalMatrix*normal);vec4 q=modelViewMatrix*vec4(position.xy,position.z*(1.-near),1.);e=-q.xyz;gl_Position=projectionMatrix*q;}",
    fragmentShader: `uniform sampler2D map;uniform float glow,near,stripe;varying vec2 v;varying vec3 n,e;
    const vec2 D=vec2(${WIDE * DOTS}.,${HIGH * DOTS}.);
    /** Square dots with a soft edge. */
    vec3 dots(vec2 p){vec2 a=p*D,w=max(fwidth(a),1e-4),i=floor(a),f=a-i;return texture2D(map,(i+.5+clamp((f-.5)/min(w*1.15,1.),-.5,.5))/D).rgb;}
    float grain(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
    void main(){
      vec2 q=v*2.-1., p=q*(1.+${ROUND}*q.yx*q.yx), t=p*.5+.5;
      vec2 past=smoothstep(vec2(1.004),vec2(.992),abs(p)); float edge=past.x*past.y*smoothstep(.0,.012,1.-pow(pow(abs(q.x),14.)+pow(abs(q.y),14.),1./14.)+.004);
      vec2 off=vec2(.0009*p.x*near,0.);
      vec3 c=vec3(dots(t+off).r,dots(t).g,dots(t-off).b);                                    // the three colours never meet exactly in the corners
      c=c*.8+.13*texture2D(map,t,2.8).rgb*c+.04*texture2D(map,t,4.).rgb;                        // light things glow a little
      vec2 a=t*D; float tall=1./max(fwidth(a.y),1e-4);
      c*=1.-.24*near*smoothstep(1.4,2.6,tall)*pow(abs(fract(a.y)-.5)*2.,2.);                    // the dark lines between the rows
      float s=mod(floor(gl_FragCoord.x/stripe),3.); vec3 rgb=vec3(s<.5?1.:0.,s>.5&&s<1.5?1.:0.,s>1.5?1.:0.);
      c*=mix(vec3(1.),.82+.42*rgb,near*.75);                                                    // red, green and blue stripes
      c*=1.+.05*sin(6.2832*(9.*(1.-t.y)+2.3*cos(6.2832*(t.x*.92-.22))));                       // the arcs where the stripes do not agree
      c*=1.+.07*(grain(floor(a))-.5);
      float d=dot(q,q); c*=(1.06-.2*d*.5-.3*pow(d*.5,3.))*(.84+.12*glow+.16*near);             // darker where the glass bends away
      c=mix(c,c*vec3(.94,.95,1.04)+vec3(.004,.005,.012),.6);
      // the room in the glass: a pale window, bent, and a soft light along the upper edge
      vec3 m=normalize(vec3(q*vec2(.42,.34),1.)), r=reflect(vec3(q*vec2(.3,.24),-1.),m); vec2 w=abs(vec2(r.x+.62+.12*r.y*r.y,r.y-.52+.1*r.x*r.x)); 
      float pane=smoothstep(.2,.15,w.x)*smoothstep(.17,.12,w.y)*(1.-.6*smoothstep(.02,.008,min(w.x,w.y)));
      c+=vec3(.045,.055,.062)*pane*(1.-.45*near)+vec3(.02,.024,.028)*pow(max(0.,q.y),3.)*(1.-q.x*q.x);
      gl_FragColor=vec4(c*edge+vec3(.004,.004,.006)*(1.-edge),1.);\n#include <colorspace_fragment>\n}`,
  });
  const at = new T.Vector3(), turn = new T.Quaternion(), size = new T.Vector3(), corner = new T.Vector3();
  let want = 0, near = 0, glow = 0;
  const ease = (t) => t * t * (3 - 2 * t);
  return {
    /** Shows what is open in the page. */
    show(page, over) { c.drawImage(still0, 0, 0, WIDE, HIGH); if (page) mirror(c, page, over); map.needsUpdate = true; },
    /** Whether you are at the computer, or on your way to it. */
    get on() { return want === 1; },
    get near() { return near; },
    get settled() { return near === 1; },
    lean(yes) { want = yes ? 1 : 0; if (still) near = want; },
    step(dt, hot) {
      near = still ? want : near < want ? Math.min(1, near + dt / 1.05) : Math.max(want, near - dt / 0.85);
      glow += ((hot ? 1 : 0) - glow) * (still ? 1 : 1 - Math.exp(-dt * 12));
      u.glow.value = glow; u.near.value = ease(near); u.stripe.value = Math.max(1, Math.round(Math.min(devicePixelRatio, 1.75)));
    },
    /** Brings your eyes from where they are to the screen, square in front of it. */
    look() {
      const k = ease(near);
      sit(k);
      if (!near) return;
      const half = Math.tan((cam.fov * Math.PI) / 360), h = GLASS.h * K, w = GLASS.w * K;
      const far = Math.max(h / (0.76 * 2 * half), w / (0.84 * 2 * half * cam.aspect));
      pc.screen.matrixWorld.decompose(at, turn, size);
      at.add(corner.set(0, -0.045 * 2 * half * far, far + 0.004).applyQuaternion(turn)); // a little low, which leaves room for the button
      cam.position.lerp(at, k); cam.quaternion.slerp(turn, k);
      cam.updateMatrixWorld(true);
    },
    /** Where the screen is in the window, in pixels. */
    box() {
      const [a, b] = [[-1, 1], [1, -1]].map(([x, y]) => { corner.set((x * GLASS.w) / 2, (y * GLASS.h) / 2, 0); pc.screen.localToWorld(corner).project(cam); return [((corner.x + 1) * innerWidth) / 2, ((1 - corner.y) * innerHeight) / 2]; });
      return { x: a[0], y: a[1], w: b[0] - a[0], h: b[1] - a[1] };
    },
  };
}
