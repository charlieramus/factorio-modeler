/* The shape of a link: a curve, a line of right angles or a straight line, through any waypoints. No page code. */
export const STYLES = [['curve', 'Curves'], ['angle', 'Right angles'], ['direct', 'Direct']], STUB = 70;
const away = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]), between = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

/* ---- curves ---- */
const plain = ([x1, y1], [x2, y2]) => { const dx = x2 - x1, c = dx > 0 ? Math.max(30, dx / 2) : Math.min(160, 60 - dx / 3); return [[x1, y1], [x1 + c, y1], [x2 - c, y2], [x2, y2]]; };
const middle = ([a, b, c, d]) => [0, 1].map(k => (a[k] + 3 * b[k] + 3 * c[k] + d[k]) / 8);
/* One cubic per leg. Both sides of a waypoint share its direction, from the point before to the point after, so there is no kink. */
function smooth(pts, from, to) {
  const last = pts.length - 1, aim = pts.map((p, i) => { if ((i === 0 && from) || (i === last && to)) return [1, 0]; const a = pts[Math.max(0, i - 1)], b = pts[Math.min(last, i + 1)], n = away(a, b); return n ? [(b[0] - a[0]) / n, (b[1] - a[1]) / n] : [1, 0]; });
  return pts.slice(1).map((b, i) => { const a = pts[i], n = away(a, b), h = port => port ? Math.min(160, Math.max(n / 3, Math.min(30, n))) : n / 3, s = h(i === 0 && from), t = h(i + 1 === last && to);
    return [a, [a[0] + aim[i][0] * s, a[1] + aim[i][1] * s], [b[0] - aim[i + 1][0] * t, b[1] - aim[i + 1][1] * t], b]; });
}

/* ---- right angles ---- */
/* Directions are 0 right, 1 down, 2 left, 3 up, so d ^ 2 is the way back. */
const WAY = [[1, 0], [0, 1], [-1, 0], [0, -1]], STEP = 20, ROUND = 40, TURN = 40;
const heading = (a, b) => a[1] === b[1] ? b[0] > a[0] ? 0 : 2 : a[0] === b[0] ? b[1] > a[1] ? 1 : 3 : -1;
/* Drop repeated points and join runs. Null when it is not square or turns back on itself. */
export function square(pts) {
  const out = [pts[0]], dirs = []; for (const p of pts.slice(1)) { const a = out[out.length - 1]; if (a[0] === p[0] && a[1] === p[1]) continue; const d = heading(a, p), was = dirs[dirs.length - 1]; if (d < 0 || (dirs.length && d === (was ^ 2))) return null; if (d === was) out[out.length - 1] = p; else { out.push(p); dirs.push(d); } }
  return { pts: out, dirs };
}
const span = pts => pts.reduce((s, p, i) => i ? s + away(pts[i - 1], p) : 0, 0);
/* The shortest way from a to b that sets off in direction f and arrives in direction l, counting each turn as extra length. */
function leg(a, b, f, l) {
  if (a[0] === b[0] && a[1] === b[1]) return f === l ? { pts: [a, b], cost: 0 } : null; let best = null;
  const least = Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]) + TURN * ((f ^ l) & 1 ? 1 : f === l && heading(a, b) === f ? 0 : 2) + 1e-9;   // no way can be shorter, so stop at the first that is this short
  for (const s of [0, STEP]) for (const t of [0, STEP]) { const S = [a[0] + WAY[f][0] * s, a[1] + WAY[f][1] * s], E = [b[0] - WAY[l][0] * t, b[1] - WAY[l][1] * t], direct = s + t + Math.abs(E[0] - S[0]) + Math.abs(E[1] - S[1]); if (best && direct >= best.cost) continue;
    const mids = k => [(S[k] + E[k]) / 2, Math.min(S[k], E[k]) - ROUND, Math.max(S[k], E[k]) + ROUND], sets = heading(S, [E[0], S[1]]), drops = heading(S, [S[0], E[1]]), across = s || (f ^ 1) & 1, down = s || f & 1;   // without a first step, the way must set off along f by itself
    const ways = [[]]; if (across && (s || sets === f)) ways.push([[E[0], S[1]]]); if (down && (s || drops === f)) ways.push([[S[0], E[1]]]);
    if (across) for (const x of mids(0)) ways.push([[x, S[1]], [x, E[1]]]); if (down) for (const y of mids(1)) ways.push([[S[0], y], [E[0], y]]);
    for (const via of ways) { const q = square([a, S, ...via, E, b]); if (!q || q.dirs[0] !== f || q.dirs[q.dirs.length - 1] !== l) continue; const cost = span(q.pts) + TURN * (q.dirs.length - 1); if (!best || cost < best.cost - 1e-9) best = { pts: q.pts, cost }; if (cost <= least) return best; } }
  return best;
}
/* Every leg, choosing how to pass each waypoint so that the whole is short and nothing turns back at one. */
function angles(pts, from, to) {
  let open = from ? [{ dir: 0, cost: 0, legs: [] }] : [0, 1, 2, 3].map(dir => ({ dir, cost: 0, legs: [] })); const last = pts.length - 2, same = i => pts[i][0] === pts[i + 1][0] && pts[i][1] === pts[i + 1][1]; let first = 0; while (first < last && same(first)) first++;   // a waypoint may sit right on the port
  for (let i = 0; i <= last; i++) { const next = [], known = {}, still = same(i); for (const o of open) for (let f = 0; f < 4; f++) { if (i <= first || still ? f !== o.dir : f === (o.dir ^ 2)) continue; for (let l = 0; l < 4; l++) { if (i === last && to && l !== 0) continue;
      const way = known[f * 4 + l] === undefined ? known[f * 4 + l] = leg(pts[i], pts[i + 1], f, l) : known[f * 4 + l]; if (!way) continue; const cost = o.cost + way.cost + (f === o.dir ? 0 : TURN); if (!next[l] || cost < next[l].cost) next[l] = { dir: l, cost, legs: [...o.legs, way.pts] }; } }
    open = next.filter(Boolean); }
  return open.reduce((a, b) => b.cost < a.cost ? b : a).legs;
}
function halfway(pts) { let left = span(pts) / 2; for (let i = 1; i < pts.length; i++) { const n = away(pts[i - 1], pts[i]); if (left <= n && n) return [0, 1].map(k => pts[i - 1][k] + (pts[i][k] - pts[i - 1][k]) * left / n); left -= n; } return pts[0]; }

/* from: where it leaves an output, to: where it enters an input. One may be null, when that end is outside the open outpost: the link then ends
   at its last waypoint, or a short way out. under: the bottom of the machine, for a link from a machine to itself, which goes round below.
   Returns the path `d`, its `legs` (cubics for curves, otherwise corners), and `mids`, the middle of each leg; mids[0] is where the label goes without waypoints. */
export function trace(style, from, to, via = [], under) {
  const pts = [from, ...via, to].filter(Boolean), line = legs => 'M' + legs.map((l, i) => (i ? l.slice(1) : l).join('L')).filter(Boolean).join('L');
  if (pts.length === 1) { const [x, y] = pts[0], end = [x + (from ? STUB : -STUB), y], l = from ? [[x, y], end] : [end, [x, y]]; return { d: line([l]), legs: [l], mids: [end] }; }
  const round = !via.length && under !== undefined, low = round && [(from[0] + to[0]) / 2, under + 34];
  if (style === 'angle') { const legs = angles(round ? [from, low, to] : pts, !!from, !!to); return { d: line(legs), legs, mids: round ? [low] : legs.map(halfway) }; }
  if (style === 'direct' && !round) { const legs = pts.slice(1).map((p, i) => [pts[i], p]); return { d: line(legs), legs, mids: legs.map(l => between(...l)) }; }
  const legs = round ? [[from, [from[0] + 60, from[1]], [from[0] + 60, low[1]], low], [low, [2 * low[0] - from[0] - 60, low[1]], [to[0] - 60, to[1]], to]] : via.length ? smooth(pts, !!from, !!to) : [plain(from, to)];
  return { d: 'M' + legs[0][0] + legs.map(l => 'C' + l.slice(1).join(' ')).join(''), legs, mids: round ? [low] : legs.map(middle), cubic: true };
}

/* ---- finding a place on a link ---- */
/* Points along a traced link, close together: { leg, at, far }, far being how far along the whole link it is. */
function along({ legs, cubic }, every) {
  const out = []; let far = 0, was = null; const put = (leg, at) => { if (was) far += away(was, at); was = at; out.push({ leg, at, far }); };
  legs.forEach((l, leg) => { if (cubic) { const [a, b, c, d] = l, n = Math.max(8, Math.ceil((away(a, b) + away(b, c) + away(c, d)) / every)); for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; put(leg, [0, 1].map(k => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k])); } return; }
    l.forEach((p, i) => { if (!i) return put(leg, p); const a = l[i - 1], n = Math.max(1, Math.ceil(away(a, p) / every)); for (let j = 1; j <= n; j++) put(leg, [0, 1].map(k => a[k] + (p[k] - a[k]) * j / n)); }); });
  return out;
}
/* The point of a link nearest to p. */
export const nearest = (shape, p) => along(shape, 2).reduce((a, b) => away(b.at, p) < away(a.at, p) ? b : a);
/* A place on a link for one more label, as far as it can be from the ones `taken` and from the ends. `clear(at)` says whether a label fits there. Null when none does. */
export function roomy(shape, taken, clear) {
  const l = along(shape, 6), last = l[l.length - 1].far; let best = null, most = 0;
  for (const q of l) { const room = Math.min(...taken.map(t => away(t, q.at)), 2 * q.far + 1, 2 * (last - q.far) + 1); if (room > most && clear(q.at)) { most = room; best = q; } } return best;
}
