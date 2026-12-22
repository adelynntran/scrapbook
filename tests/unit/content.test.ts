import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { scraps, startingPieces } from "../../src/content/scraps";

describe("content", () => {
  it("gives every scrap its own id", () => {
    expect(new Set(scraps.map((s) => s.id)).size).toBe(scraps.length);
  });

  it("never lets a piece with a quick link be picked up", () => {
    const movable = Object.keys({ ...startingPieces("wide"), ...startingPieces("phone") });
    expect(movable).not.toContain("resume-tag");
    expect(movable).not.toContain("projects-tag");
  });

  it("has no placeholders", () => {
    for (const file of ["profile.ts", "projects.ts", "scraps.ts"]) {
      expect(readFileSync(`src/content/${file}`, "utf8")).not.toMatch(/TODO/);
    }
  });
});
