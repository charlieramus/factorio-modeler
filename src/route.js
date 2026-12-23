/* Right-angle links that nobody has bent: round the machines instead of under them, and side by side instead of on top of each other. No page code. */
import { square } from './paths.js';
const GAP = 20, LANE = 14, TURN = 40, HIT = 600, LANES = [0, 1, 2, 3], SIDES = 36, HEIGHTS = 24;

/* seg: { x1, y1, x2, y2 } with x1 <= x2 and y1 <= y2, and the two ports it belongs to. Links that share a port carry the same item and may run together. */
const segs = (pts, l) => pts.slice(1).map((b, i) => { const a = pts[i]; return { x1: Math.min(a[0], b[0]), y1: Math.min(a[1], b[1]), x2: Math.max(a[0], b[0]), y2: Math.max(a[1], b[1]), out: l.out, in: l.in }; });
const kin = (a, b) => a.out === b.out || a.in === b.in, touch = (s, b, by) => s.x1 < b.r + by && s.x2 > b.l - by && s.y1 < b.b + by && s.y2 > b.t - by;

/* How bad a way is. Stops counting at `most`. Length first, because that alone rules out most ways. */
function cost(pts, l, boxes, near, most) {
  let c = TURN * (pts.length - 2); for (let i = 1; i < pts.length; i++) c += Math.abs(pts[i][0] - pts[i - 1][0]) + Math.abs(pts[i][1] - pts[i - 1][1]);
  for (let i = 1; i < pts.length && c < most; i++) { const a = pts[i - 1], b = pts[i], x1 = Math.min(a[0], b[0]), x2 = Math.max(a[0], b[0]), y1 = Math.min(a[1], b[1]), y2 = Math.max(a[1], b[1]), flat = y1 === y2;
    for (const o of boxes) if (x1 < o.r + 8 && x2 > o.l - 8 && y1 < o.b + 8 && y2 > o.t - 8) { if (x1 < o.r - 1 && x2 > o.l + 1 && y1 < o.b - 1 && y2 > o.t + 1) c += HIT; else if (o.id !== l.from && o.id !== l.to) c += 60; } if (c >= most) return c;
    for (const o of near) { if (o.x1 > x2 + LANE || o.x2 < x1 - LANE || o.y1 > y2 + LANE || o.y2 < y1 - LANE || o.out === l.out || o.in === l.in) continue; if (flat !== (o.y1 === o.y2)) { if (x1 < o.x2 && o.x1 < x2 && y1 < o.y2 && o.y1 < y2) c += 12; continue; }
      const off = flat ? Math.abs(y1 - o.y1) : Math.abs(x1 - o.x1), along = flat ? Math.min(x2, o.x2) - Math.max(x1, o.x1) : Math.min(y2, o.y2) - Math.max(y1, o.y1); if (off < LANE - 4 && along > 0) c += 80 + 2 * along; } }
  return c;
}
/* One link: across, down and across again, or with a stretch between the machines when that is not clear. */
function way(l, boxes, near) {
  const [ax, ay] = l.a, [bx, by] = l.b, half = (ax + bx) / 2; let best = null, least = Infinity; const go = p => { const pts = square(p)?.pts; if (!pts) return; const c = cost(pts, l, boxes, near, least); if (c < least) { least = c; best = pts; } };
  if (ay === by && bx > ax) go([l.a, l.b]); const direct = Math.abs(bx - ax) + Math.abs(by - ay) + 2 * TURN;
  const sides = LANES.flatMap(k => [half + k * LANE, half - k * LANE, ax + GAP + k * LANE, bx - GAP - k * LANE]), among = boxes.filter(b => b.r > ax && b.l < bx); for (const b of among) for (const k of LANES) sides.push(b.r + GAP + k * LANE, b.l - GAP - k * LANE);
  for (const x of [...new Set(sides)].filter(x => x >= ax + LANE && x <= bx - LANE).sort((p, q) => Math.abs(p - half) - Math.abs(q - half)).slice(0, SIDES)) { if (least <= direct) break; go([l.a, [x, ay], [x, by], l.b]); }
  if (best && least < direct + 60) return best;
  /* Heights to try: just above and below whatever is in between, the nearest first. */
  const l0 = Math.min(ax, bx) - 90, r0 = Math.max(ax, bx) + 90, mid = (ay + by) / 2, highs = [mid, Math.max(ay, by) + 90]; for (const b of boxes) if (b.r > l0 && b.l < r0) highs.push(b.t - 17, b.b + 17, b.t - 17 - LANE, b.b + 17 + LANE);
  const far = y => Math.max(0, Math.min(ay, by) - y, y - Math.max(ay, by)); for (const y of [...new Set(highs)].sort((p, q) => far(p) - far(q) || Math.abs(p - mid) - Math.abs(q - mid)).slice(0, HEIGHTS)) for (const i of LANES) { const x1 = ax + GAP + i * LANE; if (direct + 2 * far(y) >= least) break; for (const j of LANES) { const x2 = bx - GAP - j * LANE; go([l.a, [x1, ay], [x1, y], [x2, y], [x2, by], l.b]); } }
  return best;
}
/* Where along the way the label fits: near the middle, off the machines and off the other labels. */
const SPOTS = [0.5, 0.44, 0.56, 0.38, 0.62, 0.32, 0.68, 0.26, 0.74, 0.2, 0.8, 0.14, 0.86], TALL = 22;
const pointAt = (pts, share) => { const run = pts.slice(1).map((p, i) => Math.abs(p[0] - pts[i][0]) + Math.abs(p[1] - pts[i][1])); let left = run.reduce((s, v) => s + v, 0) * share; for (let i = 0; i < run.length; i++) { if (left <= run[i] && run[i]) return [0, 1].map(k => pts[i][k] + (pts[i + 1][k] - pts[i][k]) * left / run[i]); left -= run[i]; } return pts[0]; };
function spot(pts, l, boxes, labels, near) {
  let best = null, least = Infinity; for (const f of SPOTS) { const at = pointAt(pts, f), b = { l: at[0] - l.wide / 2, r: at[0] + l.wide / 2, t: at[1] - TALL / 2, b: at[1] + TALL / 2 }; let c = Math.abs(f - 0.5) * 100;
    for (const o of boxes) if (touch({ x1: b.l, x2: b.r, y1: b.t, y2: b.b }, o, 0)) c += 300; for (const o of labels) if (touch({ x1: b.l, x2: b.r, y1: b.t, y2: b.b }, o, 0)) c += 250; for (const s of near) if (!kin(s, l) && touch(s, b, 0)) c += 25; if (c < least) { least = c; best = { at, box: b }; } if (!c) break; }
  return best;
}
/* links: [{ key, from, to: node ids, out, in: names of the two ports, a, b: where they are, wide: label width }], boxes: [{ id, l, t, r, b }].
   done: ways already settled, as returned. Gives a Map of key -> { pts, at, segs, box }, at being the place for the label. */
export function route(links, boxes, done = []) {
  const all = done.flatMap(w => w.segs), labels = done.map(w => w.box), out = new Map(), size = l => Math.abs(l.b[0] - l.a[0]) + Math.abs(l.b[1] - l.a[1]);
  const round = l => { const x1 = Math.min(l.a[0], l.b[0]) - 120, x2 = Math.max(l.a[0], l.b[0]) + 120, y1 = Math.min(l.a[1], l.b[1]) - 260, y2 = Math.max(l.a[1], l.b[1]) + 260; return [boxes.filter(b => b.r > x1 && b.l < x2 && b.b > y1 && b.t < y2), s => s.x2 > x1 && s.x1 < x2 && s.y2 > y1 && s.y1 < y2]; };
  const order = [...links].sort((a, b) => size(a) - size(b) || (a.key < b.key ? -1 : 1)); for (const l of order) { const [by, close] = round(l), pts = way(l, by, all.filter(close)), own = segs(pts, l); all.push(...own); out.set(l.key, { pts, segs: own }); }
  for (const l of order) { const w = out.get(l.key), [by, close] = round(l), s = spot(w.pts, l, by, labels, all.filter(close)); w.at = s.at; w.box = s.box; labels.push(s.box); }
  return out;
}
