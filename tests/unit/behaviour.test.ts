import { describe, expect, it } from "vitest";
import { APART, createBehaviour, gazeFrom, pointFrom } from "../../demo/behaviour";

/** The same row of "random" numbers for the same seed. */
const chance = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const you = { yaw: 0.4, pitch: 0.1 }, window_ = { yaw: Math.PI, pitch: 0 }, out = { yaw: 2.8, pitch: 0.05 };

function run(seconds: number, o: { seed?: number; steady?: boolean; still?: boolean; dt?: number; busy?: boolean } = {}) {
  const { seed = 7, steady = false, still = false, dt = 1 / 60, busy = false } = o;
  const life = createBehaviour({ random: chance(seed), steady, still });
  const frames = [];
  for (let t = dt; t < seconds; t += dt) frames.push({ t, ...life.step({ dt, target: you, outOfTheGlass: out, atTheGlass: window_, busy }) });
  return { life, frames };
}
const dipsIn = (frames: { t: number; dip: number }[]) => frames.filter((f, i) => f.dip < 1 && (frames[i - 1]?.dip ?? 1) === 1).map((f) => f.t);

describe("the lamp", () => {
  it("never dips more than twice in any second, whatever chance does", () => {
    for (let seed = 1; seed <= 60; seed++) {
      const starts = dipsIn(run(300, { seed }).frames);
      expect(starts.length).toBeGreaterThan(4);
      starts.forEach((s, i) => {
        if (i > 0) expect(s - starts[i - 1]).toBeGreaterThanOrEqual(APART - 1e-6);
        if (i > 1) expect(s - starts[i - 2]).toBeGreaterThan(1);
      });
    }
  });
  it("first dips after about four seconds", () => {
    expect(dipsIn(run(10).frames)[0]).toBeCloseTo(4, 1);
  });
  it("stays steady when asked to, and while a card is open", () => {
    for (const o of [{ steady: true }, { busy: true }]) expect(run(200, o).frames.slice(20).every((f) => f.level === 1)).toBe(true);
  });
  it("stays off when switched off", () => {
    const { life } = run(1);
    life.toggle();
    const levels = Array.from({ length: 1200 }, () => life.step({ dt: 1 / 60, target: you, outOfTheGlass: out, atTheGlass: window_, busy: false }).level);
    expect(levels.slice(30).every((l) => l === 0)).toBe(true);
  });
});

describe("Percy and the reflection", () => {
  const { frames } = run(16, { seed: 3 });
  const dark = frames.findIndex((f) => f.apart === 1);
  it("lets only the reflection turn, and only while it is dark", () => {
    expect(frames[dark].dip).toBeLessThan(0.05);
    expect(frames[dark - 1].reflection.yaw).toBeCloseTo(you.yaw, 2);
    expect(frames[dark].reflection.yaw).toBeCloseTo(out.yaw, 2);
    expect(frames[dark].gaze.yaw).toBeCloseTo(you.yaw, 2);
  });
  it("has Percy check the window three to six seconds later", () => {
    const check = frames.findIndex((f) => f.checking);
    expect(frames[check].t - frames[dark].t).toBeGreaterThan(2.9);
    expect(frames[check].t - frames[dark].t).toBeLessThan(6.1);
    expect(Math.max(...frames.map((f) => f.gaze.yaw))).toBeGreaterThan(2.9);
  });
  it("moves Percy the same way on a slow computer", () => {
    const slow = run(3, { dt: 1 / 12 }).frames.at(-1)!, fast = run(3, { dt: 1 / 120 }).frames.at(-1)!;
    expect(slow.gaze.yaw).toBeCloseTo(fast.gaze.yaw, 2);
  });
  it("does nothing by itself when the visitor wants less motion", () => {
    const { frames: calm } = run(120, { steady: true, still: true });
    expect(new Set(calm.slice(20).map((f) => JSON.stringify({ ...f, t: 0 }))).size).toBe(1);
  });
});

it("turns directions into points and back", () => {
  const eye = [-0.2, 1.1, -0.1];
  const g = gazeFrom(eye, [0.12, 1.2, 0.92]), p = pointFrom(eye, g), back = gazeFrom(eye, p);
  expect(back.yaw).toBeCloseTo(g.yaw);
  expect(back.pitch).toBeCloseTo(g.pitch);
});
