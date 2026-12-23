/* Works out a factory the user drew: machine counts, link rates, what is missing and what is spare. No page code.

   The rules (docs/DECISIONS.md):
   - A limit is the most a node may run. A limited node runs at its limit unless a linked input falls short; output nobody takes is spare.
   - A node without a limit runs as fast as its linked inputs allow, but makes no more than every one of its linked outputs can use,
     as in the game, where one full output stops the machine. 
   - A node linked to itself (kovarex, coal liquefaction) feeds itself first. Only what is left over, or still needed, is shared.
   - Inputs with no link are treated as supplied. Several links into one input add together, each asked for an equal share.
   - An output offers each link an equal share. What a link cannot use is shared among the others.
   - A splitter passes its item on unchanged. A priority link is offered, or asked for, everything first; the others share the rest.

   How: every link carries an offer (the most its source could send) and an ask (the most its target could take); the flow is the smaller.
   Sweeping these over the graph finds which constraint holds each node back. Loops approach their answer slowly, so the
   constraints found are also solved directly as linear equations. An answer is only returned once it passes check(). */
import { configure, defaults } from './solver.js';
import { grounded, places } from './place.js';

const BIG = 1e13, UNBOUNDED = 1e8, TINY = 1e-12, SWEEPS = 400;

/* What link `skip` gets when it could take any amount and the port's other links can take `caps`: an equal share, after any priority link. */
let rest = new Float64Array(64);
function share(total, { links, first }, caps, skip) {
  if (skip === first) return total;
  let left = first === undefined ? total : Math.max(0, total - caps[first]), n = 0; if (links.length > rest.length) rest = new Float64Array(links.length * 2);
  for (const l of links) if (l !== skip && l !== first) { const v = caps[l]; let k = n++; while (k > 0 && rest[k - 1] > v) { rest[k] = rest[k - 1]; k--; } rest[k] = v; }
  let more = n + 1; for (let k = 0; k < n; k++) { if (rest[k] * more >= left) break; left -= rest[k]; more--; }
  return Math.max(0, left / more);
}

/* Sparse Gaussian elimination, shortest row first. rows: [Map(column -> value), right side]. Null when singular. */
function solveSparse(rows, n) {
  const where = Array.from({ length: n }, () => new Set()), todo = new Set(rows.keys()), done = [];
  rows.forEach(([m], r) => m.forEach((v, c) => where[c].add(r)));
  const bySize = []; const file = r => (bySize[rows[r][0].size] ||= new Set()).add(r); todo.forEach(file);
  while (todo.size) {
    let r = -1; for (const s of bySize) if (s && s.size) { r = s.values().next().value; break; }
    const [row, rhs] = rows[r]; bySize[row.size].delete(r); todo.delete(r);
    let c = -1, score = Infinity, top = 0; row.forEach(v => top = Math.max(top, Math.abs(v))); if (!(top > 1e-12)) return null;
    row.forEach((v, k) => { if (Math.abs(v) >= top * 0.01 && where[k].size < score) { score = where[k].size; c = k; } });
    const p = row.get(c);
    for (const q of where[c]) if (q !== r && todo.has(q)) {
      const R = rows[q], f = R[0].get(c) / p; bySize[R[0].size].delete(q);
      row.forEach((v, k) => { if (k === c) return; const old = R[0].get(k) || 0, w = old - f * v;
        if (Math.abs(w) <= 1e-14 * (Math.abs(old) + Math.abs(f * v))) { R[0].delete(k); where[k].delete(q); } else { R[0].set(k, w); where[k].add(q); } });
      R[0].delete(c); R[1] -= f * rhs; file(q);
    }
    row.forEach((v, k) => where[k].delete(r)); done.push([c, row, rhs]);
  }
  const x = new Float64Array(n);
  for (let k = done.length - 1; k >= 0; k--) { const [c, row, rhs] = done[k]; let s = rhs; row.forEach((v, j) => { if (j !== c) s -= v * x[j]; }); x[c] = s / row.get(c); }
  return x;
}

/* Settle one graph where every node has a cap (BIG when the user set none). */
function settle(N, L) {
  const offer = new Float64Array(L.length).fill(BIG), ask = new Float64Array(L.length).fill(BIG);
  const sum = (a, ls) => { let s = 0; for (const l of ls) s += a[l]; return s; };
  const supply = p => p.per ? sum(offer, p.links) / p.per : BIG;   // per is 0 when the node feeds itself all it needs
  /* What the linked outputs call for. */
  const demand = (n, skip) => { let d = BIG; if (!n.limited) for (const p of n.pulls) if (p !== skip) d = Math.min(d, sum(ask, p.links) / p.per); return d; };
  /* Only nodes with a changed neighbour are worked out again. */
  let moved = 0, damp = false; const stale = new Set(N);
  const put = (a, l, v, tell) => { v = v < TINY ? 0 : Math.min(BIG, v); if (damp && v) v = Math.sqrt(v * Math.max(TINY, a[l])); const d = Math.abs(v - a[l]) / Math.max(TINY, v, a[l]); if (d > 1e-15) { a[l] = v; stale.add(tell); if (d > moved) moved = d; } };
  const visit = n => {
    if (!stale.delete(n)) return;
    const base = Math.min(n.cap, demand(n)); let low = Infinity, second = Infinity, lowest = null;
    for (const p of n.fed) { const s = supply(p); if (s < low) { second = low; low = s; lowest = p; } else if (s < second) second = s; }
    for (const p of n.fed) { const can = Math.min(base, p === lowest ? second : low) * p.per; for (const l of p.links) put(ask, l, share(can, p, offer, l), L[l].a); }
    const run = Math.min(n.cap, low);
    for (const p of n.sent) { const made = Math.min(run, demand(n, p)) * p.per; for (const l of p.links) put(offer, l, share(made, p, ask, l), L[l].b); }
  };

  /* First find what everyone would take if nothing ran short. Sharing before that is known gives a loop too little at the start, and a loop
     that only just keeps itself going, such as seeds on Gleba, never recovers from it. */
  for (let s = 0, was = -1; s < 40 && moved !== was; s++) { was = moved; for (let i = N.length - 1; i >= 0; i--) { const n = N[i], can = Math.min(n.cap, demand(n)); for (const p of n.fed) for (const l of p.links) { const v = Math.min(ask[l], share(can * p.per, p, offer, l)); if (v < ask[l]) { ask[l] = v; moved++; } } } }

  const plain = () => { const f = L.map((_, l) => Math.min(offer[l], ask[l])); return { f, x: N.map(n => Math.min(n.cap, demand(n), ...n.fed.map(supply))) }; };

  /* Which constraint holds each node, and which side sets each link, as things stand. */
  const regime = () => {
    const bySource = L.map((_, l) => offer[l] <= ask[l]);
    const held = N.map(n => { let best = n.cap, port = null, mine = false;
      if (!n.limited) for (const p of n.pulls) { const d = sum(ask, p.links) / p.per; if (d < best) { best = d; port = p; } }
      for (const p of n.fed) { const v = supply(p); if (v < best) { best = v; port = p; mine = true; } }
      if (port) for (const l of port.links) bySource[l] = mine;
      return port; });
    return { held, bySource };
  };
  const alike = (a, b) => a && a.held.every((p, i) => p === b.held[i]) && a.bySource.every((v, i) => v === b.bySource[i]);

  const exact = ({ held, bySource }) => {
    const nx = N.length, rows = []; let cols = nx + L.length; const eq = (pairs, rhs) => { const m = new Map(); for (const [c, v] of pairs) m.set(c, (m.get(c) || 0) + v); rows.push([m, rhs]); };
    N.forEach((n, i) => { const p = held[i]; eq(p ? [[i, p.per], ...p.links.map(l => [nx + l, -1])] : [[i, 1]], p ? 0 : n.cap); });
    const level = (ports, side) => ports.forEach(([i, p]) => { const ls = p.links.filter(l => bySource[l] === side); if (!ls.length) return;
      if (ls.includes(p.first)) { eq([[i, p.per], ...p.links.map(l => [nx + l, -1])], 0); ls.forEach(l => { if (l !== p.first) eq([[nx + l, 1]], 0); }); return; } // the priority link takes it all
      const c = cols++; ls.forEach(l => eq([[nx + l, 1], [c, -1]], 0)); eq([[i, p.per], ...p.links.map(l => [nx + l, -1])], 0); });
    level(N.flatMap((n, i) => n.sent.map(p => [i, p])), true); level(N.flatMap((n, i) => n.fed.map(p => [i, p])), false);
    if (rows.length !== cols) return null;
    const s = solveSparse(rows, cols); return s && { x: Array.from(s.subarray(0, nx)), f: Array.from(s.subarray(nx, nx + L.length)) };
  };

  /* Does this answer obey every rule? Balance first, then who should be held back by what. */
  const check = ({ x, f }) => {
    if (x.some(v => !Number.isFinite(v)) || f.some(v => !Number.isFinite(v))) return false;
    const same = (a, b, size) => Math.abs(a - b) <= 1e-8 * Math.max(1e-3, Math.abs(a), Math.abs(b), size || 0);
    if (f.some(v => v < -1e-9)) return false;
    const full = new Set(), content = new Set();
    for (let i = 0; i < N.length; i++) { const n = N[i]; if (x[i] < -1e-9 || (x[i] > n.cap && !same(x[i], n.cap))) return false;
      for (const p of n.fed) if (!same(sum(f, p.links), x[i] * p.per)) return false;
      for (const p of n.sent) { const s = sum(f, p.links), made = x[i] * p.per; if (s > made && !same(s, made)) return false; if (same(s, made)) full.add(p); } }
    /* Has link l got all its port would give it? The largest share, or for a priority link, everything. */
    const top = (p, not) => p.links.reduce((m, l) => l === not ? m : Math.max(m, f[l]), 0), atTop = (l, p) => l === p.first ? same(top(p, l), 0, f[l]) : same(f[l], top(p, p.first));
    const fromSource = l => full.has(L[l].out) && atTop(l, L[l].out);
    /* Trace each node's rate back to a limit somewhere. `sure` holds the nodes where that works. */
    const sure = new Set(); N.forEach((n, i) => { n.why = same(x[i], n.cap) ? 'limit' : null; n.short = null; if (n.why) sure.add(n); });
    const starvedAt = p => p.per > 0 && p.links.every(fromSource), heldAt = p => p.links.every(l => atTop(l, L[l].in));
    for (let ch = true; ch;) { ch = false; for (const n of N) { if (sure.has(n)) continue;
      const p = n.fed.find(q => starvedAt(q) && q.links.some(l => sure.has(L[l].a))), h = !p && !n.limited && n.pulls.find(q => heldAt(q) && q.links.some(l => sure.has(L[l].b)));
      if (p || h) { n.why = p ? 'input' : 'demand'; n.short = p || null; sure.add(n); ch = true; } } }
    for (const n of N) if (!n.why) { const p = n.fed.find(starvedAt); if (p) { n.why = 'input'; n.short = p; } else if (!n.limited && n.pulls.some(heldAt)) n.why = 'demand'; else return false; }
    if (N.some(n => !n.limited && n.pulls.some(p => !full.has(p)))) return false;
    N.forEach(n => { for (const p of n.fed) if (n.why !== 'input' || n.short !== p) content.add(p); });
    if (!L.every((e, l) => fromSource(l) || (content.has(e.in) && atTop(l, e.in)))) return false;
    return sure.size === N.length ? 'sure' : 'loop';
  };
  /* A loop that cannot keep itself going rests on no limit, so its answer must also outlast a few more sweeps. */
  let seen = null, steady = 0, spare = null;
  for (let s = 1; s <= SWEEPS; s++) {
    damp = s > 60; if (damp) N.forEach(n => stale.add(n)); // some graphs swing between two answers; half steps stop that
    moved = 0; for (const n of N) visit(n); for (let i = N.length - 1; i >= 0; i--) visit(N[i]);
    if (moved < 1e-13) { const r = plain(); if (check(r)) return r; }
    if (s < 3) continue;
    const now = regime(); if (alike(seen, now)) steady++; else { steady = 0; spare = null; } seen = now;
    if (steady === 1) { const r = exact(now), c = r && check(r); if (c === 'sure') return r; if (c) spare = r; }
    if (spare && steady >= 12) { check(spare); return spare; }
    if (moved === 0) break;
  }
  return null;
}

/* Order nodes so most links point forwards, which lets one sweep carry a change all the way through. */
function order(N, L) {
  const from = new Map(N.map(n => [n, []])); L.forEach(e => from.get(e.a).push(e.b));
  const seen = new Set(), out = [];
  for (const start of [...N.filter(n => !n.pass), ...N]) { if (seen.has(start)) continue; seen.add(start); const stack = [[start, 0]];
    while (stack.length) { const t = stack[stack.length - 1], kids = from.get(t[0]); if (t[1] < kids.length) { const k = kids[t[1]++]; if (!seen.has(k)) { seen.add(k); stack.push([k, 0]); } } else { out.push(t[0]); stack.pop(); } } }
  return out.reverse();
}

function groups(N, L) {
  const up = new Map(N.map(n => [n, n])), root = n => { while (up.get(n) !== n) { up.set(n, up.get(up.get(n))); n = up.get(n); } return n; };
  L.forEach(e => up.set(root(e.a), root(e.b)));
  const by = new Map(); N.forEach(n => { const r = root(n); if (!by.has(r)) by.set(r, { N: [], L: [] }); by.get(r).N.push(n); }); L.forEach(e => by.get(root(e.a)).L.push(e));
  return [...by.values()];
}

/* The links that close a ring made of splitters alone. N is in flow order, so those are the ones pointing backwards. */
function ringLinks(N, L) {
  const at = new Map(N.map((n, k) => [n, k])), inner = L.filter(e => e.a.pass && e.b.pass), next = new Map(); inner.forEach(e => { if (!next.has(e.a)) next.set(e.a, []); next.get(e.a).push(e.b); });
  const reaches = (from, to) => { const seen = new Set([from]), q = [from]; while (q.length) { const n = q.pop(); if (n === to) return true; for (const m of next.get(n) || []) if (!seen.has(m)) { seen.add(m); q.push(m); } } return false; };
  return new Set(inner.filter(e => at.get(e.a) >= at.get(e.b) && reaches(e.b, e.a)));
}

/* The core. nodes: { id, limit (or null), ins: [[item, amount per unit]], outs: [[item, amount per unit]] }, where a unit is
   whatever the limit counts. links: { id, from, to, item, firstOut, firstIn }, where the last two mark a priority link at its source
   or its target, and `pass` on a node marks a splitter. Returns Maps: nodes id -> { units, why, short, problem }, links id -> rate. */
export function flow(nodes, links) {
  const outN = new Map(), outL = new Map(), errors = [], byId = new Map(), L = [], own = [];
  const merge = list => { const m = new Map(); for (const [i, a] of list) if (a > 0) m.set(i, (m.get(i) || 0) + a); return m; };
  for (const n of nodes) { const limited = n.limit !== null && n.limit !== undefined && Number.isFinite(+n.limit);
    const ports = list => new Map([...merge(list)].map(([item, per]) => [item, { item, per, links: [] }]));
    byId.set(n.id, { id: n.id, pass: !!n.pass, limited, cap: limited ? Math.max(0, +n.limit) : BIG, ins: ports(n.ins), outs: ports(n.outs) }); }
  for (const l of links) { const a = byId.get(l.from), b = byId.get(l.to), o = a && a.outs.get(l.item), i = b && b.ins.get(l.item);
    if (o && i && a === b) { const loop = Math.min(o.per, i.per); o.per -= loop; i.per -= loop; i.looped = true; own.push([l.id, a.id, loop]); outL.set(l.id, 0); }
    else if (o && i) L.push({ id: l.id, a, b, out: o, in: i, firstOut: l.firstOut, firstIn: l.firstIn }); else outL.set(l.id, 0); }
  const work = groups([...byId.values()], L);
  for (const g of work) {
    const stop = (ns, problem) => ns.forEach(n => outN.set(n.id, { units: 0, why: null, short: null, problem }));
    const zero = () => g.L.forEach(e => outL.set(e.id, 0));
    if (!g.N.some(n => n.limited)) { stop(g.N, 'needs-limit'); zero(); continue; }
    const N = order(g.N, g.L), parked = new Set(); let r;
    N.forEach(n => { for (const p of [...n.ins.values(), ...n.outs.values()]) { p.links = []; delete p.first; } });
    g.L.forEach((e, k) => { e.out.links.push(k); e.in.links.push(k); if (e.firstOut) e.out.first = k; if (e.firstIn) e.in.first = k; });
    N.forEach(n => { n.fed = [...n.ins.values()].filter(p => p.links.length || (p.looped && p.per > 0)); // fed only by itself, and not enough, still counts as fed
      n.sent = [...n.outs.values()].filter(p => p.links.length); n.pulls = n.sent.filter(p => p.per > 0); });
    /* A branch that nothing limits has no size. Park it at zero, say so, and size the rest without it. */
    const park = free => { const useful = new Set(N.filter(n => !free.has(n) && !parked.has(n)));
      for (let ch = true; ch;) { ch = false; for (const e of g.L) if (useful.has(e.b) && !useful.has(e.a) && !parked.has(e.a)) { useful.add(e.a); ch = true; } }
      const drop = [...free].filter(n => !useful.has(n)); drop.forEach(n => { n.cap = 0; n.limited = true; parked.add(n); }); return drop.length; };
    /* Most of these show in the shape of the graph: neither everything feeding a node nor everything it feeds has a size. */
    const open = () => { const sized = new Set(N.filter(n => n.limited)); for (let ch = true; ch;) { ch = false; for (const n of N) if (!sized.has(n) && (n.fed.some(p => p.per > 0 && p.links.every(k => sized.has(g.L[k].a))) || n.pulls.some(p => p.links.every(k => sized.has(g.L[k].b))))) { sized.add(n); ch = true; } } return new Set(N.filter(n => !sized.has(n))); };
    const limits = N.map(n => [n.limited, n.cap]);
    while (park(open()));
    for (;;) {
      r = settle(N, g.L); if (!r) break;
      const free = new Set(N.filter((n, i) => r.x[i] > UNBOUNDED)); if (!free.size) break;
      if (!park(free)) free.forEach(n => { n.cap = 0; n.limited = true; parked.add(n); });
    }
    /* Belts that only lead from splitter to splitter and back can circulate any amount. That changes nothing outside the ring,
       so when a ring has no size its closing links read zero and the rest is worked out without them. A splitter
       left with no way in or no way out by that is at a standstill, not supplied from or emptied into nowhere. */
    if (!r || (parked.size && [...parked].some(n => n.pass))) { const shut = ringLinks(N, g.L); if (shut.size) { N.forEach((n, i) => { [n.limited, n.cap] = limits[i]; }); shut.forEach(e => outL.set(e.id, 0)); const kept = g.L.filter(e => !shut.has(e));
      shut.forEach(e => { if (!kept.some(k => k.a === e.a)) { e.a.limited = true; e.a.cap = 0; } if (!kept.some(k => k.b === e.b)) { e.b.limited = true; e.b.cap = 0; } }); work.push(...groups(N, kept)); continue; } }
    if (!r) { stop(g.N, 'unsettled'); zero(); errors.push('Part of this factory has a loop that does not settle, so it has no numbers. Set a limit on a machine in the loop, or remove one of its links.'); continue; }
    N.forEach((n, i) => { const units = r.x[i] < 1e-9 ? 0 : r.x[i]; outN.set(n.id, parked.has(n) ? { units: 0, why: null, short: null, problem: 'needs-limit' } : { units, why: n.why, short: n.short && n.short.item, problem: null }); });
    g.L.forEach((e, k) => outL.set(e.id, r.f[k] < 1e-9 ? 0 : r.f[k]));
  }
  for (const [id, n, loop] of own) outL.set(id, outN.get(n).units * loop);
  return { nodes: outN, links: outL, errors };
}

export const settings = mode => { const { planet, moduleQ, machineQ, beaconQ, beaconModQ, mining, research, yield: y } = defaults(mode); return { mode, planet, moduleQ, machineQ, beaconQ, beaconModQ, mining, research, yield: y }; };

const recipes = new WeakMap();
/* The item that stands for a recipe: what it makes, or what it gets rid of. */
export const mainItem = r => (r.o[0] || r.i[0])[0];
export function recipe(D, id) { if (!recipes.has(D)) recipes.set(D, new Map(D.recipes.map(r => [r.id, r]))); return recipes.get(D).get(id); }

/* One node's machine and rates per craft, from the planner's own rules. Null when nothing can run it here.
   Remembered per choice of settings, because every edit asks again for every node. Treat the result as read-only. */
const known = new Map(), named = new WeakMap();
export function nodeConfig(D, n, s) {
  const r = recipe(D, n.recipe); if (!r) return null;
  if (!named.has(s)) named.set(s, JSON.stringify(s)); if (!known.has(D)) known.set(D, new Map());
  const seen = known.get(D), key = [n.recipe, n.machine, n.module, n.beacon, n.beaconN, n.mods || n.beacons || n.quality !== undefined ? JSON.stringify([n.mods, n.beacons, n.quality]) : '', n.fuel, named.get(s)].join('|'); if (seen.has(key)) return seen.get(key);
  const c = configure(D, { ...defaults(s.mode), ...s, off: {}, targets: [], fuel: n.fuel || 'coal', machine: n.machine ? { [r.id]: n.machine } : {}, fit: n }, r);
  if (seen.size > 5000) seen.clear(); seen.set(key, c); return c;
}

/* A splitter has no recipe. It carries whatever is linked to it, each item on its own. Its links sit in slot 0 or 1 on either side.
   Its filter sends that item, and nothing else, out of the preferred slot. */
export const isSplitter = n => n.kind === 'splitter';
export function carried(n, links) { const ins = [], outs = []; for (const l of links) { if (l.to === n.id && !ins.includes(l.item)) ins.push(l.item); if (l.from === n.id && !outs.includes(l.item)) outs.push(l.item); } return [...new Set([...ins, ...outs])]; }
export const passes = (n, slot, item) => !n.filter || (slot === (n.outFirst || 0)) === (item === n.filter);

/* The limit that makes `rate` of an item per second. */
export function limitFor(cfg, item, rate) { const each = cfg.outs.reduce((s, [i, a]) => s + (i === item ? a : 0), 0) * (cfg.perMachine || 1); return each > 0 ? rate / each : null; }
/* The most a node may run, counted like a limit, or null. A node with a target (`aim`, the item, and `rate`, per second) has it worked out
   afresh here, so the rate outlives a change of machine or modules. Rounded up, it is always the next whole machine. */
export function capOf(n, c) {
  if (!n.aim) return n.limit; if (n.rate === null || !c) return null;
  const l = limitFor(c, n.aim, n.rate); return l === null ? null : Math.min(1e9, n.up && c.mid ? Math.ceil(l - 1e-6) : l);
}

const NONE = { n: 0, kw: 0 };
/* s is the factory's settings. A node inside a Planet section, one of graph.outposts, runs by that planet's.
   graph: { nodes: [{ id, recipe, machine, module, beacon, beaconN, mods, beacons, quality, fuel, limit, aim, rate }], links: [{ id, from, to, item }] },
   and splitters: { id, kind: 'splitter', inFirst, outFirst, filter } with fromSlot and toSlot on their links. Limits count machines, or crafts per second for recipes that need no machine. */
export function evaluate(D, graph, s) {
  const split = new Map(graph.nodes.filter(isSplitter).map(n => [n.id, { n, items: carried(n, graph.links) }])), made = graph.nodes.filter(n => !isSplitter(n)), where = { ...graph, settings: s }, here = places(where), cut = grounded(D, where);
  const cfgs = new Map(made.map(n => [n.id, nodeConfig(D, n, here(n.in).s)])), one = c => c && (c.perMachine || 1);
  const lane = (id, item) => split.has(id) ? id + '\n' + item : id, extra = [];
  for (const [id, { items }] of split) for (const i of items) extra.push({ id: lane(id, i), pass: true, limit: null, ins: [[i, 1]], outs: [[i, 1]] });
  const links = graph.links.map(l => { const a = split.get(l.from), b = split.get(l.to), e = { id: l.id, from: lane(l.from, l.item), to: lane(l.to, l.item), item: l.item, firstOut: !!a && !a.n.filter && a.n.outFirst === l.fromSlot, firstIn: !!b && b.n.inFirst === l.toSlot };
    if (cut.has(l.id) || (a && !passes(a.n, l.fromSlot, l.item))) { e.from = '\n' + l.id; e.firstOut = false; extra.push({ id: e.from, limit: 0, ins: [], outs: [[l.item, 1]] }); } return e; }); // the filter shuts this side, or a fluid would have to fly, so the link stays and brings nothing
  const F = flow(made.map(n => { const c = cfgs.get(n.id), k = one(c); return { id: n.id, limit: c ? capOf(n, c) : 0, ins: c ? c.ins.map(([i, a]) => [i, a * k]) : [], outs: c ? c.outs.map(([i, a]) => [i, a * k]) : [] }; }).concat(extra), links);
  const taken = new Map(), given = new Map(), add = (m, k, v) => m.set(k, (m.get(k) || 0) + v), key = (n, i) => n + '\n' + i;
  for (const l of graph.links) { const v = F.links.get(l.id); if ((split.has(l.from) || cfgs.get(l.from)) && (split.has(l.to) || cfgs.get(l.to))) { add(taken, key(l.from, l.item), v); add(given, key(l.to, l.item), v); } }
  const total = { kw: 0, fuelMW: 0, machines: {}, missing: {}, spare: {} }, nodes = new Map(), bump = (o, k, v) => { if (v > 1e-9) o[k] = (o[k] || 0) + v; };
  for (const [id, { items }] of split) { const v = { splitter: true, cfg: null, machines: 0, crafts: 0, kw: 0, beacons: NONE, fuelMW: 0, fuel: null, ins: [], outs: [], why: null, short: null, problem: null };
    for (const item of items) { const u = F.nodes.get(lane(id, item)), rate = u.units, k = key(id, item), sent = taken.has(k), left = rate - (taken.get(k) || 0); v.crafts += rate; v.problem ||= u.problem;
      v.ins.push({ item, rate, linked: given.has(k), missing: given.has(k) ? 0 : rate }); v.outs.push({ item, rate, linked: sent, spare: left > 1e-7 * Math.max(1e-3, rate) ? left : 0 }); }
    nodes.set(id, v); v.ins.forEach(p => bump(total.missing, p.item, p.missing)); v.outs.forEach(p => bump(total.spare, p.item, p.spare)); }
  for (const n of made) { const c = cfgs.get(n.id), u = F.nodes.get(n.id);
    if (!c) { nodes.set(n.id, { cfg: null, machines: 0, crafts: 0, kw: 0, beacons: NONE, fuelMW: 0, fuel: null, ins: [], outs: [], why: null, short: null, problem: 'unavailable', cap: null }); continue; }
    const crafts = u.units * one(c), sum = list => { const m = new Map(); for (const [i, a] of list) add(m, i, a * crafts); return [...m]; }, left = v => v > 1e-7 * Math.max(1e-3, crafts) ? v : 0;
    const ins = sum(c.ins).map(([item, rate]) => { const linked = given.has(key(n.id, item)); return { item, rate, linked, missing: linked ? 0 : rate }; });
    const outs = sum(c.outs).map(([item, rate]) => ({ item, rate, linked: taken.has(key(n.id, item)), spare: left(rate - (taken.get(key(n.id, item)) || 0)) }));
    /* Beacons are always on, and every machine is counted with its own. */
    const sets = c.nbeacon ? Math.ceil(u.units - 1e-6) : 0, beacons = sets > 0 ? { n: sets * c.nbeacon, kw: c.load.beacons.reduce((s, g) => s + sets * g.n * g.kw, 0) } : NONE;
    const v = { cfg: c, machines: c.mid ? u.units : 0, crafts, kw: c.kw * (c.mid ? u.units : 0) + beacons.kw, beacons, fuelMW: c.fuelMW * (c.mid ? u.units : 0), fuel: c.fuel || null, ins, outs, why: u.why, short: u.short, problem: u.problem, cap: capOf(n, c) };
    nodes.set(n.id, v); total.kw += v.kw; total.fuelMW += v.fuelMW; if (c.mid) bump(total.machines, c.mid, v.machines);
    ins.forEach(p => bump(total.missing, p.item, p.missing)); outs.forEach(p => bump(total.spare, p.item, p.spare)); }
  return { nodes, links: F.links, cut, total, errors: F.errors };
}
