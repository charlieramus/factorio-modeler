/* How a view moves, the same on plans and builds. A view is { x, y, k }: where the world's origin is on screen, and the zoom. No page code. */
/* Zoom by a factor and keep the point at px, py where it is. `out` is the furthest out. */
export const zoomed = (v, by, px, py, out) => { const k = Math.min(2.5, Math.max(out, v.k * by)); return { k, x: px - (px - v.x) * k / v.k, y: py - (py - v.y) * k / v.k }; };
export const wheelBy = e => Math.exp(-Math.max(-120, Math.min(120, e.deltaY * (e.deltaMode ? 30 : 1))) * 0.0016);
/* The view that shows the box [left, top, right, bottom] in the middle of W by H. */
export function fitted([a, b, c, d], W, H, out) { const m = Math.min(70, W * 0.1), k = Math.min(1.25, Math.max(out, Math.min((W - 2 * m) / (c - a), (H - 2 * m) / (d - b)))); return { k, x: (W - (a + c) * k) / 2, y: (H - (b + d) * k) / 2 }; }
