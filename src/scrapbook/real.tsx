import type { CSSProperties } from "react";
import type { RealName } from "../content/scraps";
import sizes from "../content/real.json";

/**
 * The photographs in public/real are larger than the thing they show, because the shadow is in the picture too.
 * These values pull the picture out over the edges by exactly that much.
 */
const around = (name: RealName) => {
  const { w, h, pad } = sizes[name];
  return { "--px": `${(-100 * pad) / w}%`, "--py": `${(-100 * pad) / h}%`, "--ratio": `${w} / ${h}` } as CSSProperties;
};

/** The paper that a piece of text lies on. The stylesheet draws it behind the text. */
export const paper = (name: string) => ({ "--sheet": `url(/real/${name}.webp)`, ...around(name as RealName) }) as CSSProperties;

export function Photo({ name, alt = "" }: { name: RealName; alt?: string }) {
  const { w, h, pad } = sizes[name];
  return (
    <span className="shot" style={around(name)}>
      <img src={`/real/${name}.webp`} alt={alt} width={w + 2 * pad} height={h + 2 * pad} draggable={false} />
    </span>
  );
}
