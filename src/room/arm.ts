/**
 * Percy's arm: six joints in the order the Canadarm has them, and inverse kinematics.
 *
 * The method is ported from Adelynn's own robot arm project, percy/controller.py (MIT). We choose
 * where the hand should be, but the joints want angles q. Near q, hand motion is linear in q:
 *
 *     dx = J(q) dq
 *
 * Inverting J blows up when the arm is nearly straight. Damped least squares trades a little
 * accuracy for bounded joint motion, and is repeated because the linear model only holds nearby:
 *
 *     dq = J^T (J J^T + lambda^2 I)^-1 e
 *
 * Two things differ from the original. The hand only has to point along `aim`, because a mug is
 * round, so turning about that axis is left out of the task and the last joint is set separately.
 * That leaves five joints for a five-dimensional task, so there is no spare motion for the
 * original's nullspace term to use.
 *
 * One unit is about 10 cm. x is right, y is up, z is towards the visitor.
 */
import { Quaternion, Vector3 } from "three";

const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);
const deg = (d: number) => (d * Math.PI) / 180;

export const BASE = new Vector3(0.6, 0, -2.5);
export const UPPER = 4;
export const FORE = 4;
/** From the last joint to the point between the fingertips. */
export const TOOL = 1;

/** Each joint turns about `axis` after moving by `offset` from the joint before it. */
export const JOINTS = [
  { name: "shoulder yaw", axis: Y, offset: new Vector3(0, 0.55, 0), low: deg(-170), high: deg(170) },
  { name: "shoulder pitch", axis: X, offset: new Vector3(0, 0.65, 0), low: deg(-80), high: deg(110) },
  { name: "elbow pitch", axis: X, offset: new Vector3(0, UPPER, 0), low: deg(8), high: deg(166) },
  { name: "wrist pitch", axis: X, offset: new Vector3(0, FORE, 0), low: deg(-100), high: deg(150) },
  { name: "wrist yaw", axis: Z, offset: new Vector3(0, 0.42, 0), low: deg(-110), high: deg(110) },
  { name: "wrist roll", axis: Y, offset: new Vector3(0, 0.4, 0), low: deg(-360), high: deg(360) },
];
const SOLVED = 5;

export const HOME: readonly number[] = [0, deg(-35), deg(100), deg(45), 0, 0];

export type Pose = {
  tip: Vector3;
  /** Unit vector the hand points along. */
  aim: Vector3;
};

export function forward(q: readonly number[]) {
  const at = BASE.clone();
  const turn = new Quaternion();
  const origins: Vector3[] = [];
  const axes: Vector3[] = [];
  JOINTS.forEach((joint, i) => {
    at.add(joint.offset.clone().applyQuaternion(turn));
    origins.push(at.clone());
    axes.push(joint.axis.clone().applyQuaternion(turn));
    turn.multiply(new Quaternion().setFromAxisAngle(joint.axis, q[i]));
  });
  const aim = Y.clone().applyQuaternion(turn);
  return { origins, axes, aim, turn, tip: at.addScaledVector(aim, TOOL) };
}

/** Rows: three for the tip, three for where the hand points. Columns: the solved joints. */
export function jacobian(q: readonly number[]) {
  const { origins, axes, aim, tip } = forward(q);
  const rows = Array.from({ length: 6 }, () => new Array<number>(SOLVED));
  for (let i = 0; i < SOLVED; i++) {
    const linear = axes[i].clone().cross(tip.clone().sub(origins[i]));
    const angular = axes[i].clone().addScaledVector(aim, -aim.dot(axes[i]));
    linear.toArray().forEach((v, r) => (rows[r][i] = v));
    angular.toArray().forEach((v, r) => (rows[r + 3][i] = v));
  }
  return rows;
}

/** What is left between the hand at q and the goal: a distance and a rotation vector. */
export function poseError(q: readonly number[], goal: Pose) {
  const { tip, aim } = forward(q);
  const away = goal.tip.clone().sub(tip);
  const axis = aim.clone().cross(goal.aim);
  const sin = axis.length();
  const angle = Math.atan2(sin, aim.dot(goal.aim));
  // Pointing exactly the wrong way: any sideways axis will do.
  if (sin < 1e-9) axis.copy(Math.abs(aim.x) < 0.9 ? X : Z).cross(aim);
  return { away, turn: axis.normalize().multiplyScalar(angle) };
}

const DAMPING = 0.05;
const POS_TOL = 0.0005;
const ROT_TOL = 0.001;

export function solve(goal: Pose, start: readonly number[], maxIterations: number): number[] {
  const q = [...start];
  for (let n = 0; n < maxIterations; n++) {
    const { away, turn } = poseError(q, goal);
    if (away.length() < POS_TOL && turn.length() < ROT_TOL) break;
    // The linear model only holds nearby, so take large errors in pieces.
    const e = [...away.clampLength(0, 0.8).toArray(), ...turn.clampLength(0, 0.5).toArray()];
    const J = jacobian(q);
    const A = J.map((a, r) => J.map((b, c) => dot(a, b) + (r === c ? DAMPING ** 2 : 0)));
    const y = solveLinear(A, e);
    for (let i = 0; i < SOLVED; i++) {
      const dq = J.reduce((sum, row, r) => sum + row[i] * y[r], 0);
      q[i] = Math.min(Math.max(q[i] + dq, JOINTS[i].low), JOINTS[i].high);
    }
  }
  return q;
}

/**
 * The last joint's angle that lines the fingers up with a direction. The hand looks the same after
 * half a turn, so this picks the one nearest to where the joint is now.
 */
export function rollFor(q: readonly number[], fingers: Vector3) {
  const { turn } = forward([...q.slice(0, SOLVED), 0]);
  const side = X.clone().applyQuaternion(turn);
  const front = Z.clone().applyQuaternion(turn);
  const angle = Math.atan2(-fingers.dot(front), fingers.dot(side));
  return angle + Math.round((q[SOLVED] - angle) / Math.PI) * Math.PI;
}

const dot = (a: number[], b: number[]) => a.reduce((sum, v, i) => sum + v * b[i], 0);

/** Gaussian elimination with pivoting. The damping keeps A well away from singular. */
function solveLinear(A: number[][], b: number[]) {
  const m = A.map((row, i) => [...row, b[i]]);
  const n = b.length;
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(m[r][c]) > Math.abs(m[p][c])) p = r;
    [m[c], m[p]] = [m[p], m[c]];
    for (let r = c + 1; r < n; r++) {
      const f = m[r][c] / m[c][c];
      for (let k = c; k <= n; k++) m[r][k] -= f * m[c][k];
    }
  }
  const x = new Array<number>(n);
  for (let r = n - 1; r >= 0; r--) {
    let sum = m[r][n];
    for (let k = r + 1; k < n; k++) sum -= m[r][k] * x[k];
    x[r] = sum / m[r][r];
  }
  return x;
}
