// Picking things up, throwing them, and putting them back. Everything here is measured in the set's units of 8.5 cm.
import { Body, Box, Cylinder, Plane, Quaternion, Sphere, Vec3, World } from "cannon-es";
import { DESK, HELLO, K, LAMP_AT, LETTER, PC_AT, TABLE } from "./scene.js";

const STEP = 1 / 120, G = 62; // a little slower than real, so that things feel like they have some weight
const HOLD = 1.35; // how high things are carried over the table
const BACK = -5.6; // as far back as you can reach

export function createToys(room) {
  const world = new World({ gravity: new Vec3(0, -G, 0), allowSleep: true });
  world.defaultContactMaterial.friction = 0.45;
  world.defaultContactMaterial.restitution = 0.22;
  world.solver.iterations = 14;
  const fixed = (shape, x, y, z, turn) => { const b = new Body({ type: Body.STATIC, shape }); b.position.set(x, y, z); if (turn) b.quaternion.setFromEuler(...turn); world.addBody(b); return b; };
  const block = (w, h, d, x, y, z) => fixed(new Box(new Vec3(w / 2, h / 2, d / 2)), x, y, z);
  const ledge = (room.RAIL + 0.018 - TABLE) / K;
  block(DESK.w, 0.4, DESK.d, 0, -0.2, 0); // the desk
  fixed(new Plane(), 0, -TABLE / K, 0, [-Math.PI / 2, 0, 0]); // the floor
  fixed(new Plane(), 0, 0, -8.5, [0, 0, 0]); // the wall
  // the other three sides, out of view, so that nothing rolls away for ever
  fixed(new Plane(), 0, 0, 14, [0, Math.PI, 0]);
  fixed(new Plane(), -20, 0, 0, [0, Math.PI / 2, 0]);
  fixed(new Plane(), 18, 0, 0, [0, -Math.PI / 2, 0]);
  block(11.4, 0.3, 1.35, -10.4, room.shelfY - 0.15, -7.82);
  block(18, 0.4, 0.95, -13, ledge - 0.2, -8.05);
  block(26, 9.4, 0.7, 4.2, -3.6, -6.6); // the waves
  block(9, 8.8, 0.6, 4.9, 5.2, -7.4); // the moon
  block(2.8, 0.49, 3.3, -1.55, 0.245, 1.0).quaternion.setFromEuler(0, 0.13, 0); // the journal
  block(1.8, 0.62, 1.35, 6.75, 0.31, 2.25).quaternion.setFromEuler(0, -0.16, 0); // the switch
  fixed(new Cylinder(1.3, 1.3, 0.6, 20), 3.1, 0.3, -1.5); // Percy's foot
  fixed(new Cylinder(1, 1, 0.37, 24), LAMP_AT.x, 0.185, LAMP_AT.z); // the lamp's foot
  fixed(new Cylinder(0.12, 0.12, 3.6, 8), LAMP_AT.x, 1.8, LAMP_AT.z);
  fixed(new Sphere(0.95), LAMP_AT.x + 1.8 * Math.cos(LAMP_AT.turn), 3.6, LAMP_AT.z - 1.8 * Math.sin(LAMP_AT.turn)); // its shade
  block(2.55, 1.58, 1.65, -0.75, 0.79, -2.35); // four of the books
  const nearPC = (w, h, d, x, y, z) => { const { turn } = PC_AT; block(w, h, d, PC_AT.x + x * Math.cos(turn) + z * Math.sin(turn), y, PC_AT.z - x * Math.sin(turn) + z * Math.cos(turn)).quaternion.setFromEuler(0, turn, 0); };
  nearPC(3.62, 0.77, 2.7, 0, 0.385, -0.05); nearPC(3.36, PC_AT.top - 0.94, 1.9, 0, (PC_AT.top + 0.94) / 2, 0.15); // the computer: its case and its monitor
  nearPC(3.52, 0.3, 1.22, -0.2, 0.15, 2.08); nearPC(0.58, 0.28, 0.94, 2.32, 0.14, 2.05); // its keyboard and its mouse
  block(2.4, 0.07, 1.6, LETTER.x, 0.035, LETTER.z).quaternion.setFromEuler(0, LETTER.turn, 0); // the envelope
  block(1.75, 0.3, 1, 4.75, 0.15, 0.35).quaternion.setFromEuler(0, -0.35, 0); // the breadboard
  fixed(new Cylinder(0.54, 0.54, 0.2, 16), 0.6, 0.1, -0.35); // the lid with screws
  fixed(new Cylinder(0.8, 0.8, 0.38, 16), 5.75, 0.19, -2.15); // cable
  const skull = new Body({ type: Body.KINEMATIC, shape: new Sphere(0.62) });
  world.addBody(skull);

  const shapeOf = {
    mug: (b) => { b.addShape(new Cylinder(0.46, 0.46, 1.04, 14)); b.addShape(new Box(new Vec3(0.14, 0.3, 0.07)), new Vec3(0.62, 0.02, 0)); },
    cone: (b) => { b.addShape(new Box(new Vec3(0.8, 0.065, 0.8)), new Vec3(0, -0.795, 0)); b.addShape(new Cylinder(0.14, 0.6, 1.56, 12), new Vec3(0, 0.05, 0)); },
  };
  const toys = room.loose.map(({ name, mesh, shape, mass }) => {
    const body = new Body({ mass, linearDamping: 0.05, angularDamping: 0.18, sleepSpeedLimit: 0.35, sleepTimeLimit: 0.4 });
    if (typeof shape === "string") shapeOf[shape](body);
    else body.addShape(new Box(new Vec3(...shape)));
    body.position.copy(mesh.position);
    body.quaternion.copy(mesh.quaternion);
    world.addBody(body);
    body.sleep();
    return { name, mesh, body, tall: typeof shape === "string" ? { mug: 0.52, cone: 0.86 }[shape] : shape[1], hang: name === "Project Hail Mary" ? 0.3 : Math.max(0, (typeof shape === "string" ? { mug: 0.52, cone: 0.86 }[shape] : shape[1]) - 0.4), sheet: name === "hello", home: { p: body.position.clone(), q: body.quaternion.clone(), yaw: 0 }, odd: false, idle: 0,
      /** Half of what Percy's fingers close on, and whether it matters from which side. */
      thin: Array.isArray(shape) ? Math.min(0.46, shape[2]) : { mug: 0.45, cone: 0.3 }[shape], flat: Array.isArray(shape) && shape[0] !== shape[2],
      /** The direction of its thin side, seen from above, in degrees. */
      yaw() { const v = body.quaternion.vmult(new Vec3(0, 0, 1)); return Math.hypot(v.x, v.z) < 0.3 ? 0 : (Math.atan2(-v.z, v.x) * 180) / Math.PI; } };
  });

  for (const t of toys) t.home.yaw = t.yaw();
  let held = null, hat = null, hatFor = 0, left = 0, over = false;
  const target = new Vec3(), spin = new Quaternion();
  const wakeAll = () => { for (const t of toys) if (t !== hat) t.body.wakeUp(); };
  const flights = new Map();
  const back = (toy) => { flights.delete(toy); toy.body.type = Body.DYNAMIC; toy.body.collisionResponse = true; toy.idle = 0; toy.mine = false; const { p, q } = toy.home; toy.body.position.copy(p); toy.body.quaternion.copy(q); toy.body.velocity.setZero(); toy.body.angularVelocity.setZero(); toy.odd = false; toy.body.sleep(); };
  const away = (toy) => toy.body.position.distanceTo(toy.home.p) > 0.5;

  return {
    toys,
    get held() { return held; },
    get hat() { return hat; },
    /** Whether the thing in the hand is over Percy's head. */
    get over() { return Boolean(held) && over; },
    find: (loose) => toys.find((t) => t.mesh === loose.mesh),
    grab(toy) {
      if (hat === toy) hat = null;
      held = toy;
      flights.delete(toy);
      toy.body.collisionResponse = true;
      toy.odd = false;
      toy.body.type = Body.DYNAMIC;
      toy.body.wakeUp();
      wakeAll();
    },
    /** Where the visitor points: a ray in the set's units. Over the table things follow the table, beyond it the wall. */
    drag(origin, dir, head, asleep) {
      const y = HOLD + (held?.tall ?? 0) * 0.4;
      let t = dir.y < -1e-3 ? (y - origin.y) / dir.y : Infinity;
      if (origin.z + dir.z * t < BACK || t === Infinity) t = (BACK - origin.z) / dir.z;
      target.set(origin.x + dir.x * t, origin.y + dir.y * t, origin.z + dir.z * t);
      target.x = Math.max(-17, Math.min(15, target.x));
      target.y = Math.max(0.4, Math.min(12, target.y));
      target.z = Math.min(4.6, target.z);
      // a sleeping head is hard to resist
      over = false;
      if (asleep && !hat) {
        const x = head.x, y = head.y + 1 + (held?.tall ?? 0), z = head.z, k = (x - origin.x) * dir.x + (y - origin.y) * dir.y + (z - origin.z) * dir.z;
        if (Math.hypot(origin.x + dir.x * k - x, origin.y + dir.y * k - y, origin.z + dir.z * k - z) < 1.5) { over = true; target.set(x, y, z); }
      }
    },
    /** Lets go. On a sleeping head it stays there as a hat. */
    drop() {
      if (!held) return null;
      const toy = held;
      held = null;
      if (over) { over = false; hat = toy; hatFor = 0; return "hat"; }
      const v = toy.body.velocity, fast = v.length();
      if (fast > 34) v.scale(34 / fast, v);
      return "dropped";
    },
    /** Percy is up and shakes it off. */
    shake() {
      if (!hat) return;
      const toy = hat;
      hat = null;
      toy.body.wakeUp();
      toy.body.velocity.set(4 + Math.random() * 4, 11, 7);
      toy.body.angularVelocity.set(5, 3, -8);
    },
    /**
     * The lamp is out for a moment. Whatever Percy cannot get at is back, and now and then a letter has moved.
     * Never the thing in your hand.
     */
    dark(random, reachable = () => false) {
      const fallen = toys.filter((t) => t !== held && t !== hat && t.body.type === Body.DYNAMIC && t.idle > 1 && away(t) && !reachable(t));
      fallen.forEach(back);
      const letters = toys.filter((t) => t.name.startsWith("letter") && t !== held && t !== hat);
      const odd = letters.find((t) => t.odd);
      if (odd) back(odd);
      else if (!fallen.length && random() < 0.6) {
        const free = letters.filter((t) => !away(t)), toy = free[Math.floor(random() * free.length)];
        if (toy) { spin.setFromEuler(0, Math.PI + 0.12, 0); toy.body.quaternion.copy(toy.home.q.mult(spin)); toy.odd = true; }
      }
      return fallen.length;
    },
    // ---------- for Percy's hand
    lost: (toy) => toy !== held && toy !== hat && !flights.has(toy) && away(toy),
    carry(toy) { toy.body.type = Body.KINEMATIC; toy.body.collisionResponse = false; toy.odd = false; wakeAll(); },
    /** A sheet hangs from Percy's fingers by its upper edge and faces you. flat: from 0, hanging, to 1, the way it lay or is going to lie. */
    hang(toy, [x, y, z], turn, lie, flat) {
      spin.setFromEuler(-0.12, turn, 0, "YXZ");
      spin.slerp(lie, flat, toy.body.quaternion);
      const up = toy.body.quaternion.vmult(new Vec3(0, HELLO.grip, 0));
      toy.body.position.set(x - up.x, y - up.y, z - up.z); toy.body.velocity.setZero(); toy.body.angularVelocity.setZero();
    },
    /** Where Percy takes hold of a sheet that lies about, or that is at home. */
    edge: (toy, home) => { const { p, q } = home ? toy.home : { p: toy.body.position, q: toy.body.quaternion }; return p.vadd(q.vmult(new Vec3(0, HELLO.grip, 0))).toArray(); },
    /** It is in your hands, so nothing else may move it. */
    lift(toy) { if (hat === toy) hat = null; if (held === toy) held = null; flights.delete(toy); toy.body.type = Body.KINEMATIC; toy.body.collisionResponse = false; toy.body.velocity.setZero(); toy.body.angularVelocity.setZero(); toy.mine = true; },
    /** turned: from 0, the way it was picked up, to 1, the way it belongs. */
    moveTo(toy, at, from, turned) { from.slerp(toy.home.q, turned, toy.body.quaternion); toy.body.position.set(...at); toy.body.velocity.setZero(); toy.body.angularVelocity.setZero(); },
    settle: back,
    letGo(toy) { toy.body.type = Body.DYNAMIC; toy.body.collisionResponse = true; toy.idle = 0; toy.body.wakeUp(); },
    fly(toy, time) { flights.set(toy, { t: 0, time, p: toy.body.position.clone(), q: toy.body.quaternion.clone() }); },
    flying: (toy) => flights.has(toy),
    /** Percy's head passes through things while the arm is at work. */
    ghost: false,
    /** Moves everything and says whether anything did move. head: the middle of Percy's head. */
    step(dt, head, lean) {
      skull.velocity.set((head.x - skull.position.x) / Math.max(dt, STEP), (head.y - skull.position.y) / Math.max(dt, STEP), (head.z - skull.position.z) / Math.max(dt, STEP));
      if (skull.velocity.length() > 60) { skull.position.set(head.x, head.y, head.z); skull.velocity.setZero(); }
      skull.collisionResponse = !held && !this.ghost; // it is asleep: you can put things on its head without a fight
      left += Math.min(dt, 0.1);
      for (const [toy, f] of flights) {
        f.t = Math.min(1, f.t + dt / f.time);
        const { p, q } = toy.home, k = f.t, b = toy.body;
        b.position.set(f.p.x + (p.x - f.p.x) * k, f.p.y + (p.y - f.p.y) * k + 4 * 2.6 * k * (1 - k), f.p.z + (p.z - f.p.z) * k);
        spin.setFromAxisAngle(new Vec3(0, 0, 1), (1 - k) * Math.PI * 2);
        b.quaternion.copy(q.mult(spin));
        if (k >= 1) back(toy);
      }
      for (const toy of toys) toy.idle = toy === held || toy === hat || toy.body.type !== Body.DYNAMIC || toy.body.velocity.length() > 0.8 ? 0 : toy.idle + dt;
      while (left >= STEP) {
        left -= STEP;
        if (held) {
          const b = held.body, k = 16;
          b.velocity.set((target.x - b.position.x) * k, (target.y - b.position.y) * k, (target.z - b.position.z) * k);
          const v = b.velocity.length();
          if (v > 70) b.velocity.scale(70 / v, b.velocity);
          b.force.set(0, G * b.mass, 0);
          // it hangs from your hand: turns upright, and tilts a little when you hurry
          const q = b.quaternion, up = q.vmult(new Vec3(0, 1, 0)), want = new Vec3(b.velocity.x * 0.012, 1, b.velocity.z * 0.012);
          want.normalize();
          const turn = up.cross(want);
          b.angularVelocity.set(turn.x * 14, b.angularVelocity.y * 0.94, turn.z * 14);
        }
        if (hat) {
          hatFor += STEP;
          const b = hat.body, ease = Math.min(1, hatFor / 0.18), y = head.y + 0.52 + hat.tall - (hat.name === "cone" ? 0.32 : 0.02);
          b.position.set(b.position.x + (head.x - b.position.x) * ease, b.position.y + (y - b.position.y) * ease, b.position.z + (head.z - 0.05 - b.position.z) * ease);
          spin.setFromEuler(0.1, 0.35, 0.13 + lean);
          b.quaternion.slerp(spin, ease * 0.3, b.quaternion);
          b.velocity.setZero();
          b.angularVelocity.setZero();
        }
        world.step(STEP);
      }
      let moved = Boolean(held || hat);
      for (const { body, mesh, mine } of toys) {
        if (mine) { moved = true; continue; }
        if (body.position.y < -12 || body.position.length() > 60) { body.position.set(0, 4, 1); body.velocity.setZero(); }
        if (mesh.position.distanceToSquared(body.position) > 1e-9 || Math.abs(mesh.quaternion.dot(body.quaternion)) < 0.999999) moved = true;
        mesh.position.copy(body.position);
        mesh.quaternion.copy(body.quaternion);
        mesh.updateMatrixWorld(true);
      }
      return moved;
    },
  };
}
