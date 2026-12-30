// Percy puts things back where they belong. When the lamp is off it does so with its eye open, and looks to see whether you
// noticed. When the lamp is on it does the same in its sleep. No drawing here: only where the arm should be.
const deg = (x) => (x * 180) / Math.PI, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const BASE = [3.1, 1.3, -1.5], LINK = 4, HAND = 1.72, LONG = 7.75;

/** Joint angles that bring the fingertips to a point in the set's units. The hand hangs down, or leans out if that is too far. */
export function reach([x, y, z]) {
  const dx = x - BASE[0], dz = z - BASE[2], yaw = Math.atan2(dx, dz), r = Math.hypot(dx, dz);
  for (let hand = 180; ; hand -= 5) {
    const a = (hand * Math.PI) / 180, wr = r - Math.sin(a) * HAND, wh = y - BASE[1] - Math.cos(a) * HAND, d = Math.hypot(wr, wh);
    if (d > LONG && hand > 95) continue;
    const at = Math.atan2(wr, wh), half = Math.acos(clamp(d / (2 * LINK), 0, 0.9999));
    const j1 = deg(at - half), j2 = deg(2 * half);
    return { joints: [deg(yaw), j1, j2, hand - j1 - j2, 0], short: Math.max(0, d - LONG) };
  }
}
/** The same way round as before: from one side of the base to the other without going through it. */
const between = (a, b, t) => {
  const p = (v) => [Math.atan2(v[0] - BASE[0], v[2] - BASE[2]), Math.hypot(v[0] - BASE[0], v[2] - BASE[2]), v[1]], A = p(a), B = p(b);
  let turn = B[0] - A[0];
  if (turn > Math.PI) turn -= 2 * Math.PI; if (turn < -Math.PI) turn += 2 * Math.PI;
  const w = A[0] + turn * t, r = Math.max(1.9, A[1] + (B[1] - A[1]) * t);
  return [BASE[0] + Math.sin(w) * r, A[2] + (B[2] - A[2]) * t, BASE[2] + Math.cos(w) * r];
};
const far = ([x, , z]) => Math.hypot(x - BASE[0], z - BASE[2]) > 8.9;
const OUT = 1.6;
/** Where Percy holds the card out to you, and how long. Its eye is in the light of the window there. */
const OFFER = [0.1, 5.8, 5.2], WAIT = 12;
/** Which way a sheet has to turn to face you. */
const facing = ([x, , z]) => Math.atan2(-0.24 - x, 16 - z);

export function createTidy(toys) {
  let job = null, t = 0, wait = 0, much = 0, last = { joints: [0, 0, 0, 0, 0], roll: 0 }, grip = 0.48, look = null, proud = 0;
  const onFloor = (p) => p[1] < -1;
  /** Can Percy get at it? Things on the floor it feels for over the edge of the table. */
  const within = (toy) => { const p = toy.body.position.toArray(); return onFloor(p) || (p[1] < 3 && !far(p) && p[2] > -5); };

  function start(toy) {
    const p = toy.body.position.toArray(), floor = onFloor(p), home = toy.home.p.toArray();
    const sheet = toy.sheet && !floor, edge = toys.edge(toy);
    const pick = sheet ? [edge[0], Math.max(0.12, edge[1]), edge[2]] : floor ? [clamp(p[0], 0.2, 6.6), -2.9, 4.6] : [p[0], Math.max(0.3, p[1] + toy.hang), p[2]];
    const over = [pick[0], floor ? 1.7 : pick[1] + OUT, pick[2]], hang = toy.hang, put = toy.sheet ? toys.edge(toy, true) : [home[0], home[1] + hang, home[2]], above = [put[0], put[1] + OUT, put[2]];
    const toss = (far(home) && !toy.sheet) || home[1] > 3;
    const steps = [
      { name: "see", for: 0.5, at: over },
      { name: "out", for: 1.05, at: over, much: 1 },
      { name: "down", for: floor ? 0.7 : 0.42, from: over, at: pick },
      { name: "close", for: 0.2, at: pick, grip: toy.thin },
      { name: "up", for: floor ? 0.75 : 0.5, from: pick, at: over, grip: toy.thin },
    ];
    if (toss) steps.push(
      { name: "wind", for: 1.0, from: over, at: [5.6, 4.6, 0.8], grip: toy.thin, turn: true },
      { name: "swing", for: 0.24, from: [5.6, 4.6, 0.8], at: [-0.2, 7.6, -0.9], grip: toy.thin },
      { name: "throw", for: 0.01, at: [-0.2, 7.6, -0.9] },
      { name: "watch", for: 0.9, at: [-0.2, 7.6, -0.9] },
    );
    else steps.push(
      { name: "carry", for: 0.5 + Math.hypot(over[0] - above[0], over[2] - above[2]) * 0.1, from: over, at: above, grip: toy.thin, turn: true },
      { name: "lower", for: 0.55, from: above, at: put, grip: toy.thin },
      { name: "open", for: 0.18, at: put },
      { name: "off", for: 0.35, from: put, at: above },
    );
    steps.push({ name: "home", for: 0.95, at: steps.at(-1).at, much: 0 });
    job = { toy, steps, n: 0, floor, hang, toss, from: toy.body.quaternion.clone(), has: false };
    t = 0;
  }
  function stop() { if (!job) return; if (job.has) toys.letGo(job.toy); job = null; wait = 1.2; }

  return {
    get job() { return job && { name: job.toy.name, step: job.steps[job.n].name, has: job.has }; },
    get busy() { return Boolean(job) || much > 0; },
    within,
    /** Percy holds out a card to whoever comes in. It has it in its fingers already. */
    greet(toy) {
      toys.carry(toy);
      const put = toys.edge(toy, true), above = [put[0], put[1] + OUT, put[2]];
      job = { toy, n: 0, hang: 0, from: toy.body.quaternion.clone(), has: true, greeting: true, steps: [
        { name: "offer", for: 1.5, at: OFFER, much: 1, grip: toy.thin },
        { name: "wait", for: WAIT, at: OFFER, grip: toy.thin },
        { name: "carry", for: 1.3, from: OFFER, at: above, grip: toy.thin },
        { name: "lower", for: 0.8, from: above, at: put, grip: toy.thin },
        { name: "open", for: 0.18, at: put },
        { name: "off", for: 0.35, from: put, at: above },
        { name: "home", for: 0.95, at: above, much: 0 },
      ] };
      t = 0;
    },
    get greeting() { return Boolean(job?.greeting && job.has); },
    /** You are doing something else: Percy stops waiting. */
    hurry() { if (job?.greeting && job.steps[job.n].name === "wait") t = WAIT; },
    /** No card today: it lies where it belongs. */
    skip() { if (job?.greeting) { toys.settle(job.toy); job = null; much = 0; } },
    /** Somebody took it out of the hand. */
    robbed(toy) { if (job?.toy === toy) { job = null; wait = 2; proud = 1; } },
    stop,
    /** still: nothing new may begin. frozen: the lamp flickered and it plays dead for a moment. */
    step(dt, { awake, asleep, still: hush, frozen, tip }) {
      proud = Math.max(0, proud - dt);
      if (frozen) return { joints: last.joints, roll: last.roll, much, grip, look };
      if (!job) {
        much = Math.max(0, much - dt * 1.4);
        grip += (0.48 - grip) * (1 - Math.exp(-dt * 10));
        wait = Math.max(0, wait - dt);
        look = proud ? null : look && much > 0.2 ? look : null;
        if (!hush && !wait && much === 0 && (awake || asleep)) {
          // the thing that has been lying about longest, but not before the visitor is done with it
          const next = toys.toys.filter((toy) => toys.lost(toy) && toy.idle > (awake ? 1.3 : 3.2) && within(toy)).sort((a, b) => b.idle - a.idle)[0];
          if (next) start(next);
        }
        return { joints: last.joints, roll: last.roll, much: ease(much), grip, look };
      }
      if (!job.has && job.toy.idle === 0 && job.n < 4 && !onFloor(job.toy.body.position.toArray())) { job = null; wait = 0.5; return { joints: last.joints, roll: last.roll, much: ease(much), grip, look }; } // it moved: look again
      const { toy } = job, step = job.steps[job.n], slow = asleep ? 0.8 : 1;
      t += dt * slow;
      const k = clamp(t / step.for), at = step.from ? between(step.from, step.at, ease(k)) : step.at;
      if (step.much === 1) much = k; else if (step.much === 0) much = 1 - k; else if (step.name !== "see") much = 1;
      const want = step.grip ?? 0.48;
      grip += (want - grip) * (1 - Math.exp(-dt * 22));
      const { joints } = reach(at);
      // turn the hand so that the fingers close on the thin side
      let roll = 0;
      if (toy.sheet) { roll = joints[0] - (Math.atan2(-Math.cos(facing(at)), Math.sin(facing(at))) * 180) / Math.PI; roll = ((((roll + 90) % 180) + 180) % 180) - 90; }
      else if (toy.flat) { const q = job.has && step.turn ? toy.home.yaw : toy.yaw(); roll = joints[0] - q; roll = ((((roll + 90) % 180) + 180) % 180) - 90; }
      last = { joints, roll: last.roll + (roll - last.roll) * (1 - Math.exp(-dt * 9)) };
      if (step.name === "close" && k >= 1 && !job.has) { job.has = true; toys.carry(toy); }
      if (job.has && toy.sheet) {
        // on its way up its lower edge drags over the table, on its way down it lands on it
        const off = Math.min(1, Math.max(0, at[1] - 0.1) / (OUT - 0.1)), flat = step.name === "up" || step.name === "lower" || step.name === "open" || step.name === "close" ? 1 - ease(off) : 0;
        toys.hang(toy, step.name === "offer" ? tip : at, facing(at), step.name === "up" || step.name === "close" ? job.from : toy.home.q, flat);
      } else if (job.has && !toys.flying(toy)) {
        const done = job.steps.slice(0, job.n).some((s) => s.turn) ? 1 : step.turn ? ease(k) : 0;
        toys.moveTo(toy, [at[0], at[1] - job.hang, at[2]], job.from, done);
      }
      if (step.name === "throw") { toys.fly(toy, 0.85); job.has = false; }
      if (step.name === "open" && job.has) { toys.settle(toy); job.has = false; }
      look = step.name === "home" || step.name === "offer" || step.name === "wait" ? null : step.name === "watch" || !job.has ? toy.body.position.toArray() : at;
      if (k >= 1) { t = 0; if (++job.n >= job.steps.length) { job = null; wait = awake ? 0.7 : 1.6; much = 0; } }
      return { joints: last.joints, roll: last.roll, much: ease(much), grip, look };
    },
  };
}
