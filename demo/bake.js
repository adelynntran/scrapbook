// Photographs the empty room. Run with: node demo/bake.mjs
// Every photograph is the sum of many passes with a slightly different light and lens, which gives soft shadows and
// bounced light. Lamp and street are kept apart, so that the page can dim the lamp and leave the street alone.
import * as T from "three";
import { BEAM, build, EXPOSURE, EYES, FULL, LAMP, lampC, SLEEP, STREET, streetC, surroundings, vplN } from "./scene.js";
import { CODE, DOWN, HEIGHT, LEFT, RIGHT, UP, WIDTH } from "./panorama.js";

const PASSES = +(new URLSearchParams(location.search).get("n") || 260);
const V = (...a) => new T.Vector3(...a);
const r = new T.WebGLRenderer({ antialias: false });
r.shadowMap.enabled = true;
r.shadowMap.type = T.PCFShadowMap;
r.toneMapping = T.NoToneMapping;
const room = await build(false);
const { scene: s, BULB, WIN, AXIS, HALF, DROP } = room;

// ---------- three upright views that together cover the panorama
const TILES = [-38, 10, 58].map((x) => (x * Math.PI) / 180), HALF_TILE = (25 * Math.PI) / 180, DENSITY = 1331;
const side = Math.tan(HALF_TILE), top = Math.tan(UP) / Math.cos(HALF_TILE), bottom = Math.tan(DOWN) / Math.cos(HALF_TILE);
const w = Math.round(2 * side * DENSITY), h = Math.round((top - bottom) * DENSITY), near = 0.05;
const cam = new T.PerspectiveCamera(50, w / h, near, 60);
cam.position.copy(EYES);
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
const direct = point(lampC, 0, 1024), fromLamp = point(lampC, -1, 512), fromStreet = point(streetC, -2, 512);
const sun = new T.SpotLight(streetC, STREET.cd * 0.8, 0, BEAM, 0, 2);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { near: 6, far: 20 });
Object.assign(sun.shadow, { bias: -0.0004, normalBias: 0.002 });
sun.target.position.copy(STREET.aim);
s.add(sun, sun.target);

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
const one = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType });
const add = new T.ShaderMaterial({
  vertexShader, uniforms: { t: { value: one.texture } }, depthTest: false, depthWrite: false,
  fragmentShader: `uniform sampler2D t;varying vec2 v;void main(){gl_FragColor=vec4(min(texture2D(t,v).rgb,vec3(400.))/${PASSES.toFixed(1)},1.);}`,
  blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor,
});
const bulb = room.lampHead.getObjectByName("bulb").material, bulbColour = bulb.color.clone();
const black = new T.Color(0);
const RUNS = {
  direct: { lights: [direct], env: null, bulb: true, straight: true },
  bounced: { lights: [fromLamp], env: surroundings(r, 1, 0) },
  moon: { lights: [sun], env: null, straight: true },
  street: { lights: [fromStreet], env: surroundings(r, 0, 1) },
};
s.background = black;
async function photograph(run) {
  for (const l of [direct, fromLamp, fromStreet, sun]) l.visible = run.lights.includes(l);
  // live.js throws the straight shadows of moving things itself
  for (const [o, casts] of unseen) o.castShadow = casts && !run.straight;
  bulb.color.copy(run.bulb ? bulbColour : black);
  s.environment = run.env;
  const sums = TILES.map(() => new T.WebGLRenderTarget(w, h, { type: T.FloatType, depthBuffer: false }));
  for (const t of sums) { r.setRenderTarget(t); r.setClearColor(0, 0); r.clear(); }
  for (let i = 1; i <= PASSES; i++) {
    direct.position.copy(BULB).add(sph(hal(i, 2), hal(i, 3)).multiplyScalar(LAMP.bulbR * Math.cbrt(hal(i, 5))));
    direct.intensity = FULL / (4 * Math.PI);
    if (run.lights.includes(fromLamp)) bounce(fromLamp, 0, lampC, BULB.clone(), sph(hal(i, 3), hal(i, 2)), FULL, i);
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

// ---------- from three views to one panorama
function develop(width, height, tiles, body) {
  const uniforms = {}, names = Object.keys(tiles);
  for (const n of names) tiles[n].forEach((t, k) => { t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = false; uniforms[n + k] = { value: t }; });
  quad.material = new T.ShaderMaterial({
    vertexShader, uniforms, depthTest: false,
    fragmentShader: `${CODE}
      ${names.map((n) => [0, 1, 2].map((k) => `uniform sampler2D ${n}${k};`).join("")).join("")}
      varying vec2 v;
      void main() {
        float yaw = mix(${LEFT.toFixed(6)}, ${RIGHT.toFixed(6)}, v.x), pitch = mix(${DOWN.toFixed(6)}, ${UP.toFixed(6)}, v.y);
        int k = yaw < ${((TILES[0] + TILES[1]) / 2).toFixed(6)} ? 0 : yaw < ${((TILES[1] + TILES[2]) / 2).toFixed(6)} ? 1 : 2;
        float a = yaw - (k == 0 ? ${TILES[0].toFixed(6)} : k == 1 ? ${TILES[1].toFixed(6)} : ${TILES[2].toFixed(6)});
        vec2 p = vec2((tan(a) + ${side.toFixed(6)}) / ${(2 * side).toFixed(6)}, (tan(pitch) / cos(a) - (${bottom.toFixed(6)})) / ${(top - bottom).toFixed(6)});
        ${names.map((n) => `vec3 ${n} = (k == 0 ? texture2D(${n}0, p) : k == 1 ? texture2D(${n}1, p) : texture2D(${n}2, p)).rgb * ${EXPOSURE};`).join("\n")}
        ${body}
      }`,
  });
  const out = new T.WebGLRenderTarget(width, height, { depthBuffer: false });
  r.setRenderTarget(out);
  r.render(quads, flat);
  const px = new Uint8Array(width * height * 4);
  r.readRenderTargetPixels(out, 0, 0, width, height, px);
  const image = new ImageData(width, height);
  for (let y = 0; y < height; y++) image.data.set(px.subarray(y * width * 4, (y + 1) * width * 4), (height - 1 - y) * width * 4);
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  canvas.getContext("2d").putImageData(image, 0, 0);
  return (quality) => canvas.toDataURL("image/webp", quality);
}
const t0 = performance.now();
const direct3 = await photograph(RUNS.direct), bounced3 = await photograph(RUNS.bounced), moon3 = await photograph(RUNS.moon), street3 = await photograph(RUNS.street);
const all = { direct: direct3, bounced: bounced3 }, night = { moon: moon3, street: street3 };
const files = {
  "lamp.webp": develop(WIDTH, HEIGHT, all, "gl_FragColor = vec4(pack(direct + bounced), 1.);")(0.9),
  "street.webp": develop(WIDTH, HEIGHT, night, "gl_FragColor = vec4(pack(moon + street), 1.);")(0.9),
  // how much of the light comes straight from the bulb or the street: that is what a shadow takes away
  "lamp-straight.webp": develop(WIDTH / 2, HEIGHT / 2, all, "float d = dot(direct, vec3(1.)); gl_FragColor = vec4(vec3(d / max(1e-5, d + dot(bounced, vec3(1.)))), 1.);")(0.75),
  "street-straight.webp": develop(WIDTH / 2, HEIGHT / 2, night, "float d = dot(moon, vec3(1.)); gl_FragColor = vec4(vec3(d / max(1e-5, d + dot(street, vec3(1.)))), 1.);")(0.75),
};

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
