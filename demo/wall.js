// A drawing that you take off the wall: the sheet comes loose, flies into your hands and goes back where it was taped.
import * as T from "three";
import { fileOf, hangs, paperOf, TAPES, tapeOf } from "./drawings.js";
import { K } from "./scene.js";

const V = (...a) => new T.Vector3(...a), smooth = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const COLS = 12, ROWS = 16;

export function createWall(room, still) {
  const { cam, scene, papers, renderer } = room, loader = new T.TextureLoader(), images = new Map(), tapes = {};
  const picture = (n) => images.get(n) ?? images.set(n, loader.loadAsync(fileOf(papers[n])).then((t) => t.image)).get(n);
  const veil = new T.Mesh(new T.PlaneGeometry(6, 4), new T.MeshBasicMaterial({ color: "#050507", transparent: true, opacity: 0, depthWrite: false, depthTest: false, toneMapped: false }));
  veil.renderOrder = 200; veil.visible = false; veil.frustumCulled = false;
  scene.add(veil);
  /** On the wall it has the light of the second lamp, in your hands you can read it. */
  const material = (map, extra) => new T.ShaderMaterial({
    uniforms: { map: { value: map }, tint: { value: new T.Color(1, 1, 1) } }, side: T.DoubleSide, toneMapped: false, transparent: true, ...extra,
    vertexShader: "varying vec2 v;varying vec3 n;void main(){v=uv;n=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: "uniform sampler2D map;uniform vec3 tint;varying vec2 v;varying vec3 n;void main(){vec4 c=texture2D(map,v);if(c.a<.3)discard;vec3 m=normalize(n)*(gl_FrontFacing?1.:-1.);gl_FragColor=vec4((gl_FrontFacing?c.rgb:vec3(.72,.68,.58))*tint*(.4+.72*max(dot(m,normalize(vec3(-.45,.55,.8))),0.)),1.);\n#include <colorspace_fragment>\n}",
  });
  const sheets = [0, 1].map((slot) => {
    const g = new T.PlaneGeometry(1, 1, COLS, ROWS), canvas = document.createElement("canvas"), map = Object.assign(new T.CanvasTexture(canvas), { colorSpace: T.SRGBColorSpace, anisotropy: 8 });
    const mesh = new T.Mesh(g, material(map)), tape = new T.Mesh(new T.PlaneGeometry(1, 0.34), material(null, { depthTest: false }));
    mesh.renderOrder = 210 + slot * 2; tape.renderOrder = 211 + slot * 2;
    mesh.matrixAutoUpdate = false; mesh.visible = false; mesh.frustumCulled = tape.frustumCulled = false;
    mesh.add(tape); scene.add(mesh);
    return { slot, mesh, tape, canvas, map, n: -1, k: 0, want: 0 };
  });
  let held = null, asked = 0;
  const sway = V(), from = { p: V(), q: new T.Quaternion(), s: V() }, p = V(), q = new T.Quaternion(), e = new T.Euler();
  const hand = () => sheets.find((s) => s.want);

  return {
    /** Which drawing is in your hands, or null. */
    get held() { return held; },
    get settled() { return held !== null && hand()?.k === 1; },
    get busy() { return sheets.some((s) => s.k > 0 || s.want); },
    /** So that it is there when you click. */
    fetch: picture,
    async take(n) {
      held = n;
      const turn = ++asked, [image, tape] = await Promise.all([picture(n), (tapes[papers[n].tape] ??= loader.loadAsync(TAPES[papers[n].tape]).then((t) => Object.assign(t, { colorSpace: T.SRGBColorSpace })))]);
      if (turn !== asked) return; // you asked for something else meanwhile
      const d = papers[n], s = sheets.find((x) => x.n === n && x.k > 0) ?? sheets.find((x) => !x.k) ?? sheets.reduce((a, b) => (a.k < b.k ? a : b));
      for (const x of sheets) x.want = 0;
      if (s.n !== n || !s.k) {
        const size = Math.min(2048 / d.h, 2048 / d.w, 640);
        s.canvas.width = Math.round(d.w * size); s.canvas.height = Math.round(d.h * size);
        paperOf(s.canvas.getContext("2d"), s.canvas.width, s.canvas.height, d, image);
        s.map.dispose(); s.map.needsUpdate = true; renderer.initTexture(s.map);
        s.n = n; s.k = 0;
        s.tape.material.uniforms.map.value = tape;
        const t = tapeOf(d, n); s.tape.position.set(t.x, t.y, 0.02); s.tape.rotation.z = t.turn; s.tape.scale.setScalar(t.w);
      }
      s.want = 1;
    },
    putBack() { asked++; held = null; for (const x of sheets) x.want = 0; },
    step(dt, mouse) {
      const ease = still ? 1 : 1 - Math.exp(-dt * 6);
      sway.x += ((still ? 0 : mouse.x * 0.1) - sway.x) * ease; sway.y += ((still ? 0 : -mouse.y * 0.06) - sway.y) * ease;
      let dark = 0;
      for (const s of sheets) {
        const d = papers[s.n];
        s.k = still ? s.want : s.k < s.want ? Math.min(1, s.k + dt * 1.9) : Math.max(s.want, s.k - dt * 2.1);
        s.mesh.visible = s.k > 0;
        room.empty(s.slot, s.k > 0 ? s.n : -1);
        if (!s.k) continue;
        const k = smooth(s.k), loose = smooth(s.k * 4), air = Math.sin(Math.PI * k), { position: P } = s.mesh.geometry.attributes;
        // the lower half comes off first, then the tape lets go
        for (let j = 0, i = 0; j <= ROWS; j++) for (let c = 0; c <= COLS; c++, i++) {
          const u = (c / COLS) * 2 - 1, v = 1 - (j / ROWS) * 2;
          P.setXYZ(i, (u * d.w) / 2, (v * d.h) / 2, (hangs(s.n, u, v) + 0.012 * s.n) * (1 - k) + 0.02 * loose + air * (0.3 * (1 - v) * 0.5 * d.h * 0.4 + 0.12 * Math.sin(u * 2.2 + k * 9)) + k * 0.045 * d.w * u * u);
        }
        P.needsUpdate = true;
        s.tape.position.z = 0.01 + 0.012 * s.n * (1 - k) + 0.02 * loose + air * 0.12 * Math.sin(k * 9); // it rides on the top edge
        s.mesh.geometry.computeVertexNormals();
        d.matrix.decompose(from.p, from.q, from.s);
        const half = Math.tan((cam.fov * Math.PI) / 360), far = Math.max(0.2, (d.h * K) / (0.74 * 2 * half), (d.w * K) / (0.74 * 2 * half * cam.aspect));
        p.set(0, half * far * 0.06, -far).applyQuaternion(cam.quaternion).add(cam.position);
        q.copy(cam.quaternion).multiply(new T.Quaternion().setFromEuler(e.set(sway.y - 0.05, sway.x, d.turn * 0.4)));
        p.lerpVectors(from.p, p, k); q.slerpQuaternions(from.q, q, k);
        p.y -= air * 0.03;
        s.mesh.matrix.compose(p, q, from.s);
        s.mesh.matrixWorldNeedsUpdate = true;
        for (const m of [s.mesh, s.tape]) m.material.uniforms.tint.value.setRGB(1.0 - 0.1 * (1 - k), 0.965 - 0.14 * (1 - k), 0.88 - 0.2 * (1 - k));
        dark = Math.max(dark, k);
      }
      veil.visible = dark > 0;
      if (dark) { veil.position.set(0, 0, -0.06).applyQuaternion(cam.quaternion).add(cam.position); veil.quaternion.copy(cam.quaternion); veil.material.opacity = 0.62 * dark; }
    },
  };
}
