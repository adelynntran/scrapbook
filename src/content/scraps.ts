import type { Placement, Size } from "../interaction/grab";
import type { ProjectId } from "./projects";

export type SpreadId = "cover" | "about" | "projects";
export type Layout = "wide" | "phone";

export const spreads: { id: SpreadId; label: string; phoneHeight: number }[] = [
  { id: "cover", label: "Cover", phoneHeight: 930 },
  { id: "about", label: "About me", phoneHeight: 1460 },
  { id: "projects", label: "Projects", phoneHeight: 1800 },
];

/**
 * Pieces are placed in page units, so a layout scales as a whole.
 * The wide layout is one spread of two 600 unit pages. The phone layout is one tall page.
 */
export function layoutSize(layout: Layout, spread: SpreadId): Size {
  if (layout === "wide") return { width: 1200, height: 760 };
  return { width: 390, height: spreads.find((s) => s.id === spread)!.phoneHeight };
}

export type Content =
  | { type: "name" }
  | { type: "intro" }
  | { type: "links"; which: "resume" | "projects" }
  | { type: "window"; src: string; alt: string }
  | { type: "image"; src: string; width: number; height: number; alt: string }
  | { type: "print"; src: string | null; alt: string; caption: string; side: "left" | "right" }
  | { type: "cutout"; src: string; alt: string; caption: string }
  | { type: "handwriting"; text: string; arrow?: "up-left" | "down-right" }
  | { type: "note"; text: string }
  | { type: "heading"; text: string }
  | { type: "bio" }
  | { type: "research" }
  | { type: "ticket"; look: "sea" | "cream"; company: string; job: string; team: string; dates: string }
  | { type: "postage"; hello: string; language: string; lang: string; art: PostageArt; tint: "red" | "sea" | "black" | "brass" | "deep" }
  | { type: "project"; id: ProjectId; paper: string }
  | { type: "stamp"; lines: string[]; look: "box" | "round" }
  | { type: "clip"; look: "binder" | "paper" };

export type PostageArt = "boat" | "moon" | "lighthouse" | "compass" | "wave";

export type Scrap = {
  id: string;
  spreadId: SpreadId;
  kind: "photo" | "sticker" | "note" | "tape" | "stamp" | "card";
  /** Read out when the piece is moved with the keyboard. */
  label: string;
  /** Locked pieces never move. Links that must stay reachable also sit above every loose piece. */
  locked: boolean;
  content: Content;
  wide: Placement;
  /** Left out of the phone layout when null. */
  phone: Placement | null;
};

/** Where locked pieces with important links sit, above anything a visitor can move. */
export const ALWAYS_ON_TOP = 5000;

const at = (x: number, y: number, w: number, rotation: number, z: number): Placement => ({ x, y, w, rotation, z });
const tex = (name: string) => `/textures/${name}.webp`;

const image = (name: string, width: number, height: number): Content => ({
  type: "image", src: tex(name), width, height, alt: "",
});

/** The order here is the reading order. */
export const scraps: Scrap[] = [
  // ---------- cover ----------
  {
    id: "name", spreadId: "cover", kind: "card", label: "name", locked: true, content: { type: "name" },
    wide: at(640, 96, 490, 0, 6), phone: at(16, 18, 330, 0, 6),
  },
  {
    id: "intro", spreadId: "cover", kind: "note", label: "introduction", locked: true, content: { type: "intro" },
    wide: at(650, 384, 440, -1, 7), phone: at(18, 218, 344, -1, 7),
  },
  {
    id: "resume-tag", spreadId: "cover", kind: "card", label: "resume tag", locked: true,
    content: { type: "links", which: "resume" },
    wide: at(640, 570, 236, -3, ALWAYS_ON_TOP), phone: at(12, 358, 178, -3, ALWAYS_ON_TOP),
  },
  {
    id: "projects-tag", spreadId: "cover", kind: "card", label: "projects tag", locked: true,
    content: { type: "links", which: "projects" },
    wide: at(896, 584, 236, 2, ALWAYS_ON_TOP), phone: at(198, 364, 178, 2, ALWAYS_ON_TOP),
  },
  {
    id: "window", spreadId: "cover", kind: "photo", label: "torn window", locked: true,
    content: {
      type: "window", src: "/photos/cover-placeholder.webp",
      alt: "Seen through a hole torn in the page: a small sailboat on a dark sea, under the moon.",
    },
    wide: at(0, 0, 600, 0, 1), phone: at(-4, 396, 398, 0, 1),
  },
  {
    id: "cover-script", spreadId: "cover", kind: "note", label: "torn letter", locked: false,
    content: image("torn-script", 660, 840),
    wide: at(880, 74, 262, 5, 2), phone: at(240, 60, 146, 6, 2),
  },
  {
    id: "psst", spreadId: "cover", kind: "note", label: "note that says psst, things move", locked: false,
    content: { type: "note", text: "psst, things move" },
    wide: at(958, 34, 176, 4, 12), phone: at(224, 446, 146, 4, 12),
  },
  {
    id: "moth", spreadId: "cover", kind: "sticker", label: "moth", locked: false, content: image("moth", 640, 480),
    wide: at(376, 512, 226, 14, 20), phone: at(222, 780, 156, 14, 20),
  },
  {
    id: "film", spreadId: "cover", kind: "photo", label: "film strip", locked: false,
    content: { type: "image", src: "/photos/filmstrip.webp", width: 392, height: 748, alt: "A film strip with the moon, some stars and the sea." },
    wide: at(26, 452, 126, -8, 11), phone: at(10, 706, 96, -8, 11),
  },
  {
    id: "cover-caption", spreadId: "cover", kind: "note", label: "photo caption", locked: true,
    content: { type: "handwriting", text: "[TODO: cover photo]", arrow: "up-left" },
    wide: at(214, 688, 210, -2, 3), phone: at(120, 884, 170, -2, 3),
  },
  {
    id: "cover-star-1", spreadId: "cover", kind: "sticker", label: "large gold star", locked: false,
    content: image("star", 200, 200), wide: at(1084, 318, 74, 12, 14), phone: at(316, 172, 52, 12, 14),
  },
  {
    id: "cover-star-2", spreadId: "cover", kind: "sticker", label: "small gold star", locked: false,
    content: image("star", 200, 200), wide: at(1132, 382, 42, -16, 15), phone: null,
  },
  {
    id: "toronto", spreadId: "cover", kind: "stamp", label: "Toronto postmark", locked: false,
    content: { type: "stamp", look: "round", lines: ["TORONTO", "CANADA"] },
    wide: at(1048, 638, 118, -12, 13), phone: null,
  },

  // ---------- about ----------
  {
    id: "about-heading", spreadId: "about", kind: "note", label: "heading", locked: true,
    content: { type: "heading", text: "About me" },
    wide: at(652, 44, 236, -2, 6), phone: at(14, 16, 210, -2, 8),
  },
  {
    id: "bio", spreadId: "about", kind: "note", label: "bio", locked: true, content: { type: "bio" },
    wide: at(646, 118, 492, 0.6, 4), phone: at(12, 396, 366, 0.6, 6),
  },
  {
    id: "shopify", spreadId: "about", kind: "card", label: "Shopify ticket", locked: false,
    content: { type: "ticket", look: "sea", company: "Shopify", job: "Software engineering intern", team: "Trust team", dates: "Fall 2026" },
    wide: at(638, 326, 310, -3, 10), phone: at(14, 672, 318, -2, 10),
  },
  {
    id: "rbc", spreadId: "about", kind: "card", label: "RBC ticket", locked: false,
    content: { type: "ticket", look: "cream", company: "RBC", job: "Software engineering intern", team: "Security Insights & AI Development", dates: "Jan to Apr 2026" },
    wide: at(852, 450, 310, 2, 11), phone: at(58, 804, 318, 2, 11),
  },
  {
    id: "research", spreadId: "about", kind: "note", label: "research note", locked: false, content: { type: "research" },
    wide: at(640, 604, 356, -1.5, 12), phone: at(16, 960, 330, -1.5, 12),
  },
  {
    id: "about-script", spreadId: "about", kind: "note", label: "torn letter", locked: false,
    content: image("torn-script", 660, 840),
    wide: at(66, 70, 330, -6, 1), phone: at(24, 70, 210, -6, 1),
  },
  {
    id: "cutout", spreadId: "about", kind: "photo", label: "cutout photo", locked: false,
    content: { type: "cutout", src: "/photos/cutout-placeholder.webp", alt: "", caption: "[TODO: cutout photo of Adelynn]" },
    wide: at(130, 60, 356, 2, 5), phone: at(86, 74, 250, 2, 5),
  },
  {
    id: "speaks", spreadId: "about", kind: "note", label: "languages label", locked: true,
    content: { type: "handwriting", text: "I speak these five", arrow: "down-right" },
    wide: at(26, 516, 240, -4, 3), phone: at(24, 1112, 250, -3, 3),
  },
  ...(
    [
      ["vi", "xin chào", "Vietnamese", "vi", "boat", "red", at(32, 588, 108, -5, 14), at(12, 1152, 108, -5, 14)],
      ["en", "hello", "English", "en", "lighthouse", "sea", at(138, 566, 108, 3, 15), at(134, 1160, 108, 3, 15)],
      ["fr", "bonjour", "French", "fr", "moon", "black", at(246, 594, 108, -2, 16), at(258, 1150, 108, -2, 16)],
      ["de", "hallo", "German", "de", "compass", "brass", at(354, 568, 108, 4, 17), at(72, 1304, 108, 4, 17)],
      ["ja", "こんにちは", "Japanese", "ja", "wave", "deep", at(462, 592, 108, -4, 18), at(204, 1308, 108, -4, 18)],
    ] as const
  ).map(
    ([id, hello, language, lang, art, tint, wide, phone]): Scrap => ({
      id: `stamp-${id}`, spreadId: "about", kind: "stamp", label: `${language} postage stamp`, locked: false,
      content: { type: "postage", hello, language, lang, art, tint }, wide, phone,
    }),
  ),
  {
    id: "about-clip", spreadId: "about", kind: "sticker", label: "paper clip", locked: false,
    content: { type: "clip", look: "paper" }, wide: at(1094, 86, 28, 8, 20), phone: at(338, 366, 25, 8, 20),
  },
  {
    id: "about-star", spreadId: "about", kind: "sticker", label: "gold star", locked: false,
    content: image("star", 200, 200), wide: at(478, 74, 66, 10, 13), phone: at(318, 96, 50, 10, 13),
  },

  // ---------- projects ----------
  {
    id: "projects-heading", spreadId: "projects", kind: "note", label: "heading", locked: true,
    content: { type: "heading", text: "Projects" },
    wide: at(26, 22, 210, -2, 9), phone: at(14, 16, 210, -2, 12),
  },
  {
    id: "curi", spreadId: "projects", kind: "card", label: "Curi card", locked: false,
    content: { type: "project", id: "curi", paper: "card-grid" }, wide: at(246, 150, 338, 1, 7), phone: at(24, 288, 350, 1, 7),
  },
  {
    id: "curi-photo", spreadId: "projects", kind: "photo", label: "Curi photo", locked: false,
    content: { type: "print", src: null, alt: "", caption: "[TODO: Curi photo]", side: "left" },
    wide: at(26, 84, 312, -3, 6), phone: at(16, 74, 310, -3, 6),
  },
  {
    id: "curi-clip", spreadId: "projects", kind: "sticker", label: "binder clip", locked: false,
    content: { type: "clip", look: "binder" }, wide: at(236, 52, 62, -3, 8), phone: at(226, 48, 56, -3, 8),
  },
  {
    id: "curi-date", spreadId: "projects", kind: "stamp", label: "Curi date stamp", locked: false,
    content: { type: "stamp", look: "box", lines: ["[TODO: date]"] }, wide: at(58, 386, 138, 5, 12), phone: at(240, 22, 130, 5, 12),
  },
  {
    id: "understudy", spreadId: "projects", kind: "card", label: "Understudy card", locked: false,
    content: { type: "project", id: "understudy", paper: "torn-sea" }, wide: at(28, 482, 470, -1, 9), phone: at(14, 604, 356, -1, 9),
  },
  {
    id: "understudy-stamp", spreadId: "projects", kind: "stamp", label: "in progress stamp", locked: false,
    content: { type: "stamp", look: "box", lines: ["IN PROGRESS"] }, wide: at(420, 466, 150, 7, 13), phone: at(232, 590, 146, 6, 13),
  },
  {
    id: "planfinity", spreadId: "projects", kind: "card", label: "Planfinity card", locked: false,
    content: { type: "project", id: "planfinity", paper: "card-cream" }, wide: at(634, 104, 316, -1, 7), phone: at(14, 1076, 330, -1, 9),
  },
  {
    id: "planfinity-photo", spreadId: "projects", kind: "photo", label: "Planfinity screenshot", locked: false,
    content: { type: "print", src: null, alt: "", caption: "[TODO: Planfinity screenshot]", side: "right" },
    wide: at(880, 36, 288, 4, 6), phone: at(92, 906, 270, 3, 6),
  },
  {
    id: "planfinity-date", spreadId: "projects", kind: "stamp", label: "Planfinity date stamp", locked: false,
    content: { type: "stamp", look: "box", lines: ["[TODO: date]"] }, wide: at(1000, 296, 138, -5, 12), phone: at(236, 1286, 130, -5, 12),
  },
  {
    id: "converge", spreadId: "projects", kind: "card", label: "Converge card", locked: false,
    content: { type: "project", id: "converge", paper: "card-grid" }, wide: at(850, 468, 314, 1.4, 9), phone: at(44, 1514, 330, 1, 9),
  },
  {
    id: "converge-photo", spreadId: "projects", kind: "photo", label: "Converge screenshot", locked: false,
    content: { type: "print", src: null, alt: "", caption: "[TODO: Converge screenshot]", side: "left" },
    wide: at(630, 416, 288, -4, 8), phone: at(18, 1340, 270, -4, 8),
  },
  {
    id: "converge-date", spreadId: "projects", kind: "stamp", label: "Converge date stamp", locked: false,
    content: { type: "stamp", look: "box", lines: ["[TODO: date]"] }, wide: at(664, 676, 138, 4, 12), phone: at(30, 1722, 130, 4, 12),
  },
  {
    id: "projects-star", spreadId: "projects", kind: "sticker", label: "gold star", locked: false,
    content: image("star", 200, 200), wide: at(520, 66, 56, -10, 13), phone: null,
  },

  // ---------- tape ----------
  ...(
    [
      ["tape-psst", "cover", "tape-stripe", at(1004, 20, 84, -6, 13), at(262, 434, 72, -6, 13)],
      ["tape-bio", "about", "tape-cream", at(1060, 274, 108, -30, 5), at(300, 580, 90, -30, 7)],
      ["tape-cutout", "about", "tape-sea", at(80, 62, 112, -28, 6), at(24, 82, 90, -28, 6)],
      ["tape-planfinity", "projects", "tape-stripe", at(990, 22, 108, 5, 9), at(180, 892, 98, 4, 10)],
      ["tape-converge", "projects", "tape-cream", at(716, 402, 108, -8, 10), at(96, 1326, 98, -8, 10)],
    ] as const
  ).map(
    ([id, spreadId, name, wide, phone]): Scrap => ({
      id, spreadId, kind: "tape", label: "strip of tape", locked: false, content: image(name, 300, 78), wide, phone,
    }),
  ),
];

export function startingPieces(layout: Layout): Record<string, Placement> {
  return Object.fromEntries(scraps.flatMap((s) => (s[layout] && !s.locked ? [[s.id, s[layout]]] : [])));
}
