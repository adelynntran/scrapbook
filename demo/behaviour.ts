// What the lamp and Percy do, without any drawing. Time and chance come from outside, so that tests can set them.

export type Gaze = { yaw: number; pitch: number };
export type Moment = {
  /** Seconds since the last step. */
  dt: number;
  /** Where Percy would look if it kept up with the visitor. */
  target: Gaze;
  /** Out of the glass, straight at the visitor. */
  outOfTheGlass: Gaze;
  /** At its own reflection. */
  atTheGlass: Gaze;
  /** A card is open or Percy is holding something: nothing may distract. */
  busy: boolean;
};

const DOWN = 0.11, HOLD = 0.14, BACK = 0.09;
export const DIP = DOWN + HOLD + BACK;
const LOW = 0.033;
/** Never more than two dips in any second, and never closer together than this. */
export const APART = 0.6;
const LATE = 0.6;

const smooth = (x: number) => x * x * (3 - 2 * x);
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

export function createBehaviour({ random, steady, still }: { random: () => number; steady: boolean; still: boolean }) {
  let t = 0;
  let on = true;
  let power = 1; // eases when somebody uses the switch
  let nextDip = 4;
  let dips = 0;
  let again = false;
  let starts: number[] = [];
  let begun = -Infinity;
  let turned = false; // whether this dip has already changed the reflection
  let checkAt = Infinity; // when Percy turns to the window
  let checkUntil = -Infinity;
  let apart = 0; // 1 when the reflection looks at you, 0 when it is an honest mirror
  let gaze: Gaze | null = null;
  const speed: Gaze = { yaw: 0, pitch: 0 };
  let seen: { t: number; target: Gaze }[] = [];

  const mayDip = () => t - (starts.at(-1) ?? -Infinity) >= APART && starts.filter((s) => t - s < 1).length < 2;

  function step({ dt, target, outOfTheGlass, atTheGlass, busy }: Moment) {
    t += dt;

    // ---------- the lamp
    power = clamp(power + (on ? dt : -dt) / 0.25, 0, 1);
    if (steady || !on || busy) nextDip = Math.max(nextDip, t + 3);
    else if (t >= nextDip && mayDip()) {
      begun = t;
      turned = false;
      starts = [...starts.slice(-3), t];
      // sometimes it stutters twice
      again = !again && random() < 0.3;
      if (again) nextDip = t + APART + 0.05 + random() * 0.15;
      else {
        dips++;
        nextDip = t + (dips > 5 ? 25 + random() * 20 : 7 + random() * 7);
      }
    }
    const since = t - begun;
    let level = 1;
    if (since < DOWN) level = 1 - (1 - LOW) * smooth(since / DOWN);
    else if (since < DOWN + HOLD) level = LOW;
    else if (since < DIP) level = LOW + (1 - LOW) * smooth((since - DOWN - HOLD) / BACK);

    // ---------- in the dark moment the reflection turns to you. Percy has not moved, and notices later
    if (!turned && since >= DOWN && since < DIP) {
      turned = true;
      apart = 1;
      checkAt = t + 3 + random() * 3;
      checkUntil = -Infinity;
    }
    if (t >= checkAt && !busy) {
      checkAt = Infinity;
      checkUntil = t + 3.2;
    }
    const checking = t < checkUntil;
    // the reflection only becomes honest once Percy has nearly turned round, so it is caught just too late
    if (checking && checkUntil - t < 1.7) apart = Math.max(0, apart - dt / 0.5);

    // ---------- Percy's head follows late and slowly
    seen.push({ t, target });
    while (seen.length > 1 && seen[1].t <= t - LATE) seen.shift();
    const want = checking ? atTheGlass : seen[0].target;
    if (!gaze || still) gaze = { ...want };
    else {
      const stiff = checking ? 20 : 14, damp = 2 * Math.sqrt(stiff);
      // small even steps, so that a slow computer moves Percy in the same way
      for (let left = Math.min(dt, 0.25); left > 0; left -= 1 / 120) {
        const h = Math.min(left, 1 / 120);
        for (const k of ["yaw", "pitch"] as const) {
          speed[k] = clamp(speed[k] + (stiff * (want[k] - gaze[k]) - damp * speed[k]) * h, -2.6, 2.6);
          gaze[k] += speed[k] * h;
        }
      }
    }
    const mix = smooth(apart);
    const reflection: Gaze = {
      yaw: gaze.yaw + (outOfTheGlass.yaw - gaze.yaw) * mix,
      pitch: gaze.pitch + (outOfTheGlass.pitch - gaze.pitch) * mix,
    };
    return { level: level * smooth(power), dip: level, gaze: { ...gaze }, reflection, apart, checking };
  }

  return {
    step,
    get on() { return on; },
    toggle() { on = !on; return on; },
    setSteady(value: boolean) {
      steady = value;
      if (!value) nextDip = t + 2;
    },
  };
}

/** Direction from one point to another. Yaw grows as the head turns past the lamp, from you to the window. */
export function gazeFrom(from: number[], to: number[]): Gaze {
  const [x, y, z] = to.map((v, i) => v - from[i]);
  const yaw = Math.atan2(x, z);
  return { yaw: yaw < -Math.PI / 2 ? yaw + 2 * Math.PI : yaw, pitch: Math.atan2(y, Math.hypot(x, z)) };
}
export const pointFrom = (from: number[], { yaw, pitch }: Gaze) => [
  from[0] + Math.sin(yaw) * Math.cos(pitch),
  from[1] + Math.sin(pitch),
  from[2] + Math.cos(yaw) * Math.cos(pitch),
];
