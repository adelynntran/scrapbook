import type { ReactNode } from "react";
import type { PostageArt } from "../content/scraps";

const ARROWS = {
  "up-left": ["M58 40 C40 42 20 34 12 12", "M5 21 L11 9 L22 17"],
  "down-right": ["M6 6 C10 26 28 36 52 34", "M42 24 L55 34 L43 43"],
};

export function Arrow({ to }: { to: keyof typeof ARROWS }) {
  return (
    <svg className="arrow" viewBox="0 0 64 48" aria-hidden="true">
      {ARROWS[to].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

export function BinderClip() {
  return (
    <svg viewBox="0 0 80 84" aria-hidden="true">
      <defs>
        <linearGradient id="binder" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4c4a4d" />
          <stop offset="0.2" stopColor="#262527" />
          <stop offset="0.85" stopColor="#1b1a1c" />
          <stop offset="1" stopColor="#454346" />
        </linearGradient>
      </defs>
      <path d="M27 44 C20 26 24 6 40 6 C56 6 60 26 53 44" fill="none" stroke="#6f7476" strokeWidth="4" />
      <path d="M26 43 C19 25 23 5 39 5" fill="none" stroke="#dfe3e3" strokeWidth="1.4" />
      <path d="M14 42 L66 42 L77 78 L3 78 Z" fill="url(#binder)" />
      <path d="M13 41 L67 41 L68 47 L12 47 Z" fill="#59575a" />
    </svg>
  );
}

export function PaperClip() {
  const wire = "M9 26 L9 74 C9 90 31 90 31 74 L31 18 C31 2 5 2 5 18";
  return (
    <svg viewBox="0 0 38 92" aria-hidden="true">
      <g fill="none" strokeLinecap="round">
        <path d={`${wire} M5 18 L5 60 M9 26 C9 14 24 14 24 26 L24 66`} stroke="#5f6769" strokeWidth="3.4" />
        <path d={`${wire} M9 26 C9 14 24 14 24 26 L24 66`} stroke="#c9d0d0" strokeWidth="1.3" transform="translate(-0.7 -0.5)" />
      </g>
    </svg>
  );
}

const DRAWINGS: Record<PostageArt, ReactNode> = {
  // an eye, seen the way a detector sees it
  eye: (
    <>
      <path d="M12 38 C24 20 60 20 72 38 C60 56 24 56 12 38 Z" />
      <circle cx="42" cy="38" r="12" />
      <circle cx="42" cy="38" r="5" fill="currentColor" />
      <path d="M31 33 L34 34 M53 33 L50 34 M31 43 L34 42 M53 43 L50 42 M42 26 L42 30 M42 50 L42 46" />
      <path d="M4 22 L4 10 L16 10 M68 10 L80 10 L80 22 M80 54 L80 66 L68 66 M16 66 L4 66 L4 54" />
    </>
  ),
  arm: (
    <>
      <path d="M14 66 L18 54 L34 54 L38 66 Z M8 66 L78 66" />
      <circle cx="26" cy="48" r="6" />
      <circle cx="36" cy="18" r="5" />
      <circle cx="62" cy="24" r="4" />
      <path d="M21 45 L31 18 M31 50 L41 20 M37 13 L63 20 M36 23 L60 28" />
      <path d="M62 28 L62 38 M55 48 L55 40 L69 40 L69 48 M58 52 h8 v8 h-8 Z" />
      <path d="M24 38 L30 40 M27 30 L33 32 M46 16 L45 23 M53 18 L52 25" />
    </>
  ),
  // a small network, layer by layer
  layers: (
    <>
      {[20, 38, 56].flatMap((a) => [11, 29, 47, 65].map((b) => <path key={`${a}-${b}`} d={`M17 ${a} L38 ${b}`} strokeWidth="0.8" />))}
      {[11, 29, 47, 65].flatMap((a) => [29, 47].map((b) => <path key={`${a}+${b}`} d={`M46 ${a} L67 ${b}`} strokeWidth="0.8" />))}
      {[[13, 20], [13, 38], [13, 56], [42, 11], [42, 29], [42, 47], [42, 65], [71, 29], [71, 47]].map(([x, y]) => (
        <circle key={`${x},${y}`} cx={x} cy={y} r="4" />
      ))}
    </>
  ),
  // points and the curve that fits them
  fit: (
    <>
      <path d="M10 6 L10 66 L78 66 M7 10 L10 6 L13 10 M74 63 L78 66 L74 69" />
      <path d="M16 58 C28 56 32 26 46 28 C58 30 60 14 74 12" strokeWidth="2" />
      {[[20, 50], [25, 58], [31, 40], [36, 38], [38, 26], [47, 34], [53, 24], [60, 26], [66, 12], [71, 20]].map(([x, y]) => (
        <circle key={`${x},${y}`} cx={x} cy={y} r="1.8" fill="currentColor" />
      ))}
    </>
  ),
  // act, look, get a star, try again
  loop: (
    <>
      <path d="M18 30 C24 10 58 8 66 28 M66 28 L67 18 M66 28 L57 24" />
      <path d="M66 46 C60 66 26 68 18 48 M18 48 L17 58 M18 48 L27 52" />
      <path d="M42 25 L45.5 34 L55 34.5 L47.5 40.5 L50 50 L42 44.5 L34 50 L36.5 40.5 L29 34.5 L38.5 34 Z" />
    </>
  ),
};

/** Small line drawings in the manner of an engraved stamp. */
export function PostageDrawing({ art }: { art: PostageArt }) {
  return (
    <svg className="engraving" viewBox="0 0 84 76" aria-hidden="true">
      {DRAWINGS[art]}
    </svg>
  );
}
