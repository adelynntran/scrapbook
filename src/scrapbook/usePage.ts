import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { spreads, type SpreadId } from "../content/scraps";

const fromHash = () => spreads.find((s) => `#${s.id}` === window.location.hash)?.id ?? "cover";

/** The open spread lives in the address, so links, the back button and bookmarks all work. */
export function usePage() {
  const [page, setPage] = useState<SpreadId>(fromHash);
  const shown = useRef(page);

  useEffect(() => {
    const turn = () => {
      const next = fromHash();
      document.documentElement.dataset.turn = index(next) < index(shown.current) ? "back" : "on";
      shown.current = next;
      const show = () => {
        flushSync(() => setPage(next));
        window.scrollTo(0, 0);
        document.querySelector<HTMLElement>("h1")?.focus({ preventScroll: true });
      };
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (still || !document.startViewTransition) show();
      else document.startViewTransition(show);
    };
    window.addEventListener("hashchange", turn);
    return () => window.removeEventListener("hashchange", turn);
  }, []);

  /** Moves one spread on or back, and stops at the covers. */
  const step = useCallback((by: 1 | -1) => {
    const next = spreads[index(fromHash()) + by];
    if (next) window.location.hash = next.id;
  }, []);

  return { page, step };
}

const index = (id: SpreadId) => spreads.findIndex((s) => s.id === id);
