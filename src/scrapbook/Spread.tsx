import { useRef } from "react";
import { scraps, type Layout, type SpreadId } from "../content/scraps";
import { useBoard } from "../interaction/useBoard";
import { useKeyboardMove } from "../interaction/useKeyboardMove";
import { usePointerDrag } from "../interaction/usePointerDrag";
import type { Letter } from "./Ribbon";
import { Scrap } from "./Scrap";

type Props = { spread: SpreadId; layout: Layout; open(letter: Letter): void };

/** Draws the pieces of the open spread. Other spreads are not drawn, so their pictures load later. */
export function Spread({ spread, layout, open }: Props) {
  const page = useRef<HTMLDivElement>(null);
  const { board, mover } = useBoard(layout, spread, page);
  usePointerDrag(page, mover);
  const { events, message } = useKeyboardMove(mover);

  return (
    <div className="spread" ref={page} data-spread={spread}>
      {scraps.map((scrap) => {
        const place = board.pieces[scrap.id] ?? scrap[layout];
        if (scrap.spreadId !== spread || !place) return null;
        return (
          <Scrap key={scrap.id} scrap={scrap} place={place} held={board.held?.id === scrap.id} handle={events} open={open} />
        );
      })}
      <p id="move-help" hidden>
        Press Enter to pick this up. Arrow keys move it, Enter puts it down, Escape puts it back.
      </p>
      <p className="unseen" role="status">
        {message}
      </p>
    </div>
  );
}
