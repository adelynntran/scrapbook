// The old computer on the desk: a tube monitor on a flat case, with its keyboard and mouse. Measured in the set's units (8.5 cm).
// Everything round is made by loft(), which pulls a skin over a row of rounded rectangles.
import * as T from "three";
import { RoundedBoxGeometry as RB } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/** rings: [width, height, corner, z, y]. From the back to the front, and then in towards the glass. */
function loft(rings, steps = 8) {
  const at = [], uv = [], index = [], n = 4 * (steps + 1);
  for (const [w, h, q, z, y = 0] of rings) for (let k = 0; k < 4; k++) for (let i = 0; i <= steps; i++) {
    const a = (k + i / steps) * (Math.PI / 2), X = [1, -1, -1, 1][k] * (w / 2 - q) + Math.cos(a) * q, Y = [1, 1, -1, -1][k] * (h / 2 - q) + Math.sin(a) * q;
    at.push(X, Y + y, z); uv.push((X + z * 0.9) / 2.4, (Y + y + z * 0.4) / 2.4);
  }
  for (let r = 0; r + 1 < rings.length; r++) for (let i = 0; i < n; i++) { const a = r * n + i, b = r * n + ((i + 1) % n); index.push(a, b, b + n, a, b + n, a + n); }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(at, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setIndex(index); g.computeVertexNormals();
  return g;
}
/** A soft edge between a side and a face: the rings of a quarter circle. */
const edge = (w, h, q, z, y, r, n = 5) => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * (Math.PI / 2); return [w - 2 * r * (1 - Math.cos(a)), h - 2 * r * (1 - Math.cos(a)), Math.max(0.01, q - r * (1 - Math.cos(a))), z - r + r * Math.sin(a), y]; });

/** Makes one mesh of all parts with the same material: a hundred small ones cost more time than everything else on the desk. */
function join(root, keep) {
  root.updateMatrixWorld(true);
  const back = root.matrixWorld.clone().invert(), sets = new Map();
  root.traverse((o) => { if (o.isMesh && o !== keep) { const k = o.material.uuid + o.castShadow; sets.set(k, [...(sets.get(k) ?? []), o]); } });
  for (const parts of sets.values()) {
    const g = parts.map((o) => { const one = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); for (const name of Object.keys(one.attributes)) if (!["position", "normal", "uv"].includes(name)) one.deleteAttribute(name); return one.applyMatrix4(back.clone().multiply(o.matrixWorld)); });
    const all = new T.Mesh(mergeGeometries(g), parts[0].material);
    all.castShadow = parts[0].castShadow; all.receiveShadow = true;
    for (const o of parts) { o.removeFromParent(); o.geometry.dispose(); }
    root.add(all);
  }
}

export function oldPC({ add, group, tube, lathe, painted, M, tex, rubber }, C, { w, h }) {
  // plastic that was cream once: nearly even, a little yellow, with the fine grain of a mould
  const plastic = (paint, more) => { const m = painted({ paint, mott: 0.035, dirt: 0.13, rough: 0.5, f: 30, bump: 0.35, size: 512, ...more }); return m; };
  const shell = plastic("#c6b58f"), inner = plastic("#b5a47e"), keysM = plastic("#d0c19d", { size: 256 }), dark = M("#15131a", { roughness: 0.65 }), seam = M("#5d5444", { roughness: 0.9 });
  const slab = (W, H, D, p, m = shell, q = 0.05, par = C, rot) => add(new RB(W, H, D, 3, Math.min(q, W / 2.05, H / 2.05, D / 2.05)), m, p, par, rot);
  const lines = (n, W, gap, make) => { for (let i = 0; i < n; i++) make((i - (n - 1) / 2) * gap, W); };

  // ---------- the case, with a slot for floppy disks
  const CW = 3.62, CH = 0.74, F = 1.3;
  slab(CW, CH - 0.05, 2.7, [0, CH / 2 + 0.03, F - 1.35], shell, 0.05);
  for (const x of [-1.5, 1.5]) for (const z of [-1.1, 1.0]) add(new T.CylinderGeometry(0.12, 0.12, 0.06, 16), rubber, [x, 0.03, z], C);
  const f = group([0, CH / 2 + 0.03, F], C);
  slab(CW - 0.08, 0.016, 0.02, [0, 0.13, -0.004], seam, 0.004, f); // where the lid meets the front
  slab(1.36, 0.3, 0.03, [0.86, -0.08, -0.004], inner, 0.014, f);
  slab(1.04, 0.055, 0.03, [0.86, -0.06, 0.008], dark, 0.012, f); slab(0.34, 0.12, 0.03, [0.86, -0.065, 0.006], dark, 0.014, f); slab(0.15, 0.055, 0.05, [1.4, -0.155, 0.014], shell, 0.014, f);
  slab(0.36, 0.1, 0.02, [-1.44, -0.12, 0.002], inner, 0.01, f);
  const led = add(new T.SphereGeometry(0.024, 12, 8), new T.MeshBasicMaterial({ color: new T.Color(0.5, 1, 0.45).multiplyScalar(22) }), [-1.36, -0.12, 0.012], f); led.castShadow = false;
  lines(13, 0, 0.085, (z) => { for (const s of [-1, 1]) slab(0.02, 0.36, 0.03, [s * (CW / 2 - 0.003), CH / 2 + 0.02, z - 0.55], dark, 0.008); });

  // ---------- the foot it turns on
  lathe([[0, 0], [1.02, 0], [1.05, 0.03], [1.02, 0.09], [0.78, 0.13], [0.62, 0.24], [0, 0.24]], inner, [0, CH, 0.05], C, [0, 0, 0], 56);

  // ---------- the monitor. y is measured from its middle
  const W = 3.36, H = 3.04, MY = CH + 0.2 + H / 2, UP = 0.25, Z = 1.12;
  const head = group([0, MY, 0], C); head.rotation.x = -0.035; // it looks up a little
  add(loft([[0.05, 0.05, 0.02, -1.5, -0.1], ...edge(1.62, 1.5, 0.3, 1.42, 0.1, 0.12).reverse().map(([a, b, q, z]) => [a, b, q, -z, -0.1]), [2.5, 2.2, 0.26, -0.72, -0.02], ...edge(3.08, 2.76, 0.2, 0.52, 0, 0.05, 3)]), shell, [0, 0, 0], head);
  add(loft([[3.0, 2.68, 0.16, 0.42], [3.0, 2.68, 0.16, 0.56]]), dark, [0, 0, 0], head); // a dark groove between the two halves
  const hole = (g, q, z) => [w + g, h + g, q, z, UP];
  add(loft([[2.9, 2.6, 0.14, 0.5], ...edge(W, H, 0.15, -0.5, 0, 0.05, 3).reverse().map(([a, b, q, z]) => [a, b, q, -z]), [W, H, 0.15, Z - 0.1], ...edge(W, H, 0.15, Z, 0, 0.085, 6),
    hole(0.5, 0.13, Z), hole(0.42, 0.12, Z), hole(0.39, 0.12, Z - 0.012), hole(0.37, 0.12, Z - 0.035), hole(0.1, 0.14, Z - 0.2), hole(0.04, 0.15, Z - 0.21), hole(0.03, 0.15, Z - 0.26)], 9), shell, [0, 0, 0], head);
  add(new T.PlaneGeometry(w + 0.12, h + 0.12), dark, [0, UP, Z - 0.262], head);
  const glass = new T.PlaneGeometry(w, h, 32, 24), g = glass.attributes.position;
  for (let i = 0; i < g.count; i++) g.setZ(i, 0.13 * (1 - (g.getX(i) / w * 2) ** 2) * (1 - (g.getY(i) / h * 2) ** 2));
  glass.computeVertexNormals();
  const screen = add(glass, new T.MeshBasicMaterial({ color: "#40545b" }), [0, UP, Z - 0.25], head); screen.castShadow = false; screen.name = "screen";
  // warm air goes out through the sides and the top
  for (const s of [-1, 1]) for (const [y, n] of [[0.62, 7], [-0.42, 7]]) {
    const v = group([s * 1.415, y, -0.02], head, s * 0.235);
    lines(n, 0, 0.09, (d) => slab(0.03, 0.026, 0.72, [0, d, 0], dark, 0.01, v));
  }
  { const v = group([0, 1.262, -0.05], head); v.rotation.x = 0.225; lines(9, 0, 0.09, (z) => slab(1.7, 0.03, 0.026, [0, 0, z], dark, 0.01, v)); }

  // ---------- under the glass: two speakers, two knobs and the power button
  const chin = group([0, -1.235, Z], head);
  slab(1.72, 0.36, 0.05, [0, 0, 0.006], shell, 0.022, chin);
  for (const s of [-1, 1]) { const p = group([s * 1.22, 0, 0.002], chin); lines(8, 0, 0.044, (y) => slab(0.6 - Math.abs(y) * 0.1, 0.014, 0.014, [0, y, 0], seam, 0.005, p)); }
  for (const x of [-0.17, 0.07]) { add(new T.CylinderGeometry(0.075, 0.075, 0.02, 28), seam, [x, 0, 0.028], chin, [Math.PI / 2, 0, 0]); add(new T.CylinderGeometry(0.056, 0.062, 0.05, 28), inner, [x, 0, 0.045], chin, [Math.PI / 2, 0, 0]); }
  add(new T.CylinderGeometry(0.1, 0.1, 0.02, 32), seam, [0.62, 0, 0.028], chin, [Math.PI / 2, 0, 0]); add(new T.CylinderGeometry(0.078, 0.086, 0.07, 32), keysM, [0.62, 0, 0.05], chin, [Math.PI / 2, 0, 0]);
  const lit = add(new T.SphereGeometry(0.02, 12, 8), new T.MeshBasicMaterial({ color: new T.Color(0.5, 1, 0.45).multiplyScalar(22) }), [0.4, 0, 0.032], chin); lit.castShadow = false;
  slab(0.42, 0.07, 0.02, [-0.6, 0, 0.026], inner, 0.01, chin); // a name plate without a name

  // ---------- the keyboard: a flat wedge, and a hundred keys in one piece
  const B = group([-0.2, 0, 2.08], C, 0.03), KW = 3.52, KD = 1.22, tilt = 0.075;
  const wedge = new T.Shape([[-KD / 2, 0.03], [KD / 2, 0.03], [KD / 2, 0.21], [-KD / 2, 0.12]].map((p) => new T.Vector2(...p)));
  const body = new T.ExtrudeGeometry(wedge, { depth: KW - 0.06, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 4 }); body.translate(0, 0, -(KW - 0.06) / 2);
  const bodyM = shell.clone(); add(body, bodyM, [0, 0, 0], B, [0, Math.PI / 2, 0]); // its high side is at the back
  const plate = group([0, 0.196, 0], B); plate.rotation.x = tilt;
  slab(KW - 0.18, 0.02, KD - 0.2, [0, -0.004, 0], seam, 0.008, plate);
  const U = 0.147, keys = [], key = (x, z, a = 1, b = 1, low = 0) => { const k = new RB(a * U - 0.02, 0.085, b * U - 0.02, 2, 0.022), p = k.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) * (1 - 0.018 / (a * U))); p.setZ(i, p.getZ(i) * (1 - 0.03 / (b * U))); } k.translate((x + a / 2 - 11.35) * U, 0.05 - low, (z + b / 2 - 3.2) * U); keys.push(k); };
  const row = (x, z, sizes) => sizes.forEach((a) => { key(x, z, a); x += a; });
  key(0, 0); for (const x of [2, 7 - 0.5, 11]) row(x, 0, [1, 1, 1, 1]);
  row(0, 1.4, [...Array(13).fill(1), 2]); row(0, 2.4, [1.5, ...Array(12).fill(1), 1.5]); row(0, 3.4, [1.75, ...Array(11).fill(1), 2.25]); row(0, 4.4, [2.25, ...Array(10).fill(1), 2.75]); row(0, 5.4, [1.5, 1, 1.5, 7, 1.5, 1, 1.5]);
  row(15.35, 0, [1, 1, 1]); row(15.35, 1.4, [1, 1, 1]); row(15.35, 2.4, [1, 1, 1]); key(16.35, 4.4); row(15.35, 5.4, [1, 1, 1]);
  row(18.7, 1.4, [1, 1, 1, 1]); row(18.7, 2.4, [1, 1, 1]); row(18.7, 3.4, [1, 1, 1]); row(18.7, 4.4, [1, 1, 1]); row(18.7, 5.4, [2, 1]); key(21.7, 2.4, 1, 2); key(21.7, 4.4, 1, 2);
  add(mergeGeometries(keys), keysM, [0, 0, 0], plate);
  tube([[0.9, 0.12, 1.5], [1.0, 0.06, 1.38], [1.5, 0.05, 1.42], [1.95, 0.05, 1.1], [2.0, 0.05, 0.2], [1.85, 0.05, -0.9], [1.4, 0.25, -1.5]], 0.028, inner, C, 60);

  // ---------- the mouse
  const m = group([2.32, 0, 2.05], C, -0.16), dome = new T.SphereGeometry(1, 40, 24), d = dome.attributes.position;
  for (let i = 0; i < d.count; i++) { const x = d.getX(i), y = d.getY(i), z = d.getZ(i), k = 1 / (Math.abs(x) ** 2.5 + Math.abs(z) ** 2.5 + Math.abs(y) ** 2.5) ** 0.4; d.setXYZ(i, x * k * 0.29, Math.max(-0.05, y * k * 0.2) + (z > 0 ? 0.02 * z : 0), z * k * 0.47); }
  dome.computeVertexNormals(); add(dome, keysM, [0, 0.075, 0], m);
  tube([[-0.262, 0.17, -0.12], [-0.17, 0.246, -0.13], [0, 0.274, -0.135], [0.17, 0.246, -0.13], [0.262, 0.17, -0.12]], 0.007, seam, m, 24); tube([[0, 0.273, -0.135], [0, 0.262, -0.28], [0, 0.2, -0.42]], 0.007, seam, m, 16);
  tube([[2.25, 0.07, 1.6], [2.15, 0.04, 1.3], [2.42, 0.04, 0.85], [2.2, 0.04, 0.2], [2.1, 0.04, -0.7], [1.5, 0.25, -1.5]], 0.022, inner, C, 60);
  join(C, screen);
  return { group: C, screen, solid: C };
}
