// Walking from the desk to the drawings and round the corner. No drawing here: only where your eyes are.
import { STOPS } from "./panorama.js";

const mix = (a, b, t) => a + (b - a) * t, ease = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const SECONDS = [2.1, 1.3];

/** place: 0 at the desk, 1 in front of the drawings, 2 round the corner, or anything in between. */
export function eyesAt(place) {
  if (place <= 1) { // you stand up first, then take three steps
    const t = place, [A, B] = STOPS, e = ease(t);
    return { at: [mix(A.at[0], B.at[0], e), mix(A.at[1], B.at[1], ease(t * 1.6)) + (t < 1 ? Math.sin(t * Math.PI * 3) ** 2 * 0.012 : 0), mix(A.at[2], B.at[2], e)], yaw: mix(A.yaw, B.yaw, ease(t * 1.25)), pitch: mix(A.pitch, B.pitch, ease(t * 1.3)) };
  }
  const e = ease(place - 1), [, A, B] = STOPS;
  return { at: A.at.map((v, i) => mix(v, B.at[i], e)), yaw: mix(A.yaw, B.yaw, e), pitch: mix(A.pitch, B.pitch, e) };
}

/** The second lamp: it comes on when you get close, with one stumble, and goes out behind you. */
export function createWalk(still) {
  let place = 0, goal = 0, light = 0, since = 0, on = false;
  return {
    get place() { return place; },
    get goal() { return goal; },
    get light() { return light; },
    get moving() { return place !== goal; },
    go(n) { goal = Math.min(STOPS.length - 1, Math.max(0, n)); if (still) place = goal; },
    step(dt) {
      const by = Math.sign(goal - place);
      if (by) {
        const part = by > 0 ? Math.floor(place) : Math.ceil(place) - 1, next = by > 0 ? part + 1 : part;
        place += (by * dt) / SECONDS[part];
        if ((next - place) * by <= 0) place = by > 0 ? Math.min(goal, Math.max(next, place)) : Math.max(goal, Math.min(next, place));
        if (Math.abs(goal - place) < 1e-6) place = goal;
      }
      const near = goal > 0 ? place > 0.5 : place > 0.45;
      if (near !== on) { on = near; since = 0; }
      since += dt;
      // one dip only, and a slow glow after it
      light = still ? +on : on ? (since < 0.09 ? 0.7 : since < 0.2 ? 0.12 : 1 - Math.exp(-(since - 0.2) * 14) * 0.6) : Math.max(0, light - dt * 5);
    },
  };
}
