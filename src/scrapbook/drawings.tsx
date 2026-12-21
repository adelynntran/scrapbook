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

const water = [54, 60, 66, 72].map((y, i) => (
  <path key={y} d={`M${2 + i * 3} ${y} q6 -4 12 0 t12 0 t12 0 t12 0 t12 0`} />
));

const DRAWINGS: Record<PostageArt, ReactNode> = {
  boat: (
    <>
      <path d="M22 46 L60 46 L53 54 L28 54 Z M41 46 L41 10" />
      <path d="M44 14 C58 24 60 34 60 41 L44 41 Z M38 18 C28 28 25 36 24 41 L38 41 Z" />
      <path d="M46 24 L52 24 M46 29 L56 29 M46 34 L58 34" />
      {water}
    </>
  ),
  moon: (
    <>
      <path d="M50 12 C28 14 22 44 46 56 C30 60 12 46 16 28 C19 14 36 6 50 12 Z" />
      <path d="M22 26 L33 26 M19 32 L31 32 M20 38 L32 38 M22 44 L35 44 M28 50 L40 50" />
      <path d="M62 20 L62 28 M58 24 L66 24 M56 40 L56 46 M53 43 L59 43 M68 48 L68 52 M66 50 L70 50" />
      {water.slice(2)}
    </>
  ),
  lighthouse: (
    <>
      <path d="M33 56 L37 24 L47 24 L51 56 Z M35 24 L49 24 M37 24 L37 16 L47 16 L47 24 M35 16 L42 9 L49 16 Z" />
      <path d="M36 32 L48 32 M35 40 L49 40 M34 48 L50 48" />
      <path d="M34 18 L10 11 M34 20 L10 23 M50 18 L74 11 M50 20 L74 23" />
      <path d="M20 58 C28 53 56 53 64 58" />
      {water.slice(1)}
    </>
  ),
  compass: (
    <>
      <circle cx="42" cy="38" r="29" />
      <circle cx="42" cy="38" r="25" />
      <path d="M42 8 L47 33 L72 38 L47 43 L42 68 L37 43 L12 38 L37 33 Z M42 8 L42 68 M12 38 L72 38" />
      <path d="M26 22 L36 32 M58 22 L48 32 M26 54 L36 44 M58 54 L48 44" />
    </>
  ),
  wave: (
    <>
      <path d="M4 62 C18 60 20 24 44 16 C62 11 74 24 70 36 C66 27 54 27 52 38 C50 52 64 60 78 60" />
      <path d="M12 62 C26 56 26 30 46 23 M20 63 C32 56 34 36 47 30 M29 64 C38 58 40 46 48 40 M39 65 C44 61 46 56 50 54" />
      <path d="M70 36 l4 3 M66 30 l5 -1 M58 27 l2 4" />
      <path d="M4 70 q9 -4 18 0 t18 0 t18 0 t18 0" />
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
