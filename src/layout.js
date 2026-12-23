/* Where things go: the size of a node, and a left to right layout with few crossings. No page code. */
import { snap } from './doc.js';

export const CELL = 36, MID = 68, COUNT = 22;
/* A section is a Planet section: an outpost with room for its planet's picture. */
const WIDE = 128, TALL = 102, ROW = 34, STRIP = 24;
/* A side is a list of cells. body is the part with the icons. */
export function size(p, kind = 'node') {
  const body = Math.max(kind === 'section' ? TALL : MID, ROW * Math.max(p.ins.length, p.outs.length)), mid = kind === 'outpost' || kind === 'section' ? WIDE : MID;
  return { body, mid, w: (p.ins.length ? CELL : 0) + mid + (p.outs.length ? CELL : 0), h: body + COUNT + (kind === 'node' ? STRIP : 0) };
}

const ACROSS = 130, DOWN = 34, APART = 90, LANE = 4;
/* boxes: [{ id, w, h }], edges: [{ from, to }]. Returns id -> { x, y }, starting at 0, 0. Separate factories are stacked. */
export function layout(boxes, edges) {
  const by = new Map(boxes.map(b => [b.id, { ...b, in: [], out: [] }])), out = new Map(); let top = 0;
  const seen = new Set(); for (const e of edges) { const a = by.get(e.from), b = by.get(e.to), key = e.from + '>' + e.to; if (!a || !b || a === b || seen.has(key)) continue; seen.add(key); a.out.push(b); b.in.push(a); }
  const left = new Set(by.values());
  for (const first of by.values()) { if (!left.delete(first)) continue; const part = [first]; for (const n of part) for (const m of [...n.in, ...n.out]) if (left.delete(m)) part.push(m);
    const tall = arrange(part); for (const n of part) out.set(n.id, { x: snap(n.x), y: snap(n.y + top) }); top += tall + APART; }
  return out;
}
/* Lay out one connected part. Sets x and y on its nodes and returns its height. */
function arrange(part) {
  /* Columns: the longest way to an end, ignoring links that close a loop, so material moves right except in real loops. */
  const state = new Map(), order = [], back = new Set(), key = (a, b) => a.id + '>' + b.id;
  const walk = start => { const stack = [[start, 0]]; state.set(start, 1); while (stack.length) { const t = stack[stack.length - 1], n = t[0]; if (t[1] < n.in.length) { const m = n.in[t[1]++]; if (state.get(m) === 1) back.add(key(m, n)); else if (!state.has(m)) { state.set(m, 1); stack.push([m, 0]); } } else { state.set(n, 2); order.push(n); stack.pop(); } } };
  part.filter(n => !n.out.length).forEach(walk); part.forEach(n => { if (!state.has(n)) walk(n); });
  part.forEach(n => { n.col = 0; }); order.reverse().forEach(n => n.in.forEach(m => { if (!back.has(key(m, n))) m.col = Math.max(m.col, n.col + 1); }));
  const cols = []; part.forEach(n => (cols[n.col] ||= []).push(n)); const L = cols.filter(Boolean).reverse(); L.forEach((l, k) => l.forEach(n => { n.col = k; }));
  let x = 0; for (const l of L) { const w = Math.max(...l.map(n => n.w)); l.forEach(n => { n.x = x + (w - n.w) / 2; }); x += w + ACROSS; }
  /* A link that skips columns gets a place in each one, so machines make room for it. */
  const wires = [], near = new Map(part.map(n => [n, []])), join = (a, b) => { wires.push([a, b]); near.get(a).push(b); near.get(b).push(a); };
  for (const n of part) for (const m of n.out) { const [a, b] = n.col <= m.col ? [n, m] : [m, n]; let from = a; for (let c = a.col + 1; c < b.col; c++) { const lane = { lane: true, h: LANE, col: c }; near.set(lane, []); L[c].push(lane); join(from, lane); from = lane; } join(from, b); }
  const mid = n => n.y + n.h / 2, stack = l => { let y = 0; for (const n of l) { n.y = y; y += n.h + DOWN; } const shift = (y - DOWN) / 2; l.forEach(n => { n.y -= shift; }); };
  /* Order: move each node towards the average height of its neighbours, and keep the order with the fewest crossings. */
  const inCol = L.map(() => []); wires.forEach(w => inCol[w[0].col].push(w)); const crossings = () => { let c = 0; for (const l of inCol) { if (l.length > 300) continue; for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) if (l[i][0].col !== l[i][1].col && (mid(l[i][0]) - mid(l[j][0])) * (mid(l[i][1]) - mid(l[j][1])) < 0) c++; } return c; };
  L.forEach(stack); let best = crossings(), kept = L.map(l => l.slice());
  for (let s = 0; s < 24 && best; s++) { for (const l of s % 2 ? L.slice().reverse() : L) { const want = new Map(l.map(n => { const m = near.get(n); return [n, m.length ? m.reduce((t, q) => t + mid(q), 0) / m.length : mid(n)]; })); l.sort((a, b) => want.get(a) - want.get(b)); stack(l); } const c = crossings(); if (c < best) { best = c; kept = L.map(l => l.slice()); } }
  kept.forEach(stack);
  const pull = (a, b) => a.lane && b.lane ? 6 : a.lane || b.lane ? 3 : 1;   // keep long links straight
  /* Heights: with the order fixed, pull each node level with its neighbours and push apart what then overlaps. */
  for (let s = 0; s < 60; s++) for (const l of s % 2 ? kept.slice().reverse() : kept) { l.forEach(n => { const m = near.get(n); if (m.length) n.y = m.reduce((t, q) => t + mid(q) * pull(n, q), 0) / m.reduce((t, q) => t + pull(n, q), 0) - n.h / 2; });
    const want = l.map(n => n.y); for (let k = 1; k < l.length; k++) l[k].y = Math.max(l[k].y, l[k - 1].y + l[k - 1].h + DOWN); const off = l.reduce((t, n, k) => t + want[k] - n.y, 0) / l.length; l.forEach(n => { n.y += off; }); }
  const y0 = Math.min(...part.map(n => n.y)); part.forEach(n => { n.y -= y0; }); return Math.max(...part.map(n => n.y + n.h));
}
