import { describe, expect, it } from "vitest";
import { APART, createBehaviour, DIP, gazeFrom, pointFrom } from "../../demo/behaviour";

/** The same row of "random" numbers for the same seed. */
const chance = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const you = { yaw: 0.4, pitch: 0.1 };

function start({ seed = 7, steady = false, still = false, busy = false } = {}) {
  const life = createBehaviour({ random: chance(seed), steady, still });
  let t = 0;
  const run = (seconds: number, dt = 1 / 60) => {
    const frames = [];
    for (const end = t + seconds - 1e-9; t < end; ) { t += dt; frames.push({ t, ...life.step({ dt, you, busy }) }); }
    return frames;
  };
  return { life, run };
}
const dipsIn = (frames: { t: number; dip: number }[]) => frames.filter((f, i) => f.dip < 1 && (frames[i - 1]?.dip ?? 1) === 1).map((f) => f.t);

describe("the lamp", () => {
  it("never dips more than twice in any second, whatever chance does", () => {
    for (let seed = 1; seed <= 60; seed++) {
      const starts = dipsIn(start({ seed }).run(300));
      expect(starts.length).toBeGreaterThan(4);
      starts.forEach((s, i) => {
        if (i > 0) expect(s - starts[i - 1]).toBeGreaterThanOrEqual(APART - 1e-6);
        if (i > 1) expect(s - starts[i - 2]).toBeGreaterThan(1);
      });
    }
  });
  it("first dips after about four seconds", () => {
    expect(dipsIn(start().run(10))[0]).toBeCloseTo(4, 1);
  });
  it("stays steady when asked to, and while something is open or in the hand", () => {
    for (const o of [{ steady: true }, { busy: true }]) expect(start(o).run(200).every((f) => f.level === 1)).toBe(true);
  });
  it("stays off when switched off", () => {
    const { life, run } = start();
    run(1);
    life.toggle();
    expect(run(20).slice(30).every((f) => f.level === 0)).toBe(true);
  });
  it("has one dark moment in every dip, also on a slow computer", () => {
    for (const dt of [1 / 60, 1 / 12]) {
      const frames = start().run(60, dt);
      expect(frames.filter((f) => f.dark).length).toBe(dipsIn(frames).length);
    }
  });
});

describe("Percy", () => {
  it("sleeps while the lamp is on", () => {
    const frames = start().run(3.9);
    expect(frames.every((f) => f.open === 0 && f.wake === 0 && f.asleep)).toBe(true);
    expect(frames.at(-1)!.gaze.pitch).toBeLessThan(you.pitch - 0.2);
  });
  it("blinks when the lamp flickers, and is asleep again right after", () => {
    const frames = start({ seed: 3 }).run(16), first = dipsIn(frames)[0];
    const eye = frames.filter((f) => f.t >= first && f.t < first + DIP + 0.3);
    expect(Math.max(...eye.map((f) => f.open))).toBeGreaterThan(0.9);
    // still open when the light is back: that is how you catch it
    expect(frames.find((f) => f.t > first + DIP + 0.1)!.open).toBeGreaterThan(0.8);
    for (const f of frames) if (f.open > 0) expect(dipsIn(frames).some((d) => f.t >= d && f.t < d + DIP + 0.6)).toBe(true);
    expect(frames.every((f) => f.wake === 0)).toBe(true);
  });
  it("gets up and looks at you when the lamp is off", () => {
    const { life, run } = start();
    run(1);
    life.toggle();
    const last = run(4).at(-1)!;
    expect(last.wake).toBeGreaterThan(0.97);
    expect(last.gaze.yaw).toBeCloseTo(you.yaw, 1);
    expect(last.gaze.pitch).toBeCloseTo(you.pitch, 1);
    const later = run(30);
    expect(later.filter((f) => f.open === 1).length).toBeGreaterThan(later.length * 0.85);
    expect(later.some((f) => f.open < 0.2)).toBe(true); // it blinks like anybody
  });
  it("pretends to have slept when the lamp comes back", () => {
    const { life, run } = start({ steady: true });
    life.toggle();
    run(4);
    life.toggle();
    const frames = run(3);
    expect(frames.find((f) => f.t > 4.2)!.open).toBe(0);
    expect(frames.at(-1)!.asleep).toBe(true);
  });
  it("opens the eye a little when poked, and turns the lamp off at the third poke", () => {
    const { life, run } = start();
    life.poke();
    expect(Math.max(...run(1).map((f) => f.open))).toBeCloseTo(0.38);
    expect(run(1).at(-1)!.open).toBe(0);
    expect(life.poke()).toBe(true);
    run(0.5);
    expect(life.poke()).toBe(false);
  });
  it("never touches the lamp when the visitor wants it steady", () => {
    const { life, run } = start({ steady: true });
    for (let n = 0; n < 6; n++) { life.poke(); run(0.3); }
    expect(life.on).toBe(true);
  });
  it("moves the same way on a slow computer", () => {
    const [slow, fast] = [1 / 12, 1 / 120].map((dt) => { const { life, run } = start(); life.toggle(); return run(1.5, dt).at(-1)!; });
    expect(slow.wake).toBeCloseTo(fast.wake, 1);
  });
  it("does nothing by itself when the visitor wants less motion", () => {
    const calm = start({ steady: true, still: true }).run(120);
    expect(new Set(calm.map((f) => JSON.stringify({ ...f, t: 0 }))).size).toBe(1);
  });
});

it("turns directions into points and back", () => {
  const eye = [-0.2, 1.1, -0.1];
  const g = gazeFrom(eye, [0.12, 1.2, 0.92]), back = gazeFrom(eye, pointFrom(eye, g));
  expect(back.yaw).toBeCloseTo(g.yaw);
  expect(back.pitch).toBeCloseTo(g.pitch);
});
