// Photographs the still room from every place where you can stand. Run with: node demo/bake.mjs
// Every photograph is the sum of many passes with a slightly different light and lens, which gives soft shadows and
// bounced light. Every lamp and the street are kept apart, so that the page can dim one
// and leave the others alone.
import * as T from "three";
import { BEAM, build, EXPOSURE, FULL, LAMP, lampC, GLASS, SECOND, SLEEP, STREET, streetC, surroundings, vplN } from "./scene.js";
import { CODE, STOPS } from "./panorama.js";

const PASSES = +(new URLSearchParams(location.search).get("n") || 260);
const V = (...a) => new T.Vector3(...a);
const r = new T.WebGLRenderer({ antialias: false });
r.shadowMap.enabled = true;
r.shadowMap.type = T.PCFShadowMap;
r.toneMapping = T.NoToneMapping;
const room = await build(false);
const { scene: s, BULB, WIN, AXIS, HALF, DROP } = room;

// ---------- a few upright views that together cover the panorama
const HALF_TILE = (25 * Math.PI) / 180, DENSITY = 1331, side = Math.tan(HALF_TILE), near = 0.05, w = Math.round(2 * side * DENSITY);
const cam = new T.PerspectiveCamera(50, 1, near, 60);
let stop, TILES, top, bottom, h, one;
function stand(at) {
  stop = at;
  const n = Math.ceil((at.to - at.from) / 48);
  TILES = Array.from({ length: n }, (_, i) => (((at.from + at.to) / 2 + (i - (n - 1) / 2) * 48) * Math.PI) / 180);
  top = Math.tan(at.top) / Math.cos(HALF_TILE); bottom = Math.tan(at.bottom) / Math.cos(HALF_TILE);
  h = Math.round((top - bottom) * DENSITY);
  cam.position.set(...at.at);
  one?.dispose();
  one = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType });
  add.uniforms.t.value = one.texture;
}
function aim(yaw, jx, jy) {
  cam.rotation.set(0, -yaw, 0);
  cam.updateMatrixWorld(true);
  const ax = (jx / DENSITY) * near, ay = (jy / DENSITY) * near;
  cam.projectionMatrix.makePerspective(-side * near + ax, side * near + ax, top * near + ay, bottom * near + ay, near, 60);
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
}

// ---------- lights
const point = (color, id, size) => {
  const l = new T.PointLight(color, 1, id, 2);
  l.castShadow = true;
  l.shadow.mapSize.set(size, size);
  Object.assign(l.shadow.camera, { near: 0.004, far: 8 });
  Object.assign(l.shadow, { bias: -0.0006, normalBias: 0.0015, radius: 1 });
  s.add(l);
  return l;
};
const direct = point(lampC, 0, 1024), fromLamp = point(lampC, -1, 512), fromStreet = point(streetC, -2, 512), second = point(lampC, 0, 1024), fromSecond = point(lampC, -3, 512), fromScreen = point(new T.Color(...GLASS.colour), -4, 512);
const sun = new T.SpotLight(streetC, STREET.cd * 0.8, 0, BEAM, 0, 2);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { near: 6, far: 20 });
Object.assign(sun.shadow, { bias: -0.0004, normalBias: 0.002 });
sun.target.position.copy(STREET.aim);
s.add(sun, sun.target);

vplN[3].set(0, 0, 1).transformDirection(room.pc.screen.matrixWorld);

// ---------- Percy's arm and the cube: not seen, though they still soften the light around them
const unseen = [], copies = new Map();
for (const m of room.moving) m.traverse((o) => {
  if (!o.isMesh) return;
  const hide = (m) => copies.get(m) ?? copies.set(m, Object.assign(m.clone(), { colorWrite: false, depthWrite: false })).get(m);
  o.material = Array.isArray(o.material) ? o.material.map(hide) : hide(o.material);
  unseen.push([o, o.castShadow]);
});
// asleep
SLEEP.forEach((q, i) => (room.percy.getObjectByName("j" + i).rotation["yxxxz"[i]] = (q * Math.PI) / 180));
s.updateMatrixWorld(true);

// ---------- following light around the room
const solid = [];
s.traverse((o) => o.isMesh && o.castShadow && o.receiveShadow && o.name !== "bulb" && solid.push(o));
const ray = new T.Raycaster();
const albedo = (o) => {
  if (o.userData.al) return o.userData.al;
  const m = [o.material].flat()[0], c = m.color.clone();
  if (m.map) {
    const k = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d");
    k.drawImage(m.map.image, 0, 0, 1, 1);
    const q = k.getImageData(0, 0, 1, 1).data;
    c.multiply(new T.Color().setRGB(q[0] / 255, q[1] / 255, q[2] / 255, T.SRGBColorSpace));
  }
  return (o.userData.al = c);
};
const hit = (from, dir) => {
  ray.set(from, dir);
  ray.near = 0.0005;
  const x = ray.intersectObjects(solid, false)[0];
  if (!x) return null;
  const n = x.normal ? x.normal.clone().transformDirection(x.object.matrixWorld) : V(0, 1, 0);
  if (n.dot(dir) > 0) n.negate();
  return { p: x.point.clone().addScaledVector(n, 0.002), n, al: albedo(x.object) };
};
/** Evenly spread numbers from 0 to 1, better than random ones. */
const hal = (i, b) => { let f = 1, x = 0; while (i > 0) { f /= b; x += f * (i % b); i = Math.floor(i / b); } return x; };
const sph = (u, v) => { const z = 1 - 2 * u, q = Math.sqrt(1 - z * z); return V(q * Math.cos(6.2832 * v), z, q * Math.sin(6.2832 * v)); };
const cosd = (n, u, v) => sph(u, v).add(n).normalize();
/** Follows light for one to four bounces and leaves a small soft light where it last landed. */
function bounce(light, id, colour, from, dir, flux, i) {
  const pick = hal(i, 11), depth = pick < 0.5 ? 1 : pick < 0.76 ? 2 : pick < 0.91 ? 3 : 4, chance = [0.5, 0.26, 0.15, 0.09][depth - 1];
  const c = new T.Color(1, 1, 1);
  let x = hit(from, dir);
  for (let b = 1; b < depth && x; b++) { c.multiply(x.al); x = hit(x.p, cosd(x.n, hal(i, 13 + b * 4), hal(i, 17 + b * 6))); }
  if (!x) return void (light.intensity = 0);
  light.position.copy(x.p);
  vplN[id].copy(x.n);
  light.color.copy(colour).multiply(c.multiply(x.al));
  light.intensity = flux / Math.PI / chance;
}

// ---------- adding passes together
const flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), quads = new T.Scene(), quad = new T.Mesh(new T.PlaneGeometry(2, 2));
quad.frustumCulled = false;
quads.add(quad);
const vertexShader = "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}";
const add = new T.ShaderMaterial({
  vertexShader, uniforms: { t: { value: null } }, depthTest: false, depthWrite: false,
  fragmentShader: `uniform sampler2D t;varying vec2 v;void main(){gl_FragColor=vec4(min(texture2D(t,v).rgb,vec3(400.))/${PASSES.toFixed(1)},1.);}`,
  blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor,
});
const bulb = room.lampHead.getObjectByName("bulb").material, bulbColour = bulb.color.clone();
const black = new T.Color(0), bulb2 = s.getObjectByName("second bulb").material;
const RUNS = {
  direct: { lights: [direct], env: null, bulb: true, straight: true },
  bounced: { lights: [fromLamp], env: surroundings(r, 1, 0) },
  moon: { lights: [sun], env: null, straight: true },
  street: { lights: [fromStreet, fromScreen], env: surroundings(r, 0, 1) }, // the computer is always on, like the street
  second: { lights: [second], env: null, glow: true, straight: true },
  bounced2: { lights: [fromSecond], env: null },
};
s.background = black;
async function photograph(run) {
  for (const l of [direct, fromLamp, fromStreet, sun, second, fromSecond, fromScreen]) l.visible = run.lights.includes(l);
  // live.js throws the straight shadows of moving things itself
  for (const [o, casts] of unseen) o.castShadow = casts && !run.straight;
  bulb.color.copy(run.bulb ? bulbColour : black);
  bulb2.color.copy(lampC).multiplyScalar(run.glow ? 900 : 0);
  s.environment = run.env;
  const sums = TILES.map(() => new T.WebGLRenderTarget(w, h, { type: T.FloatType, depthBuffer: false }));
  for (const t of sums) { r.setRenderTarget(t); r.setClearColor(0, 0); r.clear(); }
  for (let i = 1; i <= PASSES; i++) {
    direct.position.copy(BULB).add(sph(hal(i, 2), hal(i, 3)).multiplyScalar(LAMP.bulbR * Math.cbrt(hal(i, 5))));
    direct.intensity = FULL / (4 * Math.PI);
    if (run.lights.includes(fromLamp)) bounce(fromLamp, 0, lampC, BULB.clone(), sph(hal(i, 3), hal(i, 2)), FULL, i);
    second.position.copy(SECOND.at).add(sph(hal(i, 2), hal(i, 3)).multiplyScalar(LAMP.bulbR * Math.cbrt(hal(i, 5))));
    second.intensity = SECOND.lumens / (4 * Math.PI);
    if (run.lights.includes(fromSecond)) bounce(fromSecond, 2, lampC, SECOND.at.clone(), sph(hal(i, 2), hal(i, 3)), SECOND.lumens, i + 3);
    room.pc.screen.localToWorld(fromScreen.position.set((hal(i, 2) - 0.5) * GLASS.w, (hal(i, 3) - 0.5) * GLASS.h, 0.3)); fromScreen.intensity = GLASS.cd;
    sun.position.copy(STREET.at).add(V((hal(i, 2) - 0.5) * 0.3, (hal(i, 3) - 0.5) * 0.15, 0));
    if (run.lights.includes(fromStreet)) {
      const a = throughWindow(i);
      bounce(fromStreet, 1, streetC, a.p, a.dir, a.flux, i + 7);
    }
    r.shadowMap.autoUpdate = true;
    TILES.forEach((yaw, k) => {
      aim(yaw, hal(i, 2) - 0.5, hal(i, 3) - 0.5);
      r.setRenderTarget(one); r.setClearColor(0, 1); r.autoClear = true; r.render(s, cam);
      quad.material = add; r.setRenderTarget(sums[k]); r.autoClear = false; r.render(quads, flat);
      r.shadowMap.autoUpdate = false; // the same light for all three views
    });
    if (i % 8 === 0) await new Promise((q) => setTimeout(q));
  }
  r.autoClear = true;
  return sums.map((t) => t.texture);
}
function throughWindow(i) {
  const p = V(WIN.x0 + hal(i, 2) * (WIN.x1 - WIN.x0), WIN.y0 + hal(i, 3) * (WIN.y1 - WIN.y0), room.GZ - 0.02), dir = p.clone().sub(STREET.at), D = dir.length();
  dir.normalize();
  return { p, dir, flux: ((STREET.cd * 0.8) / (D * D)) * Math.abs(dir.z) * (WIN.x1 - WIN.x0) * (WIN.y1 - WIN.y0) };
}

// ---------- from a few views to one panorama
function develop(width, height, tiles, body) {
  const uniforms = {}, names = Object.keys(tiles);
  for (const n of names) tiles[n].forEach((t, k) => { t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = false; uniforms[n + k] = { value: t }; });
  quad.material = new T.ShaderMaterial({
    vertexShader, uniforms, depthTest: false,
    fragmentShader: `${CODE}
      ${names.map((n) => TILES.map((_, k) => `uniform sampler2D ${n}${k};`).join("")).join("")}
      varying vec2 v;
      void main() {
        float yaw = mix(${stop.left.toFixed(6)}, ${stop.right.toFixed(6)}, v.x), pitch = mix(${stop.bottom.toFixed(6)}, ${stop.top.toFixed(6)}, v.y);
        int k = ${TILES.length - 1}; float mid = 0.;
        ${TILES.map((yaw, n) => `if (k >= ${n} && yaw < ${n < TILES.length - 1 ? ((yaw + TILES[n + 1]) / 2).toFixed(6) : "99."}) { k = ${n}; mid = ${yaw.toFixed(6)}; }`).join("\n        ")}
        float a = yaw - mid;
        vec2 p = vec2((tan(a) + ${side.toFixed(6)}) / ${(2 * side).toFixed(6)}, (tan(pitch) / cos(a) - (${bottom.toFixed(6)})) / ${(top - bottom).toFixed(6)});
        ${names.map((n) => `vec3 ${n} = (${TILES.map((_, k) => (k < TILES.length - 1 ? `k == ${k} ? texture2D(${n}${k}, p) : ` : `texture2D(${n}${k}, p)`)).join("")}).rgb * ${EXPOSURE};`).join("\n")}
        ${body}
      }`,
  });
  const out = new T.WebGLRenderTarget(width, height, { depthBuffer: false });
  r.setRenderTarget(out);
  r.render(quads, flat);
  const px = new Uint8Array(width * height * 4);
  r.readRenderTargetPixels(out, 0, 0, width, height, px);
  out.dispose();
  const image = new ImageData(width, height);
  for (let y = 0; y < height; y++) image.data.set(px.subarray(y * width * 4, (y + 1) * width * 4), (height - 1 - y) * width * 4);
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  canvas.getContext("2d").putImageData(image, 0, 0);
  return (quality) => canvas.toDataURL("image/webp", quality);
}
const t0 = performance.now(), files = {}, only = new URLSearchParams(location.search).get("stop");
for (const at of STOPS) {
  if (only && only !== at.name) continue;
  stand(at);
  const shot = {};
  for (const [name, run] of Object.entries(RUNS)) shot[name] = await photograph(run);
  const lamp = { direct: shot.direct, bounced: shot.bounced }, night = { moon: shot.moon, street: shot.street }, other = { second: shot.second, bounced2: shot.bounced2 };
  // what matters most from here is sharp, the rest is half as big
  const near = at.name === "desk", size = (sharp) => (sharp ? [at.wide, at.tall] : [at.wide / 2, at.tall / 2]);
  const put = (name, sharp, tiles, body, quality) => { files[`${at.name}-${name}.webp`] = develop(...size(sharp), tiles, body)(quality); };
  put("lamp", near, lamp, "gl_FragColor = vec4(pack(direct + bounced), 1.);", 0.9);
  put("street", true, night, "gl_FragColor = vec4(pack(moon + street), 1.);", 0.9);
  put("second", !near, other, "gl_FragColor = vec4(pack(second + bounced2), 1.);", 0.9);
  // how much of the light comes straight from the bulb or the street: that is what a shadow takes away
  put("lamp-straight", false, lamp, "float d = dot(direct, vec3(1.)); gl_FragColor = vec4(vec3(d / max(1e-5, d + dot(bounced, vec3(1.)))), 1.);", 0.75);
  put("street-straight", false, night, "float d = dot(moon, vec3(1.)); gl_FragColor = vec4(vec3(d / max(1e-5, d + dot(street, vec3(1.)))), 1.);", 0.75);
  for (const tiles of Object.values(shot)) for (const t of tiles) t.renderTarget.dispose();
}

// ---------- the same bounced light as a few soft lights, for the things that move
const axis = AXIS, mouth = BULB.clone().addScaledVector(axis, DROP);
const inside = 0.24 * FULL * 0.85, through = (FULL * (1 - Math.cos(HALF))) / 2;
function gather(rays, k) {
  const h = rays.flatMap(([o, dir, flux]) => { const q = hit(o, dir); return q ? [{ p: q.p, n: q.n, c: q.al.clone().multiplyScalar(flux) }] : []; });
  let groups = h.filter((_, i) => i % Math.floor(h.length / k) === 0).slice(0, k).map((q) => ({ p: q.p.clone(), n: q.n.clone() }));
  for (let turn = 0; turn < 12; turn++) {
    const a = groups.map(() => ({ p: V(), n: V(), c: new T.Color(0), w: 0 }));
    for (const q of h) {
      let best = 0, least = Infinity;
      groups.forEach((g, i) => { const e = g.p.distanceToSquared(q.p) + 0.4 * (1 - g.n.dot(q.n)); if (e < least) { least = e; best = i; } });
      const m = q.c.r + q.c.g + q.c.b, z = a[best];
      z.p.addScaledVector(q.p, m); z.n.addScaledVector(q.n, m); z.c.add(q.c); z.w += m;
    }
    groups = a.filter((z) => z.w > 0).map((z) => ({ p: z.p.divideScalar(z.w), n: z.n.normalize(), c: z.c }));
  }
  const round = (x) => x.toArray().map((q) => +q.toFixed(4));
  return groups.map((g) => ({ at: round(g.p.clone().addScaledVector(g.n, 0.16)), facing: round(g.n), colour: round(g.c) }));
}
const A = [], B = [], turn = new T.Quaternion().setFromUnitVectors(V(0, 1, 0), axis);
for (let i = 1; i <= 700; i++) {
  const c = 1 - hal(i, 2) * (1 - Math.cos(HALF)), q = Math.sqrt(1 - c * c);
  A.push([BULB.clone(), V(q * Math.cos(6.2832 * hal(i, 3)), c, q * Math.sin(6.2832 * hal(i, 3))).applyQuaternion(turn), through / 700]);
  A.push([mouth.clone().addScaledVector(axis, 0.003), cosd(axis, hal(i, 5), hal(i, 7)), inside / 700]);
  const x = throughWindow(i);
  B.push([x.p, x.dir, x.flux / 700]);
}
window.result = { files, lights: { inside, lamp: gather(A, 8), street: gather(B, 3) }, seconds: (performance.now() - t0) / 1000 };
window.done = true;
