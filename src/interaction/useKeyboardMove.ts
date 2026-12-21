import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import type { Point } from "./grab";
import type { Mover } from "./useBoard";

const STEP = 12;
const BIG_STEP = 48;
const ARROWS: Record<string, Point> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
};

export type HandleEvents = {
  toggle(id: string, label: string, at: Point): void;
  keyDown(e: KeyboardEvent, id: string, label: string, at: Point): void;
  blur(id: string, label: string): void;
};

/** Moves pieces with the keyboard: Enter picks up and puts down, arrows move, Escape puts back. */
export function useKeyboardMove(mover: Mover) {
  const [message, setMessage] = useState("");
  const holding = useRef<string | null>(null);

  const events = useMemo<HandleEvents>(() => {
    const pickUp = (id: string, label: string, at: Point) => {
      holding.current = id;
      mover.grab(id, at);
      setMessage(`Picked up ${label}. Arrow keys move it, Enter puts it down, Escape puts it back.`);
    };
    const putDown = (label: string) => {
      holding.current = null;
      mover.release();
      setMessage(`Put down ${label}.`);
    };
    return {
      toggle(id, label, at) {
        if (holding.current === id) putDown(label);
        else pickUp(id, label, at);
      },
      keyDown(e, id, label, at) {
        const arrow = ARROWS[e.key];
        if (arrow && !e.altKey && !e.ctrlKey && !e.metaKey) {
          e.preventDefault();
          e.stopPropagation();
          if (holding.current !== id) pickUp(id, label, at);
          const step = e.shiftKey ? BIG_STEP : STEP;
          mover.move({ x: at.x + arrow.x * step, y: at.y + arrow.y * step });
        } else if (e.key === "Escape" && holding.current === id) {
          holding.current = null;
          mover.cancel();
          setMessage(`Put ${label} back.`);
        }
      },
      blur(id, label) {
        if (holding.current === id) putDown(label);
      },
    };
  }, [mover]);

  // Turning the page puts down whatever was held.
  useEffect(
    () => () => {
      holding.current = null;
      mover.release();
      setMessage("");
    },
    [mover],
  );

  return { events, message };
}
