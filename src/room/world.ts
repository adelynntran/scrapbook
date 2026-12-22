/**
 * Everything that happens on the desk, without drawing any of it. `step` moves the world on by dt
 * seconds. Time, randomness and the flashlight are all passed in, so a test decides them.
 */
import { Vector3 } from "three";
import { BASE, forward, HOME, JOINTS, poseError, rollFor, solve, type Pose } from "./arm";
import { MUG, settle, surface } from "./desk";

export type Beam = { origin: Vector3; direction: Vector3; angle: number };
export type Surroundings = { dark: boolean; beam: Beam; reducedMotion: boolean; random(): number };

export type Doing =
  | "idle" | "looking" | "reaching" | "gripping" | "lifting" | "carrying" | "placing" | "letting go"
  | "judging" | "adjusting" | "going home" | "waving" | "resisting";

type Step = {
  doing: Doing;
  /** Where the hand should be. Asked again every step, `t` seconds in. */
  goal(w: World, t: number): Pose;
  /** Seconds. Moves take longer when they are far. */
  time?: number;
  grip: 0 | 1;
  end?(w: World): void;
  spin?: number;
};

export type World = {
  mug: { at: Vector3; spin: number; heldBy: "nobody" | "visitor" | "percy" };
  visitor: { holding: boolean; at: Vector3; from: Vector3 };
  percy: {
    q: number[];
    /** 0 is open, 1 is closed on the mug. */
    grip: number;
    pose: Pose;
    /** The point its eye looks at. */
    gaze: Vector3;
    doing: Doing;
    lit: boolean;
    plan: Step[];
    t: number;
    time: number;
    start: Pose;
    startSpin: number;
    /** Seconds since the mug was left somewhere wrong. */
    waited: number;
    untilWave: number;
  };
};

export const WAIT = 2.6;
export const RESIST = 0.5;
export const WAVE_EVERY = { least: 25, most: 80 };

const GRIP_HEIGHT = 0.68;
const HOVER = 1.25;
/** How high the visitor lifts the mug. */
export const HOLD = 0.5;
const SPEED = 4.6;
const JOINT_SPEED = 3.4;
const DOWN = new Vector3(0, -1, 0);
/** Straight at the visitor, roughly where the camera is. */
const VISITOR = new Vector3(0.3, 5.5, 11);

export const REST: Pose = pose(1.5, 2.9, 0.5, new Vector3(0.12, -0.62, 1));
const STARE: Pose = pose(1.1, 4.3, 0.6, VISITOR.clone().sub(new Vector3(1.1, 4.3, 0.6)));

export function createWorld(random: () => number): World {
  const q = solve(REST, HOME, 200);
  return {
    mug: { at: MUG.home.clone(), spin: MUG.homeSpin, heldBy: "nobody" },
    visitor: { holding: false, at: MUG.home.clone(), from: MUG.home.clone() },
    percy: {
      q, grip: 0, pose: copy(REST), gaze: VISITOR.clone(), doing: "idle", lit: false, plan: [], t: 0, time: 0,
      start: copy(REST), startSpin: 0, waited: 0, untilWave: nextWave(random),
    },
  };
}

// ---------- the visitor's side ----------

export function grabMug(w: World) {
  if (w.visitor.holding) return;
  w.visitor.holding = true;
  w.visitor.at.copy(w.mug.at);
  w.visitor.from.copy(w.mug.at);
  if (w.mug.heldBy === "percy") begin(w, resist());
  else {
    w.mug.heldBy = "visitor";
    if (w.percy.plan.length) begin(w, [goHome()]);
  }
}

export function moveMug(w: World, x: number, z: number) {
  const { x: sx, z: sz } = settle(x, z);
  w.visitor.at.set(sx, surface(sx, sz) + HOLD, sz);
}

export function dropMug(w: World) {
  if (!w.visitor.holding) return;
  w.visitor.holding = false;
  if (w.mug.heldBy === "visitor") {
    w.mug.heldBy = "nobody";
    const spot = settle(w.mug.at.x, w.mug.at.z);
    w.mug.at.x = spot.x;
    w.mug.at.z = spot.z;
    w.percy.waited = 0;
  } else if (w.mug.heldBy === "percy") {
    // The visitor gave up first, so Percy carries on.
    begin(w, tidy().slice(3));
  }
}

export function isTidy(w: World) {
  const { at, heldBy } = w.mug;
  return heldBy === "nobody" && Math.hypot(at.x - MUG.home.x, at.z - MUG.home.z) < 0.12;
}

// ---------- time ----------

export function step(w: World, dt: number, around: Surroundings) {
  const { mug, visitor, percy } = w;

  if (mug.heldBy === "visitor") mug.at.lerp(visitor.at, 1 - Math.exp(-22 * dt));
  if (mug.heldBy === "nobody") mug.at.y = Math.max(surface(mug.at.x, mug.at.z), mug.at.y - 5 * dt);

  // In the dark Percy only moves while no part of it is in the light. A tug of war over the mug
  // goes on regardless, or the visitor could never win one by flashlight.
  percy.lit = around.dark && inBeam(w, around.beam);
  if (percy.lit && percy.doing !== "resisting") return;

  if (!percy.plan.length) idle(w, dt, around);
  if (percy.plan.length) follow(w, dt, around);
  moveArm(w, dt);
  // It minds the mug while that is out of place, and otherwise watches the visitor. While it
  // carries the mug, and once it has judged its own work, it looks up at the visitor.
  const { doing } = percy;
  const glance = doing === "idle" || doing === "waving" || doing === "carrying" || doing === "going home" || (doing === "judging" && percy.t > 0.75);
  percy.gaze.lerp(glance && !visitor.holding ? VISITOR : mug.at, 1 - Math.exp(-7 * dt));

  if (mug.heldBy === "percy") {
    const { tip } = forward(percy.q);
    mug.at.set(tip.x, tip.y - GRIP_HEIGHT, tip.z);
  }
}

/** Whether any part of Percy, or the mug in its hand, is in the flashlight's cone. */
export function inBeam(w: World, beam: Beam) {
  const { origins, tip } = forward(w.percy.q);
  const [turret, shoulder, elbow, wrist, , hand] = origins;
  const points = [BASE, turret, shoulder, elbow, wrist, hand, tip];
  for (const f of [0.25, 0.5, 0.75]) {
    points.push(shoulder.clone().lerp(elbow, f), elbow.clone().lerp(wrist, f));
  }
  // A little wider than the light, because the arm is thicker than a line.
  const cos = Math.cos(beam.angle + 0.02);
  return points.some((p) => p.clone().sub(beam.origin).normalize().dot(beam.direction) > cos);
}

function idle(w: World, dt: number, around: Surroundings) {
  const { percy, mug, visitor } = w;
  percy.doing = "idle";
  if (!isTidy(w) && mug.heldBy === "nobody") {
    percy.waited += dt;
    if (percy.waited >= WAIT) return begin(w, tidy());
  } else if (isTidy(w) && !around.reducedMotion) {
    percy.untilWave -= dt;
    if (percy.untilWave <= 0) {
      percy.untilWave = nextWave(around.random);
      return begin(w, wave());
    }
  }
  // It watches a mug that is being carried off, and in the dark it watches you.
  const goal = copy(around.dark ? STARE : REST);
  if (visitor.holding) {
    goal.tip.lerp(visitor.at.clone().setY(3.2), 0.16);
    goal.aim.copy(visitor.at).sub(goal.tip).normalize();
  }
  const ease = 1 - Math.exp(-2.4 * dt);
  percy.pose.tip.lerp(goal.tip, ease);
  percy.pose.aim.lerp(goal.aim, ease).normalize();
  percy.grip = towards(percy.grip, 0.35, 1.5 * dt);
}

function follow(w: World, dt: number, around: Surroundings) {
  const { percy, mug } = w;
  const now = percy.plan[0];
  percy.t += dt;
  const goal = now.goal(w, percy.t);
  const s = smooth(Math.min(percy.t / percy.time, 1));
  percy.pose = between(percy.start, goal, s);
  if (now.doing === "resisting" && !around.reducedMotion) percy.pose.tip.x += Math.sin(percy.t * 46) * 0.035;
  percy.grip = towards(percy.grip, now.grip, 5 * dt);
  if (now.spin !== undefined && mug.heldBy === "percy") mug.spin = percy.startSpin + shortest(percy.startSpin, now.spin) * s;

  const arrived = poseError(percy.q, percy.pose).away.length() < 0.03 && percy.grip === now.grip;
  // A tug of war ends on time, wherever the arm has got to.
  const over = arrived || now.doing === "resisting" || percy.t > percy.time + 2;
  if (percy.t >= percy.time && over) {
    now.end?.(w);
    // `end` may have started another plan.
    if (percy.plan[0] === now) begin(w, percy.plan.slice(1));
  }
}

function begin(w: World, plan: Step[]) {
  const { percy } = w;
  percy.plan = plan;
  percy.t = 0;
  percy.start = copy(percy.pose);
  percy.startSpin = w.mug.spin;
  if (!plan.length) {
    percy.waited = 0;
    return;
  }
  const { doing, time, goal } = plan[0];
  percy.doing = doing;
  percy.time = time ?? Math.max(0.45, (goal(w, 0).tip.distanceTo(percy.pose.tip) / SPEED) * 1.6);
}

function moveArm(w: World, dt: number) {
  const { percy, mug } = w;
  const wanted = solve(percy.pose, percy.q, 20);
  const pointsDown = percy.pose.aim.y < -0.9;
  // Fingers go either side of the handle, never through it.
  // With the hand up in the air, half a turn brings the eye round to the visitor's side.
  if (pointsDown) wanted[5] = rollFor(wanted, new Vector3(Math.sin(mug.spin), 0, Math.cos(mug.spin)));
  else wanted[5] = percy.pose.aim.y > 0.5 ? Math.PI : 0;
  const limit = JOINT_SPEED * dt;
  percy.q = percy.q.map((q, i) => clamp(q + clamp(wanted[i] - q, -limit, limit), JOINTS[i].low, JOINTS[i].high));
}

// ---------- plans ----------

const above = (at: Vector3, height: number): Pose => ({ tip: at.clone().setY(at.y + GRIP_HEIGHT + height), aim: DOWN.clone() });
const overMug = (w: World) => above(w.mug.at, HOVER);
const onMug = (w: World) => above(w.mug.at, 0);
const overHome = () => above(MUG.home, HOVER);
const onHome = () => above(MUG.home, 0);
const take = (w: World) => void (w.mug.heldBy = "percy");
const leave = (w: World) => {
  w.mug.heldBy = "nobody";
  w.mug.at.copy(MUG.home);
};
/** Percy sets the mug down a touch crooked, so that it has something to correct. */
const CROOKED = MUG.homeSpin - 0.3;

function tidy(): Step[] {
  return [
    { doing: "looking", goal: lookAtMug, time: 1.1, grip: 0 },
    { doing: "reaching", goal: overMug, grip: 0 },
    { doing: "gripping", goal: onMug, time: 0.8, grip: 1, end: take },
    { doing: "lifting", goal: (w) => above(settle(w.percy.start.tip.x, w.percy.start.tip.z), HOVER), time: 0.7, grip: 1 },
    { doing: "carrying", goal: overHome, grip: 1, spin: CROOKED },
    { doing: "placing", goal: onHome, time: 0.8, grip: 1 },
    { doing: "letting go", goal: onHome, time: 0.3, grip: 0, end: leave },
    { doing: "judging", goal: () => above(MUG.home, 0.9), time: 1.5, grip: 0 },
    { doing: "adjusting", goal: onHome, time: 0.6, grip: 1, end: take },
    { doing: "adjusting", goal: onHome, time: 0.6, grip: 1, spin: MUG.homeSpin },
    { doing: "letting go", goal: onHome, time: 0.3, grip: 0, end: leave },
    { doing: "letting go", goal: () => above(MUG.home, 0.9), time: 0.5, grip: 0 },
    goHome(),
  ];
}

function lookAtMug(w: World): Pose {
  const tip = REST.tip.clone().lerp(w.mug.at.clone().setY(3), 0.3);
  return { tip, aim: w.mug.at.clone().sub(tip).normalize() };
}

function goHome(): Step {
  return { doing: "going home", goal: () => REST, grip: 0 };
}

function wave(): Step[] {
  const at = (t: number) => {
    const swing = Math.sin(t * 7.5) * 0.55 * Math.min(t * 3, 1);
    return pose(2.7 + swing * 0.5, 5.1, 0.4, new Vector3(swing, 1, 0.35));
  };
  return [
    { doing: "waving", goal: () => at(0), time: 1, grip: 0 },
    { doing: "waving", goal: (_, t) => at(t), time: 2.5, grip: 0 },
    goHome(),
  ];
}

function resist(): Step[] {
  let held: Vector3 | null = null;
  return [
    {
      doing: "resisting",
      goal(w) {
        held ??= w.percy.pose.tip.clone();
        const pull = w.visitor.at.clone().sub(w.mug.at).clampLength(0, 0.3);
        return { tip: held.clone().add(pull), aim: DOWN.clone() };
      },
      time: RESIST,
      grip: 1,
      end: (w) => void (w.mug.heldBy = "visitor"),
    },
    { doing: "letting go", goal: (w) => ({ tip: w.percy.start.tip.clone().setY(3), aim: DOWN.clone() }), time: 0.6, grip: 0 },
    goHome(),
  ];
}

// ---------- small helpers ----------

function pose(x: number, y: number, z: number, aim: Vector3): Pose {
  return { tip: new Vector3(x, y, z), aim: aim.clone().normalize() };
}

function copy(p: Pose): Pose {
  return { tip: p.tip.clone(), aim: p.aim.clone() };
}

/** Swings around the base rather than cutting through it. */
function between(a: Pose, b: Pose, s: number): Pose {
  const from = polar(a.tip);
  const to = polar(b.tip);
  const angle = from.angle + shortest(from.angle, to.angle) * s;
  const radius = from.radius + (to.radius - from.radius) * s;
  const tip = new Vector3(
    BASE.x + Math.sin(angle) * radius,
    a.tip.y + (b.tip.y - a.tip.y) * s,
    BASE.z + Math.cos(angle) * radius,
  );
  return { tip, aim: a.aim.clone().lerp(b.aim, s).normalize() };
}

function polar(p: Vector3) {
  return { angle: Math.atan2(p.x - BASE.x, p.z - BASE.z), radius: Math.hypot(p.x - BASE.x, p.z - BASE.z) };
}

const nextWave = (random: () => number) => WAVE_EVERY.least + random() * (WAVE_EVERY.most - WAVE_EVERY.least);
const shortest = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
const smooth = (u: number) => u * u * u * (10 - 15 * u + 6 * u * u);
const clamp = (v: number, low: number, high: number) => Math.min(Math.max(v, low), high);
const towards = (v: number, to: number, by: number) => (Math.abs(to - v) <= by ? to : v + Math.sign(to - v) * by);
