/* Where things on belts can go, lane by lane. It answers what can arrive, never how fast or when. No page code.
   A node is one lane of one belt piece, numbered; lane 0 is left and 1 is right, facing the way the belt moves. A splitter has nodes on the way in and others on the way out. */
import { size, turn } from './tiles.js';

const list = v => Array.isArray(v) ? v : [], key = (x, y) => (y + 1048576) * 4194304 + x + 1048576, AHEAD = { 0: [0, -1], 4: [1, 0], 8: [0, 1], 12: [-1, 0] };
const BELTS = new Set(['transport-belt', 'underground-belt', 'splitter', 'lane-splitter', 'loader', 'linked-belt']);

/* `L` is the building data, `entities` a blueprint's list in 2.x terms (see modern()). Anything that is not a belt is passed over. Buildings are named by their place in the list.
   Gives, for each node: `own` its building, `lane`, `out` its ways on as { to } with `only` or `not` when a splitter filters, `into` the nodes before it, `seg` and `pos` its run and place in it.
   `runs` are stretches with one way in and one way on, in order, as { nodes, loop }. Something put on part way along a run only reaches what comes after it, unless it is a loop.
   `starts` and `ends` are where belts begin and stop, as { e, nodes, why }: "open" for a plain end, "half" for the unused side of a splitter, "lone" for an underground without its partner, "loader" for a chest or machine beyond.
   `pairs` joins undergrounds, both ways round. */
export function trace(L, entities) {
  const own = [], lane = [], out = [], into = [], pieces = [], at = new Map(), byE = new Map(), pairs = new Map(), starts = [], ends = [];
  const lanes = e => [0, 1].map(l => { own.push(e); lane.push(l); out.push([]); into.push([]); (byE.get(e) || byE.set(e, []).get(e)).push(own.length - 1); return own.length - 1; });
  const link = (a, b, rule) => { out[a].push({ to: b, ...rule }); into[b].push(a); };
  /* `behind`: takes a belt from straight behind. `side`: takes belts from the sides, at any point, or only early or late in the tile because the rest is under cover. */
  const add = (e, b, v, d, spot, more) => { const [dx, dy] = turn(spot, d), x = Math.floor(v.position.x + dx), y = Math.floor(v.position.y + dy), p = { e, b, d, x, y, in: null, out: null, behind: false, side: '', fed: [], ...more }; pieces.push(p); at.set(key(x, y), p); return p; };

  list(entities).forEach((v, e) => {
    const b = v && typeof v === 'object' && Object.hasOwn(L.buildings, v.name) ? L.buildings[v.name] : null, d = v?.direction ?? 0; if (!b || !BELTS.has(b.t) || !AHEAD[d] || ![v.position?.x, v.position?.y].every(n => Number.isFinite(n) && Math.abs(n) < 1e6)) return;
    if (b.t === 'splitter' || b.t === 'lane-splitter') {
      const wide = b.t === 'splitter', a = (wide ? [-0.5, 0.5] : [0]).map(x => add(e, b, v, d, [x, 0], { behind: true, in: lanes(e), out: lanes(e), half: wide }));
      const pick = ['left', 'right'].indexOf(v.output_priority), filter = pick >= 0 && v.filter ? typeof v.filter === 'string' ? { name: v.filter } : v.filter : null, rule = side => !filter ? {} : side === pick ? { only: filter } : { not: filter };
      if (wide) for (const p of a) a.forEach((q, side) => [0, 1].forEach(l => link(p.in[l], q.out[l], rule(side)))); else for (const l of [0, 1]) for (const m of [0, 1]) link(a[0].in[l], a[0].out[m], rule(m));
      return;
    }
    const n = lanes(e), exit = v.type === 'output';
    if (b.t === 'transport-belt') add(e, b, v, d, [0, 0], { in: n, out: n, behind: true, side: 'any' });
    else if (b.t === 'underground-belt') add(e, b, v, d, [0, 0], exit ? { in: n, out: n, side: 'late', under: 'out' } : { in: n, behind: true, side: 'early', under: 'in' });
    else add(e, b, v, d, [0, (exit ? -1 : 1) * (size(b)[1] - 1) / 2], exit ? { out: n, in: n, loader: true } : { in: n, behind: true, loader: true });
  });

  /* An entrance joins the first underground of its own kind on its line, if that is an exit going the same way. */
  for (const p of pieces) if (p.under === 'in') { const [dx, dy] = AHEAD[p.d]; for (let k = 1; k <= p.b.reach; k++) { const q = at.get(key(p.x + dx * k, p.y + dy * k)); if (!q?.under || q.b !== p.b || q.d % 8 !== p.d % 8) continue; if (q.under === 'out' && q.d === p.d) { pairs.set(p.e, q.e); pairs.set(q.e, p.e); [0, 1].forEach(l => link(p.in[l], q.out[l])); } break; } }

  for (const p of pieces) { if (!p.out) continue; const [dx, dy] = AHEAD[p.d], q = at.get(key(p.x + dx, p.y + dy)), ok = q && (q.d === p.d ? q.behind : q.d % 8 !== p.d % 8 && !!q.side); if (ok) q.fed.push(p); else p.stops = true; }
  for (const q of pieces) for (const p of q.fed) {
    /* One belt from the side and nothing else makes a curve, which keeps its lanes. Otherwise a side belt lands on the near lane. */
    if (p.d === q.d || q.side === 'any' && q.fed.length === 1) { [0, 1].forEach(l => link(p.out[l], q.in[l])); continue; }
    const near = (p.d - q.d + 16) % 16 === 4 ? 0 : 1, open = q.side === 'any' ? [0, 1] : [(p.d + 12) % 16 === (q.side === 'late' ? q.d : (q.d + 8) % 16) ? 0 : 1]; for (const l of open) link(p.out[l], q.in[near]);
  }

  const sides = new Map(); for (const p of pieces) if (p.half) (sides.get(p.e) || sides.set(p.e, []).get(p.e)).push(p);
  for (const p of pieces) {
    const lone = p.under && !pairs.has(p.e), other = (test) => p.half && sides.get(p.e).some(q => q !== p && test(q));
    if (!p.fed.length && !(p.under === 'out' && !lone)) starts.push({ e: p.e, nodes: p.in, why: p.loader && !p.behind ? 'loader' : lone && p.under === 'out' ? 'lone' : other(q => q.fed.length) ? 'half' : 'open' });
    if (p.stops || !p.out && !(p.under === 'in' && !lone)) ends.push({ e: p.e, nodes: p.out || p.in, why: p.loader && p.behind ? 'loader' : lone && p.under === 'in' ? 'lone' : other(q => !q.stops) ? 'half' : 'open' });
  }

  const N = own.length, seg = new Int32Array(N).fill(-1), pos = new Int32Array(N), runs = [], next = a => out[a].length === 1 && !out[a][0].only && !out[a][0].not && into[out[a][0].to].length === 1 ? out[a][0].to : -1;
  const follow = a => { const nodes = []; let c = a; while (c >= 0 && seg[c] < 0) { seg[c] = runs.length; pos[c] = nodes.length; nodes.push(c); c = next(c); } runs.push({ nodes, loop: c === a }); };
  for (let a = 0; a < N; a++) if (seg[a] < 0 && !(into[a].length === 1 && next(into[a][0]) === a)) follow(a);
  for (let a = 0; a < N; a++) if (seg[a] < 0) follow(a);
  return { own, lane, out, into, seg, pos, runs, starts, ends, pairs, nodes: byE };
}

/* The belts of a build, as see() gives it. Here buildings are named by their place in its list. */
const belts = new WeakMap(); export function beltsOf(L, seen) { let t = belts.get(seen); if (!t) belts.set(seen, t = trace(L, seen.list.map(v => ({ name: v.name, position: v, direction: v.d, type: v.out ? 'output' : 'input', output_priority: v.e.output_priority, filter: v.e.filter })))); return t; }

/* Every node reached from these, onward or back. The ones it began with are included only when a loop leads to them. */
export function reach(t, from, back = false) { const seen = new Set(), todo = [...from]; while (todo.length) { const a = todo.pop(); for (const o of back ? t.into[a] : t.out[a]) { const b = back ? o : o.to; if (!seen.has(b)) { seen.add(b); todo.push(b); } } } return seen; }
/* The buildings before and after one, for highlighting. In a loop the same building is in both. */
export const around = (t, e) => { const own = t.nodes.get(e) || [], of = back => { const s = new Set([...reach(t, own, back)].map(a => t.own[a])); s.delete(e); return s; }; return { up: of(true), down: of(false) }; };
