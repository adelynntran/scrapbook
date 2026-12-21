import { useCallback, useMemo, useState, type RefObject } from "react";
import { layoutSize, startingPieces, type Layout, type SpreadId } from "../content/scraps";
import { cancel, grab, move, release, type Board, type Point } from "./grab";

export type Mover = {
  /** Turns a position on the screen into page units. */
  toPage(clientX: number, clientY: number): Point;
  grab(id: string, at: Point): void;
  move(to: Point): void;
  release(): void;
  cancel(): void;
};

/** Keeps where every piece is, separately for the two layouts, until the page is reloaded. */
export function useBoard(layout: Layout, spread: SpreadId, page: RefObject<HTMLElement | null>) {
  const [boards, setBoards] = useState<Record<Layout, Board>>(() => ({
    wide: { pieces: startingPieces("wide"), held: null },
    phone: { pieces: startingPieces("phone"), held: null },
  }));

  const update = useCallback(
    (change: (board: Board) => Board) => setBoards((all) => ({ ...all, [layout]: change(all[layout]) })),
    [layout],
  );

  const mover = useMemo<Mover>(() => {
    const size = layoutSize(layout, spread);
    const unit = () => (page.current ? page.current.getBoundingClientRect().width / size.width : 1);
    return {
      toPage(clientX, clientY) {
        const box = page.current!.getBoundingClientRect();
        return { x: (clientX - box.left) / unit(), y: (clientY - box.top) / unit() };
      },
      grab: (id, at) => update((board) => grab(board, id, at)),
      move: (to) =>
        update((board) => {
          const el = board.held && page.current?.querySelector<HTMLElement>(`[data-scrap="${board.held.id}"]`);
          if (!el) return board;
          return move(board, to, { width: el.offsetWidth / unit(), height: el.offsetHeight / unit() }, size);
        }),
      release: () => update(release),
      cancel: () => update(cancel),
    };
  }, [layout, spread, page, update]);

  return { board: boards[layout], mover };
}
