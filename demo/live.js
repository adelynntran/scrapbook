// Draws the room. What stands still comes from the photographs made by bake.js. Percy, the moth and everything you can
// pick up are drawn live, lit by the same lamp and the same street light, and throw their shadows on the photographs.
import * as T from "three";
import { AWAKE, BEAM, build, EXPOSURE, EYES, FULL, heat, K, LAMP, lampC, SLEEP, STREET, streetC, surroundings, TABLE, tint, vplN } from "./scene.js";
import { CODE, DOWN, LEFT, RIGHT, UP } from "./panorama.js";

const V = (...a) => new T.Vector3(...a);
const rad = (x) => (x * Math.PI) / 180;
const FILM = `
vec3 aces(vec3 c){mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);c=a*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);return clamp(b*c,0.,1.);}`;
const SCREEN = `vec3 screen(vec3 c){c=aces(c);return mix(12.92*c,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));}`;
T.ShaderChunk.tonemapping_pars_fragment = T.ShaderChunk.tonemapping_pars_fragment.replace(
  "vec3 CustomToneMapping( vec3 color ) { return color; }", `${FILM}\nvec3 CustomToneMapping( vec3 color ) { return aces(color*toneMappingExposure); }`);

export { Vector3 } from "three";
export { EYES, K, TABLE };
export const loadPlate = async (url) => Object.assign(await new T.TextureLoader().loadAsync(url), { generateMipmaps: false, minFilter: T.LinearFilter });

const AXES = "yxxxz";
/** Things that lead somewhere, or do something, and stay where they are. */
export const THINGS = ["contact", "smartcane", "lamp", "resume", "projects", "dial"];
/** How far the two lids are turned: they meet below the middle, which is what makes a shut eye look content. */
const CLOSED = 0.16, OPEN = -0.62, UNDER = 0.14, UNDER_OPEN = 1.4;

export async function openRoom(place, plates, lights) {
  const room = await build(true);
  const { scene, percy, loose, bug, BULB } = room;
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
  scene.traverse((o) => o.isMesh && !moves.has(o) && o.name !== "bulb" && still.push(o));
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
      if (name && (name !== "lamp" || p.y > TABLE)) boxes[name].expandByPoint(p); // not the cable under the table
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

  // ---------- shadows of moving things on the still room: one map seen from the bulb, one from the street
  for (const m of room.moving) m.traverse((o) => { if (o.userData.shade === "only") o.layers.set(1); else if (o.userData.shade !== "none") o.layers.enable(1); });
  const shade = new T.WebGLCubeRenderTarget(512, { type: T.HalfFloatType });
  const fromBulb = new T.CubeCamera(0.01, 4, shade);
  fromBulb.position.copy(BULB);
  fromBulb.layers.set(1);
  fromBulb.children.forEach((c) => c.layers.set(1));
  scene.add(fromBulb);
  const far = new T.PerspectiveCamera(16.5, 1, 8, 16);
  far.position.copy(STREET.at);
  far.lookAt(STREET.aim);
  far.layers.set(1);
  far.updateMatrixWorld(true);
  const farShade = new T.WebGLRenderTarget(1024, 1024, { type: T.HalfFloatType });
  const distance = (from, most) => new T.ShaderMaterial({
    side: T.DoubleSide, uniforms: { from: { value: from } },
    vertexShader: "varying vec3 w;void main(){vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}",
    fragmentShader: `uniform vec3 from;varying vec3 w;void main(){gl_FragColor=vec4(vec3(distance(w,from)/${most.toFixed(1)}),1.);}`,
  });
  const nearBulb = distance(BULB, 4), nearStreet = distance(STREET.at, 16);

  const u = {
    lamp: { value: plates.lamp }, street: { value: plates.street }, lampStraight: { value: plates.lampStraight }, streetStraight: { value: plates.streetStraight },
    shade: { value: shade.texture }, farShade: { value: farShade.texture }, farM: { value: new T.Matrix4().multiplyMatrices(far.projectionMatrix, far.matrixWorldInverse) },
    lampNow: { value: V(1, 1, 1) }, bulb: { value: BULB }, streetAt: { value: STREET.at }, eyes: { value: EYES }, hot: { value: 0 }, glow: { value: 0 }, grain: { value: 0 },
  };
  const wall = new T.Mesh(mass, new T.ShaderMaterial({
    uniforms: u, side: T.DoubleSide, toneMapped: false,
    vertexShader: "attribute float which;varying vec3 w;varying float id;void main(){id=which;w=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}",
    fragmentShader: `
    uniform sampler2D lamp, street, lampStraight, streetStraight, farShade; uniform samplerCube shade; uniform mat4 farM; uniform vec3 lampNow, bulb, streetAt, eyes; uniform float hot, glow, grain;
    varying vec3 w; varying float id;
    ${CODE} ${FILM} ${SCREEN}
    float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
    void main(){
      vec3 dir=normalize(w-eyes);
      vec2 at=vec2((atan(dir.x,-dir.z)-(${LEFT}))/(${RIGHT - LEFT}),(asin(dir.y)-(${DOWN}))/(${UP - DOWN}));
      vec3 l=unpack(texture2D(lamp,at).rgb), m=unpack(texture2D(street,at).rgb);
      float turn=h(gl_FragCoord.xy)*6.283;
      vec3 b=w-bulb; float far=length(b), dark=0.; b/=far;
      vec3 s1=normalize(cross(b,vec3(.3,.8,.52))), s2=cross(b,s1);
      for(int i=0;i<14;i++){float a=float(i)*2.4+turn,q=sqrt((float(i)+.5)/14.)*.022;
        dark+=step(textureCube(shade,b+(s1*cos(a)+s2*sin(a))*q).r*4.+.012,far);}
      l*=1.-texture2D(lampStraight,at).r*dark/14.;
      vec4 f=farM*vec4(w,1.); vec2 g=f.xy/f.w*.5+.5; float away=distance(w,streetAt); dark=0.;
      if(g.x>.01&&g.x<.99&&g.y>.01&&g.y<.99) for(int i=0;i<12;i++){float a=float(i)*2.4+turn,q=sqrt((float(i)+.5)/12.)*.004;
        dark+=step(texture2D(farShade,g+vec2(cos(a),sin(a))*q).r*16.+.02,away);}
      m*=1.-texture2D(streetStraight,at).r*dark/12.;
      vec3 c=l*lampNow+m;
      if(hot>.5&&abs(id-hot)<.5)c*=1.+.5*glow;
      gl_FragColor=vec4(screen(c)+(h(gl_FragCoord.xy+grain)-.5)*.022,1.);
    }`,
  }));
  wall.material.shadowSide = T.DoubleSide;
  wall.castShadow = true;
  wall.frustumCulled = false;
  scene.add(wall);

  // ---------- the same lights for the things that move
  const on = [];
  const lamp = (l, base) => { scene.add(l); on.push({ l, base: base ?? new T.Color(1, 1, 1), full: l.intensity }); return l; };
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
    if (keep) scene.add(l); else lamp(l, base);
  };
  lights.lamp.forEach((g, j) => soft(g, 2 + j, lampC, false));
  lights.street.forEach((g, j) => soft(g, 11 + j, streetC, true));
  const sun = new T.SpotLight(streetC, STREET.cd * 0.8, 0, BEAM, 0, 2);
  sun.position.copy(STREET.at);
  sun.target.position.copy(STREET.aim);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { near: 6, far: 20 });
  Object.assign(sun.shadow, { bias: -0.0006, normalBias: 0.006, radius: 2.5 });
  scene.add(sun, sun.target);
  scene.environment = surroundings(r, 1, 1);

  // ---------- Percy
  const part = (n) => percy.getObjectByName(n), joints = [0, 1, 2, 3, 4].map((n) => part("j" + n)), eye = part("eye"), lid = part("lid"), under = part("under"), pupil = part("pupil");
  const set = percy.parent, at3 = V();
  /** wake: 0 asleep to 1 up. open: how far the lid is up. wide: how big the pupil is. look: a point in the room. */
  const fingers = [part("finger0"), part("finger1")];
  /** arm: what the arm is doing when it is busy, from tidy.js. much is how far it has left its resting place. */
  function pose({ wake, open, wide, look, sway = [0, 0, 0, 0, 0], arm }) {
    joints.forEach((g, j) => {
      const rest = SLEEP[j] + (AWAKE[j] - SLEEP[j]) * wake + sway[j];
      g.rotation[AXES[j]] = rad(rest + ((arm?.joints[j] ?? rest) - rest) * (arm?.much ?? 0));
    });
    joints[4].rotation.y = rad((arm?.roll ?? 0) * (arm?.much ?? 0));
    fingers.forEach((f, i) => (f.position.x = (i ? -1 : 1) * (0.48 - (arm?.grip ?? 0.48))));
    lid.rotation.x = CLOSED + (OPEN - CLOSED) * open;
    under.rotation.x = UNDER + (UNDER_OPEN - UNDER) * open;
    pupil.scale.setScalar(wide);
    percy.updateMatrixWorld(true);
    eye.lookAt(at3.set(...look));
    percy.updateMatrixWorld(true);
  }

  // ---------- dust in the lamplight
  const dustU = { t: { value: 0 }, high: { value: 1 }, lampNow: u.lampNow };
  {
    const a = [];
    for (let n = 0; n < 90; n++) a.push(BULB.x - 0.45 + Math.random() * 1.1, TABLE + Math.random() * 0.33, BULB.z - 0.3 + Math.random() * 0.75);
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(a, 3));
    const m = new T.Points(g, new T.ShaderMaterial({
      uniforms: dustU, transparent: true, depthWrite: false, toneMapped: false, blending: T.AdditiveBlending,
      vertexShader: "uniform float t,high;varying float c;void main(){vec3 p=position;float k=p.x*91.+p.z*37.;p.x+=.03*sin(t*.21+k);p.y+=.025*sin(t*.17+k*1.7);p.z+=.03*cos(t*.19+k*2.3);c=.5+.5*sin(t*.8+k*5.);vec4 q=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*q;gl_PointSize=max(1.5,.0022*high/-q.z);}",
      fragmentShader: "uniform vec3 lampNow;varying float c;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(1.,.8,.5)*lampNow*c*smoothstep(.5,.1,d)*.4,1.);}",
    }));
    m.frustumCulled = false;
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
    dustU.high.value = (h * dpr) / (2 * Math.tan(rad(cam.fov / 2)));
  }
  resize();
  const from = tint(2700), ray = new T.Raycaster(), box = V();
  return {
    cam, renderer: r, boxes, loose, bug, set, resize, percy, eye, joints, hand: part("j4"), shelfY: room.shelfY, RAIL: room.RAIL, journal: room.journal, knob: room.knob, scene,
    eyeAt: () => eye.getWorldPosition(V()),
    /** 0 is out, 1 is full. */
    setLamp(level) {
      heat(level);
      const c = tint(LAMP.kelvin);
      u.lampNow.value.set(c.r / from.r, c.g / from.g, c.b / from.b).multiplyScalar(level);
      for (const x of on) { x.l.color.copy(c).multiply(x.base); x.l.intensity = x.full * level; }
      scene.environmentIntensity = 0.12 + 0.88 * level;
    },
    pose,
    highlight(name, much) { u.hot.value = THINGS.indexOf(name) + 1; u.glow.value = much; },
    ray(x, y) { ray.setFromCamera(new T.Vector2(x, y), cam); return ray.ray; },
    /** What is under a point of the window, from -1 to 1. */
    under(x, y) {
      ray.setFromCamera(new T.Vector2(x, y), cam);
      let best = null, near = Infinity;
      for (const [name, b] of Object.entries(boxes)) {
        const hit = ray.ray.intersectBox(b, box), away = hit?.distanceTo(EYES);
        if (hit && away < near) { near = away; best = { name }; }
      }
      for (const [root, found] of [[room.journal.solid, { name: "about" }], [room.knob, { name: "dial" }], [percy, { name: "percy" }], [bug.mesh, { name: "moth" }], ...loose.map((l) => [l.mesh, { name: l.name, loose: l }])]) {
        const hit = ray.intersectObjects([root].flat(), true)[0];
        // small things win from the big box around something behind or below them
        if (hit && hit.distance < near + (found.loose ? 0.1 : 0)) { near = hit.distance; best = found; }
      }
      return best;
    },
    draw(t, changed = true) {
      u.grain.value = Math.floor(t * 12) % 97; // film grain moves at twelve pictures a second
      dustU.t.value = t;
      if (changed) {
        const map = (m, f) => { scene.overrideMaterial = m; r.setClearColor(0xffffff, 1); f(); r.setClearColor(0, 1); scene.overrideMaterial = null; };
        map(nearBulb, () => fromBulb.update(r, scene));
        map(nearStreet, () => { r.setRenderTarget(farShade); r.render(scene, far); r.setRenderTarget(null); });
        r.shadowMap.needsUpdate = true;
      }
      r.render(scene, cam);
    },
  };
}
