/** What stands where on the desk, and where a mug can be put down. Units as in arm.ts. */
import { Vector3 } from "three";
import { BASE } from "./arm";

export const MUG = { radius: 0.45, height: 1, home: new Vector3(3.5, 0, 1.1), homeSpin: 0.55 };

/** The pages have the proportions of the HTML spread, so one can take over from the other. */
export const JOURNAL = { x: -0.75, z: 0.95, width: (3.6 * 600) / 760, depth: 3.6, height: 0.34 };

export const LAMP = { x: -5.1, z: -2.3, radius: 0.95 };

/** Percy reaches all of this. The mug cannot be dragged any further. */
export const AREA = { left: -4.2, right: 4.9, back: -1.9, front: 2.5 };

const ROUND = [
  { x: BASE.x, z: BASE.z, radius: 1.5 },
  { x: LAMP.x, z: LAMP.z, radius: LAMP.radius + MUG.radius + 0.05 },
];

const clamp = (v: number, low: number, high: number) => Math.min(Math.max(v, low), high);
const half = { x: JOURNAL.width / 2, z: JOURNAL.depth / 2 };

/** Height of whatever is under a point: the journal or the desk. */
export function surface(x: number, z: number) {
  return Math.abs(x - JOURNAL.x) <= half.x && Math.abs(z - JOURNAL.z) <= half.z ? JOURNAL.height : 0;
}

/**
 * The nearest spot where the mug can really stand. It stays off Percy and the lamp, and is either
 * on the journal or clear of it, never balanced on its edge.
 */
export function settle(x: number, z: number): Vector3 {
  const p = { x: clamp(x, AREA.left, AREA.right), z: clamp(z, AREA.back, AREA.front) };
  // Both stand behind the area, so moving away from them stays inside it.
  for (const o of ROUND) {
    const d = Math.hypot(p.x - o.x, p.z - o.z);
    if (d < o.radius) {
      p.x = o.x + ((p.x - o.x) / d) * o.radius;
      p.z = o.z + ((p.z - o.z) / d) * o.radius;
    }
  }
  if (surface(p.x, p.z) === 0) {
    const dx = p.x - clamp(p.x, JOURNAL.x - half.x, JOURNAL.x + half.x);
    const dz = p.z - clamp(p.z, JOURNAL.z - half.z, JOURNAL.z + half.z);
    const gap = Math.hypot(dx, dz);
    if (gap < MUG.radius) {
      const out = { x: p.x + (dx / gap) * (MUG.radius - gap), z: p.z + (dz / gap) * (MUG.radius - gap) };
      const fits =
        out.x === clamp(out.x, AREA.left, AREA.right) &&
        out.z === clamp(out.z, AREA.back, AREA.front) &&
        ROUND.every((o) => Math.hypot(out.x - o.x, out.z - o.z) >= o.radius);
      if (fits) Object.assign(p, out);
      else {
        p.x = clamp(p.x, JOURNAL.x - half.x + 0.05, JOURNAL.x + half.x - 0.05);
        p.z = clamp(p.z, JOURNAL.z - half.z + 0.05, JOURNAL.z + half.z - 0.05);
      }
    }
  }
  return new Vector3(p.x, surface(p.x, p.z), p.z);
}
