import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { BASE, forward, HOME, jacobian, JOINTS, poseError, rollFor, solve } from "../../src/room/arm";
import { AREA, JOURNAL, LAMP, MUG, settle, surface } from "../../src/room/desk";

const DOWN = new Vector3(0, -1, 0);

/** Repeatable numbers in [0, 1). */
function sequence(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

/** Everywhere the mug can be left, from a fine grid that also covers places it is pushed out of. */
const spots: Vector3[] = [];
for (let x = AREA.left - 0.5; x <= AREA.right + 0.5; x += 0.1) {
  for (let z = AREA.back - 0.5; z <= AREA.front + 0.5; z += 0.1) spots.push(settle(x, z));
}

describe("the arm", () => {
  it("has a Jacobian that matches finite differences", () => {
    const random = sequence(1);
    const eps = 1e-6;
    let worst = 0;
    for (let n = 0; n < 300; n++) {
      const q = JOINTS.map((j) => j.low + random() * (j.high - j.low));
      const J = jacobian(q);
      const { aim } = forward(q);
      for (let i = 0; i < 5; i++) {
        const more = forward(q.map((v, k) => (k === i ? v + eps : v)));
        const less = forward(q.map((v, k) => (k === i ? v - eps : v)));
        const tip = more.tip.sub(less.tip).divideScalar(2 * eps);
        const turned = more.aim.sub(less.aim).divideScalar(2 * eps);
        worst = Math.max(worst, tip.distanceTo(new Vector3(J[0][i], J[1][i], J[2][i])));
        // Turning by w moves the pointing direction by w x aim.
        const expected = new Vector3(J[3][i], J[4][i], J[5][i]).cross(aim);
        worst = Math.max(worst, turned.distanceTo(expected));
      }
    }
    expect(worst).toBeLessThan(1e-6);
  });

  it("reaches every spot where the mug can be left, from above and pointing down", () => {
    let worst = 0;
    let q: number[] = [...HOME];
    for (const spot of spots) {
      for (const height of [0.68, 0.68 + 1.25]) {
        const goal = { tip: spot.clone().setY(spot.y + height), aim: DOWN };
        for (const start of [HOME, q]) {
          const found = solve(goal, start, 200);
          const { away, turn } = poseError(found, goal);
          worst = Math.max(worst, away.length(), turn.length());
          found.forEach((v, i) => {
            expect(v).toBeGreaterThanOrEqual(JOINTS[i].low);
            expect(v).toBeLessThanOrEqual(JOINTS[i].high);
          });
          q = found;
        }
      }
    }
    expect(spots.length).toBeGreaterThan(4000);
    expect(worst).toBeLessThan(0.002);
  });

  it("stays calm when asked for something out of reach", () => {
    const q = solve({ tip: new Vector3(40, 1, 40), aim: DOWN }, HOME, 100);
    expect(q.every(Number.isFinite)).toBe(true);
  });

  it("lines the fingers up without moving the hand", () => {
    const goal = { tip: new Vector3(3, 1, 1), aim: DOWN };
    const q = solve(goal, HOME, 200);
    const wanted = new Vector3(Math.sin(0.7), 0, Math.cos(0.7));
    q[5] = rollFor(q, wanted);
    const { turn, tip } = forward(q);
    expect(Math.abs(new Vector3(1, 0, 0).applyQuaternion(turn).dot(wanted))).toBeCloseTo(1, 4);
    expect(tip.distanceTo(goal.tip)).toBeLessThan(0.001);
  });
});

describe("where the mug can stand", () => {
  it("is never in Percy, in the lamp or over the journal's edge", () => {
    for (const { x, y, z } of spots) {
      expect(Math.hypot(x - BASE.x, z - BASE.z)).toBeGreaterThan(1.49);
      expect(Math.hypot(x - LAMP.x, z - LAMP.z)).toBeGreaterThan(LAMP.radius + MUG.radius);
      expect(y).toBe(surface(x, z));
      if (y > 0) continue;
      const dx = Math.max(Math.abs(x - JOURNAL.x) - JOURNAL.width / 2, 0);
      const dz = Math.max(Math.abs(z - JOURNAL.z) - JOURNAL.depth / 2, 0);
      expect(Math.hypot(dx, dz)).toBeGreaterThan(MUG.radius - 1e-9);
    }
  });

  it("does not drift when the mug is put down where it stands", () => {
    for (const spot of spots) expect(settle(spot.x, spot.z).distanceTo(spot)).toBeLessThan(1e-6);
  });
});
