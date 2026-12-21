import { memo, type CSSProperties } from "react";
import type { Scrap as ScrapData } from "../content/scraps";
import type { Placement } from "../interaction/grab";
import type { HandleEvents } from "../interaction/useKeyboardMove";
import type { Letter } from "./Ribbon";
import { ScrapContent } from "./ScrapContent";

type Props = {
  scrap: ScrapData;
  place: Placement;
  held: boolean;
  handle: HandleEvents;
  open(letter: Letter): void;
};

export const Scrap = memo(function Scrap({ scrap, place, held, handle, open }: Props) {
  const { id, label, locked, kind, content } = scrap;
  const style = {
    "--x": place.x,
    "--y": place.y,
    "--w": place.w,
    "--turn": `${place.rotation}deg`,
    zIndex: place.z,
  } as CSSProperties;

  return (
    <div
      className={`scrap ${kind} is-${content.type}`}
      data-scrap={id}
      data-movable={locked ? undefined : ""}
      data-held={held ? "" : undefined}
      style={style}
    >
      <div className="scrap-body">
        <ScrapContent content={content} open={open} />
      </div>
      {!locked && (
        <button
          type="button"
          className="handle"
          aria-label={`Move ${label}`}
          aria-pressed={held}
          aria-describedby="move-help"
          onClick={() => handle.toggle(id, label, place)}
          onKeyDown={(e) => handle.keyDown(e, id, label, place)}
          onBlur={() => handle.blur(id, label)}
        />
      )}
    </div>
  );
});
