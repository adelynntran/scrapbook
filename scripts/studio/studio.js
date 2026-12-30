// A small photo studio. Every scrap is a height map with a colour, a shine and a metal value per pixel. Light from a
// window at the top left is followed over it many times, which gives real soft shadows, also under a lifted corner.
// Everything is made here or comes from public/textures, so nothing is copied from anyone.
import * as T from "three";
import letters from "../../demo/letters.json";

const only = new URLSearchParams(location.search).get("only").split(",").filter(Boolean);
const PASSES = 72;

// ---------- noise
const N = 512, grid = new Float32Array(N * N);
let seed = 7;
const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (let i = 0; i < grid.length; i++) grid[i] = R();
const vn = (x, y) => {
  const X = Math.floor(x), Y = Math.floor(y);
  let a = x - X, b = y - Y;
  a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b);
  const i = X & 511, j = (Y & 511) * N, i1 = (X + 1) & 511, j1 = ((Y + 1) & 511) * N;
  return (grid[j + i] * (1 - a) + grid[j + i1] * a) * (1 - b) + (grid[j1 + i] * (1 - a) + grid[j1 + i1] * a) * b;
};
/** Noise from about -1 to 1 whose largest shapes are `cell` wide. */
const fbm = (x, y, cell, o = 4) => { let t = 0, a = 1, s = 0, f = 1 / cell; for (let i = 0; i < o; i++) { t += a * (vn(x * f + i * 37.1, y * f + i * 91.7) - 0.5); s += a; a *= 0.5; f *= 2; } return (t / s) * 2.6; };
const step = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const mix = (a, b, t) => a + (b - a) * t;
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

// ---------- the camera and the light
const r = new T.WebGLRenderer({ alpha: true, premultipliedAlpha: false });
r.outputColorSpace = T.LinearSRGBColorSpace;
r.getContext().getExtension("OES_texture_float_linear");
const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), scene = new T.Scene(), quad = new T.Mesh(new T.PlaneGeometry(2, 2));
quad.frustumCulled = false;
scene.add(quad);
const vertexShader = "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}";
const light = new T.ShaderMaterial({
  vertexShader, depthTest: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneFactor,
  uniforms: { col: { value: null }, dat: { value: null }, size: { value: new T.Vector2() }, top: { value: 1 }, k: { value: 1 }, a: { value: new T.Vector4() }, reach: { value: 1 } },
  fragmentShader: `
  uniform sampler2D col, dat; uniform vec2 size; uniform float top, k, reach; uniform vec4 a; varying vec2 v;
  float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  float H(vec2 p){return texture2D(dat,p/size).r;}
  float open(vec3 p, vec3 l, float j){
    float far=min((top-p.z)/max(l.z,.05),reach);
    for(int i=0;i<44;i++){ float t=far*pow((float(i)+j)/44.,1.5); vec3 q=p+l*t; if(H(q.xy)>q.z+.12*k) return 0.; }
    return 1.;
  }
  // what a shiny thing sees: a window with four panes at the top left, a pale wall, a darker room
  vec3 room(vec3 d, float rough){
    vec2 q=(d.xy-vec2(-.42,.46))/.3; float e=.08+rough*1.5;
    float w=smoothstep(1.+e,1.-e,abs(q.x))*smoothstep(1.+e,1.-e,abs(q.y));
    w*=mix(smoothstep(.02,.07,abs(q.x))*smoothstep(.02,.07,abs(q.y)),1.,min(1.,rough*3.));
    return vec3(1.,.95,.88)*(w*3.6/(1.+rough*2.)+.34+.42*dot(d,normalize(vec3(-.4,.5,.75))));
  }
  void main(){
    vec2 p=v*size; vec4 d=texture2D(dat,v), c=texture2D(col,v);
    float e=1.; vec3 n=normalize(vec3(H(p-vec2(e,0.))-H(p+vec2(e,0.)),H(p-vec2(0.,e))-H(p+vec2(0.,e)),2.*e));
    float j=fract(hash(p)+a.w), turn=hash(p.yx+3.)*6.283;
    float q=sqrt(a.y)*.17, f=a.x*6.283+turn;
    vec3 l=normalize(normalize(vec3(-.56,.62,.62))+vec3(cos(f),sin(f),0.)*q);
    float z=sqrt(max(.0,1.-a.z)), s=sqrt(a.z), g=a.w*6.283+turn*1.7; vec3 sky=vec3(cos(g)*s,sin(g)*s,max(z,.12));
    vec3 o=vec3(p,d.r+.2*k);
    float key=max(0.,dot(n,l)), kv=key>0.?open(o,l,j):0., sv=open(o,normalize(sky),j);
    // the sky is a bit brighter on the window side
    float sw=sv*max(0.,dot(n,normalize(sky)))/max(.12,sky.z)*(1.+.35*dot(sky.xy,vec2(-.6,.6)));
    vec3 E=vec3(1.05,1.,.93)*kv*key*1.13+vec3(.95,1.,1.06)*sw*.34;
    vec3 A=pow(c.rgb,vec3(2.2)); float shine=d.b, metal=d.a, rough=1.-shine;
    vec3 rf=reflect(vec3(0.,0.,-1.),n);
    vec3 S=room(rf,rough)*(.35+.65*kv)*(.4+.6*sv);
    vec3 lit=A*E*(1.-metal)+S*mix(vec3(.045*smoothstep(.25,.9,shine)*1.6),A*1.15,metal);
    float shadow=(kv*key*1.13+sw*.34)/(.62*1.13/length(vec3(-.56,.62,.62))+.34);
    gl_FragColor=vec4(lit,shadow);
  }` });
const print = new T.ShaderMaterial({
  vertexShader, depthTest: false, uniforms: { sum: { value: null }, col: { value: null }, solid: { value: 0 } },
  fragmentShader: `uniform sampler2D sum,col;uniform float solid;varying vec2 v;
  void main(){vec4 s=texture2D(sum,v)/${PASSES}.;float a=max(solid,texture2D(col,v).a);vec3 c=pow(clamp(s.rgb,0.,1.),vec3(1./2.2));
    float dark=1.-pow(clamp(s.a,0.,1.),1./2.2);dark=max(0.,dark-.012);
    // shadows are a little warm, never pure black
    float A=a+(1.-a)*dark;gl_FragColor=vec4(A>0.?(c*a+vec3(.07,.055,.05)*(1.-a)*dark)/A:vec3(0.),A);}`,
});
const hal = (i, b) => { let f = 1, x = 0; while (i > 0) { f /= b; x += f * (i % b); i = Math.floor(i / b); } return x; };

/** A sheet of w by h points, k pixels to a point, with room around it for the shadow. */
class Piece {
  constructor(w, h, k = 2, pad = 24) {
    Object.assign(this, { w, h, k, pad, W: Math.round((w + 2 * pad) * k), H: Math.round((h + 2 * pad) * k) });
    this.canvas = Object.assign(document.createElement("canvas"), { width: this.W, height: this.H });
    this.c = this.canvas.getContext("2d", { willReadFrequently: true });
    this.c.scale(k, k); this.c.translate(pad, pad);
    this.height = new Float32Array(this.W * this.H); this.shine = new Float32Array(this.W * this.H); this.metal = new Float32Array(this.W * this.H);
  }
  /** f(x, y, i, px) for every pixel, x and y in points. px is the colour, which it may change. */
  each(f) {
    const im = this.c.getImageData(0, 0, this.W, this.H), px = im.data;
    for (let j = 0, i = 0; j < this.H; j++) for (let q = 0; q < this.W; q++, i++) f(q / this.k - this.pad, j / this.k - this.pad, i, px);
    this.c.putImageData(im, 0, 0);
    return this;
  }
  /** The colour's alpha, blurred: how far inside the piece a point lies. */
  inside(blur) {
    const c = Object.assign(document.createElement("canvas"), { width: this.W, height: this.H }), x = c.getContext("2d");
    x.filter = `blur(${blur * this.k}px)`; x.drawImage(this.canvas, 0, 0);
    const d = x.getImageData(0, 0, this.W, this.H).data, out = new Float32Array(this.W * this.H);
    for (let i = 0; i < out.length; i++) out[i] = d[i * 4 + 3] / 255;
    return out;
  }
  async shoot(name, { solid = 0, quality = 0.86, reach = 90, size = true } = {}) {
    const { W, H, k } = this, dat = new Float32Array(W * H * 4), px = this.c.getImageData(0, 0, W, H).data, col = new Uint8Array(W * H * 4);
    let top = 0;
    for (let j = 0; j < H; j++) for (let q = 0; q < W; q++) {
      const i = j * W + q, o = ((H - 1 - j) * W + q) * 4, z = this.height[i] * k;
      dat[o] = z; dat[o + 1] = 1; dat[o + 2] = this.shine[i]; dat[o + 3] = this.metal[i];
      if (z > top) top = z;
      for (let a = 0; a < 4; a++) col[o + a] = px[i * 4 + a];
    }
    const t = (d, type) => Object.assign(new T.DataTexture(d, W, H, T.RGBAFormat, type), { minFilter: T.LinearFilter, magFilter: T.LinearFilter, needsUpdate: true });
    const sum = new T.WebGLRenderTarget(W, H, { type: T.FloatType, depthBuffer: false }), u = light.uniforms;
    u.dat.value = t(dat, T.FloatType); u.col.value = t(col, T.UnsignedByteType); u.size.value.set(W, H); u.top.value = top + 1; u.k.value = k; u.reach.value = reach * k;
    r.setSize(W, H, false);
    r.setRenderTarget(sum); r.setClearColor(0, 0); r.clear(); r.autoClear = false;
    quad.material = light;
    for (let i = 1; i <= PASSES; i++) { u.a.value.set(hal(i, 2), hal(i, 3), hal(i, 5), hal(i, 7)); r.render(scene, cam); if (i % 12 === 0) { r.getContext().finish(); await new Promise((q) => setTimeout(q)); } }
    r.setRenderTarget(null); r.clear();
    print.uniforms.sum.value = sum.texture; print.uniforms.col.value = u.col.value; print.uniforms.solid.value = solid;
    quad.material = print; print.blending = T.NoBlending; r.render(scene, cam);
    const url = r.domElement.toDataURL("image/webp", quality);
    sum.dispose(); u.dat.value.dispose(); u.col.value.dispose();
    await window.save(name, size && { w: this.w, h: this.h, pad: this.pad }, url);
  }
}

// ---------- paper
const load = (url) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
/** Hairs and flecks that got into the pulp. */
const flecks = (c, w, h, n, dark = false) => {
  for (let i = 0; i < n; i++) {
    const x = R() * w, y = R() * h, a = R() * 6.3, l = 2 + R() * 7;
    c.strokeStyle = dark ? `rgba(220,214,205,${0.05 + R() * 0.12})` : [`rgba(110,84,58,`, `rgba(92,104,120,`, `rgba(140,60,50,`][Math.floor(R() * 2.3)] + `${0.08 + R() * 0.2})`;
    c.lineWidth = 0.35 + R() * 0.35; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + R() * 2, y + Math.sin(a) * l * 0.5 + R() * 2, x + Math.cos(a + 0.5) * l, y + Math.sin(a + 0.5) * l); c.stroke();
  }
};
const lines = (c, w, h, cell, colour, both = true) => {
  c.strokeStyle = colour; c.lineWidth = 0.7;
  for (let x = cell * 0.7; both && x < w; x += cell) { c.globalAlpha = 0.7 + R() * 0.3; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + (R() - 0.5) * 0.6, h); c.stroke(); }
  for (let y = cell * 0.6; y < h; y += cell) { c.globalAlpha = 0.7 + R() * 0.3; c.beginPath(); c.moveTo(0, y); c.lineTo(w, y + (R() - 0.5) * 0.6); c.stroke(); }
  c.globalAlpha = 1;
};
/** How far the corners stand up: top left, top right, bottom right, bottom left. */
const curl = (x, y, w, h, [a, b, c, d], size) => {
  const f = (dx, dy, l) => l * Math.max(0, 1 - Math.hypot(dx, dy) / size) ** 1.8;
  return f(x, y, a) + f(w - x, y, b) + f(w - x, h - y, c) + f(x, h - y, d);
};
/** Gives a piece that already has a colour the body of a sheet of paper. */
function sheet(p, o = {}) {
  const { thick = 0.7, up = [2, 5, 3, 7], size = Math.min(p.w, p.h) * 0.75, wave = 0.9, tooth = 0.1, shine = 0.1, folds = [], age = 0.1, bow = 0, S = R() * 900 } = o;
  const deep = p.inside(7);
  return p.each((x, y, i, px) => {
    const a = px[i * 4 + 3] / 255, n = fbm(x + S, y, 90, 3), m = fbm(x, y + S, 2.2, 2);
    let z = thick + curl(x, y, p.w, p.h, up, size) + wave * (n + 0.6) + m * tooth * 0.55 + (R() - 0.5) * tooth * 0.4 + bow * (2 * (y / p.h - 0.5)) ** 2, f = 0;
    for (const [axis, at, d] of folds) { const q = (axis === "x" ? x : y) - at + fbm(x, y, 40, 2) * 0.4; z += d * Math.exp(-Math.abs(q) / 5); f = Math.max(f, Math.exp(-((q / 0.8) ** 2)) * (0.4 + 0.6 * vn(x, y))); }
    p.height[i] = Math.max(p.height[i], a * Math.max(0.2, z));
    p.shine[i] = Math.max(p.shine[i], shine);
    const old = 1 - age * step(0.98, 0.45, deep[i]) - 0.035 * (fbm(x, y + S, 60, 4) + 0.4) + m * 0.012;
    for (let q = 0; q < 3; q++) { const v = px[i * 4 + q]; px[i * 4 + q] = Math.min(255, mix(v * (old - q * age * 0.25 * step(0.98, 0.45, deep[i])), 236 - q * 6, f * 0.35)); }
  });
}
/** Torn by hand: the print stops first, then comes a rim of bare white fibres. */
function torn(w, h, o = {}) {
  const { paint = "#efe8d8", k = 2.2, pad = 24, edges = "tlbr", rim = 4.5, art, rough = 1, white = "#fbf8f1", dark = false } = o;
  const p = new Piece(w, h, k, pad), c = p.c, S = R() * 900;
  c.fillStyle = paint; c.fillRect(-pad, -pad, w + 2 * pad, h + 2 * pad);
  c.save(); c.beginPath(); c.rect(0, 0, w, h); c.clip(); art?.(c, w, h); flecks(c, w, h, (w * h) / 700, dark); c.restore();
  const F = hex(white);
  p.each((x, y, i, px) => {
    const slow = fbm(x + S, y + S, 46, 4) * 3.2 * rough, fast = fbm(x, y + S, 5, 3) * 1.1 * rough;
    let d = 1e3, cut = 1e3;
    for (const [e, q] of [["t", y], ["l", x], ["b", h - y], ["r", w - x]]) if (edges.includes(e)) d = Math.min(d, q - 3.4 * rough + slow + fast); else cut = Math.min(cut, q - 0.3 + fbm(x + S, y, 120, 2) * 0.25);
    const a = Math.min(step(-0.35, 0.35, d + fbm(x, y, 1.6, 2) * 0.5), step(-0.4, 0.4, cut));
    const bare = 1 - step(0, 1.3, d - rim * Math.max(0.12, 0.75 + fbm(x + 300, y + S, 26, 4)) + fbm(x, y, 2, 2) * 0.6);
    const g = 0.93 + fbm(x, y, 1.7, 2) * 0.08;
    for (let q = 0; q < 3; q++) px[i * 4 + q] = mix(px[i * 4 + q], F[q] * g, bare);
    px[i * 4 + 3] = a * 255;
    p.bare ??= new Float32Array(p.W * p.H); p.bare[i] = bare * a;
  });
  sheet(p, { tooth: 0.12, ...o });
  // the rim is thinner and rough
  p.each((x, y, i) => { p.height[i] = Math.max(0, p.height[i] - p.bare[i] * (0.45 - fbm(x, y, 2.4, 2) * 0.35)); });
  return p;
}
/** A piece whose colour and outline come from a picture in public/. */
async function from(url, w, h, k = 2, pad = 24, change) {
  const p = new Piece(w, h, k, pad);
  p.c.imageSmoothingQuality = "high";
  p.c.drawImage(await load(url), 0, 0, w, h);
  change?.(p);
  return p;
}
/** String, wire or thread along a curve. */
function cord(p, pts, q, paint, { shine = 0.15, metal = 0, twist = 0, lift = () => 0, base = 0 } = {}) {
  const curve = new T.CatmullRomCurve3(pts.map(([x, y]) => new T.Vector3(x, y, 0))), n = Math.ceil(curve.getLength() * p.k * 1.4), P = hex(paint), im = p.c.getImageData(0, 0, p.W, p.H), px = im.data, best = new Float32Array(p.W * p.H).fill(9);
  for (let s = 0; s <= n; s++) {
    const t = s / n, { x, y } = curve.getPointAt(t), cx = (x + p.pad) * p.k, cy = (y + p.pad) * p.k, e = Math.ceil((q + 0.6) * p.k), tg = curve.getTangentAt(t);
    for (let j = -e; j <= e; j++) for (let i = -e; i <= e; i++) {
      const X = Math.round(cx) + i, Y = Math.round(cy) + j; if (X < 0 || Y < 0 || X >= p.W || Y >= p.H) continue;
      const dx = (X - cx) / p.k, dy = (Y - cy) / p.k, d = Math.hypot(dx, dy) / q, o = Y * p.W + X; if (d > 1.2 || d >= best[o]) continue;
      best[o] = d;
      const a = step(1.12, 0.88, d), side = (dx * -tg.y + dy * tg.x) / q, tw = twist ? 0.5 + 0.5 * Math.sin((t * curve.getLength()) / twist + side * 2.4) : 1;
      p.height[o] = Math.max(p.height[o], base + lift(t) + q * (1 + Math.sqrt(Math.max(0, 1 - d * d))) * (0.86 + 0.14 * tw) * a);
      for (let z = 0; z < 3; z++) px[o * 4 + z] = mix(px[o * 4 + z], P[z] * (twist ? 0.72 + 0.34 * tw : 1), Math.max(a, px[o * 4 + 3] ? 0 : 1));
      px[o * 4 + 3] = Math.max(px[o * 4 + 3], a * 255); p.shine[o] = shine; p.metal[o] = metal * a;
    }
  }
  p.c.putImageData(im, 0, 0);
}
/** A shape as a field from 0 outside to 1 inside, with soft shoulders. */
function field(p, blur, draw) {
  const c = Object.assign(document.createElement("canvas"), { width: p.W, height: p.H }), x = c.getContext("2d");
  x.filter = `blur(${blur * p.k}px)`; x.scale(p.k, p.k); x.translate(p.pad, p.pad); x.fillStyle = x.strokeStyle = "#fff"; draw(x);
  const d = x.getImageData(0, 0, p.W, p.H).data, out = new Float32Array(p.W * p.H);
  for (let i = 0; i < out.length; i++) out[i] = d[i * 4 + 3] / 255;
  return out;
}

const CREAM = "#efe8d8", GRID = "rgba(96,120,132,.3)";
const grid20 = (c, w, h) => lines(c, w, h, 19, GRID);
/** Paint over wood, worn at the edges, with the marks of the brush. */
const paints = { cream: "#ddd3bd", red: "#9c2a2e", blue: "#6b8a92", brass: "#c79f4c" }, WOOD = [150, 112, 74];

const STUDIO = {
  // ---------- torn paper
  "torn-grid": () => torn(440, 170, { art: grid20, up: [2, 9, 3, 6] }),
  "torn-grid-tall": () => torn(492, 353, { art: grid20, up: [2, 4, 14, 5], folds: [["y", 176, -1.4]] }),
  "torn-note": () => torn(330, 173, { paint: "#f1ebdd", up: [3, 2, 9, 5], art: (c, w, h) => lines(c, w, h, 21, "rgba(110,130,150,.22)", false) }),
  "torn-sea": () => torn(470, 330, { paint: "#91a2a8", up: [2, 7, 3, 12], rim: 6 }),
  "torn-label": () => torn(300, 84, { paint: "#f1ebdd", up: [1, 5, 2, 3], k: 2.4, pad: 16 }),
  "torn-black": () => torn(410, 150, { paint: "#29272c", dark: true, rim: 5, up: [2, 6, 3, 7], age: -0.25 }),
  "torn-black-label": () => torn(300, 84, { paint: "#29272c", dark: true, edges: "lr", rim: 5, up: [1, 4, 5, 2], k: 2.4, pad: 16, age: -0.2 }),
  "card-cream": () => torn(440, 330, { paint: "#eee5d1", edges: "", up: [1, 3, 9, 4], thick: 1.5, folds: [["y", 110, -1.6], ["y", 220, 1.2]], k: 2.2 }),
  "torn-script": async () => sheet(await from("/textures/torn-script.webp", 316, 402, 2.1), { up: [6, 3, 10, 4], folds: [["y", 134, -1.6], ["y", 268, 1.4]], wave: 1.4 }),
  "percy-board": async () => sheet(await from("/textures/percy-board.webp", 506, 435, 2.1), { up: [2, 5, 3, 11], age: -0.2 }),
  "cane-sheet": async () => sheet(await from("/textures/cane-sheet.webp", 470, 358, 2.1), { up: [4, 3, 13, 3], folds: [["x", 235, -1.3]] }),
  "ticket-sea": async () => sheet(await from("/textures/ticket-sea.webp", 310, 138, 2.4, 16), { thick: 1.6, up: [1, 5, 2, 4], wave: 0.7 }),
  "ticket-cream": async () => sheet(await from("/textures/ticket-cream.webp", 310, 138, 2.4, 16), { thick: 1.6, up: [4, 1, 5, 2], wave: 0.7 }),
  postage: async () => sheet(await from("/textures/postage.webp", 112, 138, 2.6, 12), { up: [3, 1.5, 5, 1], size: 80, wave: 0.8 }),
  portrait: async () => sheet(await from("/photos/portrait.webp", 336, 396, 2.1), { up: [2, 6, 8, 3], thick: 1.1 }),

  // ---------- cut paper: Percy, the cane and the cone. They stand a little off the sheet, on foam dots
  puppet: async () => { const p = await from("/textures/puppet.webp", 506, 435, 2.1); return sheet(p, { thick: 4.6, up: [0, 0, 0, 0], wave: 0.6, age: 0.12 }); },
  cone: async () => sheet(await from("/textures/cone.webp", 120, 138, 2.6, 16), { thick: 3.4, up: [0, 0, 0, 0], wave: 0.7, age: 0.1 }),

  // ---------- tape: thin, a bit shiny, with creases where a thumb pushed it down
  ...Object.fromEntries(["cream", "sea", "stripe"].map((n) => [`tape-${n}`, async () => {
    const p = await from(`/textures/tape-${n}.webp`, 150, 39, 2.6, 8), S = R() * 900, lift = p.inside(3);
    return p.each((x, y, i, px) => {
      const a = px[i * 4 + 3] / 255, w = fbm(x * 1.0 + S, y * 0.22, 15, 3), ridge = Math.max(0, 1 - Math.abs(w) * 7) * 0.8, cloth = Math.sin(y * 5.2) * 0.05 + Math.sin(x * 5.2) * 0.04;
      p.height[i] = a > 0.02 ? 0.35 + ridge * step(0.4, 1, lift[i]) + cloth + fbm(x, y + S, 40, 2) * 0.35 + 0.4 : 0;
      p.shine[i] = 0.55; for (let q = 0; q < 3; q++) px[i * 4 + q] *= 0.98 - ridge * 0.05;
      px[i * 4 + 3] = Math.min(1, a * 1.12) * (n === "cream" ? 228 : 238);
    });
  }])),
  // a luggage label: card, a metal eyelet and a piece of string
  tag: async () => {
    const p = sheet(await from("/textures/tag.webp", 236, 83, 2.6, 26), { thick: 1.8, up: [0, 5, 2, 0], wave: 0.8, tooth: 0.16 });
    const x0 = 18.5, y0 = 41.5;
    p.each((x, y, i, px) => { const d = Math.hypot(x - x0, y - y0); if (d < 9.5) { const ring = d > 3.6; p.height[i] = ring ? 2 + 1.5 * Math.sqrt(Math.max(0, 1 - ((d - 6.3) / 3) ** 2)) : 0.2; p.metal[i] = ring ? 1 : 0; p.shine[i] = 0.75; const q = ring ? [190, 150, 92] : [70, 58, 46]; const a = step(9.5, 9, d); for (let z = 0; z < 3; z++) px[i * 4 + z] = mix(px[i * 4 + z], q[z], a); } });
    cord(p, [[x0 + 1, y0], [8, 34], [-4, 20], [-14, 24], [-20, 40], [-12, 52], [2, 50], [x0, y0 + 2]], 1.15, "#d9c7a0", { twist: 0.75, base: 2 });
    return p;
  },

  // ---------- things
  // a real moth, dry and dusty. The paper rim of the old sticker is cut away
  moth: async () => {
    const p = await from("/textures/moth.webp", 226, 170, 3, 24), { W, H } = p, im = p.c.getImageData(0, 0, W, H), px = im.data, seen = new Uint8Array(W * H), todo = [0];
    const pale = (i) => px[i * 4 + 3] < 128 || Math.min(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]) > 205;
    while (todo.length) { const i = todo.pop(); if (seen[i] || !pale(i)) continue; seen[i] = 1; const x = i % W; if (x) todo.push(i - 1); if (x < W - 1) todo.push(i + 1); if (i >= W) todo.push(i - W); if (i < W * (H - 1)) todo.push(i + W); }
    for (let i = 0; i < W * H; i++) if (seen[i]) px[i * 4 + 3] = 0;
    p.c.putImageData(im, 0, 0);
    const soft = p.inside(0.45);
    const near = p.inside(9);
    return p.each((x, y, i, q) => {
      const a = step(0.42, 0.62, soft[i]), dx = (x - 113) / 8.2, dy = (y - 85) / 40, body = Math.max(0, 1 - dx * dx - dy * dy), far = Math.abs(x - 113) / 113, ang = Math.atan2(y - 80, Math.abs(x - 113));
      const vein = Math.max(0, 1 - Math.abs(Math.sin(ang * 13 + 0.4)) * 7) * step(0.12, 0.3, far) * 0.5, dust = fbm(x, y, 1.6, 2);
      p.height[i] = a * (1.6 + 11 * far ** 1.6 + vein + dust * 0.35 + 9 * Math.sqrt(body) * (1 + 0.16 * fbm(x, y * 0.4, 2.4, 2)) + 0.8 * step(0.4, 0.9, near[i]));
      p.shine[i] = 0.05;
      const m = 0.94 + dust * 0.13 - 0.12 * vein + 0.12 * step(0.2, 0.9, body) * fbm(x, y, 3, 2);
      q[i * 4] *= m * 1.02; q[i * 4 + 1] *= m * 0.96; q[i * 4 + 2] *= m * 0.88; q[i * 4 + 3] = a * 255;
    });
  },
  film: async () => {
    const p = await from("/photos/filmstrip.webp", 126, 240, 3.2, 26), edge = p.inside(1.2);
    return p.each((x, y, i, q) => { const a = q[i * 4 + 3] / 255, t = y / p.h; p.height[i] = a * (0.8 + 15 * (2 * t - 0.9) ** 2 * (t > 0.45 ? 1 : 0.7) + 1.6 * Math.sin((x / p.w) * Math.PI) + 0.4 * edge[i] + fbm(x, y, 60, 2) * 0.5); p.shine[i] = 0.93; for (let z = 0; z < 3; z++) q[i * 4 + z] *= 0.96; });
  },
  star: async () => { // brass, cast with five ridges, a bit scratched
    const p = new Piece(74, 74, 5, 12), c = p.c, P = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? 14.5 : 35; P.push([37 + Math.cos(a) * q, 39 + Math.sin(a) * q]); }
    c.fillStyle = "#c7974a"; c.strokeStyle = "#c7974a"; c.lineJoin = "round"; c.lineWidth = 2.4; c.beginPath(); P.forEach((q) => c.lineTo(...q)); c.closePath(); c.fill(); c.stroke();
    return p.each((x, y, i, px) => {
      const a = px[i * 4 + 3] / 255, X = x - 37, Y = y - 39; let z = 0;
      for (let s = 0; s < 10; s++) { const [ax, ay] = P[s], [bx, by] = P[(s + 1) % 10], ux = ax - 37, uy = ay - 39, vx = bx - 37, vy = by - 39, det = ux * vy - uy * vx, m = (X * vy - Y * vx) / det, n = (ux * Y - uy * X) / det; if (m >= -1e-4 && n >= -1e-4) z = 1 - m - n; }
      const scratch = Math.max(0, 1 - Math.abs(fbm(x * 0.3 + y, y - x * 0.8, 9, 3)) * 16);
      p.height[i] = a * (2.4 + 8.5 * Math.max(0, z) ** 0.92 + fbm(x, y, 3, 2) * 0.13 - scratch * 0.08); p.metal[i] = a; p.shine[i] = 0.68; const m = 0.9 + fbm(x, y, 18, 3) * 0.16 - scratch * 0.1; for (let q = 0; q < 3; q++) px[i * 4 + q] *= m;
    });
  },
  seal: async () => {
    await document.fonts.load("40px Mono");
    const p = new Piece(130, 130, 4, 16), c = p.c, blob = (x, g) => { x.beginPath(); for (let i = 0; i <= 80; i++) { const a = (i / 80) * 6.2832, q = 54 + 4.5 * Math.sin(a * 3 + 0.6) + 3 * Math.sin(a * 5 + 2) + 1.6 * Math.sin(a * 9) - g; x.lineTo(65 + Math.cos(a) * q, 65 + Math.sin(a) * q); } x.fill(); };
    c.fillStyle = "#8a1a20"; blob(c, 0);
    const body = field(p, 6, (x) => blob(x, 6)), dish = field(p, 1.1, (x) => { x.beginPath(); x.arc(65, 65, 38, 0, 7); x.fill(); }), ring = field(p, 0.7, (x) => { x.lineWidth = 1.7; x.beginPath(); x.arc(65, 65, 33, 0, 7); x.stroke(); }), mark = field(p, 0.6, (x) => { x.font = "44px Mono"; x.textAlign = "center"; x.fillText("AT", 65, 80); });
    return p.each((x, y, i, px) => { const a = px[i * 4 + 3] / 255; p.height[i] = a * (1 + 9.5 * step(0, 0.95, body[i]) - 4.6 * dish[i] + 1.7 * ring[i] + 2.6 * mark[i] + fbm(x, y, 22, 3) * 0.7 + fbm(x, y, 1.4, 1) * 0.03); p.shine[i] = 0.84; const m = 0.95 + fbm(x, y, 26, 3) * 0.12; for (let q = 0; q < 3; q++) px[i * 4 + q] *= m; });
  },
  clip: async () => { const p = new Piece(28, 68, 7, 9); cord(p, [[6, 13], [6, 46], [6, 55], [10, 62.5], [16, 63.5], [21.5, 59], [22.5, 52], [22.5, 14], [21.5, 7], [15, 3], [8.5, 4.5], [3.6, 10], [3.4, 17], [3.4, 44]].slice(0).reverse().concat([]), 0.95, "#c9ccce", { shine: 0.9, metal: 1, base: 0.2 }); cord(p, [[9.6, 50], [9.6, 18], [10.6, 12.5], [14.5, 11], [18, 13.5], [18.6, 18], [18.6, 50]], 0.95, "#c9ccce", { shine: 0.9, metal: 1, base: 0.8 }); return p; },
  binder: async () => {
    const p = new Piece(62, 66, 6, 14), c = p.c, wire = (d) => cord(p, d, 1.15, "#c4c6c8", { shine: 0.9, metal: 1, base: 3 });
    c.fillStyle = "#201e22"; c.beginPath(); c.moveTo(9, 34); c.lineTo(53, 34); c.lineTo(60, 61); c.quadraticCurveTo(60, 63, 58, 63); c.lineTo(4, 63); c.quadraticCurveTo(2, 63, 2, 61); c.fill();
    p.each((x, y, i, px) => { const a = px[i * 4 + 3] / 255, t = Math.max(0, (y - 34) / 29); p.height[i] = a * (2 + 13 * Math.min(1, t * 1.25) ** 0.8 * (t > 0.93 ? Math.sqrt(Math.max(0.05, 1 - ((t - 0.93) / 0.09) ** 2)) : 1) + 1.6 * Math.exp(-(((t - 0.03) / 0.06) ** 2)) + fbm(x, y, 1.2, 1) * 0.04); p.shine[i] = 0.72; });
    wire([[21, 35], [17, 24], [16.5, 14], [21, 6], [31, 3.5], [41, 6], [45.5, 14], [45, 24], [41, 35]]);
    return p;
  },
  // ---------- her name in painted wooden letters, the same ones as on the shelf in the room
  name: () => {
    const p = new Piece(490, 262, 2.2, 34), c = p.c, order = [["Adelynn", 4, 104, 156, ["red", "cream", "blue", "cream", "brass", "cream", "blue"]], ["Tran", 176, 236, 156, ["cream", "blue", "red", "cream"]]], owner = new Uint8Array(p.W * p.H), tops = [];
    const layer = Object.assign(document.createElement("canvas"), { width: p.W, height: p.H }), l = layer.getContext("2d", { willReadFrequently: true });
    let n = 0;
    for (const [word, x0, y0, em, cols] of order) {
      let x = x0;
      [...word].forEach((ch, q) => {
        const g = letters[ch], [a, b, d, e] = g.box, path = new Path2D(g.path.map(([k, ...v]) => k + v.map((z) => z).join(" ")).join(" "));
        const wide = (d - a) * em, turn = (R() - 0.5) * 0.09;
        for (const t of [c, l]) { t.save(); if (t === l) { t.setTransform(1, 0, 0, 1, 0, 0); t.clearRect(0, 0, p.W, p.H); t.setTransform(p.k, 0, 0, p.k, p.pad * p.k, p.pad * p.k); } t.translate(x + wide / 2, y0); t.rotate(turn); t.scale(em, -em); t.translate(-(a + d) / 2, 0); t.fillStyle = paints[cols[q]]; t.fill(path); t.restore(); }
        n++;
        const m = l.getImageData(0, 0, p.W, p.H).data; for (let i = 0; i < owner.length; i++) if (m[i * 4 + 3] > 100) owner[i] = n;
        tops.push([R() * 900, 11 + R() * 3]);
        x += wide + 6.5 + R() * 3;
      });
    }
    const edge = p.inside(1.7), wide = p.inside(5);
    return p.each((x, y, i, px) => {
      const a = px[i * 4 + 3] / 255, [S, z] = tops[Math.max(0, owner[i] - 1)], e = step(0.5, 0.93, edge[i]);
      const grainy = fbm((x + S) * 0.16, y + S, 3.2, 3), brush = fbm(x * 0.08 + S, y, 2.1, 2), wear = fbm(x + S, y, 13, 4) * 0.55 + fbm(x, y + S, 3.5, 3) * 0.45, gone = step(0.5, 0.62, wear + 0.75 * (1 - step(0.45, 0.98, wide[i])) - 0.02);
      p.height[i] = a * (z * (0.25 + 0.75 * e) + brush * 0.16 + grainy * 0.12 * gone - gone * 0.4); p.shine[i] = gone ? 0.06 : 0.3;
      for (let q = 0; q < 3; q++) px[i * 4 + q] = mix(px[i * 4 + q] * (0.98 + brush * 0.08 + fbm(x, y, 70, 3) * 0.05), WOOD[q] * (0.95 + grainy * 0.28), gone);
    });
  },

  // ---------- the hole in the page. The photograph lies underneath, so this only holds the paper around it
  window: async () => {
    const p = await from("/textures/window.webp", 600, 760, 2, 0), hole = field(p, 9, () => {});
    const img = await load("/textures/window-mask.webp"), c = Object.assign(document.createElement("canvas"), { width: p.W, height: p.H }), x = c.getContext("2d");
    x.filter = "blur(18px)"; x.drawImage(img, 0, 0, p.W, p.H); const m = x.getImageData(0, 0, p.W, p.H).data; for (let i = 0; i < hole.length; i++) hole[i] = m[i * 4 + 3] / 255;
    return p.each((X, Y, i, px) => {
      const a0 = px[i * 4 + 3] / 255, lum = (px[i * 4] + px[i * 4 + 1] + px[i * 4 + 2]) / 765, a = a0 * step(0.45, 0.72, lum); // the old painted shadow goes, the paper stays
      p.height[i] = a > 0.02 ? a * (2.2 + 13 * step(0.05, 0.75, hole[i]) * (0.75 + 0.4 * fbm(X, Y, 60, 3)) + fbm(X, Y, 4, 3) * 0.5) : 0;
      p.shine[i] = 0.05; const g = 0.96 + fbm(X, Y, 2, 2) * 0.05; for (let q = 0; q < 3; q++) px[i * 4 + q] = [250, 246, 237][q] * g; px[i * 4 + 3] = a * 255;
    });
  },

  // ---------- Adelynn's own photos: instant prints and stickers
  "shopify-sign": () => instant("shopify-sign", 146, 1008), "smartcane-board": () => instant("smartcane-board", 134, 756), "smartcane-head": () => instant("smartcane-head", 122, 756),
  "rbc-sticker": () => vinyl("rbc-sticker", 96, 99), "bag-sticker": () => vinyl("bag-sticker", 104, 99), "key-sticker": () => vinyl("key-sticker", 104, 49), "cane-sticker": () => vinyl("cane-sticker", 107, 318),

  // ---------- the open book, and one page of it for the phone
  book: () => book(1200, 760, 22, 2),
  ...Object.fromEntries([930, 1400, 1680].map((h) => [`page-${h}`, () => book(390, h, 9, 2)])),
  desk: () => {
    const p = new Piece(1600, 1040, 1.25, 0), c = p.c;
    c.fillStyle = "#6f8a83"; c.fillRect(0, 0, 1600, 1040);
    for (let i = 0; i < 260; i++) { const x = R() * 1600, y = R() * 1040, a = R() * 3.1, l = 12 + R() * 90; c.strokeStyle = `rgba(${R() < 0.6 ? "214,226,220" : "40,52,52"},${0.1 + R() * 0.25})`; c.lineWidth = 0.4 + R() * 0.7; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + l * 0.5 * Math.cos(a), y + l * 0.5 * Math.sin(a) + 4, x + l * Math.cos(a), y + l * Math.sin(a)); c.stroke(); }
    c.strokeStyle = "rgba(48,30,20,.32)"; c.lineWidth = 3.4; c.beginPath(); c.arc(84, 905, 47, 0.3, 5.6); c.stroke(); c.lineWidth = 1.6; c.beginPath(); c.arc(1540, 770, 47, 2, 6.9); c.stroke();
    c.strokeStyle = "#a23a34"; c.lineWidth = 3.4; c.lineCap = "round"; c.globalAlpha = 0.8; c.beginPath(); for (let i = 0; i < 14; i++) c.lineTo(1476 + i * 9, i % 2 ? 960 + R() * 8 : 992); c.stroke(); c.globalAlpha = 1;
    return p.each((x, y, i, px) => {
      const w = fbm(x, y, 34, 5) * 0.6 + fbm(x + 50, y, 6, 3) * 0.4, side = Math.min(x, 1600 - x, y, 1040 - y), chip = step(0.66, 0.71, w + 0.16 * step(90, 0, side)), rim = step(0.6, 0.66, w + 0.16 * step(90, 0, side)) - chip;
      const br = fbm(x * 0.05, y + fbm(x, y, 200, 2) * 14, 4, 3) * 0.45 + fbm(x, y, 14, 3) * 0.4, g = fbm(x * 0.07 + 9, y, 4, 3), m = 0.97 + br * 0.05 + fbm(x, y, 260, 4) * 0.12;
      p.height[i] = 3 + br * 0.28 + fbm(x, y, 9, 3) * 0.12 - chip * (1.1 - g * 0.3); p.shine[i] = chip ? 0.1 : 0.42 + fbm(x, y, 60, 3) * 0.1;
      for (let q = 0; q < 3; q++) px[i * 4 + q] = mix(px[i * 4 + q] * m * (1 + 0.1 * rim), [128, 96, 66][q] * (0.9 + g * 0.3), chip);
    });
  },
};

/** An instant print: a glossy picture, a little deeper than the frame around it. wide: its width in the file, which is 1204 high. */
async function instant(name, w, wide) {
  const h = (w * 1204) / wide, k = 1204 / h, p = await from(`/scripts/studio/photos/${name}.webp`, w, h, 3, 16);
  return p.each((x, y, i, px) => {
    const a = px[i * 4 + 3] / 255, d = Math.min(x * k - 55, wide - 55 - x * k, y * k - 97, 965 - y * k), in1 = step(-3, 3, d);
    p.height[i] = a * (1.5 - 0.35 * in1 + curl(x, y, w, h, [1, 5, 2, 4], w * 0.8) + 2.2 * (2 * (x / w - 0.5)) ** 2 * 0.5 + fbm(x, y, 60, 3) * 0.3); p.shine[i] = mix(0.3, 0.8, in1);
  });
}
/** A sticker cut out around its edge, slightly rounded and not quite flat. */
async function vinyl(name, w, h) {
  const p = await from(`/scripts/studio/photos/${name}.webp`, w, h, Math.min(5, 700 / h), 14), edge = p.inside(1.2);
  return p.each((x, y, i, px) => { const a = px[i * 4 + 3] / 255; p.height[i] = a * (0.5 + 0.9 * step(0.4, 0.95, edge[i]) + curl(x, y, w, h, [1, 2.6, 1, 3], Math.min(w, h) * 0.9) + fbm(x, y, 34, 3) * 0.35); p.shine[i] = 0.5; });
}

/** Cloth boards, a stack of pages with uneven edges, and paper that rises towards the fold. */
function book(w, h, board, k) {
  const spread = w > 600, pad = board + 46, p = new Piece(w, h, k, pad), c = p.c, F = w / 2;
  c.fillStyle = "#2b282d"; c.beginPath(); c.roundRect(-board, -board * 0.75, w + 2 * board, h + board * 1.6, spread ? 9 : 5); c.fill();
  const layers = spread ? 7 : 3, gap = spread ? 1.7 : 1;
  const lay = []; for (let n = 0; n < layers; n++) lay.push([R() * 1.6, R() * 1.4, R() * 900]);
  return p.each((x, y, i, px) => {
    const cloth = Math.sin(x * 3.1) * Math.sin(y * 3.1) * 0.22 + fbm(x, y, 2, 2) * 0.12, bx = Math.min(x + board, w + board - x), by = Math.min(y + board * 0.75, h + board * 0.85 - y), rub = step(0.5, 0.95, 0.9 * Math.exp(-Math.min(bx, by) / 2.6) + 0.75 * Math.exp(-Math.hypot(bx, by) / 12) + fbm(x, y, 7, 4) * 0.35);
    let z = px[i * 4 + 3] ? 3.4 + cloth - 2 * Math.exp(-Math.min(bx, by) / 1.2) : 0, col = null;
    if (z) { const m = 0.95 + cloth * 0.4; for (let q = 0; q < 3; q++) px[i * 4 + q] = mix(px[i * 4 + q] * m, [124, 104, 86][q], rub * 0.75); p.shine[i] = 0.12; }
    for (let n = layers - 1; n >= 0; n--) {
      const o = n * gap, [jx, jy, S] = lay[n], e = n ? 0.7 : 0, e1 = fbm(x + S, y, 90, 2) * 0.35;
      const inX = spread ? Math.min(x + o + jx * e, w + o + jx * e - x) : Math.min(x + 0.5, w + o + jx * e - x), inY = Math.min(y - 0 + (n ? 0.4 : 0), h + o * 0.9 + jy * e - y), d = Math.min(inX, inY) + e1;
      if (d < 0) continue;
      const f = spread ? Math.abs(x - F) : x + 26, rise = spread ? 15 * Math.exp(-(((f - 62) / 70) ** 2)) * step(0, 42, f) + 2.5 * step(0, 60, f) : 7 * Math.exp(-(((f - 60) / 60) ** 2));
      z = 5 + (layers - n) * 1.15 + rise + (n ? 0 : 0.5 * fbm(x, y, 130, 3)) + fbm(x, y, 2.2, 2) * 0.05 - 0.5 * step(1.2, 0, d);
      col = n ? 0.9 + 0.08 * Math.sin(n * 9.1) : 1;
      if (n === 0) {
        const cell = 19, u = (((spread ? x - F : x) % cell) + cell) % cell, v = ((y - 11) % cell + cell) % cell, line = Math.max(step(0.75, 0.2, Math.min(u, cell - u)), step(0.75, 0.2, Math.min(v, cell - v))) * (0.6 + 0.4 * vn(x * 0.4, y * 0.4));
        const old = 1 - 0.1 * Math.exp(-d / 26) - 0.05 * (fbm(x, y, 170, 4) + 0.3) + fbm(x, y, 1.8, 2) * 0.014 - (vn(x * 0.9, y * 0.9) > 0.985 ? 0.05 : 0);
        for (let q = 0; q < 3; q++) px[i * 4 + q] = mix([240, 233, 217][q] * (old - q * 0.02 * Math.exp(-d / 30)), [150, 172, 178][q], line * 0.42);
      } else for (let q = 0; q < 3; q++) px[i * 4 + q] = [226, 216, 194][q] * col;
      p.shine[i] = 0.06; px[i * 4 + 3] = 255;
    }
    // the thread that holds the pages together
    if (spread && Math.abs(x - F) < 0.9 && [0.12, 0.36, 0.64, 0.88].some((q) => Math.abs(y - h * q) < 22)) { z += 0.9; for (let q = 0; q < 3; q++) px[i * 4 + q] = [214, 200, 170][q] * (0.8 + 0.2 * Math.sin(y * 3)); }
    p.height[i] = z;
  });
}

const OPTIONS = { desk: { solid: 1, quality: 0.8, size: false }, book: { quality: 0.84 }, window: { quality: 0.84 } };
for (const [name, make] of Object.entries(STUDIO)) {
  if (only.length && !only.includes(name)) continue;
  seed = [...name].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7) % 2147483646 + 1;
  await (await make()).shoot(name, OPTIONS[name]);
}
window.done = true;
