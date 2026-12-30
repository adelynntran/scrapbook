// The room is photographed all round your eyes and stored as a map of directions: across is where you turn, up is
// where you look. Both bake.js and live.js need to agree on what it covers and how brightness is stored.
const rad = (x) => (x * Math.PI) / 180;
export const LEFT = rad(-62), RIGHT = rad(82), DOWN = rad(-50), UP = rad(28);
export const WIDTH = 3328, HEIGHT = 1800;
/** 8 bits hold everything from the dark hall to the bulb when they are spread out by a logarithm. */
export const CODE = `
const float K = 60., TOP = 10.;
vec3 pack(vec3 c) { return log2(1. + min(c, vec3(TOP)) * K) / log2(1. + TOP * K); }
vec3 unpack(vec3 e) { return (exp2(e * log2(1. + TOP * K)) - 1.) / K; }`;
