// Adelynn's own drawings, taped to the wall right of the moon and round the corner.
// x and y are the middle of a sheet in set units (8.5 cm). Round the corner x is the distance from the corner.
const L = (name, x, y, w, h, turn, tape, paper, alt, o = {}) => ({ name, x, y, w, h, turn, tape, paper, alt, wall: 1, faint: false, ...o });
const pencil = { faint: true }, side = { wall: 2 };
export const DRAWINGS = [
  L("looking-back", 11.75, 12.45, 2.4, 2.4, -0.05, "tape", 2, "A girl with a butterfly hair clip and a long cape, seen from behind, a sword in her hand", pencil),
  L("blue-kick", 14.2, 12.35, 2.35, 3.05, 0.04, "stripe", 1, "A laughing girl with a long braid kicking one leg back, drawn in blue"),
  L("dancing-fingers", 16.95, 12.75, 2.9, 2.2, -0.04, "tape", 0, "A hand walking on its fingertips over small blocks"),
  L("night-dew", 19.75, 12.35, 2.35, 3.0, 0.03, "sea", 1, "A girl with long wavy hair and large flowers in it, with Japanese writing beside her"),
  L("striding", 10.95, 9.55, 2.0, 3.1, 0.05, "tape", 0, "A girl with a butterfly hair clip walking in a wide coat, holding a sword", pencil),
  L("cap-braids", 13.3, 9.1, 2.35, 3.1, -0.03, "tape", 1, "A girl with two thick braids in a uniform coat and a peaked cap"),
  L("burning-flowers", 16.45, 9.75, 3.7, 2.8, 0.025, "stripe", 1, "Two hands holding dark flowers over a flame, with a skull in the violet smoke. In colour"),
  L("vermilion", 20.1, 9.25, 2.45, 3.15, -0.045, "tape", 0, "A girl leaning back and reaching one open hand towards you, titled Vermilion. A note on it says: pose ref used", { note: ["pose ref", "used"] }),
  L("chibi", 9.75, 7.0, 1.35, 2.4, -0.1, "stripe", 1, "A tiny cartoon girl with a butterfly hair clip and wide sleeves", { faint: true, z: -7.12 }),
  L("standing", 13.35, 5.8, 1.6, 3.15, 0.04, "sea", 0, "A girl with a butterfly hair clip standing upright with a drawn sword", pencil),
  L("arigatou", 15.35, 6.35, 2.15, 3.15, -0.04, "tape", 1, "A smiling girl with flowers over one eye, saying thank you in Japanese"),
  L("bored-in-class", 17.7, 6.72, 2.75, 2.15, 0.05, "tape", 1, "Two views of a schoolgirl with a very long braid, one of them laughing"),
  L("sword-up", 20.45, 5.75, 1.75, 2.95, -0.03, "stripe", 0, "A girl with a butterfly hair clip holding her sword straight up, red stains on her sleeve", pencil),
  L("eye", 17.15, 5.05, 0.95, 0.95, -0.12, "tape", 3, "A study of one eye", pencil),
  L("construction-head", 18.65, 4.95, 1.3, 1.6, 0.06, "sea", 2, "The first construction lines of a head", pencil),
  L("yellow-rose", 1.6, 10.5, 2.35, 3.1, 0.03, "tape", 0, "A girl with short hair and a tie, with small studies of eyes and Japanese writing beside her", side),
  L("cap-smile", 4.05, 10.75, 1.95, 3.1, -0.05, "sea", 1, "A smiling girl with long hair in a dark uniform and a peaked cap", side),
  L("big-portrait", 6.35, 10.35, 1.65, 3.9, 0.04, "tape", 0, "A girl with a butterfly hair clip, her sword pointing down", { ...side, ...pencil }),
  L("sunshine", 1.65, 7.2, 2.35, 2.95, -0.04, "stripe", 1, "A girl with straight hair and thin braids, with a study of her eye and Japanese writing", side),
  L("ponytail-flowers", 4.2, 7.45, 2.15, 3.1, 0.045, "tape", 2, "A laughing girl with a ponytail and flowers in her hair, one finger raised", side),
  L("ponytail-tie", 6.45, 6.9, 2.0, 2.8, -0.035, "tape", 1, "A girl with a curly ponytail and a striped tie, looking at you sideways", side),
  L("visor", 2.75, 4.75, 2.05, 2.1, 0.05, "tape", 0, "A heroine with long hair in the wind and a close-fitting suit with a belt", side),
  L("scratched", 5.1, 4.6, 1.55, 2.15, -0.06, "sea", 1, "A wide-eyed girl with a butterfly hair clip and red scratches on her cheeks", { ...side, ...pencil }),
  L("falling", 4.5, 13.55, 2.2, 2.25, 0.05, "tape", 1, "Studies of a girl falling through the air", side),
  L("braids", 1.75, 13.3, 1.85, 1.9, -0.06, "stripe", 2, "A light sketch of a girl with looped braids, eyes closed", { ...side, ...pencil }),
];
export const fileOf = (d) => `/drawings/${d.name}.webp`;
export const TAPES = { tape: "/textures/tape-cream.webp", stripe: "/textures/tape-stripe.webp", sea: "/textures/tape-sea.webp" };
/** The strip of tape on sheet i: width, place, turn. */
export const tapeOf = (d, i) => ({ w: Math.min(1, d.w * 0.5), x: ((i % 3) - 1) * 0.12, y: d.h / 2 - 0.02, turn: (i % 2 ? 1 : -1) * 0.07 });
/** How a sheet hangs: taped at the top, one lower corner coming off the wall. u and v go from -1 to 1. */
export const hangs = (i, u, v) => 0.3 * Math.max(0, -v) ** 2 * Math.max(0.12, 0.5 + 0.5 * u * (i % 2 ? 1 : -1));
/** Draws the drawing on its paper: plain, squared or a yellow note. */
export function paperOf(c, W, H, d, picture) {
  let seed = d.name.length * 7919 + 17;
  const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647, s = W / d.w / 270;
  c.fillStyle = ["#e6dfcf", "#ece7db", "#dfd5bf", "#d9c58c"][d.paper]; c.fillRect(0, 0, W, H);
  if (d.paper === 2) { c.strokeStyle = "rgba(90,120,135,.28)"; c.lineWidth = 1.5 * s; for (let k = 26 * s; k < Math.max(W, H); k += 26 * s) { c.beginPath(); c.moveTo(k, 0); c.lineTo(k, H); c.moveTo(0, k); c.lineTo(W, k); c.stroke(); } }
  for (let k = 0; k < 260; k++) { c.fillStyle = `rgba(110,85,55,${R() * 0.05})`; c.fillRect(R() * W, R() * H, (2 + R() * 26) * s, 1.5 * s); }
  if (d.paper === 0) { c.strokeStyle = "rgba(80,60,40,.16)"; c.lineWidth = 3 * s; c.beginPath(); c.moveTo(0, H * 0.5); c.lineTo(W, H * 0.505); c.stroke(); }
  const q = Math.min((W * 0.96) / picture.width, (H * 0.96) / picture.height), w = picture.width * q, h = picture.height * q;
  c.globalCompositeOperation = "multiply";
  for (let k = 0; k < (d.faint ? 3 : 1); k++) c.drawImage(picture, (W - w) / 2, (H - h) / 2, w, h); // light pencil needs some help
  c.globalCompositeOperation = "source-over";
  if (d.note) { // a slip of yellow paper, stuck on a corner that is empty
    c.save(); c.translate(W * 0.135, H * 0.925); c.rotate(-0.07); c.scale(W, W);
    c.shadowColor = "rgba(40,28,20,.45)"; c.shadowBlur = W * 0.012; c.shadowOffsetY = W * 0.005; c.fillStyle = "#dcc370"; c.fillRect(-0.112, -0.066, 0.224, 0.132); c.shadowColor = "transparent";
    c.fillStyle = "#26222a"; c.textAlign = "center"; c.scale(0.001, 0.001); c.font = "56px Pen"; d.note.forEach((line, k) => c.fillText(line, 0, -8 + k * 50)); c.restore();
  }
}
