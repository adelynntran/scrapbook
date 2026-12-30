// What the lamp and Percy do, without any drawing. Time and chance come from outside, so that tests can set them.
//
// Lamp on:         Percy is asleep, or pretends to be.
// Lamp flickers:   the eye blinks open, looks at you, and shuts just too late.
// Lamp off:        Percy gets up and looks at you.

export type Gaze = { yaw: number; pitch: number };
export type Moment = {
  /** Seconds since the last step. */
  dt: number;
  /** The direction from Percy's eye to the visitor. */
  you: Gaze;
  /** Something is open or in the visitor's hand: the lamp behaves. */
  busy: boolean;
};

const DOWN = 0.11, HOLD = 0.14, BACK = 0.09;
export const DIP = DOWN + HOLD + BACK;
const LOW = 0.033;
/** Never more than two dips in any second, and never closer together than this. */
export const APART = 0.6;
/** How long the eye stays open after the light is back. */
const CAUGHT = 0.38;

const smooth = (x: number) => x * x * (3 - 2 * x);
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));

export function createBehaviour({ random, steady, still }: { random: () => number; steady: boolean; still: boolean }) {
  let t = 0;
  let on = true;
  let changed = -Infinity; // when the switch was last used
  let power = 1;
  let nextDip = 4;
  let dips = 0;
  let again = false;
  let starts: number[] = [];
  let begun = -Infinity;
  let darkSeen = false;
  let open = 0;
  let wake = 0;
  let speed = 0;
  let nextBlink = Infinity;
  let blinked = -Infinity;
  let pokes: number[] = [];
  let gaze: Gaze | null = null;

  const mayDip = () => t - (starts.at(-1) ?? -Infinity) >= APART && starts.filter((s) => t - s < 1).length < 2;
  function flick(value: boolean) {
    on = value;
    changed = t;
    nextBlink = t + 2.2 + random() * 2;
  }

  function step({ dt, you, busy }: Moment) {
    t += dt;

    // ---------- the lamp
    power = clamp(power + (on ? dt : -dt) / 0.12);
    if (steady || !on || busy) nextDip = Math.max(nextDip, t + 3);
    else if (t >= nextDip && mayDip()) {
      begun = t;
      darkSeen = false;
      starts = [...starts.slice(-3), t];
      again = !again && random() < 0.35; // sometimes it stutters twice
      if (again) nextDip = t + APART + 0.05 + random() * 0.15;
      else {
        dips++;
        nextDip = t + (dips > 5 ? 18 + random() * 18 : 6 + random() * 7);
      }
    }
    const since = t - begun;
    let dip = 1;
    if (since < DOWN) dip = 1 - (1 - LOW) * smooth(since / DOWN);
    else if (since < DOWN + HOLD) dip = LOW;
    else if (since < DIP) dip = LOW + (1 - LOW) * smooth((since - DOWN - HOLD) / BACK);
    // once in every dip: the moment in which something in the room may have moved
    const dark = !darkSeen && since >= DOWN && since < DIP;
    if (dark) darkSeen = true;

    // ---------- the eye
    const inFlicker = since >= DOWN * 0.4 && since < DIP + CAUGHT;
    const poked = t - (pokes.at(-1) ?? -Infinity);
    let want = 0;
    if (!on) {
      want = t - changed > 0.35 ? 1 : 0;
      if (t >= nextBlink) { blinked = t; nextBlink = t + 2.5 + random() * 3.5; }
      if (t - blinked < 0.13 && !still) want = 0;
    } else if (inFlicker) want = 0.92;
    else if (poked > 0.15 && poked < 1.3) want = 0.38; // one annoyed look
    open = still ? want : want > open ? Math.min(want, open + dt / 0.1) : Math.max(want, open - dt / 0.07);

    // ---------- up and down. It gets up slowly, and drops back to sleep like somebody who was not reading in bed
    const up = !on && t - changed > 0.7 ? 1 : 0;
    if (still) { wake = up; speed = 0; }
    else for (let left = Math.min(dt, 0.25); left > 1e-9; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120), stiff = up ? 9 : 34;
      speed += (stiff * (up - wake) - 2 * (up ? 0.95 : 0.72) * Math.sqrt(stiff) * speed) * h;
      wake += speed * h;
    }

    // ---------- where the head points: at you, or drooping while it sleeps
    const droop: Gaze = { yaw: you.yaw * 0.75, pitch: you.pitch - 0.34 };
    const lean = clamp(wake);
    const goal: Gaze = { yaw: droop.yaw + (you.yaw - droop.yaw) * lean, pitch: droop.pitch + (you.pitch - droop.pitch) * lean };
    const k = !gaze || still ? 1 : 1 - Math.exp(-dt * (on ? 5 : 7));
    gaze = { yaw: (gaze?.yaw ?? 0) + (goal.yaw - (gaze?.yaw ?? 0)) * k, pitch: (gaze?.pitch ?? 0) + (goal.pitch - (gaze?.pitch ?? 0)) * k };

    const asleep = on && !inFlicker && wake < 0.05;
    return { level: dip * smooth(power), dip, dark, open, wake, gaze: { ...gaze }, asleep, grumble: poked < 0.5 ? Math.sin(poked * 38) * (1 - poked / 0.5) : 0 };
  }

  return {
    step,
    get on() { return on; },
    toggle() { flick(!on); return on; },
    /** Somebody pokes Percy. The third time in ten seconds the lamp goes out by itself. */
    poke() {
      pokes = [...pokes.filter((p) => t - p < 10), t];
      if (on && !steady && !still && pokes.length >= 3) { pokes = []; flick(false); }
      return on;
    },
    setSteady(value: boolean) {
      steady = value;
      if (!value) nextDip = t + 0.4; // so that turning the switch to "flicker" does what it says
    },
  };
}

/** Direction from one point to another. */
export function gazeFrom(from: number[], to: number[]): Gaze {
  const [x, y, z] = to.map((v, i) => v - from[i]);
  return { yaw: Math.atan2(x, z), pitch: Math.atan2(y, Math.hypot(x, z)) };
}
export const pointFrom = (from: number[], { yaw, pitch }: Gaze) => [
  from[0] + Math.sin(yaw) * Math.cos(pitch),
  from[1] + Math.sin(pitch),
  from[2] + Math.cos(yaw) * Math.cos(pitch),
];
