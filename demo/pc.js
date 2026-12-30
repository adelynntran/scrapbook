// The old computer: what is on its screen, and leaning in to use it. The folders are drawn here, pixel by pixel; the buttons
// that lie over them, and the windows they open, are ordinary HTML in index.html.
import * as T from "three";
import { K, GLASS } from "./scene.js";

/** The screen is this many pixels wide and high. */
export const WIDE = 400, HIGH = 300;
/** Where each folder is, with its name under it. */
export const FOLDERS = [["about", "about me", 22, 34], ["projects", "projects", 112, 34], ["resume", "resume", 22, 122], ["drawings", "drawings", 112, 122]].map(([id, name, x, y]) => ({ id, name, x, y, w: 78, h: 76 }));

const INK = "#1b1d28", PAPER = "#ece2c8", RED = "#a3282c", BRASS = "#d0a24a", SHADE = "#96702c", SEA = ["#1c2a38", "#2b4252", "#46636f", "#8aa5a4", "#ece2c8"];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

function paint(canvas) {
  canvas.width = WIDE; canvas.height = HIGH;
  const c = canvas.getContext("2d", { willReadFrequently: true }), box = (colour, x, y, w, h) => { c.fillStyle = colour; c.fillRect(x, y, w, h); };
  // the painted moon and sea of the room, in five colours
  const wave = (x, step, high) => high * Math.sqrt(1 - ((((x % step) + step) % step) / (step / 2) - 1) ** 2);
  for (let y = 0; y < HIGH; y++) for (let x = 0; x < WIDE; x++) {
    const d = Math.hypot(x - 292, y - 118), hole = [[262, 96, 17], [318, 84, 9], [326, 148, 20], [270, 156, 11], [296, 122, 6]].some(([a, b, q]) => Math.hypot(x - a, (y - b) * 1.08) < q);
    let v = 0.25 + (y / HIGH) * 0.9 + Math.max(0, 1 - (d - 84) / 90) * 0.55 * (d > 84);
    if (d < 84) v = hole ? 3.25 : 3.92 - Math.max(0, (d - 62) / 22) * 0.45;
    if (y > 214 - wave(x + 20, 58, 15)) v = 1.75 - (y - 200) * 0.006;
    if (y > 246 - wave(x, 70, 17)) v = 0.95 - (y - 230) * 0.006;
    box(SEA[Math.max(0, Math.min(4, Math.floor(v + (BAYER[(y % 4) * 4 + (x % 4)] + 0.5) / 16)))], x, y, 1, 1);
  }
  /** Letters without soft edges. */
  const text = (words, x, y, colour, middle) => {
    const t = Object.assign(document.createElement("canvas"), { width: WIDE, height: 20 }).getContext("2d", { willReadFrequently: true });
    t.font = '16px "DotGothic16"'; t.textBaseline = "top";
    const w = Math.round(t.measureText(words).width), left = middle ? Math.round(x - w / 2) : x;
    t.fillText(words, 0, 2);
    const { data } = t.getImageData(0, 0, w + 2, 20);
    c.fillStyle = colour;
    for (let i = 0; i < data.length / 4; i++) if (data[i * 4 + 3] > 110) c.fillRect(left + (i % (w + 2)), y + Math.floor(i / (w + 2)), 1, 1);
    return w;
  };
  box(PAPER, 0, 0, WIDE, 21); box(INK, 0, 21, WIDE, 1);
  box(RED, 9, 6, 9, 9); box(INK, 11, 8, 5, 5); box(PAPER, 13, 9, 2, 2); // Percy's eye
  text("Adelynn's computer", 26, 1, INK);
  const marks = {
    about: (x, y) => { box(INK, x + 5, y, 10, 3); box(INK, x + 3, y + 2, 14, 14); box(PAPER, x + 6, y + 6, 8, 8); box(INK, x + 6, y + 6, 8, 2); box(INK, x + 7, y + 10, 2, 1); box(INK, x + 11, y + 10, 2, 1); },
    projects: (x, y) => { box(RED, x + 3, y + 2, 14, 14); box("#d0595a", x + 3, y + 2, 14, 3); box("#6f171b", x + 14, y + 5, 3, 11); },
    resume: (x, y) => { box(PAPER, x + 4, y, 12, 16); for (const [k, w] of [[3, 6], [6, 8], [9, 8], [12, 5]]) box(INK, x + 6, y + k, w, 1); },
    drawings: (x, y) => { for (let k = 0; k < 11; k++) { box(RED, x + 5 + k, y + 11 - k, 3, 3); } box(PAPER, x + 4, y + 12, 3, 3); box(INK, x + 3, y + 14, 2, 2); },
  };
  for (const { id, name, x, y, w } of FOLDERS) {
    const l = x + (w - 54) / 2, t = y + 4;
    box(INK, l + 2, t, 22, 6); box(INK, l, t + 4, 54, 38); box(INK, l + 1, t + 42, 54, 2); // outline and shadow
    box(SHADE, l + 4, t + 2, 18, 5); box(SHADE, l + 2, t + 6, 50, 6); box(BRASS, l + 2, t + 11, 50, 29); box("#e6c274", l + 2, t + 11, 50, 2);
    marks[id](l + 17, t + 17);
    box(INK, x + 3, y + 52, w - 6, 20);
    text(name, x + w / 2, y + 51, PAPER, true);
  }
}

export async function createPC({ pc, cam, sit }, still) {
  await document.fonts.load('16px "DotGothic16"');
  const canvas = document.createElement("canvas");
  paint(canvas);
  const map = Object.assign(new T.CanvasTexture(canvas), { colorSpace: T.SRGBColorSpace, magFilter: T.NearestFilter, minFilter: T.LinearMipmapLinearFilter, anisotropy: 8 });
  const u = { map: { value: map }, glow: { value: 0 }, near: { value: 0 } };
  pc.screen.material = new T.ShaderMaterial({
    uniforms: u, toneMapped: false,
    vertexShader: "varying vec2 v;varying vec3 n,e;void main(){v=uv;n=normalMatrix*normal;vec4 q=modelViewMatrix*vec4(position,1.);e=-q.xyz;gl_Position=projectionMatrix*q;}",
    // the lines of the tube only show from close by, the corners are darker, and the window behind you shines in the glass
    fragmentShader: `uniform sampler2D map;uniform float glow,near;varying vec2 v;varying vec3 n,e;void main(){
      vec2 q=v*2.-1.;float corner=1.-.34*pow(max(abs(q.x),abs(q.y)),6.)-.1*dot(q,q)*.5;
      vec3 c=texture2D(map,v).rgb*corner*(.8+.14*glow+.12*near)*(1.-.09*near*step(.5,fract(v.y*${HIGH}.)));
      vec3 r=reflect(-normalize(e),normalize(n));vec2 w=abs(r.xy/max(.01,r.z)-vec2(.36,.34));
      c+=vec3(.045,.055,.06)*(1.-near)*(smoothstep(.13,.1,w.x)*smoothstep(.13,.1,w.y));
      gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}`,
  });
  const at = new T.Vector3(), turn = new T.Quaternion(), size = new T.Vector3(), corner = new T.Vector3();
  let want = 0, near = 0, glow = 0;
  const ease = (t) => t * t * (3 - 2 * t);
  return {
    /** Whether you are at the computer, or on your way to it. */
    get on() { return want === 1; },
    get near() { return near; },
    get settled() { return near === 1; },
    lean(yes) { want = yes ? 1 : 0; if (still) near = want; },
    step(dt, hot) {
      near = still ? want : near < want ? Math.min(1, near + dt / 1.05) : Math.max(want, near - dt / 0.85);
      glow += ((hot ? 1 : 0) - glow) * (still ? 1 : 1 - Math.exp(-dt * 12));
      u.glow.value = glow; u.near.value = ease(near);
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
