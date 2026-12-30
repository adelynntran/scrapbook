// Draws the room. What stands still comes from the photographs made by bake.js, one set for every place where you can stand.
// On the way from one to the next both sets are laid over the real shapes, and every spot takes the one that could see it. Percy, the moth and everything you can
// pick up are drawn live, lit by the same lamp and the same street light, and throw their shadows on the photographs.
import * as T from "three";
import { AWAKE, BEAM, build, EXPOSURE, EYES, FULL, heat, K, LAMP, lampC, GLASS, SECOND, SLEEP, STREET, streetC, surroundings, TABLE, tint, vplN } from "./scene.js";
import { CODE, STOPS } from "./panorama.js";
import { DRAWINGS } from "./drawings.js";

const V = (...a) => new T.Vector3(...a);
const rad = (x) => (x * Math.PI) / 180;
const FILM = `
vec3 aces(vec3 c){mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);c=a*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);return clamp(b*c,0.,1.);}`;
const SCREEN = `vec3 screen(vec3 c){c=aces(c);return mix(12.92*c,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));}`;
T.ShaderChunk.tonemapping_pars_fragment = T.ShaderChunk.tonemapping_pars_fragment.replace(
  "vec3 CustomToneMapping( vec3 color ) { return color; }", `${FILM}\nvec3 CustomToneMapping( vec3 color ) { return aces(color*toneMappingExposure); }`);

export { Box3, Vector3 } from "three";
export { EYES, K, TABLE };
const PARTS = ["lamp", "street", "second", "lamp-straight", "street-straight"];
/** The five photographs of one place. */
export const loadPlates = (urls) => Promise.all(PARTS.map(async (part) => Object.assign(await new T.TextureLoader().loadAsync(urls[part]), { generateMipmaps: false, minFilter: T.LinearFilter, ...(part.endsWith("straight") && { format: T.RedFormat }) })));

const AXES = "yxxxz";
/** Things that lead somewhere, or do something, and stay where they are. */
export const THINGS = ["contact", "smartcane", "lamp", "resume", "projects", "dial", "books"];
/** How far the two lids are turned: they meet below the middle, which is what makes a shut eye look content. */
const CLOSED = 0.16, OPEN = -0.62, UNDER = 0.14, UNDER_OPEN = 1.4;

export async function openRoom(place, desk, lights) {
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
  // where every drawing hangs, for the pointer and for taking it down
  const papers = room.papers.map((g, n) => { g.updateMatrixWorld(true); return { n, ...DRAWINGS[n], matrix: g.matrixWorld.clone(), back: g.matrixWorld.clone().invert() }; });
  const paperIn = (o) => { for (; o; o = o.parent) if (o.userData.paper !== undefined) return o.userData.paper; return -1; };
  for (const o of still) {
    const g = o.geometry, n = g.attributes.position.count, name = nameOf(o), sheet = paperIn(o), start = i;
    for (let j = 0; j < n; j++, i++) {
      p.fromBufferAttribute(g.attributes.position, j).applyMatrix4(o.matrixWorld).toArray(at, i * 3);
      which[i] = name ? THINGS.indexOf(name) + 1 : sheet >= 0 ? 100 + sheet : 0;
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
  const far = new T.PerspectiveCamera((BEAM * 2 * 180) / Math.PI, 1, 8, 16);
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

  // ---------- places. a is where you are, b is where you are going, mix is how far you have got
  const plates = [desk, null, null], seen = STOPS.map(() => null);
  const side = (n) => ({ [`plates${n}`]: { value: desk }, [`eye${n}`]: { value: V(...STOPS[0].at) }, [`span${n}`]: { value: new T.Vector4() }, [`seen${n}`]: { value: null } });
  const u = {
    ...side(0), ...side(1), mixing: { value: 0 },
    shade: { value: shade.texture }, farShade: { value: farShade.texture }, farM: { value: new T.Matrix4().multiplyMatrices(far.projectionMatrix, far.matrixWorldInverse) },
    lampNow: { value: V(1, 1, 1) }, secondNow: { value: 0 }, bulb: { value: BULB }, streetAt: { value: STREET.at }, hot: { value: 0 }, glow: { value: 0 }, grain: { value: 0 }, dim: { value: 1 },
    // up to two sheets that are off the wall: which, their middle, and half their width and height as arrows
    gone: { value: new T.Vector2(-1, -1) }, goneAt: { value: [V(), V()] }, goneX: { value: [V(), V()] }, goneY: { value: [V(), V()] },
  };
  const wall = new T.Mesh(mass, new T.ShaderMaterial({
    uniforms: u, side: T.DoubleSide, toneMapped: false,
    vertexShader: "attribute float which;varying vec3 w;varying float id;void main(){id=which;w=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}",
    fragmentShader: `
    uniform sampler2D plates0[5], plates1[5], farShade; uniform samplerCube shade, seen0, seen1; uniform mat4 farM; uniform vec4 span0, span1;
    uniform vec3 eye0, eye1, lampNow, bulb, streetAt, goneAt[2], goneX[2], goneY[2]; uniform vec2 gone; uniform float mixing, secondNow, hot, glow, grain, dim;
    varying vec3 w; varying float id;
    ${CODE} ${FILM} ${SCREEN}
    float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
    vec2 spot(vec3 p, vec3 eye, vec4 span){vec3 d=normalize(p-eye);float turn=atan(d.x,-d.z);return vec2((turn-span.x)/(span.y-span.x),(asin(d.y)-span.z)/(span.w-span.z));}
    /** How well a photograph shows this spot: not at all if something was in front of it, or past its edge. */
    float sees(samplerCube seen, vec3 eye, vec2 at){vec3 d=w-eye;float far=length(d);vec3 n=d/far,a=normalize(cross(n,vec3(.3,.8,.52))),b=cross(n,a);float open=0.;
      for(int i=0;i<4;i++){vec2 q=(vec2(i&1,i>>1)-.5)*.004;open+=1.-smoothstep(.012,.03+.01*far,far-textureCube(seen,n+a*q.x+b*q.y).r*4.);}
      vec2 e=smoothstep(vec2(0.),vec2(.02),at)*smoothstep(vec2(0.),vec2(.02),1.-at);open*=.25;open*=open;return open*open*e.x*e.y;}
    float turn, darkLamp, darkStreet;
    vec3 lit(sampler2D p[5], vec2 at){
      vec3 l=unpack(texture2D(p[0],at).rgb)*lampNow*(1.-texture2D(p[3],at).r*darkLamp), m=unpack(texture2D(p[1],at).rgb)*(1.-texture2D(p[4],at).r*darkStreet);
      return l+m+(secondNow>0.?unpack(texture2D(p[2],at).rgb)*secondNow:vec3(0.));}
    vec3 room(vec3 p){vec3 c=vec3(0.);if(mixing<1.)c+=lit(plates0,spot(p,eye0,span0))*(1.-mixing);if(mixing>0.)c+=lit(plates1,spot(p,eye1,span1))*mixing;return c;}
    void main(){
      turn=h(gl_FragCoord.xy)*6.283;
      vec3 b=w-bulb; float far=length(b), dark=0.; b/=far;
      vec3 s1=normalize(cross(b,vec3(.3,.8,.52))), s2=cross(b,s1);
      for(int i=0;i<14;i++){float a=float(i)*2.4+turn,q=sqrt((float(i)+.5)/14.)*.022;
        dark+=step(textureCube(shade,b+(s1*cos(a)+s2*sin(a))*q).r*4.+.012,far);}
      darkLamp=dark/14.;
      vec4 f=farM*vec4(w,1.); vec2 g=f.xy/f.w*.5+.5; float away=distance(w,streetAt); dark=0.;
      if(g.x>.01&&g.x<.99&&g.y>.01&&g.y<.99) for(int i=0;i<12;i++){float a=float(i)*2.4+turn,q=sqrt((float(i)+.5)/12.)*.004;
        dark+=step(texture2D(farShade,g+vec2(cos(a),sin(a))*q).r*16.+.02,away);}
      darkStreet=dark/12.;
      vec3 c;
      int empty=abs(id-gone.x)<.5?0:abs(id-gone.y)<.5?1:-1;
      if(empty>=0){ // the sheet is in your hands: the wall behind it, in the light that fell on the paper
        vec3 q=w-goneAt[empty], X=goneX[empty], Y=goneY[empty]; vec2 k=vec2(dot(q,X)/dot(X,X),dot(q,Y)/dot(Y,Y))*.55; c=vec3(0.);
        for(int i=0;i<20;i++){float a=float(i)*2.4,r=sqrt((float(i)+.5)/20.)*.42;vec2 z=k+vec2(cos(a),sin(a))*r;c=max(c,room(goneAt[empty]+X*z.x+Y*z.y));}
        c*=vec3(.52,.6,.68)*(.97+.05*h(floor(w.xy*400.)+floor(w.z*400.)));
      } else {
        vec2 at0=spot(w,eye0,span0), at1=spot(w,eye1,span1);
        if(mixing<=0.)c=lit(plates0,at0); else if(mixing>=1.)c=lit(plates1,at1);
        else { float a=(1.-mixing)*(sees(seen0,eye0,at0)+.002), z=mixing*(sees(seen1,eye1,at1)+.002); c=(lit(plates0,at0)*a+lit(plates1,at1)*z)/(a+z); }
      }
      if(hot>.5&&abs(id-hot)<.5)c*=1.+(id>99.5?.22:.5)*glow;
      gl_FragColor=vec4(screen(c*dim)+(h(gl_FragCoord.xy+grain)-.5)*.022,1.);
    }`,
  }));
  wall.material.shadowSide = T.DoubleSide;
  wall.castShadow = true;
  wall.frustumCulled = false;
  scene.add(wall);
  /** How far away the nearest thing is, all round one place. That tells which spots its photographs could not see. */
  function survey(n) {
    const t = new T.WebGLCubeRenderTarget(1024, { type: T.HalfFloatType, format: T.RedFormat, generateMipmaps: false }), eye = new T.CubeCamera(0.03, 6, t), alone = new T.Scene(), m = distance(V(...STOPS[n].at), 4);
    eye.position.set(...STOPS[n].at);
    alone.add(eye, new T.Mesh(mass, m));
    alone.children[1].frustumCulled = false;
    r.setClearColor(0xffffff, 1); eye.update(r, alone); r.setClearColor(0, 1);
    m.dispose();
    seen[n] = t.texture;
  }
  STOPS.forEach((_, n) => survey(n));
  function stand(k, n) { u[`plates${k}`].value = plates[n]; u[`eye${k}`].value.set(...STOPS[n].at); u[`span${k}`].value.set(STOPS[n].left, STOPS[n].right, STOPS[n].bottom, STOPS[n].top); u[`seen${k}`].value = seen[n]; }
  stand(0, 0); stand(1, 0);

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
  // the second lamp has no shadows of moving things: it hangs far from them
  const second = new T.PointLight(lampC, 0, 0, 2);
  second.position.copy(SECOND.at);
  scene.add(second);
  const bare = scene.getObjectByName("bulb").material, bareColour = bare.color.clone();
  lights.lamp.forEach((g, j) => soft(g, 2 + j, lampC, false));
  lights.street.forEach((g, j) => soft(g, 11 + j, streetC, true));
  const screenLight = new T.PointLight(new T.Color(...GLASS.colour), GLASS.cd, -16, 2);
  room.pc.screen.localToWorld(screenLight.position.set(0, 0, 0.3));
  vplN[15].set(0, 0, 1).transformDirection(room.pc.screen.matrixWorld);
  scene.add(screenLight);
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
    cam, renderer: r, boxes, loose, bug, set, resize, percy, eye, joints, hand: part("j4"), shelfY: room.shelfY, RAIL: room.RAIL, journal: room.journal, pc: room.pc, knob: room.knob, scene, papers, hello: room.hello,
    /** The tips of Percy's fingers. */
    tip: () => part("j4").localToWorld(V(0, 0.92, 0)),
    /** The photographs of a place have arrived. */
    arrive(n, five) { plates[n] = five; five.forEach((t) => r.initTexture(t)); },
    here: (n) => Boolean(plates[n]),
    /** from 0, the desk, to 1, the drawings, to 2, round the corner. */
    walk(at) {
      const a = Math.min(STOPS.length - 2, Math.floor(at));
      if (plates[a] && plates[a + 1]) { stand(0, a); stand(1, a + 1); u.mixing.value = at - a; } else { stand(0, 0); u.mixing.value = 0; }
    },
    setSecond(level) { u.secondNow.value = level; second.intensity = (SECOND.lumens / (4 * Math.PI)) * level; },
    /** Sheet n is off the wall, slot 0 or 1. -1: nothing is. */
    empty(slot, n) {
      u.gone.value.setComponent(slot, n < 0 ? -1 : 100 + n);
      if (n < 0) return;
      const p = papers[n], e = p.matrix.elements;
      u.goneAt.value[slot].set(e[12], e[13], e[14]); u.goneX.value[slot].set(e[0], e[1], e[2]).multiplyScalar(p.w / 2); u.goneY.value[slot].set(e[4], e[5], e[6]).multiplyScalar(p.h / 2);
    },
    eyeAt: () => eye.getWorldPosition(V()),
    /** 0 is out, 1 is full. */
    setLamp(level) {
      heat(level);
      const c = tint(LAMP.kelvin);
      u.lampNow.value.set(c.r / from.r, c.g / from.g, c.b / from.b).multiplyScalar(level);
      for (const x of on) { x.l.color.copy(c).multiply(x.base); x.l.intensity = x.full * level; }
      scene.environmentIntensity = 0.12 + 0.88 * level;
      bare.color.copy(bareColour).multiplyScalar(level);
    },
    pose,
    /** Everything that stands still gets darker when you look at a bright screen. */
    /** near: how close you are to the computer. What the desk could not see from there comes from the place in front of the drawings. */
    sit(near) { u.dim.value = 1 - 0.76 * near; if (near && plates[1]) { stand(0, 0); stand(1, 1); u.mixing.value = 0.03; } },
    highlight(name, much) { u.hot.value = typeof name === "number" ? 100 + name : THINGS.indexOf(name) + 1; u.glow.value = much; },
    ray(x, y) { ray.setFromCamera(new T.Vector2(x, y), cam); return ray.ray; },
    /** What is under a point of the window, from -1 to 1. */
    under(x, y) {
      ray.setFromCamera(new T.Vector2(x, y), cam);
      let best = null, near = Infinity;
      for (const [name, b] of Object.entries(boxes)) {
        const hit = ray.ray.intersectBox(b, box), away = hit?.distanceTo(cam.position);
        if (hit && away < near) { near = away; best = { name }; }
      }
      for (const p of papers) {
        const o = box.copy(ray.ray.origin).applyMatrix4(p.back), d = V().copy(ray.ray.direction).transformDirection(p.back), t = -o.z / d.z;
        if (t < 0 || d.z >= 0 || Math.abs(o.x + d.x * t) > p.w / 2 || Math.abs(o.y + d.y * t) > p.h / 2) continue;
        const away = t * K - p.n * 0.001; // a later sheet lies over an earlier one
        if (away < near) { near = away; best = { name: "drawing", paper: p.n }; }
      }
      for (const [root, found] of [[room.journal.solid, { name: "about" }], [room.pc.solid, { name: "pc" }], [room.knob, { name: "dial" }], [percy, { name: "percy" }], [bug.mesh, { name: "moth" }], ...loose.map((l) => [l.mesh, { name: l.name, loose: l }])]) {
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
