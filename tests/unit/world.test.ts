import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { forward } from "../../src/room/arm";
import { AREA, MUG, settle } from "../../src/room/desk";
import {
  createWorld, dropMug, grabMug, inBeam, isTidy, moveMug, RESIST, step, WAIT, WAVE_EVERY,
  type Doing, type Surroundings, type World,
} from "../../src/room/world";

const DT = 1 / 60;
const EYE = new Vector3(0.3, 6.6, 11.5);
const beamAt = (at: Vector3) => ({ origin: EYE, direction: at.clone().sub(EYE).normalize(), angle: 0.16 });
const around = (more: Partial<Surroundings> = {}): Surroundings => ({
  dark: false, beam: beamAt(new Vector3(-9, 0, 3)), reducedMotion: false, random: () => 0.999, ...more,
});

/** Runs until `until` holds. Returns the seconds it took and what Percy did, in order. */
function run(w: World, seconds: number, s = around(), until: (w: World) => boolean = () => false) {
  const did: Doing[] = [];
  let t = 0;
  for (; t < seconds && !until(w); t += DT) {
    step(w, DT, s);
    if (did.at(-1) !== w.percy.doing) did.push(w.percy.doing);
  }
  return { t, did };
}

function leaveMug(w: World, x: number, z: number) {
  grabMug(w);
  moveMug(w, x, z);
  run(w, 0.6);
  dropMug(w);
}

describe("tidying", () => {
  it("waits, looks, picks up, puts back, adjusts once and goes home", () => {
    const w = createWorld(() => 0.5);
    leaveMug(w, -3.5, 1.5);
    const before = run(w, WAIT - 0.2);
    expect(before.did).toEqual(["idle"]);
    expect(w.mug.at.x).toBeCloseTo(-3.5, 1);

    const { did, t } = run(w, 30, around(), (now) => now.percy.doing === "idle" && isTidy(now));
    expect(did).toEqual([
      "idle", "looking", "reaching", "gripping", "lifting", "carrying", "placing", "letting go",
      "judging", "adjusting", "letting go", "going home", "idle",
    ]);
    expect(w.mug.at.distanceTo(MUG.home)).toBeLessThan(1e-9);
    expect(w.mug.spin).toBeCloseTo(MUG.homeSpin, 5);
    expect(t).toBeLessThan(18);
    // And then it leaves the mug alone.
    expect(run(w, 10).did).toEqual(["idle"]);
  });

  it("works from all over the desk, journal included", () => {
    for (const x of [AREA.left, -2.4, -0.75, 1.2, 3, AREA.right]) {
      for (const z of [AREA.back, -0.9, 0.9, AREA.front]) {
        const w = createWorld(() => 0.5);
        leaveMug(w, x, z);
        const spot = settle(x, z);
        const moved = Math.hypot(spot.x - MUG.home.x, spot.z - MUG.home.z) > 0.12;
        run(w, 30, around(), (now) => now.percy.waited === 0 && now.percy.doing === "going home");
        expect(moved ? isTidy(w) : true, `${x}, ${z}`).toBe(true);
      }
    }
  });

  it("never jumps, and never lets the mug slip out of its hand", () => {
    const w = createWorld(() => 0.5);
    leaveMug(w, -4.2, 2.5);
    let tip = forward(w.percy.q).tip;
    let mug = w.mug.at.clone();
    for (let t = 0; t < 20; t += DT) {
      step(w, DT, around());
      const now = forward(w.percy.q).tip;
      expect(now.distanceTo(tip)).toBeLessThan(0.35);
      expect(w.mug.at.distanceTo(mug)).toBeLessThan(0.35);
      if (w.mug.heldBy === "percy") expect(Math.hypot(now.x - w.mug.at.x, now.z - w.mug.at.z)).toBeLessThan(1e-9);
      tip = now;
      mug = w.mug.at.clone();
    }
  });

  it("leaves a mug alone that is put back by the visitor", () => {
    const w = createWorld(() => 0.5);
    leaveMug(w, MUG.home.x + 0.05, MUG.home.z);
    expect(run(w, 8).did).toEqual(["idle"]);
  });
});

describe("taking the mug back", () => {
  const carrying = () => {
    const w = createWorld(() => 0.5);
    leaveMug(w, -3.5, 1.5);
    run(w, 20, around(), (now) => now.percy.doing === "carrying");
    run(w, 0.4);
    expect(w.mug.heldBy).toBe("percy");
    return w;
  };

  it("meets resistance for about half a second, then Percy lets go and tries again later", () => {
    const w = carrying();
    grabMug(w);
    moveMug(w, -2, 2);
    const { t, did } = run(w, 3, around(), (now) => now.mug.heldBy === "visitor");
    expect(did).toEqual(["resisting", "letting go"]);
    expect(t).toBeGreaterThan(RESIST - 0.05);
    expect(t).toBeLessThan(RESIST + 0.2);
    run(w, 1);
    expect(w.mug.at.distanceTo(w.visitor.at)).toBeLessThan(0.01);
    // It does not snatch the mug while the visitor has it.
    run(w, 10);
    expect(w.mug.heldBy).toBe("visitor");
    dropMug(w);
    run(w, 30, around(), (now) => now.percy.doing === "going home");
    expect(isTidy(w)).toBe(true);
  });

  it("goes on tidying when the visitor gives up first", () => {
    const w = carrying();
    grabMug(w);
    run(w, 0.2);
    dropMug(w);
    expect(w.mug.heldBy).toBe("percy");
    run(w, 20, around(), (now) => now.percy.doing === "going home");
    expect(isTidy(w)).toBe(true);
  });

  it("is instant while Percy is only reaching for it", () => {
    const w = createWorld(() => 0.5);
    leaveMug(w, -3.5, 1.5);
    run(w, 20, around(), (now) => now.percy.doing === "reaching");
    grabMug(w);
    expect(w.mug.heldBy).toBe("visitor");
    step(w, DT, around());
    expect(w.percy.doing).toBe("going home");
  });
});

describe("waving", () => {
  it("comes at a random time, and rarely", () => {
    for (const r of [0, 0.5, 0.999]) {
      const w = createWorld(() => r);
      const { t } = run(w, 200, around({ random: () => r }), (now) => now.percy.doing === "waving");
      expect(t).toBeCloseTo(WAVE_EVERY.least + r * (WAVE_EVERY.most - WAVE_EVERY.least), 0);
    }
  });

  it("never comes with reduced motion", () => {
    const w = createWorld(() => 0);
    expect(run(w, 300, around({ reducedMotion: true, random: () => 0 })).did).toEqual(["idle"]);
  });
});

describe("in the dark", () => {
  it("Percy never moves while any of it is lit, and does move when it is not", () => {
    const w = createWorld(() => 0);
    leaveMug(w, -3.5, 1.5);
    let moved = 0;
    let froze = 0;
    for (let t = 0; t < 60; t += DT) {
      // The beam wanders over the desk and back.
      const s = around({ dark: true, random: () => 0, beam: beamAt(new Vector3(Math.sin(t * 0.5) * 9, 1, 1 + Math.cos(t * 0.3) * 2)) });
      const lit = inBeam(w, s.beam);
      const before = [...w.percy.q];
      step(w, DT, s);
      const change = Math.max(...w.percy.q.map((q, i) => Math.abs(q - before[i])));
      if (lit) {
        expect(change).toBe(0);
        froze++;
      } else if (change > 1e-4) moved++;
    }
    expect(froze).toBeGreaterThan(300);
    expect(moved).toBeGreaterThan(300);
  });

  it("the mug can still be won back by flashlight", () => {
    const w = createWorld(() => 0.5);
    leaveMug(w, -3.5, 1.5);
    run(w, 20, around(), (now) => now.percy.doing === "carrying");
    const s = around({ dark: true, beam: beamAt(w.mug.at) });
    run(w, 2, s);
    expect(w.percy.lit).toBe(true);
    grabMug(w);
    moveMug(w, 0, 2);
    run(w, 1, s);
    expect(w.mug.heldBy).toBe("visitor");
  });

  it("the flashlight does not matter while the lamp is on", () => {
    const w = createWorld(() => 0.5);
    leaveMug(w, -3.5, 1.5);
    run(w, 30, around({ beam: beamAt(new Vector3(0.6, 1, -2.5)) }), (now) => now.percy.doing === "going home");
    expect(isTidy(w)).toBe(true);
  });
});
