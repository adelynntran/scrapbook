// Draws the room. What stands still comes from the photographs made by bake.js. Percy, the cube, the snow and
// Percy's reflection are drawn live, lit by the same lamp.
import * as T from "three";
import { build, EXPOSURE, EYES, FULL, heat, LAMP, lampC, STREET, streetC, surroundings, tint, vplN } from "./scene.js";
import { CODE, DOWN, LEFT, RIGHT, UP } from "./panorama.js";

const V = (...a) => new T.Vector3(...a);
const rad = (x) => (x * Math.PI) / 180;
const FILM = `
vec3 aces(vec3 c){mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);c=a*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);return clamp(b*c,0.,1.);}`;
const SCREEN = `vec3 screen(vec3 c){c=aces(c);return mix(12.92*c,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));}`;
T.ShaderChunk.tonemapping_pars_fragment = T.ShaderChunk.tonemapping_pars_fragment.replace(
  "vec3 CustomToneMapping( vec3 color ) { return color; }", `${FILM}\nvec3 CustomToneMapping( vec3 color ) { return aces(color*toneMappingExposure); }`);

export { Vector3 } from "three";
export const loadPlate = async (url) => Object.assign(await new T.TextureLoader().loadAsync(url), { generateMipmaps: false, minFilter: T.LinearFilter });

export const REST = [54, -8, 96, 34, 0];
const AXES = "yxxxz";
export const THINGS = ["about", "contact", "smartcane", "lamp", "resume"];

export async function openRoom(place, plates, lights) {
  const room = await build(true);
  const { scene, percy, cube, glass, BULB, GZ } = room;
  scene.background = null; // the photographs cover everything
  const r = new T.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  r.toneMapping = T.CustomToneMapping;
  r.toneMappingExposure = EXPOSURE;
  r.shadowMap.enabled = true;
  r.shadowMap.type = T.PCFShadowMap;
  r.shadowMap.autoUpdate = false;
  place.append(r.domElement);
  const cam = new T.PerspectiveCamera(50, 1, 0.05, 60);
  cam.position.copy(EYES);
  cam.rotation.order = "YXZ";

  // ---------- one mesh for everything that stands still
  const moves = new Set(), still = [];
  for (const m of room.moving) m.traverse((o) => moves.add(o));
  scene.traverse((o) => o.isMesh && !moves.has(o) && o !== glass && o.name !== "bulb" && still.push(o));
  const boxes = Object.fromEntries(THINGS.map((n) => [n, new T.Box3()]));
  const nameOf = (o) => { for (; o; o = o.parent) if (THINGS.includes(o.name)) return o.name; };
  let points = 0, corners = 0;
  for (const { geometry: g } of still) { points += g.attributes.position.count; corners += g.index ? g.index.count : g.attributes.position.count; }
  const at = new Float32Array(points * 3), which = new Float32Array(points), index = new Uint32Array(corners), p = V();
  let i = 0, k = 0;
  for (const o of still) {
    const g = o.geometry, n = g.attributes.position.count, name = nameOf(o), start = i;
    for (let j = 0; j < n; j++, i++) {
      p.fromBufferAttribute(g.attributes.position, j).applyMatrix4(o.matrixWorld).toArray(at, i * 3);
      which[i] = name ? THINGS.indexOf(name) + 1 : 0;
      if (name) boxes[name].expandByPoint(p);
    }
    if (g.index) for (const j of g.index.array) index[k++] = start + j;
    else for (let j = 0; j < n; j++) index[k++] = start + j;
    o.removeFromParent();
    g.dispose();
  }
  const mass = new T.BufferGeometry();
  mass.setAttribute("position", new T.BufferAttribute(at, 3));
  mass.setAttribute("which", new T.BufferAttribute(which, 1));
  mass.setIndex(new T.BufferAttribute(index, 1));

  // ---------- Percy's shadow on the still room, seen from the bulb
  const shade = new T.WebGLCubeRenderTarget(512, { type: T.HalfFloatType });
  const fromBulb = new T.CubeCamera(0.01, 4, shade);
  fromBulb.position.copy(BULB);
  fromBulb.layers.set(1);
  fromBulb.children.forEach((c) => c.layers.set(1));
  scene.add(fromBulb);
  const distance = new T.ShaderMaterial({
    side: T.DoubleSide, uniforms: { bulb: { value: BULB } },
    vertexShader: "varying vec3 w;void main(){vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}",
    fragmentShader: "uniform vec3 bulb;varying vec3 w;void main(){gl_FragColor=vec4(vec3(distance(w,bulb)/4.),1.);}",
  });

  const u = {
    lamp: { value: plates.lamp }, straight: { value: plates.straight }, street: { value: plates.street }, shade: { value: shade.texture },
    lampNow: { value: V(1, 1, 1) }, bulb: { value: BULB }, eyes: { value: EYES }, hot: { value: 0 }, glow: { value: 0 }, grain: { value: 0 },
  };
  const fragment = (dir, shadow) => `
    uniform sampler2D lamp, straight, street; uniform samplerCube shade; uniform vec3 lampNow, bulb, eyes; uniform float hot, glow, grain;
    varying vec3 w; varying float id;
    ${CODE} ${FILM} ${SCREEN}
    float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
    void main(){
      vec3 dir=normalize(${dir});
      vec2 at=vec2((atan(dir.x,-dir.z)-(${LEFT}))/(${RIGHT - LEFT}),(asin(dir.y)-(${DOWN}))/(${UP - DOWN}));
      vec3 l=unpack(texture2D(lamp,at).rgb);
      ${shadow ? `vec3 b=w-bulb; float far=length(b), dark=0.; b/=far;
      vec3 s1=normalize(cross(b,vec3(.3,.8,.52))), s2=cross(b,s1); float turn=h(gl_FragCoord.xy)*6.283;
      for(int i=0;i<14;i++){float a=float(i)*2.4+turn,q=sqrt((float(i)+.5)/14.)*.013;
        dark+=step(textureCube(shade,b+(s1*cos(a)+s2*sin(a))*q).r*4.+.02,far);}
      l*=1.-texture2D(straight,at).r*dark/14.;` : ""}
      vec3 c=l*lampNow+unpack(texture2D(street,at).rgb);
      ${shadow ? "if(hot>.5&&abs(id-hot)<.5)c*=1.+.45*glow;" : ""}
      gl_FragColor=vec4(screen(c)+(h(gl_FragCoord.xy+grain)-.5)*.014,1.);
    }`;
  const wall = new T.Mesh(mass, new T.ShaderMaterial({
    uniforms: u, side: T.DoubleSide, toneMapped: false, fragmentShader: fragment("w-eyes", true),
    vertexShader: "attribute float which;varying vec3 w;varying float id;void main(){id=which;w=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}",
  }));
  wall.material.shadowSide = T.DoubleSide;
  wall.castShadow = true;
  wall.frustumCulled = false;
  scene.add(wall);
  // the street, and anything the still mesh leaves open
  const back = new T.Mesh(new T.SphereGeometry(30, 48, 32), new T.ShaderMaterial({
    uniforms: u, side: T.BackSide, depthWrite: false, depthTest: false, toneMapped: false, fragmentShader: fragment("w-eyes", false),
    vertexShader: "varying vec3 w;varying float id;void main(){id=0.;vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}",
  }));
  back.position.copy(EYES);
  back.renderOrder = -10;
  scene.add(back);

  // ---------- the same lamp for Percy and the cube
  const on = [];
  const lamp = (l, base) => { l.layers.enableAll(); scene.add(l); on.push({ l, base: base ?? new T.Color(1, 1, 1), full: l.intensity }); return l; };
  const direct = lamp(new T.PointLight(lampC, FULL / (4 * Math.PI), 0, 2));
  direct.position.copy(BULB);
  direct.castShadow = true;
  direct.shadow.mapSize.set(1024, 1024);
  Object.assign(direct.shadow.camera, { near: 0.004, far: 8 });
  Object.assign(direct.shadow, { bias: -0.0015, normalBias: 0.004, radius: 3 });
  const mouth = lamp(new T.PointLight(lampC, lights.inside / Math.PI, -1, 2));
  mouth.position.copy(BULB).addScaledVector(room.AXIS, room.DROP);
  vplN[0].copy(room.AXIS);
  const soft = (g, id, colour, keep) => {
    const base = new T.Color(...g.colour), l = new T.PointLight(colour.clone().multiply(base), 2.3 / Math.PI, -(id + 1), 2);
    l.position.set(...g.at);
    vplN[id].set(...g.facing);
    if (keep) { l.layers.enableAll(); scene.add(l); } else lamp(l, base);
  };
  lights.lamp.forEach((g, j) => soft(g, 2 + j, lampC, false));
  lights.street.forEach((g, j) => soft(g, 11 + j, streetC, true));
  const sun = new T.SpotLight(streetC, STREET.cd * 0.8, 0, rad(7), 0, 2);
  sun.position.copy(STREET.at);
  sun.target.position.set(0.2, 1.3, -0.2);
  sun.layers.enableAll();
  scene.add(sun, sun.target);
  scene.environment = surroundings(r, 1, 1);

  // ---------- Percy, and Percy in the glass
  const hand = (arm) => arm.getObjectByName("j4"), eyeOf = (arm) => arm.getObjectByName("eye");
  const ghost = percy.clone(true), ghostCube = cube.clone();
  room.on.add(ghost, ghostCube);
  const dress = (root, f) => root.traverse((o) => { f(o); if (o.isMesh) o.castShadow &&= root !== ghost && root !== ghostCube; });
  for (const m of room.moving) dress(m, (o) => o.layers.enable(1));
  for (const m of [ghost, ghostCube]) dress(m, (o) => { o.layers.set(2); o.receiveShadow = false; });
  const ring = [percy, ghost].flatMap((a) => { const f = []; a.traverse((o) => o.geometry?.type === "TorusGeometry" && o.material.isMeshBasicMaterial && f.push(o)); return f; });
  // a little weaker in the glass, or its edge would be a staircase
  ring[1].material = ring[1].material.clone();
  const ringFull = [1, 0.45].map((much) => ring[0].material.color.clone().multiplyScalar(much));
  const fingers = (arm) => hand(arm).children.filter((o) => o.isMesh && Math.abs(o.position.x) > 0.4 && o.position.y > 0.5).map((o) => [o, o.position.x]);
  const grips = new Map([[percy, fingers(percy)], [ghost, fingers(ghost)]]);
  const cubeHome = { at: cube.position.clone(), turn: cube.quaternion.clone() }, tip = V(), q = new T.Quaternion();
  /** Five joint angles in degrees, the point the head looks at, how closed the hand is, and whether it holds the cube. */
  function pose(arm, thing, { joints, look, grip = 0, holds = 0 }) {
    joints.forEach((a, j) => (arm.getObjectByName("j" + j).rotation[AXES[j]] = rad(a)));
    for (const [o, x] of grips.get(arm)) o.position.x = x - Math.sign(x) * 0.095 * grip;
    arm.updateMatrixWorld(true);
    eyeOf(arm).lookAt(look);
    arm.updateMatrixWorld(true);
    thing.position.copy(cubeHome.at);
    thing.quaternion.copy(cubeHome.turn);
    if (holds) {
      hand(arm).localToWorld(tip.set(0, 0.84, 0));
      room.on.worldToLocal(tip);
      thing.position.lerp(tip, holds);
      thing.quaternion.slerp(hand(arm).getWorldQuaternion(q), holds);
    } else thing.position.y += thing === cube ? lift : 0;
    thing.updateMatrixWorld(true);
  }
  let lift = 0;
  /** Joint angles that bring the hand to a point, pointing along `dir`. Damped least squares, by trial. */
  function reach(to, dir, start = REST) {
    const joints = [...start], low = [-170, -80, 8, -100, -110], high = [170, 110, 166, 150, 110];
    const error = () => {
      joints.forEach((a, j) => (percy.getObjectByName("j" + j).rotation[AXES[j]] = rad(a)));
      percy.updateMatrixWorld(true);
      const h = hand(percy), a = h.localToWorld(V(0, 0.84, 0)).sub(to).multiplyScalar(8), b = V(0, 1, 0).transformDirection(h.matrixWorld).sub(dir);
      return [a.x, a.y, a.z, b.x, b.y, b.z];
    };
    let e = error(), damp = 0.02;
    for (let turn = 0; turn < 160; turn++) {
      const J = joints.map((a, j) => { joints[j] = a + 0.2; const f = error(); joints[j] = a; return f.map((x, m) => (x - e[m]) / 0.2); });
      const A = J.map((a, m) => J.map((b, n) => a.reduce((t, x, z) => t + x * b[z], 0) + (m === n ? damp * 0.02 : 0))), g = J.map((a) => -a.reduce((t, x, z) => t + x * e[z], 0));
      for (let c = 0; c < 5; c++) for (let row = c + 1; row < 5; row++) { const f = A[row][c] / A[c][c]; for (let z = c; z < 5; z++) A[row][z] -= f * A[c][z]; g[row] -= f * g[c]; }
      for (let c = 4; c >= 0; c--) { for (let z = c + 1; z < 5; z++) g[c] -= A[c][z] * g[z]; g[c] /= A[c][c]; }
      joints.forEach((a, j) => (joints[j] = Math.min(high[j], Math.max(low[j], a + Math.max(-12, Math.min(12, g[j]))))));
      e = error();
    }
    return { joints, off: Math.hypot(e[0], e[1], e[2]) / 8 };
  }

  // ---------- the glass only has to add Percy: the rest of the reflection is in the photograph
  glass.getRenderTarget().samples = 4;
  glass.getReflectionCamera(cam).layers.set(2);
  glass.material.fragmentShader = `uniform sampler2D tDiffuse;varying vec4 u;varying vec3 n,e;${FILM}${SCREEN}
    void main(){float c=max(0.,dot(normalize(n),normalize(e)));gl_FragColor=vec4(screen(texture2DProj(tDiffuse,u).rgb*(.15+.85*pow(1.-c,5.))*${EXPOSURE}),1.);}`;
  glass.material.toneMapped = false;

  // ---------- snow
  const flake = (() => {
    const c = Object.assign(document.createElement("canvas"), { width: 64, height: 128 }), x = c.getContext("2d");
    x.filter = "blur(5px)"; x.strokeStyle = "#fff"; x.lineWidth = 15; x.lineCap = "round"; x.beginPath(); x.moveTo(37, 34); x.lineTo(28, 94); x.stroke();
    return new T.CanvasTexture(c);
  })();
  const snowU = { t: { value: 0 }, flake: { value: flake }, high: { value: 1 }, lampNow: u.lampNow, lampC: { value: lampC }, streetC: { value: streetC } };
  {
    const a = [], b = [];
    for (const [n, z0, z1, size, speed] of [[70, -0.95, -1.9, 0.05, 0.75], [420, -1.9, -5, 0.075, 0.9], [1500, -5, -14, 0.11, 1.1]])
      for (let j = 0; j < n; j++) {
        const z = z0 + (z1 - z0) * Math.random(), wide = 0.9 - z * 0.95;
        a.push(0.12 + (Math.random() * 2 - 1) * wide, Math.random(), z);
        b.push(size, speed * (0.8 + Math.random() * 0.4), wide * 1.6, Math.random() * 6.28);
      }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(a, 3));
    g.setAttribute("way", new T.Float32BufferAttribute(b, 4));
    const m = new T.Points(g, new T.ShaderMaterial({
      uniforms: snowU, transparent: true, depthWrite: false, toneMapped: false, blending: T.AdditiveBlending,
      vertexShader: `attribute vec4 way;uniform float t,high;uniform vec3 lampNow,lampC,streetC;varying vec3 c;
        void main(){vec3 p=position;float tall=way.z;p.y=.9+(fract(p.y-t*way.y/tall)-.5)*tall;p.x+=.06*sin(t*.7+way.w)-.12*(p.y-.9);
          float far=distance(p,vec3(${STREET.at.toArray().join(",")}));c=streetC*${(STREET.cd * 0.7 / Math.PI).toFixed(1)}/max(1.5,far*far);
          if(p.y<1.3){float l=distance(p,vec3(.27,1.3,-.1));c+=lampC*lampNow*${((FULL / 12.57 * 0.75 * 0.5) / Math.PI).toFixed(2)}/max(.6,l*l);}
          vec4 q=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*q;gl_PointSize=way.x*high/-q.z;}`,
      fragmentShader: `uniform sampler2D flake;varying vec3 c;${FILM}${SCREEN}void main(){gl_FragColor=vec4(screen(c*${EXPOSURE})*texture2D(flake,gl_PointCoord).a*.8,1.);}`,
    }));
    m.frustumCulled = false;
    m.renderOrder = 5;
    scene.add(m);
  }

  // ---------- size and values from outside
  function resize() {
    const w = place.clientWidth, h = place.clientHeight, dpr = Math.min(devicePixelRatio, 1.75);
    r.setPixelRatio(dpr);
    r.setSize(w, h);
    cam.aspect = w / h;
    // a very wide window sees less height, so that it never looks past the edge of the photographs
    cam.fov = Math.min(50, (2 * Math.atan(Math.tan(rad(46)) / cam.aspect) * 180) / Math.PI);
    cam.updateProjectionMatrix();
    snowU.high.value = (h * dpr) / (2 * Math.tan(rad(cam.fov / 2)));
    glass.getRenderTarget().setSize(Math.round(w * dpr * 0.75), Math.round(h * dpr * 0.75));
  }
  resize();
  const from = tint(2700);
  let stale = true, last = "";
  const ray = new T.Raycaster();
  return {
    cam, renderer: r, cube, boxes, REST, reach, resize, GZ,
    eyeAt: () => eyeOf(percy).getWorldPosition(V()),
    /** Where a head in the glass must look so that it seems to look at you. */
    youInTheGlass: V(EYES.x, EYES.y, 2 * GZ - EYES.z),
    /** 0 is out, 1 is full. Percy's lens runs off the same socket, so it dips with the lamp unless it is switched off. */
    setLamp(level, lens = 1) {
      heat(level);
      const c = tint(LAMP.kelvin);
      u.lampNow.value.set(c.r / from.r, c.g / from.g, c.b / from.b).multiplyScalar(level);
      for (const x of on) { x.l.color.copy(c).multiply(x.base); x.l.intensity = x.full * level; }
      scene.environmentIntensity = 0.06 + 0.94 * level;
      ring.forEach((x, j) => x.material.color.copy(ringFull[j]).multiplyScalar(lens));
    },
    pose(mine, reflected) {
      const key = JSON.stringify([mine, lift]);
      if (key !== last) { last = key; stale = true; }
      pose(percy, cube, mine);
      pose(ghost, ghostCube, reflected);
    },
    liftCube(x) { lift = x; },
    highlight(name, much) { u.hot.value = THINGS.indexOf(name) + 1; u.glow.value = much; },
    /** What is under a point of the window, from -1 to 1. */
    under(x, y) {
      ray.setFromCamera(new T.Vector2(x, y), cam);
      const all = { ...boxes, projects: new T.Box3().setFromObject(cube).expandByScalar(0.012), percy: new T.Box3().setFromObject(percy) };
      let best = null, near = Infinity;
      for (const [name, box] of Object.entries(all)) {
        const hit = ray.ray.intersectBox(box, V()), far = hit?.distanceTo(EYES);
        if (hit && far < near) { near = far; best = name; }
      }
      return { name: best, ray: ray.ray };
    },
    draw(t) {
      snowU.t.value = t;
      u.grain.value = (t * 60) % 97;
      if (stale) {
        scene.overrideMaterial = distance;
        r.setClearColor(0xffffff, 1); // nothing in the way
        fromBulb.update(r, scene);
        r.setClearColor(0, 1);
        scene.overrideMaterial = null;
        r.shadowMap.needsUpdate = true;
        stale = false;
      }
      r.render(scene, cam);
    },
  };
}
