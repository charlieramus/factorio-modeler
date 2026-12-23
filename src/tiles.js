/* Where a building in a blueprint sits on the ground. Tiles count right and down, directions are 0 north, 4 east, 8 south, 12 west. No page code. */
/* A point beside a building facing north, once the building faces `d`. */
export const turn = ([x, y], d) => d === 4 ? [-y, x] : d === 8 ? [-x, -y] : d === 12 ? [y, -x] : [x, y];
/* Width and height as it stands. Rails and vehicles do not follow the grid, so this is not for them. */
export const size = (b, d = 0) => d % 8 === 4 ? [b.h, b.w] : [b.w, b.h];
/* The top left tile, then every tile it stands on. */
export const corner = (b, e) => { const [w, h] = size(b, e.direction); return [Math.round(e.position.x - w / 2), Math.round(e.position.y - h / 2)]; };
export const tiles = (b, e) => { const [w, h] = size(b, e.direction), [x, y] = corner(b, e); return Array.from({ length: w * h }, (_, k) => [x + k % w, y + Math.floor(k / w)]); };
