// The room is photographed all round your eyes and stored as a map of directions: across is where you turn, up is
// where you look. Both bake.js and live.js need to agree on what it covers and how brightness is stored.
const rad = (x) => (x * Math.PI) / 180;
/** Where you can stand: at the desk, in front of the drawings, and round the corner. In metres and degrees.
 * From the drawings you also photograph what the lamp and the switch hide from the desk, or they would leave a ghost while you walk. */
export const STOPS = [
  { name: "desk", at: [-0.02, 1.28, 1.36], yaw: 0, pitch: -9, from: -62, to: 82, down: -50, up: 28 },
  { name: "wall", at: [1.0, 1.47, 0.44], yaw: 21, pitch: -1, from: -78, to: 88, down: -64, up: 38 },
  { name: "corner", at: [0.76, 1.47, -0.04], yaw: 72, pitch: 0, from: -2, to: 142, down: -40, up: 38 },
].map((s) => ({ ...s, left: rad(s.from), right: rad(s.to), bottom: rad(s.down), top: rad(s.up), wide: Math.round((s.to - s.from) * 11.555) * 2, tall: Math.round((s.up - s.down) * 11.538) * 2 }));
/** 8 bits hold everything from the dark hall to the bulb when they are spread out by a logarithm. */
export const CODE = `
const float K = 60., TOP = 10.;
vec3 pack(vec3 c) { return log2(1. + min(c, vec3(TOP)) * K) / log2(1. + TOP * K); }
vec3 unpack(vec3 e) { return (exp2(e * log2(1. + TOP * K)) - 1.) / K; }`;
