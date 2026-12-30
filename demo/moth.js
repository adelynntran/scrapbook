// The moth from the scrapbook. It circles the lamp, rests on whatever is quiet, and leaves when you come close.
import { Vector3 } from "three";

export function createMoth({ mesh, wings }, random, still) {
  const at = mesh.position.clone(), way = new Vector3(), goal = new Vector3();
  // flat against the moon, on the shade, on the shelf
  const LAMP = { p: [-2.43, 4.08, -0.14], up: 0.8 }, MOON = { p: [6.2, 7.0, -7.1], up: 0 }, WALL = { p: [-8.2, 5.6, -8.3], up: 0 };
  let seat = still ? MOON : LAMP, sitting = true, since = 0, stay = 5, t = 0;
  at.set(...seat.p);
  const fly = () => { sitting = false; since = 0; stay = 2.2 + random() * 2.5; };
  return {
    get sitting() { return sitting; },
    scare: fly,
    /** head: where Percy's head is, if it is asleep and has nothing on it. near: how close the pointer is, in the same units. */
    step(dt, { lit, head, near }) {
      if (still) dt = 0;
      t += dt;
      since += dt;
      if (!still && sitting && (near < 1.2 || since > stay || (seat === LAMP && !lit) || (seat.head && !head))) fly();
      if (sitting) {
        if (seat.head && head) goal.set(head.x, head.y + 0.66, head.z + 0.1); else goal.set(...seat.p);
        at.lerp(goal, 1 - Math.exp(-dt * 10));
      } else {
        // around the lamp when it burns, otherwise towards the moon
        const c = lit ? [-2.1, 3.7, 0.9] : [5.2, 6.4, -5.2], a = t * 3.1;
        goal.set(c[0] + Math.sin(a) * 2.3 + Math.sin(t * 7.3) * 0.6, c[1] + Math.sin(t * 4.7) * 0.9 + Math.sin(t * 9.1) * 0.35, c[2] + Math.cos(a * 0.9) * 1.5);
        if (since > stay) {
          seat = !lit ? MOON : head && random() < 0.5 ? { head: true, p: [0, 0, 0], up: 1.3 } : random() < 0.7 ? LAMP : WALL;
          goal.set(...(seat.head ? [head.x, head.y + 0.66, head.z] : seat.p));
          if (at.distanceTo(goal) < 0.5) { sitting = true; since = 0; stay = 5 + random() * 8; }
        }
        way.subVectors(goal, at).multiplyScalar(3.4).clampLength(0, 9);
        at.addScaledVector(way, dt);
      }
      mesh.position.copy(at);
      const flap = sitting ? 0.16 + 0.1 * Math.sin(t * 1.3) : 0.75 + 0.75 * Math.sin(t * 46);
      wings[0].rotation.y = flap;
      wings[1].rotation.y = -flap;
      mesh.rotation.set(sitting ? -seat.up : -0.8 + Math.sin(t * 5) * 0.2, 0, sitting ? 0.35 : -way.x * 0.09);
      mesh.updateMatrixWorld(true);
    },
  };
}
