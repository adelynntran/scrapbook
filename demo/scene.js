// The set: a table in front of a painted moon and sea, built by hand, a bit crooked. Lamp in real units.
// bake.js photographs it with all its light. live.js only needs its shapes, plus everything that moves in full.
import * as T from "three";
import { RoundedBoxGeometry as RB } from "three/addons/geometries/RoundedBoxGeometry.js";
import letters from "./letters.json";
import { DRAWINGS, fileOf, hangs, paperOf, TAPES, tapeOf } from "./drawings.js";
import { STOPS } from "./panorama.js";

const V = (...a) => new T.Vector3(...a), rad = (x) => (x * Math.PI) / 180;
/** How wide the street light has to open to fill the window. */
export const BEAM = rad(9.6);
/** Where your eyes are when you sit at the desk. */
export const EYES = V(...STOPS[0].at), EXPOSURE = 0.033;
/** The set is measured in units of 8.5 cm, from the middle of the table top. */
export const K = 0.085, TABLE = 0.74;
/** The desk top in those units, and where the lamp stands on it. */
export const DESK = { w: 1.4 / K, d: 0.6 / K }, LETTER = { x: -6.85, z: 0.55, turn: 0.12 },
  /** The card that Percy hands you, and where it lies afterwards. grip: how far above its middle Percy holds it. */
  HELLO = { w: 3.05, h: 2.1, x: -4.85, z: 2.36, turn: 0.05, grip: 0.94 }, LAMP_AT = { x: -3.55, z: -2.3, turn: -0.95, tilt: 0.19, button: 0.75 },
  /** The old computer, how big its screen is, and how much light comes out of it. */
  PC_AT = { x: -6.45, z: -1.9, turn: 0.24, top: 3.2 }, GLASS = { w: 2.3, h: 1.725, cd: 2.3, colour: [0.72, 1.02, 1.12] };
export const toWorld = (x, y, z) => V(x * K, TABLE + y * K, z * K);

// ---------- light bookkeeping. Point lights with a negative distance are soft patches that shine one way
export const vplN = Array.from({ length: 16 }, () => V(0, 1, 0));
T.ShaderChunk.lights_pars_begin = T.ShaderChunk.lights_pars_begin
  .replace("uniform vec3 ambientLightColor;", "uniform vec3 ambientLightColor;\nuniform vec3 vplN[16];")
  .replace("light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );",
    `if(pointLight.distance<0.){vec3 n=vplN[int(-pointLight.distance-.5)];light.color*=max(0.,dot(-light.direction,(viewMatrix*vec4(n,0.)).xyz))/max(lightDistance*lightDistance,pointLight.distance<-2.5?.22:.05);}
     else light.color*=1./max(lightDistance*lightDistance,.0004);`);
// the surroundings are only for mirror-like reflections, never for light
T.ShaderChunk.envmap_physical_pars_fragment = T.ShaderChunk.envmap_physical_pars_fragment.replace("return PI * envMapColor.rgb * envMapIntensity;", "return vec3(0.);");
T.Material.prototype.onBeforeCompile = function (s) { s.uniforms.vplN = { value: vplN }; };

/** Colour of a black body, as linear sRGB. */
const body = (k) => {
  const t = k / 100;
  const c = [t <= 66 ? 255 : 329.7 * (t - 60) ** -0.1332, t <= 66 ? 99.47 * Math.log(t) - 161.12 : 288.12 * (t - 60) ** -0.0755, t >= 66 ? 255 : t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04];
  return c.map((v) => { v = Math.min(255, Math.max(0, v)) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
};
const white = body(3050);
/** The same with luminance 1, seen by a camera set for a warm room. */
export const tint = (k) => {
  const c = body(k).map((v, i) => (v / white[i]) * [1, 0.95, 1][i]), l = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  return new T.Color(...c.map((v) => v / l));
};
/** 550 lumens is the bulb that is sold with this lamp. */
export const FULL = 550, LAMP = { level: 1, lumens: FULL, kelvin: 2700, bulbR: 0.017 };
/** A filament's light goes roughly with the eighth power of its temperature, so a dim lamp is a red lamp. */
export const heat = (l) => { LAMP.level = l; LAMP.lumens = FULL * l; LAMP.kelvin = Math.max(1000, 2700 * Math.max(l, 1e-4) ** (1 / 8)); };
heat(1);
/** The light in the street behind you. It comes in through the window at your back. */
export const STREET = { cd: 8500, kelvin: 3900, at: V(2.2, 3.15, 10.9), aim: V(0.06, 1.17, -0.72) };
/** A second lamp hangs over the place where you look at the drawings. */
export const SECOND = { at: V(1.18, 2.17, 0.02), lumens: 760 };
export const lampC = tint(2700), streetC = tint(STREET.kelvin);

/** Percy's joints in degrees. Asleep, with its head hanging by the lamp, and up, leaning over the table to look at you. */
export const SLEEP = [-32, -36, 146, 48, 6], AWAKE = [-10, -13, 84, 32, 0];

/** What shiny things see: a dim room and a bright table (lamp), and a window (street). */
export function surroundings(r, lamp, street) {
  const e = new T.Scene();
  e.background = new T.Color(0.42, 0.34, 0.3).multiplyScalar(lamp);
  const pane = (c, w, h, p) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: c, side: 2 })); m.position.set(...p); m.lookAt(0, 0, 0); e.add(m); };
  pane(lampC.clone().multiplyScalar(20 * lamp), 1.3, 0.7, [0, -0.6, 0.2]);
  for (const x of [-0.2, 0.2]) for (const y of [0.35, 0.8]) pane(streetC.clone().multiplyScalar(2.6 * street), 0.36, 0.4, [0.4 + x, y, 1.6]);
  return new T.PMREMGenerator(r).fromScene(e, 0.015).texture;
}

/** live: shapes only for what stands still, because the photographs already hold its colours. */
export async function build(live) {
  let full = !live;
  /** Things that move need their real surfaces in both cases. */
  const whole = (f) => { const was = full; full = true; const x = f(); full = was; return x; };
  const image = (url) => new T.TextureLoader().loadAsync(url).then((t) => Object.assign(t, { colorSpace: T.SRGBColorSpace, anisotropy: 8 }));
  const need = (url) => (live ? null : image(url));
  await Promise.all([document.fonts.load('40px "Felt Pen"'), document.fonts.load("40px Pen"), document.fonts.load("40px Pencil")]);
  const [moth, seal, me, tagT, note, torn] = await Promise.all([
    image("/real/moth.webp"), ...["textures/seal", "photos/portrait", "textures/tag"].map((n) => need(`/${n}.webp`)), image("/textures/torn-label.webp"), image("/textures/torn-note.webp")]);

  const s = new T.Scene(), set = new T.Group();
  set.position.y = TABLE;
  set.scale.setScalar(K);
  s.add(set);

  // ---------- surfaces: colour, roughness and bumps from one shared noise
  let seed = 11;
  const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const N = 256, grid = Float32Array.from({ length: N * N }, R);
  const vn = (x, y, p) => { const X = Math.floor(x), Y = Math.floor(y); let a = x - X, b = y - Y; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const g = (i, j) => grid[(((j % p) + p) % p) % N * N + (((i % p) + p) % p) % N]; return (g(X, Y) * (1 - a) + g(X + 1, Y) * a) * (1 - b) + (g(X, Y + 1) * (1 - a) + g(X + 1, Y + 1) * a) * b; };
  const fbm = (u, v, f, o = 5) => { let t = 0, a = 0.5, p = f; for (let i = 0; i < o; i++) { t += a * vn(u * p, v * p, p); a *= 0.5; p *= 2; } return t; };
  const fields = {};
  const field = (S, f, k) => (fields[`${S}_${f}_${k}`] ??= (() => { const a = new Float32Array(S * S); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) a[y * S + x] = k === 0 ? fbm(x / S, y / S, f) : k === 1 ? fbm(x / S + 0.37, y / S + 0.11, f, 3) : fbm(x / S + 0.7, y / S + 0.2, 3, 4); return a; })());
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const map = (S, data, srgb) => { const c = document.createElement("canvas"); c.width = c.height = S; const x = c.getContext("2d"), im = x.createImageData(S, S); im.data.set(data); x.putImageData(im, 0, 0); const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t; };
  const ends = (w, k = 1) => (u, v) => k * Math.max(0, 1 - Math.min(v, 1 - v) / w), edges = (w, k = 1) => (u, v) => k * Math.max(0, 1 - Math.min(v, 1 - v, u, 1 - u) / w);
  /** Paint over an undercoat. wear(u, v) says where hands and knocks have been. Brush strokes run along u. */
  function painted(o) {
    if (!full) return new T.MeshBasicMaterial();
    const { paint, under = "#3a2f35", wear = () => 0, rough = 0.42, dirt = 0.35, size = 512, f = 6, bump = 1, art, metal = 0, height, mott = 0.1, brush = 0, m: extra = {} } = o;
    const S = size, P = hex(paint), U = hex(under);
    let A;
    if (art) { const c = document.createElement("canvas"); c.width = c.height = S; const x = c.getContext("2d"); x.fillStyle = paint; x.fillRect(0, 0, S, S); art(x, S, S); A = x.getImageData(0, 0, S, S).data; }
    const F0 = field(S, f, 0), F1 = field(S, 24, 1), F2 = field(S, 3, 2), col = new Uint8ClampedArray(S * S * 4), rg = col.slice(), bp = col.slice();
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const u = x / S, v = 1 - y / S, i = (y * S + x) * 4, k = y * S + x, n = F0[k], m = F1[k], g = F2[k];
      const w = Math.min(1, wear(u, v)), q = n * 0.55 + m * 0.45, lim = 0.2 + 0.3 * w, c = w > 0 && q < lim, near = w > 0 && q < lim + 0.02;
      const st = brush ? vn(u * 5 + n * 1.5, v * 150, 256) - 0.5 : 0;
      const dz = 1 - dirt * Math.max(0, (g - 0.38) * 2.4), mo = 1 - mott * 0.6 + mott * m * 1.3 + st * brush;
      for (let a = 0; a < 3; a++) { const b = A ? A[i + a] : P[a]; col[i + a] = (c ? U[a] * (0.75 + 0.5 * m) : (near ? b * 1.1 : b * (1 + 0.16 * w)) * mo) * dz; }
      col[i + 3] = rg[i + 3] = bp[i + 3] = 255;
      rg[i + 1] = (c ? 0.74 : rough - 0.1 * w + 0.5 * Math.max(0, g - 0.36) + (m - 0.45) * 0.12 + st * 0.25) * 255;
      rg[i + 2] = (c ? metal : 0) * 255;
      bp[i] = bp[i + 1] = bp[i + 2] = (height ? height(u, v) : 0.6) * 200 + (c ? -46 : 0) + m * 22 + st * 60;
    }
    const rm = map(S, rg);
    return new T.MeshPhysicalMaterial({ map: map(S, col, 1), roughnessMap: rm, metalnessMap: rm, roughness: 1, metalness: 1, bumpMap: map(S, bp), bumpScale: bump * K * 1.6, ...extra });
  }
  const rep = (m, x, y, ox = 0, oy = 0) => { m = m.clone(); for (const k of ["map", "roughnessMap", "metalnessMap", "bumpMap"]) if (m[k]) { m[k] = m[k].clone(); m[k].repeat.set(x, y); m[k].offset.set(ox, oy); m[k].needsUpdate = true; } return m; };
  /** For plywood shapes, whose texture is measured in units from their middle. */
  const flat = (m, w, h) => rep(m, 1 / w, 1 / h, 0.5, 0.5);
  const M = (color, o = {}) => new T.MeshPhysicalMaterial({ color, roughness: 0.6, ...o });
  const add = (g, m, p = [0, 0, 0], par = set, rot) => { const x = new T.Mesh(g, m); x.position.set(...p); if (rot) x.rotation.set(...rot); x.castShadow = x.receiveShadow = true; par.add(x); return x; };
  const tex = (w, h, f) => { if (!full) return null; const c = document.createElement("canvas"); c.width = w; c.height = h; f(c.getContext("2d"), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
  const lathe = (p, m, at, par, rot, n = 44) => add(new T.LatheGeometry(p.map((q) => new T.Vector2(...q)), n), m, at, par, rot);
  const tube = (pts, q, m, par = set, n = 60) => add(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => V(...p))), n, q, 10), m, [0, 0, 0], par);
  const group = (p, par = set, ry = 0, name = "") => { const g = new T.Group(); g.position.set(...p); g.rotation.y = ry; g.name = name; par.add(g); return g; };
  /** Paper and stickers, a hair above whatever they lie on. */
  const sheet = (w, h, t, p, par, rot, o = {}) => { const m = add(new T.PlaneGeometry(w, h), new T.MeshPhysicalMaterial({ map: t, transparent: true, alphaTest: 0.4, side: 2, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -2, ...o }), p, par, rot); m.castShadow = false; return m; };

  const steel = M("#8f8a8c", { metalness: 1, roughness: 0.36 }), brass = M("#b98a45", { metalness: 1, roughness: 0.34 }), rubber = M("#19161c", { roughness: 0.78 }), pin = M("#96252a", { roughness: 0.3, clearcoat: 1 });
  const [iron, enam, red, blue] = whole(() => [
    painted({ paint: "#2b262e", under: "#6a5a52", wear: ends(0.07, 0.8), rough: 0.46, dirt: 0.2, metal: 0.6, size: 256 }),
    painted({ paint: "#e2d7bf", under: "#5b4238", wear: ends(0.12, 0.85), f: 9, rough: 0.28, dirt: 0.42, metal: 0.5, bump: 1.4, m: { clearcoat: 0.5, clearcoatRoughness: 0.3 } }),
    painted({ paint: "#96252a", under: "#4a3a38", wear: ends(0.05, 0.9), f: 12, rough: 0.28, dirt: 0.3, metal: 0.5, size: 256, m: { clearcoat: 0.6, clearcoatRoughness: 0.25 } }),
    painted({ paint: "#5d757d", under: "#d9cfbd", wear: (u, v) => (v > 0.55 && v < 0.68 ? 0.62 * (1 - Math.abs(v - 0.615) / 0.065) : ends(0.03, 0.5)(u, v)), f: 14, rough: 0.24, dirt: 0.4, metal: 0.5, size: 256 }),
  ]);
  const raw = M("#9a7650", { roughness: 0.8 });

  // ---------- the room, in metres
  const X0 = -1.95, X1 = 1.85, Z0 = -8.5 * K, Z1 = 2.7, TOP = 2.6, RAIL = TABLE + 3.55 * K;
  const WIN = { x0: -0.36, x1: 1.74, y0: 1.02, y1: 2.24 };
  const box = (x0, x1, y0, y1, z0, z1, m, q) => add(q ? new RB(x1 - x0, y1 - y0, z1 - z0, 3, q) : new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m, [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], s);
  const plaster = painted({ paint: "#a9b0ae", under: "#8b9290", mott: 0.14, rough: 0.86, dirt: 0.34, size: 1024, f: 5, bump: 1.6, brush: 0.05 });
  const groove = (u) => { const t = (u * 8) % 1; return t < 0.05 || t > 0.95 ? 0 : 0.62; };
  const boards = painted({ paint: "#6b3844", under: "#a58f86", wear: (u, v) => 0.3 * Math.exp(-(((v - 0.42) / 0.05) ** 2)), rough: 0.5, dirt: 0.4, size: 1024, f: 8, bump: 4, height: groove });
  const cream = painted({ paint: "#d3c8b0", under: "#8b7355", wear: (u, v) => 0.05 + ends(0.04, 0.25)(u, v), f: 10, rough: 0.45, dirt: 0.35, brush: 0.08 });
  const floor = painted({ paint: "#7a5a44", under: "#4b382e", mott: 0.3, rough: 0.42, dirt: 0.5, size: 1024, f: 14, bump: 2, brush: 0.16, wear: () => 0.05, height: (u, v) => ((v * 9) % 1 < 0.035 ? 0 : 0.62) });
  const wall = (w, p, ry, holes) => {
    const up = TOP - RAIL;
    if (!holes) add(new T.PlaneGeometry(w, up), rep(plaster, w / 1.6, up / 1.6), [p[0], RAIL + up / 2, p[1]], s, [0, ry, 0]);
    add(new T.PlaneGeometry(w, RAIL), rep(boards, w / 0.95, 1), [p[0], RAIL / 2, p[1]], s, [0, ry, 0]);
  };
  wall(X1 - X0, [(X0 + X1) / 2, Z0], 0);
  wall(Z1 - Z0, [X0, (Z0 + Z1) / 2], Math.PI / 2);
  add(new T.PlaneGeometry(X1 - X0 + 0.4, 3.6), rep(floor, 1.6, 1.6), [0, 0, 1], s, [-Math.PI / 2, 0, 0]);
  box(X0 - 0.1, X1 + 0.1, TOP, TOP + 0.05, Z0 - 0.1, Z1 + 0.1, M("#8d959a", { roughness: 0.9 }));
  // closed on the outside, so that no light gets in except through the window
  const shell = M("#7d8488", { roughness: 0.9 });
  box(X0 - 0.12, X0 - 0.002, 0, TOP, Z0, Z1, shell); box(X0 - 0.1, X1 + 0.1, 0, TOP, Z0 - 0.12, Z0 - 0.002, shell);
  box(X0, WIN.x0, 0, TOP, Z1, Z1 + 0.1, shell); box(WIN.x1, X1 + 0.1, 0, TOP, Z1, Z1 + 0.1, shell); box(WIN.x0, WIN.x1, 0, WIN.y0, Z1, Z1 + 0.1, shell); box(WIN.x0, WIN.x1, WIN.y1, TOP, Z1, Z1 + 0.1, shell);
  { // the window: you never see it, only what its bars and the tree outside do to the light
    const ym = 1.62;
    for (const x of [0.16, 0.69, 1.22]) box(x - 0.017, x + 0.017, WIN.y0, WIN.y1, Z1 + 0.02, Z1 + 0.06, shell); box(WIN.x0, WIN.x1, ym - 0.022, ym + 0.022, Z1 + 0.02, Z1 + 0.06, shell);
    for (const [pts, q] of [[[[0.2, 1.1, 3.6], [0.55, 1.5, 3.55], [0.75, 1.95, 3.6], [1.2, 2.35, 3.6]], 0.02], [[[0.62, 1.66, 3.57], [0.95, 1.74, 3.6], [1.3, 1.98, 3.6], [1.6, 2.02, 3.6]], 0.011], [[[0.68, 1.8, 3.57], [0.66, 2.05, 3.6], [0.8, 2.4, 3.6]], 0.01], [[[1.02, 1.79, 3.6], [1.2, 1.7, 3.6], [1.5, 1.72, 3.6]], 0.007]]) tube(pts, q, rubber, s, 30);
  }
  // right wall with a door that is not quite shut
  const DR = { z0: 0.12, z1: 0.94, y: 2.02 };
  box(X1, X1 + 0.1, 0, TOP, Z0 - 0.1, DR.z0, shell); box(X1, X1 + 0.1, 0, TOP, DR.z1, Z1 + 0.1, shell); box(X1, X1 + 0.1, DR.y, TOP, DR.z0, DR.z1, shell);
  for (const [a, b] of [[Z0, DR.z0], [DR.z1, Z1]]) wall(b - a, [X1 - 0.002, (a + b) / 2], -Math.PI / 2);
  {
    const hall = M("#4d4a48", { roughness: 0.9 });
    box(X1 + 1, X1 + 1.1, 0, TOP, Z0, Z1, hall); box(X1 + 0.1, X1 + 1.1, -0.05, 0, Z0, Z1, hall); box(X1 + 0.1, X1 + 1.1, TOP, TOP + 0.05, Z0, Z1, hall); box(X1 + 0.1, X1 + 1.1, 0, TOP, Z0 - 0.1, Z0, hall); box(X1 + 0.1, X1 + 1.1, 0, TOP, Z1, Z1 + 0.1, hall);
    for (const [z0, z1, y0, y1] of [[DR.z0 - 0.09, DR.z0, 0, DR.y + 0.09], [DR.z1, DR.z1 + 0.09, 0, DR.y + 0.09], [DR.z0, DR.z1, DR.y, DR.y + 0.09]]) box(X1 - 0.022, X1 + 0.004, y0, y1, z0, z1, cream, 0.004);
    const g = group([X1 + 0.02, 0, DR.z1 - 0.01], s, Math.PI - rad(28));
    add(new RB(0.036, 2, 0.8, 3, 0.004), cream, [0, 1.01, 0.4], g);
    for (const [y, h] of [[0.5, 0.7], [1.45, 0.86]]) add(new RB(0.048, h, 0.54, 3, 0.01), cream, [0, y, 0.4], g);
    for (const k of [-1, 1]) lathe([[0, 0], [0.024, 0], [0.012, 0.012], [0.012, 0.03], [0.027, 0.045], [0.026, 0.06], [0, 0.068]], brass, [k * 0.02, 1, 0.74], g, [0, 0, (-k * Math.PI) / 2]);
  }
  // the rail along the wall is a ledge deep enough to stand things on
  box(X0, X1, RAIL - 0.03, RAIL + 0.018, Z0, Z0 + 0.075, rep(cream, 6, 0.25), 0.008); box(X0, X0 + 0.03, RAIL - 0.03, RAIL + 0.018, Z0, Z1, rep(cream, 6, 0.25), 0.008); box(X0, X1, 0, 0.13, Z0, Z0 + 0.02, rep(cream, 6, 0.4), 0.005); box(X0, X0 + 0.02, 0, 0.13, Z0, Z1, rep(cream, 6, 0.4), 0.005);

  // ---------- the backdrop: a moon and two rows of waves, cut from plywood and held off the wall
  const ply = (sh, m, p, rot, depth = 0.2) => add(new T.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2, curveSegments: 48 }), [m, raw], p, set, rot);
  const moonM = painted({ paint: "#d6cbb2", under: "#8d6d4b", wear: (u, v) => { const q = Math.hypot(u - 0.5, v - 0.5) * 2; return q > 0.88 ? Math.min(0.5, (q - 0.88) * 7) : 0; }, rough: 0.6, dirt: 0.5, size: 1024, f: 18, bump: 2, brush: 0.12, art: (c) => {
    for (const [x, y, q] of [[330, 300, 120], [640, 240, 60], [700, 640, 150], [360, 700, 85], [210, 500, 46], [560, 470, 40], [850, 420, 48], [520, 890, 60]]) {
      c.fillStyle = "rgba(112,108,112,.32)"; c.beginPath(); for (let i = 0; i <= 26; i++) { const a = (i / 26) * 6.283, z = q * (0.94 + 0.09 * Math.sin(a * 3 + x)); c.lineTo(x + Math.cos(a) * z, y + Math.sin(a) * z * 0.92); } c.fill();
      c.strokeStyle = "rgba(70,62,70,.5)"; c.lineCap = "round"; c.lineWidth = 7; c.beginPath(); c.ellipse(x, y, q, q * 0.92, 0.3, 2.3, 5.4); c.stroke();
    } } });
  const mo = new T.Shape();
  for (let i = 0; i <= 90; i++) { const a = (i / 90) * Math.PI * 2, q = 5.1 + 0.05 * Math.sin(a * 5) + 0.035 * Math.sin(a * 11 + 1); mo[i ? "lineTo" : "moveTo"](Math.cos(a) * q, Math.sin(a) * q); } // sawn by hand
  ply(mo, flat(moonM, 10.4, 10.4), [4.9, 5.2, -7.45], [0, 0, -0.05]);
  for (const [x, y] of [[8.9, 6.2], [1.0, 7.3]]) add(new T.SphereGeometry(0.12, 12, 8), brass, [x, y, -7.19]);
  const wave = (paint, y, z, o, tilt) => {
    const sh = new T.Shape(); sh.moveTo(-13, -4); sh.lineTo(-13, 0);
    for (let i = 1; i <= 12; i++) { const x = -13 + i * 2.16; sh.quadraticCurveTo(x - 1.2 + (R() - 0.5) * 0.3, 0.95 + (R() - 0.5) * 0.35, x, (R() - 0.5) * 0.16); }
    sh.lineTo(13, -4);
    ply(sh, flat(painted({ paint, under: "#a5835c", mott: 0.18, rough: 0.5, dirt: 0.6, size: 1024, f: 22, bump: 2, brush: 0.16 }), 13, 8), [4.2 + o, y, z], [0, 0, tilt]);
  };
  wave("#6b8288", 0.75, -7.05, 0, 0.008); wave("#40545b", -0.2, -6.6, 0.95, -0.012);

  // ---------- on the wall
  const shelfY = 7.25;
  add(new RB(11.4, 0.2, 1.35, 3, 0.05), rep(floor, 1, 0.2), [-10.4, shelfY - 0.1, -7.82], set, [0, 0, 0.006]);
  for (const x of [-15, -6.4]) add(new RB(0.16, 0.95, 1.0, 2, 0.04), iron, [x, shelfY - 0.62, -8.0]);
  {
    const paper = tex(420, 560, (c, w) => {
      c.fillStyle = "#ece6d8"; c.fillRect(0, 0, w, 560); c.fillStyle = "#26242a"; c.font = '66px "Felt Pen"'; c.fillText("resume", 36, 92); c.fillStyle = "rgba(42,40,41,.45)";
      let y = 136; for (const n of [3, 5, 5, 3]) { c.fillRect(36, y, 110 + R() * 60, 9); y += 24; for (let i = 0; i < n; i++) { c.fillRect(36, y, 210 + R() * 130, 5); y += 17; } y += 12; } });
    const g = new T.PlaneGeometry(1.95, 2.55, 8, 8), a = g.attributes.position;
    for (let i = 0; i < a.count; i++) { const y = a.getY(i) / 1.3; a.setZ(i, 0.26 * Math.max(0, -y) ** 2 * (a.getX(i) > 0 ? 1 : 0.4)); }
    g.computeVertexNormals();
    const q = group([-3.35, 8.35, -8.42], set, 0, "resume"); q.rotation.z = -0.045;
    add(g, M("#fff", { map: paper, side: 2, roughness: 0.9 }), [0, 0, 0], q); add(new T.SphereGeometry(0.11, 12, 10), pin, [0.04, 1.1, 0.09], q);
  }
  // ---------- her drawings, taped up a bit crooked, and the drawing of herself
  const papers = [], own = (() => { let x = 4242; return () => (x = (x * 16807) % 2147483647) / 2147483647; })(); // numbers that are the same with and without surfaces
  {
    const pictures = live ? [] : await Promise.all(DRAWINGS.map((d) => image(fileOf(d)))), tapes = Object.fromEntries(await Promise.all(Object.entries(TAPES).map(async ([k, u]) => [k, await need(u)])));
    DRAWINGS.forEach((d, i) => {
      const { x, y, w, h, wall, z = -8.44 } = d, g = new T.PlaneGeometry(w, h, 10, 12), a = g.attributes.position;
      for (let k = 0; k < a.count; k++) a.setZ(k, hangs(i, a.getX(k) / (w / 2), a.getY(k) / (h / 2)) + 0.012 * i);
      g.computeVertexNormals();
      const q = group(wall === 2 ? [21.67, y, -8.45 + x] : [x, y, z], set, 0, "drawing"); q.rotation.set(0, wall === 2 ? -Math.PI / 2 : 0, d.turn, "YXZ"); q.userData.paper = i;
      add(g, M("#fff", { map: tex(Math.round(w * 270), Math.round(h * 270), (c, W, H) => paperOf(c, W, H, d, pictures[i].image)), side: 2, roughness: 0.92 }), [0, 0, 0], q);
      const t = tapeOf(d, i); sheet(t.w, t.w * 0.34, tapes[d.tape], [t.x, t.y, 0.02 + 0.012 * i], q, [0, 0, t.turn]);
      papers.push(q);
    });
  }
  sheet(1.25, 1.55, me, [8.7, 11.3, -8.4], set, [0, 0, 0.1]);

  // ---------- her own desk: IKEA LINNMON / ADILS, black-brown, 140 x 60 x 74 cm. Embossed wood grain on four steel tubes
  const W = DESK.w, D = DESK.d, THICK = 0.4, FLOOR = -TABLE / K;
  const black = M("#1b1a1d", { roughness: 0.42 }), plastic = M("#141316", { roughness: 0.7 });
  const top = painted({ paint: "#241d1b", under: "#241d1b", rough: 0.46, dirt: 0.2, mott: 0.2, size: 2048, f: 5, bump: 0.7, brush: 0.35, m: { clearcoat: 0.12, clearcoatRoughness: 0.5 }, art: (c, w, h) => {
    c.lineCap = "round";
    for (let i = 0; i < 900; i++) { // grain, all along the desk
      const x = R() * w, y = R() * h, l = 120 + R() * 900, b = (R() - 0.5) * 14; c.strokeStyle = R() < 0.6 ? `rgba(12,9,9,${0.12 + R() * 0.3})` : `rgba(84,52,40,${0.05 + R() * 0.17})`; c.lineWidth = 0.8 + R() * 3.4;
      c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + l / 3, y + b, x + (2 * l) / 3, y - b, x + l, y + b * 0.4); c.stroke();
    }
    c.globalAlpha = 0.16; c.strokeStyle = "#d8cbb4"; c.lineWidth = 5; c.beginPath(); c.ellipse(w * 0.5, h * 0.3, 78, 130, 0, 0.5, 5.6); c.stroke(); // where a mug has stood
    c.globalAlpha = 0.6; c.strokeStyle = "#d8cbb4"; c.lineWidth = 6; for (const [x, y] of [[0.655, 0.93], [0.115, 0.9], [0.9, 0.34]]) { c.beginPath(); c.moveTo(x * w, y * h); c.lineTo(x * w + 16, y * h + 9); c.stroke(); } // moon paint that dripped
  } });
  add(new RB(W, THICK, D, 2, 0.025), M("#352d2a", { roughness: 0.45 }), [0, -THICK / 2 - 0.004, 0]);
  add(new T.PlaneGeometry(W - 0.05, D - 0.05), top, [0, 0, 0], set, [-Math.PI / 2, 0, 0]);
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    const g = group([x * (W / 2 - 0.72), 0, z * (D / 2 - 0.72)]);
    add(new T.CylinderGeometry(0.52, 0.52, 0.03, 28), steel, [0, -THICK - 0.02, 0], g);
    add(new T.CylinderGeometry(0.235, 0.235, -FLOOR - THICK - 0.25, 28), black, [0, (FLOOR + 0.25 - THICK) / 2, 0], g);
    add(new T.CylinderGeometry(0.225, 0.21, 0.25, 28), plastic, [0, FLOOR + 0.125, 0], g);
  }

  // ---------- her own lamp: IKEA SKURUP, black. 40 cm high, foot 17 cm, shade 16 cm, white inside, light only through the opening
  const lamp = group([LAMP_AT.x, 0, LAMP_AT.z], set, LAMP_AT.turn, "lamp"), RIM = 0.93, DROP = 0.6, BULB_Y = DROP;
  const coat = M("#0c0b0d", { roughness: 0.4, clearcoat: 0.35, clearcoatRoughness: 0.42 });
  lathe([[0, 0.03], [0.9, 0.03], [0.97, 0.05], [1, 0.09], [1, 0.3], [0.985, 0.345], [0.94, 0.37], [0, 0.375]], coat, [0, 0, 0], lamp, null, 72);
  lathe([[0.13, 0.37], [0.125, 0.4], [0.092, 0.41]], coat, [0, 0, 0], lamp);
  add(new T.CylinderGeometry(0.092, 0.092, 2.3, 24), coat, [0, 1.5, 0], lamp);
  add(new T.TubeGeometry(new T.CubicBezierCurve3(V(0, 2.63, 0), V(0, 3.62, 0), V(0.52, 4.27, 0), V(1.4, 4.31, 0)), 48, 0.092, 20), coat, [0, 0, 0], lamp);
  const head = group([1.8, 3.27, 0], lamp); head.rotation.z = LAMP_AT.tilt;
  const dome = (q, h, from = 0, to = 1.17) => Array.from({ length: 21 }, (_, i) => { const a = from + ((to - from) * i) / 20; return [q * Math.cos(a), h * Math.sin(a)]; });
  // the steel is folded over at the edge, which gives the shade its lip
  lathe([[RIM, 0.0], [RIM + 0.035, -0.012], [RIM + 0.05, 0.015], [RIM + 0.03, 0.04], ...dome(RIM + 0.012, 0.97, 0.05)], coat, [0, 0, 0], head, null, 80).material.shadowSide = 2;
  lathe([[0.36, 0.85], [0.375, 0.87], [0.372, 0.9], [0.3, 1.37], [0.27, 1.43], [0.2, 1.46], [0, 1.465]], coat, [0, 0, 0], head, null, 56).material.shadowSide = 2;
  { const inn = M("#ded9cf", { roughness: 0.6, shadowSide: 2, side: 2 }); lathe([...dome(RIM - 0.004, 0.95), [0, 0.875]], inn, [0, 0, 0], head, null, 80); }
  { const b = add(new T.SphereGeometry(LAMP.bulbR / K, 28, 20), new T.MeshBasicMaterial({ color: lampC.clone().multiplyScalar(FULL / (4 * Math.PI * Math.PI * LAMP.bulbR ** 2)) }), [0, BULB_Y, 0], head); b.castShadow = false; b.name = "bulb"; }
  { // the push button sits on the neck of the shade
    const b = group([0, 1.2, 0], head, LAMP_AT.button); lathe([[0, 0], [0.085, 0], [0.085, 0.03], [0.055, 0.035], [0.052, 0.1], [0.04, 0.115], [0, 0.115]], M("#0d0c0e", { roughness: 0.25, clearcoat: 0.6 }), [0, 0, 0.32], b, [Math.PI / 2 - 0.15, 0, 0], 28); }
  s.updateMatrixWorld(true);
  const BULB = head.localToWorld(V(0, BULB_Y, 0)), AXIS = V(0, -1, 0).transformDirection(head.matrixWorld);

  // ---------- what leads somewhere and stays where it is
  /** A luggage label with a word written on it. */
  const tag = (txt, w, p, rot, par = set) => sheet(w, w * 0.34, full && tagT ? tex(620, 210, (c, W2, H2) => { c.drawImage(tagT.image, 0, 0, W2, H2); c.fillStyle = "#26222a"; c.font = '102px "Felt Pen"'; c.textAlign = "center"; c.fillText(txt, W2 / 2 + 32, H2 / 2 + 35); }) : null, p, par, rot);
  const down = -Math.PI / 2;
  // The journal can be picked up and opened, so it is drawn live. Its middle is the spine; the pages come from book.js
  const journal = whole(() => {
    const J = group([-2.84, 0, 1.17], set, 0.13, "about"), H = 3.29;
    const pages = tex(256, 128, (c, w, h) => { c.fillStyle = "#d9ccb0"; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 3) { c.fillStyle = `rgba(70,50,40,${0.1 + R() * 0.35})`; c.fillRect(0, y, w, 1); } });
    const hide = painted({ paint: "#2c272b", under: "#6d5548", mott: 0.25, rough: 0.46, dirt: 0, f: 30, bump: 1.6, wear: edges(0.03, 0.5) }), paper = M("#fff", { map: pages, roughness: 0.95 });
    const block = () => { const g = new T.BoxGeometry(2.2, 1, H); g.translate(1.5, 0.5, 0); /* it leaves room for the fold */ return add(g, paper, [0, 0.08, 0], J); };
    const board = (par, y) => add(new RB(2.78, 0.08, H + 0.2, 3, 0.035), hide, [1.34, y, 0], par);
    board(J, 0.04);
    const front = group([0, 0.245, 0], J), right = block(), left = block();
    board(front, 0.205);
    left.scale.x = -1; left.visible = false;
    const spine = group([0, 0.245, 0], J);
    add(new T.CylinderGeometry(0.245, 0.245, H + 0.2, 24, 1, true, Math.PI, Math.PI), hide, [0, 0, 0], spine, [Math.PI / 2, 0, 0]).material.side = 2;
    // the name is written on a torn label, as on the scrapbook
    const label = tex(840, 304, (c, w, h) => { c.drawImage(note.image, 0, 0, w, h); c.fillStyle = "#1d1a20"; c.font = '158px "Felt Pen"'; c.textAlign = "center"; c.fillText("about me", w / 2, h / 2 + 54); });
    sheet(2.1, 0.76, label, [1.36, 0.251, -0.6], front, [down, 0, 0.03]);
    return { group: J, front, left, right, spine, solid: [front.children[0], J.children[0], right], H, W: 2.6 };
  });
  {
    const E = group([LETTER.x, 0, LETTER.z], set, LETTER.turn, "contact");
    const env = tex(512, 340, (c, w, h) => { c.fillStyle = "#c9b791"; c.fillRect(0, 0, w, h); for (let i = 0; i < 700; i++) { c.fillStyle = `rgba(${R() < 0.5 ? "255,240,210" : "70,50,30"},.09)`; c.fillRect(R() * w, R() * h, 3 + R() * 18, 1); } c.strokeStyle = "rgba(60,45,40,.6)"; c.lineWidth = 3; c.beginPath(); c.moveTo(0, 0); c.lineTo(256, 205); c.lineTo(512, 0); c.stroke(); });
    add(new RB(2.4, 0.07, 1.6, 2, 0.03), M("#fff", { map: env, roughness: 0.92 }), [0, 0.035, 0], E);
    add(new T.CylinderGeometry(0.26, 0.3, 0.06, 28), M("#7c1a1e", { roughness: 0.28, clearcoat: 0.6 }), [0, 0.09, 0.1], E);
    sheet(0.74, 0.74, seal, [0, 0.128, 0.1], E, [down, 0, 0.2], { roughness: 0.3, clearcoat: 0.6 });
    tag("contact", 1.5, [-0.3, 0.02, 1.18], [down, 0, -0.08], E);
  }
  /** A screw that lies on its side. */
  const screw = (g, m) => { const q = group([0, 0, 0], g); q.rotation.z = 1.35; add(new T.CylinderGeometry(0.095, 0.07, 0.06, 6), m, [0, 0.13, 0], q); add(new T.CylinderGeometry(0.035, 0.03, 0.26, 8), m, [0, 0, 0], q); };
  // ---------- the switch for the lamp: a box with a knob, off, flicker or steady
  const DIAL = { at: [6.75, 0, 2.2], tilt: 0.73 };
  const knob3 = (() => {
    const D = group(DIAL.at, set, -0.16, "dial"), body = new T.Shape();
    body.moveTo(-0.55, 0); body.lineTo(0.6, 0); body.lineTo(0.6, 0.22); body.lineTo(-0.55, 1.25); body.closePath();
    const g = new T.ExtrudeGeometry(body, { depth: 1.7, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3 });
    g.translate(0, 0, -0.85); g.rotateY(-Math.PI / 2);
    add(g, painted({ paint: "#d6cbb2", under: "#8d6d4b", wear: () => 0.04, rough: 0.4, dirt: 0.2, size: 256 }), [0, 0.03, 0], D);
    const top = group([0, 0.8, 0.062], D); top.rotation.x = DIAL.tilt;
    const face = tex(768, 696, (c, w, h) => {
      c.fillStyle = "#26222a"; c.strokeStyle = "#26222a"; c.lineCap = "round"; c.lineWidth = 9; c.textAlign = "center"; c.font = '92px "Felt Pen"';
      for (const [word, a, x, y] of [["off", -58, 118, 262], ["flicker", 0, w / 2, 112], ["steady", 58, 624, 262]]) { c.fillText(word, x, y); const q = rad(a), X = w / 2, Y = 450; if (a) { c.beginPath(); c.moveTo(X + Math.sin(q) * 160, Y - Math.cos(q) * 160); c.lineTo(X + Math.sin(q) * 184, Y - Math.cos(q) * 184); c.stroke(); } }
    });
    sheet(1.6, 1.45, face, [0, 0.012, 0], top, [down, 0, 0], { alphaTest: 0.05 });
    for (const x of [-0.74, 0.74]) add(new T.SphereGeometry(0.05, 12, 8), brass, [x, 0.02, 0.62], top);
    return whole(() => {
      const k = group([0, 0.02, 0.212], top, 0, "knob");
      lathe([[0, 0], [0.36, 0], [0.37, 0.05], [0.33, 0.1], [0.3, 0.12], [0.28, 0.3], [0.25, 0.34], [0, 0.34]], M("#7c1a1e", { roughness: 0.25, clearcoat: 0.8 }), [0, 0, 0], k);
      for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; add(new RB(0.035, 0.17, 0.035, 1, 0.01), M("#6a1519", { roughness: 0.3, clearcoat: 0.6 }), [Math.sin(a) * 0.29, 0.21, Math.cos(a) * 0.29], k); }
      add(new RB(0.05, 0.02, 0.26, 1, 0.008), M("#efe6d2", { roughness: 0.5 }), [0, 0.345, -0.13], k);
      k.scale.setScalar(0.8);
      return k;
    });
  })();
  // one cable from the switch to the lamp, and the lamp's own over the back of the desk
  tube([[6.7, 0.07, 1.4], [7.6, 0.06, 1.05], [7.85, 0.06, -0.6], [7.8, 0.06, -2.6], [6.9, 0.06, -3.25], [3.5, 0.06, -3.32], [0.5, 0.06, -3.38], [-1.6, 0.06, -3.36], [-2.5, 0.06, -3.3], [-3.0, 0.12, -3.0]], 0.045, rubber, set, 160);
  tube([[-4.0, 0.12, -3.1], [-4.1, 0.06, -3.35], [-4.15, 0.03, -3.52], [-4.2, -0.35, -3.66], [-4.3, -4, -3.75], [-4.7, FLOOR + 0.1, -4.4], [-6.3, FLOOR + 0.06, -6.8]], 0.045, rubber, set, 120);
  tag("projects", 1.9, [1.55, 0.004, 2.72], [down, 0, 0.06], group([0, 0, 0], set, 0, "projects"));
  { // SmartCane: a white cane with a camera, leaning against the wall
    const a = V(12.2, FLOOR + 0.04, -4.8), b = V(11.2, 6.6, -8.15), g = group(a.toArray(), set, 0, "smartcane"), L = b.distanceTo(a);
    g.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize());
    const wm = painted({ paint: "#e4e2dc", rough: 0.35, wear: ends(0.05, 0.6), size: 256 });
    lathe([[0, 0], [0.13, 0], [0.14, 0.24], [0.08, 0.42], [0, 0.42]], wm, [0, 0, 0], g);
    add(new T.CylinderGeometry(0.078, 0.078, 2.8, 16), red, [0, 1.8, 0], g); add(new T.CylinderGeometry(0.078, 0.078, L - 5.8, 16), wm, [0, 3.2 + (L - 5.8) / 2, 0], g); add(new T.CylinderGeometry(0.14, 0.125, 2.6, 18), rubber, [0, L - 1.4, 0], g);
    const c = group([0, L - 4.2, 0], g); add(new RB(0.42, 0.6, 0.36, 3, 0.06), iron, [0, 0, 0.22], c); lathe([[0, 0], [0.11, 0], [0.11, 0.05], [0, 0.04]], M("#08080a", { roughness: 0.08, clearcoat: 1 }), [0, 0.1, 0.4], c, [Math.PI / 2, 0, 0]); tube([[0, 0.3, 0.24], [0.14, 0.7, 0.14], [0.12, 1.2, 0.1], [0.13, 1.9, 0.07]], 0.024, rubber, c);
    tag("SmartCane", 1.7, [0.75, L - 5.4, 0.2], [0, 0, -1.2], g);
  }

  // ---------- leftovers of whoever built this: paint tins, a brush, a chair, boxes
  {
    const tin = (x, y, z, h, paint, q = 0.075) => { const g = group([x, y, z], s); lathe([[0, 0], [q, 0], [q + 0.002, 0.004], [q, 0.008], [q, h - 0.008], [q + 0.003, h - 0.004], [q + 0.002, h], [q - 0.01, h], [q - 0.012, h - 0.012], [0, h - 0.012]], steel, [0, 0, 0], g); add(new T.CylinderGeometry(q + 0.0012, q + 0.0012, h * 0.7, 40, 1, true), M(paint, { roughness: 0.7 }), [0, h * 0.48, 0], g); add(new T.CircleGeometry(q - 0.013, 32), M(paint, { roughness: 0.25, clearcoat: 1 }), [0, h - 0.0105, 0], g, [down, 0, 0]); for (const a of [2.2, 2.5, 3.0]) add(new T.CapsuleGeometry(0.005, 0.04 + R() * 0.05, 4, 8), M(paint, { roughness: 0.4 }), [Math.sin(a) * (q + 0.002), h - 0.04, -Math.cos(a) * (q + 0.002)], g); };
    box(X0, X0 + 0.27, 1.36, 1.385, -0.55, 0.62, rep(floor, 0.3, 1), 0.003);
    tin(X0 + 0.13, 1.385, 0.42, 0.15, "#d6cbb2"); tin(X0 + 0.12, 1.385, 0.2, 0.12, "#40545b", 0.06); tin(X0 + 0.14, 1.385, 0.02, 0.15, "#6b8288");
    const cb = painted({ paint: "#a07c50", rough: 0.9, dirt: 0.3, mott: 0.15 });
    add(new RB(0.22, 0.2, 0.3, 2, 0.004), cb, [X0 + 0.13, 1.486, -0.33], s, [0, 0.12, 0]);
    tin(-1.42, 0, -0.32, 0.17, "#96252a", 0.085); tin(-1.24, 0, -0.42, 0.12, "#c39a45", 0.06);
    const br = group([-1.33, 0.18, -0.33], s); br.rotation.set(0.1, 0.4, 1.35); add(new T.CylinderGeometry(0.008, 0.012, 0.2, 12), raw, [0, 0.06, 0], br); add(new RB(0.05, 0.05, 0.016, 2, 0.004), steel, [0, -0.06, 0], br); add(new RB(0.046, 0.06, 0.014, 2, 0.004), M("#96252a", { roughness: 0.6 }), [0, -0.11, 0], br);
    const g = group([1.5, 0, 1.15], s, -2.2), m = painted({ paint: "#6b4a30", rough: 0.4, dirt: 0.5, f: 9, wear: edges(0.04, 0.5) });
    add(new RB(0.42, 0.028, 0.41, 4, 0.012), m, [0, 0.45, 0], g); for (const a of [-0.17, 0.17]) { add(new T.CylinderGeometry(0.017, 0.013, 0.44, 14), m, [a, 0.22, -0.16], g, [-0.05, 0, a * 0.3]); add(new T.CylinderGeometry(0.017, 0.013, 0.44, 14), m, [a, 0.22, 0.17], g, [0.08, 0, a * 0.3]); add(new T.CylinderGeometry(0.013, 0.017, 0.46, 14), m, [a, 0.67, 0.215], g, [0.12, 0, 0]); }
    add(new RB(0.4, 0.085, 0.02, 4, 0.009), m, [0, 0.86, 0.24], g, [0.12, 0, 0]); add(new RB(0.36, 0.05, 0.016, 4, 0.007), m, [0, 0.7, 0.22], g, [0.12, 0, 0]);
  }

  { // the second lamp, on a cord. Its light is a photograph of its own
    const g = group([SECOND.at.x / K, (SECOND.at.y - TABLE) / K - 0.32, SECOND.at.z / K], set);
    tube([[0, 0.9, 0], [0.03, 3, 0], [0, 5.5, 0]], 0.04, rubber, g, 20);
    lathe([[1.5, 0.05], [1.47, 0.12], [0.9, 0.5], [0.35, 0.75], [0.2, 0.95], [0, 0.95]], red, [0, 0, 0], g, null, 56).material.shadowSide = 2;
    lathe([[0, 0.8], [0.3, 0.7], [0.88, 0.45], [1.46, 0.07]], M("#cfc6b2", { roughness: 0.55, side: 2, shadowSide: 2 }), [0, 0, 0], g, null, 56);
    const b = add(new T.SphereGeometry(LAMP.bulbR / K, 24, 16), new T.MeshBasicMaterial({ color: "#000" }), [0, 0.32, 0], g); b.castShadow = false; b.name = "second bulb";
  }

  // ---------- Percy
  const P = group([3.1, 0, -1.5], set, 0, "percy");
  const barrel = (q, w, m, par) => { const h = w / 2, b = 0.07; return lathe([[0, -h], [q - b, -h], [q, -h + b], [q, h - b], [q - b, h], [0, h]], m, [0, 0, 0], par, [0, 0, Math.PI / 2]); };
  const bolts = (x, q, par) => { for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3 + 0.3; add(new T.CylinderGeometry(0.05, 0.05, 0.06, 6), steel, [x, Math.cos(a) * q, Math.sin(a) * q], par, [0, 0, Math.PI / 2]); } };
  const knob = (x, q, par) => lathe([[0, -0.05], [q, -0.05], [q * 1.08, 0.03], [q * 0.58, 0.09], [0, 0.09]], brass, [x, 0, 0], par, [0, 0, x > 0 ? -1.57 : 1.57]);
  lathe([[0, 0], [1.3, 0], [1.34, 0.06], [1.3, 0.34], [1.2, 0.42], [0, 0.42]], iron, [0, 0, 0], P);
  for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4 + 0.2; add(new T.CylinderGeometry(0.08, 0.08, 0.08, 6), steel, [Math.cos(a) * 1.08, 0.45, Math.sin(a) * 1.08], P); }
  { // the sign is an offcut of the moon, lettered with a brush
    const sign = painted({ paint: "#d6cbb2", under: "#8d6d4b", wear: edges(0.05, 0.6), rough: 0.5, dirt: 0.4, art: (c, w) => { c.save(); c.scale(1, 2.4); c.fillStyle = "#26222a"; c.textAlign = "center"; c.font = '104px "Felt Pen"'; c.fillText("percy", w / 2, 116); c.font = "50px Pen"; c.fillText("still learning", w / 2 + 6, 172); c.restore(); } });
    add(new RB(1.85, 0.78, 0.08, 2, 0.02), sign, [-0.35, 0.38, 1.6], P, [-0.5, -0.12, 0.05]);
  }
  const joint = (par, y, n) => { const g = group([0, y, 0], par, 0, "j" + n); return g; };
  const j0 = joint(P, 0.55, 0);
  whole(() => {
    lathe([[0, -0.2], [0.72, -0.2], [0.72, -0.05], [0.6, 0.08], [0.56, 0.5], [0, 0.5]], red, [0, 0, 0], j0);
    for (const k of [-1, 1]) add(new RB(0.16, 0.95, 0.85, 3, 0.06), iron, [k * 0.6, 0.42, 0], j0);
    const j1 = joint(j0, 0.75, 1); barrel(0.5, 0.98, enam, j1);
    lathe([[0, 0.3], [0.36, 0.3], [0.37, 0.5], [0.3, 0.7], [0.265, 1.0], [0.25, 3.2], [0.3, 3.5], [0.3, 3.8], [0, 3.8]], enam, [0, 0, 0], j1); lathe([[0.29, -0.16], [0.32, -0.14], [0.32, 0.14], [0.29, 0.16]], red, [0, 1.35, 0], j1); for (const x of [-0.72, 0.72]) knob(x, 0.24, j1);
    const j2 = joint(j1, 4, 2); barrel(0.43, 0.94, iron, j2); for (const x of [-0.5, 0.5]) { bolts(x, 0.28, j2); knob(x, 0.15, j2); }
    lathe([[0, 0.25], [0.31, 0.25], [0.32, 0.5], [0.25, 0.75], [0.21, 1.1], [0.2, 3.3], [0.24, 3.5], [0.24, 3.75], [0, 3.75]], enam, [0, 0, 0], j2); lathe([[0.24, -0.12], [0.265, -0.1], [0.265, 0.1], [0.24, 0.12]], red, [0, 2.75, 0], j2);
    for (const [o, w] of [[0, 0.06], [0.14, 0.045]]) tube([[0.5, -0.12, -0.22], [0.66, 0.1, -0.5 - o], [0.6, 0.7, -0.56 - o], [0.36, 1.7, -0.3 - o], [0.3, 3.2, -0.3], [0.3, 3.9, -0.3]], w, o ? M("#7c1a1e", { roughness: 0.55 }) : rubber, j2);
    const j3 = joint(j2, 4, 3); barrel(0.32, 0.72, enam, j3); for (const x of [-0.39, 0.39]) knob(x, 0.14, j3); for (let i = 0; i < 5; i++) add(new T.TorusGeometry(0.2 - (i % 2) * 0.02, 0.05, 8, 24), rubber, [0, 0.28 + i * 0.075, 0], j3, [1.57, 0, 0]);
    const h = joint(j3, 0.82, 4); lathe([[0, -0.24], [0.3, -0.24], [0.46, 0], [0.46, 0.14], [0, 0.14]], blue, [0, -0.05, 0], h); add(new RB(1.85, 0.26, 0.46, 4, 0.08), blue, [0, 0.16, 0], h);
    for (const x of [-1, 1]) { const f = group([0, 0, 0], h, 0, x < 0 ? "finger0" : "finger1"); add(new RB(0.15, 0.9, 0.32, 3, 0.05), steel, [x * 0.62, 0.62, 0], f); add(new RB(0.12, 0.42, 0.36, 3, 0.05), rubber, [x * 0.54, 0.86, 0], f); }
    // one eye with a heavy lid. +z is the way it looks
    const eye = group([0, -0.1, -0.52], h, 0, "eye");
    lathe([[0.3, -0.5], [0.52, -0.3], [0.62, 0], [0.62, 0.1], [0.56, 0.12], [0.52, 0.02]], iron, [0, 0, 0], eye, [Math.PI / 2, 0, 0]);
    add(new T.SphereGeometry(0.5, 48, 36), M("#efe6d2", { roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04 }), [0, 0, 0.02], eye);
    const pupil = add(new T.SphereGeometry(0.235, 32, 24), M("#0b090c", { roughness: 0.05, clearcoat: 1 }), [0, 0, 0.33], eye); pupil.name = "pupil"; pupil.castShadow = false;
    const skin = red.clone(); skin.side = 2;
    for (const [n, from2, q] of [["lid", 0, 0.545], ["under", Math.PI / 2, 0.533]]) { const lid = group([0, 0, 0.02], eye, 0, n); add(new T.SphereGeometry(q, 48, 24, 0, Math.PI * 2, from2, Math.PI / 2), skin, [0, 0, 0], lid); add(new T.TorusGeometry(q, n === "lid" ? 0.04 : 0.024, 10, 60), iron, [0, 0, 0], lid, [Math.PI / 2, 0, 0]); }
  });

  // ---------- books she has read. The top one can be picked up
  const bound = (par, [title, by, cloth, ink, h, w, d]) => {
    const C = painted({ paint: cloth, under: "#cbb894", wear: edges(0.03, 0.4), rough: 0.7, dirt: 0.3, size: 256, mott: 0.16 });
    add(new T.BoxGeometry(w - 0.1, h - 0.07, d - 0.08), M("#d6c8a8", { roughness: 0.95 }), [0, h / 2, -0.02], par);
    for (const k of [0.02, h - 0.02]) add(new RB(w, 0.04, d, 2, 0.015), C, [0, k, 0], par);
    add(new RB(w, h, 0.1, 3, 0.045), C, [0, h / 2, d / 2 - 0.02], par);
    sheet(w - 0.06, h - 0.03, tex(1100, Math.round((1100 * (h - 0.03)) / (w - 0.06)), (c, W2, H2) => {
      const f = H2 * (h > 0.4 ? 0.66 : 0.92); c.fillStyle = ink; c.textBaseline = "middle"; c.font = `${f}px "Felt Pen"`;
      const wide = c.measureText(title).width; if (wide > W2 * 0.72) c.font = `${(f * W2 * 0.72) / wide}px "Felt Pen"`;
      c.fillText(title, 40, H2 * 0.54); c.font = `${f * 0.55}px "Felt Pen"`; c.textAlign = "right"; c.fillText(by, W2 - 40, H2 * 0.55);
    }), [0, h / 2, d / 2 + 0.034], par, [0, 0, 0], { alphaTest: 0.05 });
  };
  const SPACE = ["PROJECT HAIL MARY", "Weir", "#23303c", "#e0b64c", 0.56, 2.75, 1.8], STACK = { x: -0.75, z: -2.35, turn: 0.03, y: 0.36 };
  {
    const G = group([STACK.x, 0, STACK.z], set, STACK.turn, "books");
    add(new RB(2.9, 0.34, 1.7, 3, 0.03), rep(cream, 0.5, 0.2), [0.02, 0.18, 0.02], G, [0, -0.05, 0]); // an offcut under them
    for (const [x, turn, ...b] of [[-0.06, -0.09, "No Longer Human", "Dazai", "#d8ccb0", "#8a2226", 0.32, 2.45, 1.6], [0.08, 0.1, "The Setting Sun", "Dazai", "#9a3f2a", "#efe0bd", 0.31, 2.4, 1.6], [-0.05, -0.04, "White Nights", "Dostoevsky", "#5d7b86", "#f0e9d6", 0.3, 2.3, 1.5], [0.12, 0.13, "Schoolgirl", "Dazai", "#c39a45", "#2a2228", 0.28, 2.2, 1.5]]) { bound(group([x, STACK.y, 0], G, turn), b); STACK.y += b[4] + 0.004; }
  }

  // ---------- Percy is being repaired: a plan with second thoughts, a breadboard with wires, a lid of screws, cable
  {
    const plan = tex(900, 640, (c, w, h) => {
      c.fillStyle = "#c9d3d0"; c.fillRect(0, 0, w, h); c.strokeStyle = "rgba(60,95,110,.25)"; c.lineWidth = 1.5; for (let k = 32; k < w; k += 32) { c.beginPath(); c.moveTo(k, 0); c.lineTo(k, h); c.moveTo(0, k); c.lineTo(w, k); c.stroke(); }
      c.strokeStyle = c.fillStyle = "#263240"; c.lineWidth = 6; c.lineCap = c.lineJoin = "round";
      const j = [[170, 560], [170, 440], [300, 210], [520, 300], [590, 420]]; c.beginPath(); j.forEach((q) => c.lineTo(...q)); c.stroke(); c.beginPath(); c.moveTo(80, 562); c.lineTo(270, 566); c.stroke();
      for (const [x, y] of j.slice(1)) { c.fillStyle = "#c9d3d0"; c.beginPath(); c.arc(x, y, 24, 0, 7); c.fill(); c.stroke(); } c.beginPath(); c.arc(600, 470, 42, 0, 7); c.stroke(); c.beginPath(); c.arc(606, 474, 13, 0, 7); c.fillStyle = "#263240"; c.fill();
      c.font = "66px Pencil"; c.fillText(String(SLEEP[1]), 215, 465); c.fillText(String(SLEEP[2]), 330, 190); c.fillText(String(SLEEP[3]), 565, 300); c.font = "78px Pencil"; c.fillText("why", 690, 150); c.fillText("wobble??", 660, 225);
      c.strokeStyle = c.fillStyle = "#a3282c"; c.lineWidth = 7; c.beginPath(); c.moveTo(322, 180); c.lineTo(430, 160); c.moveTo(326, 158); c.lineTo(424, 186); c.stroke(); c.beginPath(); c.ellipse(300, 212, 62, 56, 0, 0, 6.6); c.stroke(); c.fillText("140", 440, 130);
    });
    const pg = new T.PlaneGeometry(2.9, 2.05, 10, 8), a = pg.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, 0.16 * Math.max(0, a.getX(i) / 1.45 - 0.35) ** 2 * Math.max(0, a.getY(i) + 1)); pg.computeVertexNormals();
    add(pg, M("#fff", { map: plan, side: 2, roughness: 0.92 }), [3.95, 0.008, 2.2], set, [down, 0, 0.12]);
    const lid = group([0.6, 0, -0.35], set); lathe([[0, 0], [0.52, 0], [0.54, 0.03], [0.54, 0.16], [0.5, 0.16], [0.49, 0.04], [0, 0.04]], red, [0, 0, 0], lid);
    for (let i = 0; i < 11; i++) screw(group([(own() - 0.5) * 0.6, 0.1 + (i > 6 ? 0.08 : 0), (own() - 0.5) * 0.6], lid, own() * 6), i % 3 ? steel : brass);
    const bb = group([4.75, 0, 0.35], set, -0.35); add(new RB(1.75, 0.2, 1.0, 3, 0.04), M("#d9d2c0", { roughness: 0.6 }), [0, 0.1, 0], bb);
    sheet(1.7, 0.95, tex(680, 380, (c) => { c.fillStyle = "#4a4640"; for (let x = 0; x < 30; x++) for (const y of [70, 92, 114, 136, 158, 222, 244, 266, 288, 310]) c.fillRect(26 + x * 21.5, y, 8, 8); c.fillStyle = "#a3282c"; c.fillRect(20, 30, 640, 5); c.fillStyle = "#35617a"; c.fillRect(20, 346, 640, 5); }), [0, 0.206, 0], bb, [down, 0, 0], { alphaTest: 0.05 });
    add(new RB(0.62, 0.12, 0.24, 2, 0.02), rubber, [-0.15, 0.27, 0.01], bb);
    [["#a3282c", -0.55], ["#c39a45", -0.35], ["#5d7b86", 0.3], ["#e2d7bf", 0.5]].forEach(([c, x], i) => tube([[x, 0.2, -0.18], [x, 0.62 + i * 0.05, -0.26], [x - 0.35, 0.5, -0.75 - i * 0.06], [-0.9 - i * 0.1, 0.12, -1.15], [-1.5, 0.35, -1.3 - i * 0.12]], 0.032, M(c, { roughness: 0.5 }), bb, 50));
    tube([[0.1, 0.2, 0.3], [0.2, 0.55, 0.35], [0.62, 0.5, 0.2], [0.66, 0.2, 0.1]], 0.032, M("#a3282c", { roughness: 0.5 }), bb, 30);
    const coil = []; for (let i = 0; i <= 60; i++) { const q = i * 0.52, z = 0.72 + 0.07 * Math.sin(i * 1.7); coil.push([5.75 + Math.cos(q) * z, 0.07 + i * 0.0052, -2.15 + Math.sin(q) * z]); } tube(coil, 0.055, M("#7c1a1e", { roughness: 0.55 }), set, 420);
  }

  // ---------- things to pick up. Each has a middle, a size for the physics and a place where it belongs
  const loose = [];
  const thing = (name, p, rot, shape, mass, make) => whole(() => { const g = new T.Group(); g.name = name; g.position.set(...p); g.rotation.set(...rot); set.add(g); make(g); loose.push({ name, mesh: g, shape, mass }); return g; });
  const wood = () => 0.3;
  const paints = whole(() => ["#d9ceb6", "#96252a", "#6b8288", "#c39a45"].map((paint) => painted({ paint, under: "#8d6d4b", wear: wood, rough: 0.5, dirt: 0.35, size: 256, f: 10, bump: 1.4, brush: 0.14 })));
  const SIZE = 3.15, depth = 0.5;
  const spell = (word, x, y, z, order) => [...word].forEach((c, i) => {
    const l = letters[c], [x0, y0, x1, y1] = l.box.map((v) => v * SIZE), w = x1 - x0, hh = y1 - y0, path = new T.ShapePath();
    for (const [k, ...a] of l.path) { const b = a.map((v, j) => v * SIZE - (j % 2 ? (y0 + y1) / 2 : (x0 + x1) / 2)); if (k === "M") path.moveTo(...b); else if (k === "L") path.lineTo(...b); else if (k === "Q") path.quadraticCurveTo(...b); else if (k === "C") path.bezierCurveTo(...b); }
    thing(`letter ${c}`, [x + w / 2 + 0.05, y + hh / 2 + 0.02, z + (R() - 0.5) * 0.2], [0, (R() - 0.5) * 0.24, 0], [w / 2, hh / 2, depth / 2], 0.12, (g) => add(new T.ExtrudeGeometry(path.toShapes(), { depth: depth - 0.1, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.05, bevelSegments: 2, curveSegments: 8 }), [rep(paints[order[i]], 0.4, 0.4, R(), R()), raw], [0, 0, -(depth - 0.1) / 2], g));
    x += w + 0.16 + R() * 0.08;
  });
  spell("Adelynn", -15.4, shelfY, -7.75, [1, 0, 2, 0, 3, 0, 2]);
  spell("Tran", -13.4, (RAIL + 0.018 - TABLE) / K, -7.95, [0, 2, 1, 0]);
  thing("cube", [1.2, 0.47, 1.45], [0, 0.5, 0], [0.46, 0.46, 0.46], 0.2, (g) => add(new RB(0.92, 0.92, 0.92, 4, 0.08), painted({ paint: "#b02a2c", under: "#c49b6c", wear: edges(0.1, 0.95), rough: 0.36, dirt: 0.25, f: 7, size: 256 }), [0, 0, 0], g));
  thing("cone", [6.6, 0.86, -0.3], [0, 0.4, 0], "cone", 0.15, (g) => { const m = painted({ paint: "#b8402a", under: "#5e2f1e", wear: ends(0.05, 0.6), rough: 0.55, dirt: 0.5, size: 256, art: (c, w, h) => { c.fillStyle = "#e4dac6"; c.fillRect(0, h * 0.3, w, h * 0.17); c.fillRect(0, h * 0.62, w, h * 0.14); } }); lathe([[0.62, -0.72], [0.6, -0.7], [0.16, 0.76], [0.12, 0.84], [0, 0.84]], m, [0, 0, 0], g); lathe([[0.1, 0.8], [0.52, -0.7]], M("#5e2f1e", { side: 2 }), [0, 0, 0], g); add(new RB(1.6, 0.13, 1.6, 3, 0.05), m, [0, -0.795, 0], g); });
  thing("mug", [7.35, 0.53, -1.75], [0, -0.5, 0], "mug", 0.3, (g) => { lathe([[0, -0.52], [0.4, -0.52], [0.46, -0.46], [0.47, 0.48], [0.45, 0.52], [0.41, 0.48], [0.39, -0.4], [0, -0.4]], blue, [0, 0, 0], g); add(new T.TorusGeometry(0.27, 0.065, 12, 28), blue, [0.52, 0.02, 0], g); });
  thing("tape", [PC_AT.x + 0.5, PC_AT.top + 0.21, PC_AT.z + 0.75], [0, 0.4, 0], [0.5, 0.2, 0.5], 0.08, (g) => lathe([[0.36, -0.2], [0.58, -0.2], [0.6, -0.17], [0.6, 0.17], [0.58, 0.2], [0.36, 0.2], [0.34, 0.17], [0.34, -0.17], [0.36, -0.2]], painted({ paint: "#8f2327", rough: 0.35, dirt: 0.1, size: 256 }), [0, 0, 0], g));
  thing("pencil", [-1.7, 0.085, 3.25], [0, 0.07, 0], [0.95, 0.07, 0.07], 0.03, (g) => { add(new T.CylinderGeometry(0.075, 0.075, 1.6, 6), M("#c39a45", { roughness: 0.4 }), [0.05, 0, 0], g, [0, 0, Math.PI / 2]); add(new T.ConeGeometry(0.075, 0.24, 12), M("#d2b483"), [-0.87, 0, 0], g, [0, 0, Math.PI / 2]); add(new T.ConeGeometry(0.028, 0.09, 8), rubber, [-0.95, 0, 0], g, [0, 0, Math.PI / 2]); add(new T.CylinderGeometry(0.078, 0.078, 0.16, 12), M("#b9807a"), [0.92, 0, 0], g, [0, 0, Math.PI / 2]); });
  thing("screwdriver", [4.85, 0.175, 3.1], [0, 0.14, 0], [0.98, 0.17, 0.17], 0.08, (g) => {
    lathe([[0, -0.75], [0.11, -0.75], [0.17, -0.66], [0.17, -0.1], [0.12, 0.02], [0.14, 0.1], [0, 0.12]], M("#c39a45", { roughness: 0.25, clearcoat: 1 }), [0.23, 0, 0], g, [0, 0, Math.PI / 2]);
    add(new T.CylinderGeometry(0.045, 0.045, 1.0, 12), steel, [-0.37, 0, 0], g, [0, 0, Math.PI / 2]); add(new RB(0.2, 0.02, 0.1, 1, 0.006), steel, [-0.88, 0, 0], g); });
  thing("spare finger", [2.45, 0.17, 1.25], [0, 0.7, 0], [0.45, 0.16, 0.12], 0.08, (g) => { add(new RB(0.9, 0.32, 0.15, 3, 0.05), steel, [0, 0, -0.03], g); add(new RB(0.42, 0.34, 0.12, 3, 0.05), rubber, [0.24, 0, 0.06], g); });
  [[1.35, 0.25, 1], [2.3, 2.3, 4], [0.4, 2.35, 2.2], [5.75, 1.0, 5]].forEach(([x, z, turn], i) => thing(`screw ${i + 1}`, [x, 0.09, z], [0, turn, 0], [0.17, 0.085, 0.09], 0.02, (g) => screw(g, i % 2 ? brass : steel)));
  thing("Project Hail Mary", [STACK.x, STACK.y + 0.28, STACK.z], [0, STACK.turn - 0.07, 0], [1.375, 0.28, 0.9], 0.3, (g) => { const b = group([0, -0.28, 0], g); bound(b, SPACE); });
  // the card with who she is. The words come from the page itself, so they are the same for everybody
  const hello = thing("hello", [HELLO.x, 0.04, HELLO.z], [down, 0, HELLO.turn], [HELLO.w / 2, HELLO.h / 2, 0.03], 0.05, (g) => {
    const [title, text] = ["h1", "p"].map((n) => document.querySelector(`.note ${n}`)?.textContent ?? "");
    const map = tex(1500, 1033, (c, w, h) => {
      c.drawImage(torn.image, 0, 0, w, h); c.fillStyle = "#1f1c22"; c.font = '118px "Felt Pen"'; c.fillText(title, 120, 365); c.font = "80px Pen";
      let line = "", y = 488; for (const word of text.split(" ")) { if (c.measureText(`${line} ${word}`).width > w - 250) { c.fillText(line, 124, y); line = word; y += 101; } else line = line ? `${line} ${word}` : word; } c.fillText(line, 124, y);
    });
    const geo = new T.PlaneGeometry(HELLO.w, HELLO.h, 14, 6), a = geo.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, 0.05 * (a.getX(i) / 1.5) ** 2 - 0.02); geo.computeVertexNormals();
    add(geo, M("#fff", { map, side: 2, roughness: 0.92, alphaTest: 0.5 }), [0, 0, 0], g);
  });

  // ---------- an old computer in one piece, gone yellow. You can lean in and use it, so it is drawn live, and what is on the screen comes from pc.js
  const pc = whole(() => {
    const C = group([PC_AT.x, 0, PC_AT.z], set, PC_AT.turn, "pc"), { w, h } = GLASS, MID = 2.02;
    const shell = painted({ paint: "#cfb27a", under: "#8f7a4e", wear: edges(0.02, 0.25), mott: 0.16, rough: 0.52, dirt: 0.4, f: 9, bump: 0.8 }), dark = M("#17151a", { roughness: 0.6 });
    add(new RB(2.3, 0.24, 1.9, 3, 0.06), painted({ paint: "#a98f60", rough: 0.6, size: 256 }), [0, 0.12, 0], C);
    add(new RB(3.1, PC_AT.top - 0.2, 1.25, 4, 0.12), shell, [0, PC_AT.top / 2 + 0.1, 0.65], C);
    const tail = new T.BoxGeometry(2.96, 2.8, 1.35), a = tail.attributes.position; // it gets narrower towards the back, where the tube is
    for (let i = 0; i < a.count; i++) if (a.getZ(i) < 0) a.setXY(i, a.getX(i) * 0.66, a.getY(i) * 0.7 - 0.12);
    tail.computeVertexNormals(); add(tail, shell, [0, 1.66, -0.62], C);
    for (let i = 0; i < 7; i++) add(new RB(1.5, 0.03, 0.05, 1, 0.01), dark, [0, PC_AT.top + 0.002, 0.16 + i * 0.09 - 0.05], C); // the warm air goes out here
    // the front: a sheet of plastic with a hole that slopes in towards the glass
    const round = (sh, W2, H2, q, y = 0) => { const x = W2 / 2, t = H2 / 2; sh.moveTo(-x + q, y - t); sh.lineTo(x - q, y - t); sh.quadraticCurveTo(x, y - t, x, y - t + q); sh.lineTo(x, y + t - q); sh.quadraticCurveTo(x, y + t, x - q, y + t); sh.lineTo(-x + q, y + t); sh.quadraticCurveTo(-x, y + t, -x, y + t - q); sh.lineTo(-x, y - t + q); sh.quadraticCurveTo(-x, y - t, -x + q, y - t); return sh; };
    const face = round(new T.Shape(), 2.98, 2.88, 0.1), top = MID - PC_AT.top / 2 - 0.1; face.holes.push(round(new T.Path(), w + 0.2, h + 0.2, 0.16, top));
    const front = group([0, PC_AT.top / 2 + 0.1, 1.27], C); add(new T.ExtrudeGeometry(face, { depth: 0.08, bevelEnabled: true, bevelSize: 0.07, bevelThickness: 0.09, bevelSegments: 14, curveSegments: 10 }), flat(shell, 3.2, 3), [0, 0, 0.02], front);
    add(new T.PlaneGeometry(w + 0.36, h + 0.36), dark, [0, top, 0.012], front);
    const glass = new T.PlaneGeometry(w, h, 24, 18), g = glass.attributes.position; for (let i = 0; i < g.count; i++) g.setZ(i, 0.05 * (1 - (g.getX(i) / w * 2) ** 2) * (1 - (g.getY(i) / h * 2) ** 2)); glass.computeVertexNormals();
    const screen = add(glass, new T.MeshBasicMaterial({ color: "#40545b" }), [0, top, 0.03], front); screen.castShadow = false; screen.name = "screen";
    // under the glass: a slot with a red disk that nobody took out, two knobs, a green light
    add(new RB(1.02, 0.1, 0.05, 2, 0.02), dark, [0.78, -1.16, 0.185], front); add(new RB(0.86, 0.045, 0.3, 2, 0.012), M("#96252a", { roughness: 0.45 }), [0.78, -1.155, 0.23], front); add(new RB(0.3, 0.047, 0.1, 1, 0.01), steel, [0.78, -1.155, 0.335], front);
    for (const x of [-1.2, -0.92]) { lathe([[0, 0], [0.095, 0], [0.09, 0.07], [0.075, 0.085], [0, 0.085]], iron, [x, -1.16, 0.19], front, [Math.PI / 2, 0, 0], 24); }
    const led = add(new T.SphereGeometry(0.032, 12, 8), new T.MeshBasicMaterial({ color: new T.Color(0.5, 1, 0.45).multiplyScalar(26) }), [-0.62, -1.16, 0.19], front); led.castShadow = false;
    // its mouse
    const m = group([1.75, 0, 2.05], C, -0.3); add(new RB(0.62, 0.3, 0.98, 5, 0.13), shell, [0, 0.15, 0], m); add(new RB(0.5, 0.02, 0.012, 1, 0.004), dark, [0, 0.296, -0.12], m); add(new RB(0.012, 0.02, 0.3, 1, 0.004), dark, [0, 0.296, -0.28], m);
    tube([[1.6, 0.08, 1.58], [1.45, 0.05, 1.1], [1.75, 0.05, 0.4], [1.55, 0.05, -0.5], [0.9, 0.3, -1.1]], 0.03, rubber, C, 50);
    return { group: C, screen, solid: C };
  });

  // ---------- the moth from the scrapbook. Two wings that can flap
  const bug = whole(() => {
    const g = group([-3.2, 4.4, 1.5], set, 0, "moth"), wings = []; g.scale.setScalar(0.72);
    for (const k of [0, 1]) { const geo = new T.PlaneGeometry(0.74, 1.18); geo.translate(k ? 0.37 : -0.37, 0, 0); const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) / 2 + (k ? 0.5 : 0)); const w = group([0, 0, 0], g); add(geo, M(new T.Color(1.1, 1.05, 1), { map: moth, transparent: true, alphaTest: 0.6, side: 2, roughness: 0.95 }), [0, 0, 0], w).receiveShadow = false; w.children[0].userData.shade = "none";
      // a wing is a square with a picture on it, so these rounds throw its shadow on the photographs instead
      for (const [x, y, a, b] of [[0.42, 0.2, 0.32, 0.25], [0.25, -0.28, 0.22, 0.25]]) { const c = add(new T.CircleGeometry(1, 20), M("#000", { side: 2 }), [k ? x : -x, y, 0], w); c.scale.set(a, b, 1); c.castShadow = false; c.userData.shade = "only"; }
      wings.push(w); }
    return { mesh: g, wings };
  });

  s.updateMatrixWorld(true);
  const moving = [j0, ...loose.map((l) => l.mesh), bug.mesh, journal.group, knob3, pc.group];
  return { scene: s, set, papers, hello, percy: P, loose, bug, journal, pc, knob: knob3, lampHead: head, moving, outside: [], shelfY, BULB, AXIS, HALF: Math.atan(RIM / DROP), DROP: DROP * K, WIN, GZ: Z1, RAIL };
}
