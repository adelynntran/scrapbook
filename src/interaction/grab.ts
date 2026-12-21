/**
 * Picking up, moving and putting down pieces. These are plain functions on plain data and know
 * nothing about where the movement comes from, so every kind of input can share them.
 * Points and sizes are in page units, see content/scraps.ts.
 */
export type Point = { x: number; y: number };
export type Size = { width: number; height: number };

export type Placement = Point & {
  w: number;
  /** Degrees, clockwise. */
  rotation: number;
  z: number;
};

export type Board = {
  pieces: Record<string, Placement>;
  held: { id: string; offset: Point; origin: Placement } | null;
};

export function grab(board: Board, id: string, at: Point): Board {
  const piece = board.pieces[id];
  if (!piece || board.held) return board;
  const top = Math.max(...Object.values(board.pieces).map((p) => p.z));
  return {
    pieces: { ...board.pieces, [id]: { ...piece, z: piece.z === top ? top : top + 1 } },
    held: { id, offset: { x: at.x - piece.x, y: at.y - piece.y }, origin: piece },
  };
}

/** Moves the held piece so the spot that was grabbed is at `to`. Its centre stays on the page. */
export function move(board: Board, to: Point, size: Size, page: Size): Board {
  if (!board.held) return board;
  const { id, offset } = board.held;
  const piece = board.pieces[id];
  const x = clamp(to.x - offset.x, -size.width / 2, page.width - size.width / 2);
  const y = clamp(to.y - offset.y, -size.height / 2, page.height - size.height / 2);
  return { ...board, pieces: { ...board.pieces, [id]: { ...piece, x, y } } };
}

export function release(board: Board): Board {
  return board.held ? { ...board, held: null } : board;
}

/** Puts the held piece back where it was picked up. */
export function cancel(board: Board): Board {
  if (!board.held) return board;
  const { id, origin } = board.held;
  return { pieces: { ...board.pieces, [id]: origin }, held: null };
}

function clamp(value: number, low: number, high: number) {
  return Math.min(Math.max(value, low), high);
}
