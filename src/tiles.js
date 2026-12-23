/* Where a building in a blueprint sits on the ground. Tiles count right and down, directions are 0 north, 4 east, 8 south, 12 west. No page code. */
/* A point beside a building facing north, once the building faces `d`. */
export const turn = ([x, y], d) => d === 4 ? [-y, x] : d === 8 ? [-x, -y] : d === 12 ? [y, -x] : [x, y];
/* Width and height as it stands. Rails and vehicles do not follow the grid, so this is not for them. */
export const size = (b, d = 0) => d % 8 === 4 ? [b.h, b.w] : [b.w, b.h];
/* The top left tile, then every tile it stands on. */
export const corner = (b, e) => { const [w, h] = size(b, e.direction); return [Math.round(e.position.x - w / 2), Math.round(e.position.y - h / 2)]; };
export const tiles = (b, e) => { const [w, h] = size(b, e.direction), [x, y] = corner(b, e); return Array.from({ length: w * h }, (_, k) => [x + k % w, y + Math.floor(k / w)]); };
/* Where a rail runs, as [end, bend, end] from its middle, or null when we do not know. Only for the kinds whose ends were worked out from real blueprints: every end there meets another one. */
const CORNERS = { 2: [[0, -1], [1, 0]], 6: [[1, 0], [0, 1]], 10: [[0, 1], [-1, 0]], 14: [[-1, 0], [0, -1]] }, half = (a, b) => [a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b];
export function rail(name, d) {
  if (/^(elevated-)?straight-rail$/.test(name)) return d % 8 === 0 ? half([0, -1], [0, 1]) : d % 8 === 4 ? half([-1, 0], [1, 0]) : d % 8 === 2 ? half([-1, 1], [1, -1]) : half([-1, -1], [1, 1]);
  if (name === 'legacy-straight-rail') return CORNERS[d] ? half(...CORNERS[d]) : rail('straight-rail', d);
  if (name === 'legacy-curved-rail') { const s = d % 4 ? -1 : 1; return [[s, 4], [s, 0], [-2 * s, -3]].map(p => turn(p, d - d % 4)); } return null;
}
