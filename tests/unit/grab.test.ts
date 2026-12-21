import { describe, expect, it } from "vitest";
import { cancel, grab, move, release, type Board } from "../../src/interaction/grab";

const board: Board = {
  pieces: {
    star: { x: 100, y: 100, w: 50, rotation: 5, z: 1 },
    photo: { x: 300, y: 200, w: 200, rotation: 0, z: 8 },
  },
  held: null,
};
const size = { width: 50, height: 50 };
const page = { width: 1200, height: 760 };

describe("grab, move and release", () => {
  it("keeps the grabbed spot under the pointer and brings the piece to the top", () => {
    const after = release(move(grab(board, "star", { x: 110, y: 120 }), { x: 210, y: 320 }, size, page));
    expect(after.pieces.star).toEqual({ x: 200, y: 300, w: 50, rotation: 5, z: 9 });
    expect(after.held).toBeNull();
  });

  it("keeps the centre of a piece on the page", () => {
    const held = grab(board, "star", { x: 100, y: 100 });
    expect(move(held, { x: -900, y: -900 }, size, page).pieces.star).toMatchObject({ x: -25, y: -25 });
    expect(move(held, { x: 9000, y: 9000 }, size, page).pieces.star).toMatchObject({ x: 1175, y: 735 });
  });

  it("puts a piece back exactly, layer included, when cancelled", () => {
    expect(cancel(move(grab(board, "star", { x: 0, y: 0 }), { x: 50, y: 50 }, size, page))).toEqual(board);
  });

  it("holds one piece at a time and ignores unknown pieces", () => {
    const held = grab(board, "star", { x: 100, y: 100 });
    expect(grab(held, "photo", { x: 300, y: 200 })).toBe(held);
    expect(grab(board, "resume-tag", { x: 0, y: 0 })).toBe(board);
    expect(move(board, { x: 1, y: 1 }, size, page)).toBe(board);
  });
});
