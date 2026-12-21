import { useEffect, useState, type CSSProperties } from "react";
import { profile } from "../content/profile";
import { layoutSize, spreads } from "../content/scraps";
import { LetterDialog } from "./LetterDialog";
import { Ribbon, type Letter } from "./Ribbon";
import { RoomSwitch } from "./RoomSwitch";
import { Spread } from "./Spread";
import { useMedia } from "./useMedia";
import { usePage } from "./usePage";

/** Matches the media query in scrapbook.css. */
const WIDE = "(min-width: 1100px)";
/** The room is for large screens with a mouse or trackpad. */
const ROOM = `${WIDE} and (hover: hover) and (pointer: fine)`;

export function Notebook() {
  const layout = useMedia(WIDE) ? "wide" : "phone";
  const roomy = useMedia(ROOM);
  const { page, step } = usePage();
  const [letter, setLetter] = useState<Letter | null>(null);

  useEffect(() => {
    const turn = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || document.querySelector("dialog[open]")) return;
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", turn);
    return () => window.removeEventListener("keydown", turn);
  }, [step]);

  const here = spreads.findIndex((s) => s.id === page);
  const next = spreads[here + 1];

  return (
    <div className="desk" style={{ "--page-height": layoutSize(layout, page).height } as CSSProperties}>
      <Ribbon profile={profile} open={setLetter} />
      <div className="notebook">
        <nav className="tabs" aria-label="Pages">
          {spreads.map((s) => (
            <a key={s.id} href={`#${s.id}`} aria-current={s.id === page ? "page" : undefined}>
              {s.label}
            </a>
          ))}
        </nav>
        {roomy && <RoomSwitch />}
        <main className="sheet">
          <Spread spread={page} layout={layout} open={setLetter} />
        </main>
        {next && (
          <nav className="turn" aria-label="Next page">
            <a href={`#${next.id}`}>Next page: {next.label}</a>
          </nav>
        )}
      </div>
      <LetterDialog letter={letter} close={() => setLetter(null)} />
    </div>
  );
}
