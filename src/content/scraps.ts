import type { Placement, Size } from "../interaction/grab";
import type { ProjectId } from "./projects";
import type sizes from "./real.json";

/** A photograph made by scripts/studio.mjs. */
export type RealName = keyof typeof sizes;

export type SpreadId = "cover" | "about" | "projects";
export type Layout = "wide" | "phone";

export const spreads: { id: SpreadId; label: string; phoneHeight: number }[] = [
  { id: "cover", label: "Cover", phoneHeight: 930 },
  { id: "about", label: "About me", phoneHeight: 1680 },
  { id: "projects", label: "Projects", phoneHeight: 1400 },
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
  | { type: "image"; name: RealName; alt: string }
  | { type: "handwriting"; text: string; arrow?: "up-left" | "down-right" }
  | { type: "note"; text: string }
  | { type: "heading"; text: string }
  | { type: "bio" }
  | { type: "research" }
  | { type: "ticket"; look: "sea" | "cream"; company: string; job: string; team: string; dates: string }
  | { type: "postage"; name: string; art: PostageArt; tint: "red" | "sea" | "black" | "brass" | "deep" }
  | { type: "project"; id: ProjectId; paper: string }
  | { type: "stamp"; lines: string[]; look: "box" | "round" }
  | { type: "clip"; look: "binder" | "paper" };

export type PostageArt = "eye" | "arm" | "layers" | "fit" | "loop";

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
const image = (name: RealName, alt = ""): Content => ({ type: "image", name, alt });

/** The order here is the reading order. */
export const scraps: Scrap[] = [
  // ---------- cover ----------
  {
    id: "name", spreadId: "cover", kind: "card", label: "name", locked: true, content: { type: "name" },
    wide: at(634, 104, 490, 0, 6), phone: at(16, 18, 330, 0, 6),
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
      type: "window", src: "/photos/sea.webp",
      alt: "Seen through a hole torn in the page: a small sailboat on a dark sea, under the moon.",
    },
    wide: at(0, 0, 600, 0, 1), phone: at(-4, 396, 398, 0, 1),
  },
  {
    id: "cover-script", spreadId: "cover", kind: "note", label: "torn letter", locked: false,
    content: image("torn-script"),
    wide: at(880, 74, 262, 5, 2), phone: at(240, 60, 146, 6, 2),
  },
  {
    id: "psst", spreadId: "cover", kind: "note", label: "note that says psst, things move", locked: false,
    content: { type: "note", text: "psst, things move" },
    wide: at(1000, 18, 168, 4, 12), phone: at(224, 446, 146, 4, 12),
  },
  {
    id: "moth", spreadId: "cover", kind: "sticker", label: "moth", locked: false, content: image("moth"),
    wide: at(376, 512, 226, 14, 20), phone: at(222, 780, 156, 14, 20),
  },
  {
    id: "film", spreadId: "cover", kind: "photo", label: "film strip", locked: false,
    content: image("film", "A film strip with the moon, some stars and the sea."),
    wide: at(26, 452, 126, -8, 11), phone: at(10, 706, 96, -8, 11),
  },
  {
    id: "cover-star-1", spreadId: "cover", kind: "sticker", label: "large gold star", locked: false,
    content: image("star"), wide: at(1100, 330, 68, 12, 14), phone: at(330, 184, 48, 12, 14),
  },
  {
    id: "cover-star-2", spreadId: "cover", kind: "sticker", label: "small gold star", locked: false,
    content: image("star"), wide: at(1132, 382, 42, -16, 15), phone: null,
  },
  {
    id: "toronto", spreadId: "cover", kind: "stamp", label: "Toronto postmark", locked: false,
    content: { type: "stamp", look: "round", lines: ["TORONTO", "CANADA"] },
    wide: at(664, 226, 112, -12, 13), phone: null,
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
    content: { type: "ticket", look: "sea", company: "Shopify", job: "Software engineering intern", team: "Commerce Trust & Integrity Engineering", dates: "Fall 2026" },
    wide: at(638, 326, 310, -3, 10), phone: at(14, 672, 318, -2, 10),
  },
  {
    id: "rbc", spreadId: "about", kind: "card", label: "RBC ticket", locked: false,
    content: { type: "ticket", look: "cream", company: "RBC", job: "Developer Intern", team: "Security Insights & AI Development", dates: "Jan to Apr 2026" },
    wide: at(852, 450, 310, 2, 11), phone: at(58, 990, 318, 2, 11),
  },
  {
    id: "shopify-sign", spreadId: "about", kind: "photo", label: "photo of the Shopify sign", locked: false,
    content: image("shopify-sign", "An instant photo of the lit Shopify sign on a wall."),
    wide: at(656, 440, 140, -5, 9), phone: at(34, 814, 146, -4, 9),
  },
  {
    id: "bag-sticker", spreadId: "about", kind: "sticker", label: "Shopify bag sticker", locked: false,
    content: image("bag-sticker", "A sticker of a smiling pixel shopping bag, from Shopify."),
    wide: at(966, 326, 100, 7, 13), phone: at(302, 706, 82, 7, 13),
  },
  {
    id: "key-sticker", spreadId: "about", kind: "sticker", label: "ship it key sticker", locked: false,
    content: image("key-sticker", "A sticker of a green keyboard key that says: ship it."),
    wide: at(1066, 392, 92, -8, 12), phone: at(208, 846, 112, 6, 12),
  },
  {
    id: "rbc-sticker", spreadId: "about", kind: "sticker", label: "Tech at RBC sticker", locked: false,
    content: image("rbc-sticker", "A round sticker that says Tech@RBC."),
    wide: at(1092, 524, 80, 10, 13), phone: at(290, 926, 86, 10, 13),
  },
  {
    id: "research", spreadId: "about", kind: "note", label: "research note", locked: false, content: { type: "research" },
    wide: at(638, 602, 470, -1.2, 12), phone: at(14, 1147, 350, -1.5, 12),
  },
  {
    id: "about-script", spreadId: "about", kind: "note", label: "torn letter", locked: false,
    content: image("torn-script"),
    wide: at(76, 62, 316, -6, 1), phone: at(22, 78, 196, -6, 1),
  },
  {
    id: "portrait", spreadId: "about", kind: "photo", label: "portrait", locked: false,
    content: image("portrait", "Adelynn, drawn in ink: long dark hair with a fringe, half-closed eyes and a small smile."),
    wide: at(148, 88, 336, 3, 5), phone: at(104, 78, 234, 3, 5),
  },
  {
    id: "into", spreadId: "about", kind: "note", label: "interests label", locked: true,
    content: { type: "handwriting", text: "things I'm into", arrow: "down-right" },
    wide: at(34, 516, 200, -4, 3), phone: at(24, 1333, 200, -3, 3),
  },
  ...(
    [
      ["vision", "computer vision", "eye", "red", at(28, 588, 112, -5, 14), at(12, 1358, 112, -5, 14)],
      ["robotics", "robotics", "arm", "sea", at(136, 566, 112, 3, 15), at(134, 1366, 112, 3, 15)],
      ["deep-learning", "deep learning", "layers", "black", at(246, 594, 112, -2, 16), at(258, 1356, 112, -2, 16)],
      ["machine-learning", "machine learning", "fit", "brass", at(354, 568, 112, 4, 17), at(68, 1506, 112, 4, 17)],
      ["reinforcement", "reinforcement learning", "loop", "deep", at(464, 592, 112, -4, 18), at(202, 1512, 112, -4, 18)],
    ] as const
  ).map(
    ([id, name, art, tint, wide, phone]): Scrap => ({
      id: `stamp-${id}`, spreadId: "about", kind: "stamp", label: `${name} stamp`, locked: false,
      content: { type: "postage", name, art, tint }, wide, phone,
    }),
  ),
  {
    id: "about-clip", spreadId: "about", kind: "sticker", label: "paper clip", locked: false,
    content: { type: "clip", look: "paper" }, wide: at(1094, 86, 28, 8, 20), phone: at(338, 366, 25, 8, 20),
  },
  {
    id: "about-star", spreadId: "about", kind: "sticker", label: "gold star", locked: false,
    content: image("star"), wide: at(478, 74, 66, 10, 13), phone: at(318, 96, 50, 10, 13),
  },

  // ---------- projects ----------
  {
    id: "projects-heading", spreadId: "projects", kind: "note", label: "heading", locked: true,
    content: { type: "heading", text: "Projects" },
    wide: at(26, 22, 210, -2, 30), phone: at(14, 16, 210, -2, 30),
  },
  {
    id: "percy", spreadId: "projects", kind: "card", label: "Percy card", locked: false,
    content: { type: "project", id: "percy", paper: "torn-sea" }, wide: at(78, 480, 498, -1, 9), phone: at(14, 358, 362, -1, 9),
  },
  {
    id: "percy-board", spreadId: "projects", kind: "photo", label: "black paper", locked: false,
    content: image("percy-board"), wide: at(30, 56, 506, 1, 2), phone: at(10, 62, 368, 1, 2),
  },
  {
    id: "percy-puppet", spreadId: "projects", kind: "sticker", label: "paper robot arm", locked: false,
    content: image("puppet", "A robot arm made of cut paper and brass fasteners, with one round eye, holding a small red cube."),
    wide: at(30, 56, 506, 1, 6), phone: at(10, 62, 368, 1, 6),
  },
  {
    id: "percy-stamp", spreadId: "projects", kind: "stamp", label: "still learning stamp", locked: false,
    content: { type: "stamp", look: "box", lines: ["STILL LEARNING"] }, wide: at(392, 694, 172, -5, 13), phone: at(196, 654, 166, -5, 13),
  },
  {
    id: "smartcane", spreadId: "projects", kind: "card", label: "SmartCane card", locked: false,
    content: { type: "project", id: "smartcane", paper: "card-cream" }, wide: at(690, 446, 404, 1, 9), phone: at(16, 1006, 356, 1, 9),
  },
  {
    id: "cane-sheet", spreadId: "projects", kind: "photo", label: "grid paper", locked: false,
    content: image("cane-sheet"), wide: at(660, 62, 470, -1.5, 2), phone: at(12, 746, 366, -1.5, 2),
  },
  {
    id: "cone", spreadId: "projects", kind: "sticker", label: "paper traffic cone", locked: false,
    content: image("cone", "A paper traffic cone inside a drawn detection box."),
    wide: at(702, 234, 120, -1.5, 5), phone: at(46, 880, 94, -1.5, 5),
  },
  {
    // its camera is where the dashed lines on the grid paper meet
    id: "cane", spreadId: "projects", kind: "sticker", label: "photo of the SmartCane, cut out", locked: false,
    content: image("cane-sticker", "The real SmartCane, held upright by its handle, with its electronics in a white case. Drawn lines run from it to the cone."),
    wide: at(872, 84, 107, 1, 6), phone: at(178, 763, 83, 1, 6),
  },
  {
    id: "smartcane-head", spreadId: "projects", kind: "photo", label: "photo of the top of the SmartCane", locked: false,
    content: image("smartcane-head", "An instant photo of the top of the cane, with the electronics in their case."),
    wide: at(1030, 222, 116, 7, 6), phone: at(292, 852, 88, 6, 6),
  },
  {
    id: "smartcane-board", spreadId: "projects", kind: "photo", label: "photo of the SmartCane electronics", locked: false,
    content: image("smartcane-board", "An instant photo of a hand holding a breadboard with a small microcontroller on it."),
    wide: at(996, 74, 130, -4, 7), phone: at(270, 744, 96, -4, 7),
  },
  {
    id: "smartcane-stamp", spreadId: "projects", kind: "stamp", label: "team project stamp", locked: false,
    content: { type: "stamp", look: "box", lines: ["TEAM PROJECT"] }, wide: at(1000, 698, 146, -5, 13), phone: at(228, 1292, 138, -5, 13),
  },
  {
    id: "projects-clip", spreadId: "projects", kind: "sticker", label: "binder clip", locked: false,
    content: { type: "clip", look: "binder" }, wide: at(868, 32, 62, -1.5, 8), phone: at(168, 722, 52, -1.5, 8),
  },
  {
    id: "projects-star", spreadId: "projects", kind: "sticker", label: "gold star", locked: false,
    content: image("star"), wide: at(1092, 420, 60, 12, 14), phone: at(322, 984, 48, 12, 14),
  },

  // ---------- tape ----------
  ...(
    [
      ["tape-psst", "cover", "tape-stripe", at(1040, 6, 84, -6, 13), at(262, 434, 72, -6, 13)],
      ["tape-bio", "about", "tape-cream", at(1060, 274, 108, -30, 5), at(300, 580, 90, -30, 7)],
      ["tape-portrait", "about", "tape-sea", at(80, 62, 112, -28, 6), at(24, 82, 90, -28, 6)],
      ["tape-percy", "projects", "tape-stripe", at(438, 48, 112, 38, 7), at(300, 58, 90, 38, 7)],
    ] as const
  ).map(
    ([id, spreadId, name, wide, phone]): Scrap => ({
      id, spreadId, kind: "tape", label: "strip of tape", locked: false, content: image(name), wide, phone,
    }),
  ),
];

export function startingPieces(layout: Layout): Record<string, Placement> {
  return Object.fromEntries(scraps.flatMap((s) => (s[layout] && !s.locked ? [[s.id, s[layout]]] : [])));
}
