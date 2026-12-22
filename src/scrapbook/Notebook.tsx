import { useEffect, type CSSProperties, type ReactNode } from "react";
import { layoutSize, spreads } from "../content/scraps";
import { Spread } from "./Spread";
import { useMedia } from "./useMedia";
import { usePage } from "./usePage";

/** Matches the media query in scrapbook.css. */
export const WIDE = "(min-width: 1100px)";

type Props = {
  /** False while the notebook lies behind the room. */
  active: boolean;
  /** What stands on the desk above the notebook. */
  corner: ReactNode;
};

export function Notebook({ active, corner }: Props) {
  const layout = useMedia(WIDE) ? "wide" : "phone";
  const { page, step } = usePage();

  useEffect(() => {
    if (!active) return;
    const turn = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || document.querySelector("dialog[open]")) return;
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", turn);
    return () => window.removeEventListener("keydown", turn);
  }, [step, active]);

  const here = spreads.findIndex((s) => s.id === page);
  const next = spreads[here + 1];

  return (
    <div className="desk" inert={!active} style={{ "--page-height": layoutSize(layout, page).height } as CSSProperties}>
      <div className="notebook">
        <nav className="tabs" aria-label="Pages">
          {spreads.map((s) => (
            <a key={s.id} href={`#${s.id}`} aria-current={s.id === page ? "page" : undefined}>
              {s.label}
            </a>
          ))}
        </nav>
        {corner}
        <main className="sheet">
          <Spread spread={page} layout={layout} />
        </main>
        {next && (
          <nav className="turn" aria-label="Next page">
            <a href={`#${next.id}`}>Next page: {next.label}</a>
          </nav>
        )}
      </div>
    </div>
  );
}
