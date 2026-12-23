/* How fast a build runs once it has settled: the rate of every machine, inserter, belt lane and way in. No page code.

   The rules (docs/DECISIONS.md):
   - A lane carries at most half of what its belt does. Where a belt goes straight on it goes first, then what joins from the side, then what inserters put down.
   - Along a lane, whoever comes first takes first. What backs up on a lane that ends holds back what is before it.
   - A splitter shares each item evenly between its two ways out, and evenly between its two ways in when it cannot take all. A priority side comes first, and a filter sends one item to one side only.
   - A way in gives a full lane unless a rate was typed. A way out takes everything. A belt that ends beside the things that take from it is not a way out for them.
   - Fluids move without limit inside a network. Electricity never runs short.
   - Inserter speeds are estimates: see armTicks().

   How: everything that joins two places holds an offer (the most that could come) and an ask (the most that could be taken), and what flows is the smaller, as in flow.js. That one shares
   equally between links, which a belt does not do, so nothing of it is used here. These are swept over the build until they stop changing. A part that does not stop, or does not add up, gets no numbers. */
import { configure, defaults } from './solver.js';
import { ruledOut } from './place.js';
import { SET, groundOf } from './builddoc.js';
import { carry, carryOf, plumbOf, unknown } from './trace.js';

const MOST = 1e9, TINY = 1e-7, SWEEPS = 4000, WORK = 5e5, SCIENCE = 60;
const HANDS = [1, 1, 2, 2, 2, 2, 2, 3], BULK = [2, 3, 4, 5, 6, 8, 10, 12];
/* How many things an inserter carries at once. The last level of belt stacking gives the ordinary ones one more. */
export const handOf = (b, set, e = {}) => { const n = (b.bulk ? BULK : HANDS)[set.hand] + (b.hand || 0) + (!b.bulk && set.pile > 3 ? 1 : 0), own = e.override_stack_size; return Number.isInteger(own) && own > 0 ? Math.min(own, n) : n; };
/* Ticks for an inserter to go there and back, a whole even number below what its turning speed says. This gives all of the wiki's chest to chest table (wiki.factorio.com/Inserters). */
export const swing = (b, level = 0) => 2 * Math.max(1, Math.ceil(0.5 / (b.rot * (1 + 0.3 * level)) - 1e-9) - 1);
/* Putting things down on a belt, or picking them up, takes one place on the lane after another. The first two are there in time; each one more waits for the belt to move on.
   `to` and `from` are places a second on that lane, or 0 when it is not a belt. Putting down is within 2.5% of the wiki's table, but for the long-handed inserter, where the wiki has up to 4.3% less. Picking up depends on more than anyone has written down, so there this is an estimate. */
export const armTicks = (b, level, hand, from = 0, to = 0, piled = 1, had = 1) => swing(b, level) + (to ? Math.max(0, Math.ceil(hand / piled) - 2) * 60 / to : 0) + (from ? Math.max(0, Math.ceil(hand / had) - 2) * 60 / from : 0);
export const armRate = (...a) => a[2] * 60 / armTicks(...a);
export const levelOf = (D, q) => D.quality.find(v => v[0].toLowerCase() === q)?.[1] ?? 0;

/* What `skip` gets out of a total when the others can take `caps`: an equal share, or more when they take less. */
function share(total, caps, skip) {
  const n = caps.length; if (n < 2) return total; if (n === 2) return Math.max(total / 2, total - caps[1 - skip]);
  const rest = []; for (let k = 0; k < n; k++) if (k !== skip) rest.push(caps[k]); rest.sort((a, b) => a - b); let left = total, more = n; for (const v of rest) { if (v * more >= left) break; left -= v; more--; } return Math.max(0, left / more);
}
const sum = (a, f) => { let s = 0; for (const v of a) s += f(v); return s; };

/* The beacons that reach each building, as groups for configure(). A beacon reaches as far as its area goes from its edge, and anything partly inside counts. */
export function beaconsOn(D, seen) {
  const cells = new Map(), CELL = 16, cell = (x, y) => Math.floor(x / CELL) + ',' + Math.floor(y / CELL);
  for (const v of seen.list) if (v.b?.t === 'beacon') { const k = cell(v.x, v.y); cells.has(k) ? cells.get(k).push(v) : cells.set(k, [v]); }
  return v => { if (!cells.size || !v.b?.m || v.b.t === 'beacon') return []; const [x1, y1, x2, y2] = v.box, on = [], far = 8;
    for (let x = Math.floor((x1 - far) / CELL); x <= Math.floor((x2 + far) / CELL); x++) for (let y = Math.floor((y1 - far) / CELL); y <= Math.floor((y2 + far) / CELL); y++) for (const w of cells.get(x + ',' + y) || []) { const a = w.b.area; if (w.box[0] - a < x2 && w.box[2] + a > x1 && w.box[1] - a < y2 && w.box[3] + a > y1) on.push(w); }
    const by = new Map(); for (const w of on) { const mods = modsOf(D, w), k = w.q + JSON.stringify(mods); by.has(k) ? by.get(k).n++ : by.set(k, { n: 1, q: levelOf(D, w.q), mods }); } return [...by.values()]; };
}
export const modsOf = (D, v) => v.items.flatMap(m => Object.hasOwn(D.modules, m.name) ? Array(Math.min(m.n, 8)).fill([m.name, levelOf(D, m.q)]) : []);

const named = v => typeof v === 'string' ? v : v?.name || '', goes = (w, i) => w.only ? w.only.includes(i) : !w.not || !w.not.includes(i), indexIn = (s, i) => s.at[i];
/* What a furnace or a recycler can do with one thing. */
const turns = new WeakMap(); function turnsOf(D) { let m = turns.get(D); if (!m) { turns.set(D, m = new Map()); for (const r of D.recipes) if (r.i.length === 1) for (const c of r.c) { const k = c + ' ' + r.i[0][0]; m.has(k) ? m.get(k).push(r) : m.set(k, [r]); } } return m; }
/* Everything in the order it moves, as far as there is one, so that one sweep carries a change all the way. */
function inOrder(cells) {
  const nexts = v => v.F && v.p !== undefined ? [...(v.takes || []).map(s => s.A), ...(v.next ? [v.next.b] : [])] : v.outs && v.first !== undefined ? v.outs.map(l => l.b) : v.sides ? [v.to] : v.ways ? [...v.takes.map(s => s.A), ...v.wet.filter(m => m.side === 'makes').map(m => m.cell)] : (v.uses || []).map(m => m.M), seen = new Set(), out = [];
  for (const start of [...cells.filter(v => v.enter || v.src || v.s || v.wells || v.given), ...cells]) { if (seen.has(start)) continue; seen.add(start); const stack = [[start, nexts(start), 0]]; while (stack.length) { const s = stack[stack.length - 1]; if (s[2] < s[1].length) { const w = s[1][s[2]++]; if (!seen.has(w)) { seen.add(w); stack.push([w, nexts(w), 0]); } } else { out.push(s[0]); stack.pop(); } } }
  return out.reverse();
}
/* The lanes that lead back to themselves, a list for each ring. */
function rings(t) {
  const N = t.own.length, on = new Uint8Array(N).fill(1); for (const [next, prev] of [[a => t.out[a].map(o => o.to), a => t.into[a]], [a => t.into[a], a => t.out[a].map(o => o.to)]]) { const todo = [], left = Int32Array.from({ length: N }, (_, a) => prev(a).filter(b => on[b]).length); for (let a = 0; a < N; a++) if (on[a] && !left[a]) todo.push(a); while (todo.length) { const a = todo.pop(); if (!on[a]) continue; on[a] = 0; for (const b of next(a)) if (on[b] && !--left[b]) todo.push(b); } }
  const l = []; for (let a = 0; a < N; a++) if (on[a]) { const r = [], todo = [a]; on[a] = 0; while (todo.length) { const b = todo.pop(); r.push(b); for (const q of [...t.out[b].map(o => o.to), ...t.into[b]]) if (on[q]) { on[q] = 0; todo.push(q); } } l.push(r); } return l;
}

/* What stands in for research, which is no recipe: one of each pack in a lab, for as long as most late technologies take. */
const labs = new WeakMap(); function withLabs(D, L) { if (!labs.has(D)) labs.set(D, { ...D, machines: { ...D.machines, ...Object.fromEntries(Object.entries(L.buildings).filter(([, b]) => b.t === 'lab').map(([k, b]) => [k, { n: b.n, s: b.look, c: ['research'], m: b.m || 0, kw: k === 'biolab' ? 300 : 60 }])) } }); return labs.get(D); }

/* The carry of a build with what is not said filled in by what it most likely is. `asks` are the ways in that nothing tells us about, and that something here wants. */
function filled(L, DATA, seen, doc, mode) {
  let c = carryOf(L, DATA, seen, doc, mode), said = doc.said || {}; const guessed = new Set();
  for (let n = 0; n < 4; n++) { const more = {}; for (const s of c.sources) if (s.key && s.guess && s.said.some((v, k) => !v && s.guess[k])) { const l = [...(said[s.key] || [null, null])]; s.lanes.forEach((lane, k) => { if (!s.said[k]) l[lane] = s.guess[k] || []; }); more[s.key] = l; guessed.add(s.key); } if (!Object.keys(more).length) break; said = { ...said, ...more }; c = carry(L, DATA, seen, said, mode); }
  return { c, guessed, asks: c.sources.filter(s => s.said.some(v => !v) && !s.asks && !s.idle && s.wants.size) };
}

/* `set` is as SET in builddoc.js, and may hold a plan's `research` too. doc.rates holds what the user typed for ways in: by spot, a rate a second for each lane, or null. `free` lifts limits, to see what they cost: { arms, machines, belts }, each a Set of buildings, and `ways`, a Set of spots.
   Gives { machines, arms, lanes, sources, exits, nets, asks, ... }, with rates a second:
   machines: building -> { crafts, most, cfg, recipe, ins, outs, why, short, unsure }. `why` is 'speed' at full speed, 'input' when `short` does not come fast enough, 'output' when `short` cannot leave, 'unknown', 'planet', or 'none'.
   arms: building -> { rate, most, hand, items, wants, could, unsure }, `wants` being what could be put down and `could` what could be picked up. lanes: node -> { rate, most, busy, items, unsure }, `busy` being how much of the lane is filled as it moves, 0 to 1. */
export function throughput(L, DATA, seen, doc, mode = 'sa', set = doc.set, free = {}) {
  const D = DATA[mode === 'base' ? 'base' : 'sa']; set = { ...SET, research: {}, ...set }; if (!Object.hasOwn(D.planets, set.planet)) set.planet = SET.planet; const DL = withLabs(D, L), { c, guessed, asks } = filled(L, DATA, seen, doc, mode), P = plumbOf(L, DATA, seen, doc, mode), { t } = c, list = seen.list, N = t.own.length, pile = mode === 'base' ? 1 : set.pile;
  const real = c.has.map(m => { const l = []; for (const i of m.keys()) if (!unknown(i)) l.push(i); return l; }), at = real.map(l => new Map(l.map((i, k) => [i, k]))), speed = p => list[t.own[p]].b.s / 2, lifted = (k, v) => !!free[k]?.has(v);
  const near = beaconsOn(D, seen), cfgs = new Map(), turning = (kind, i) => turnsOf(D).get(kind + ' ' + i) || [], cells = [], arms = [], place = new Array(c.has.length), stale = new Set(), full = (n, v) => new Float64Array(n).fill(v); let sweeps = 0, moved = 0, self = null, damp = false;
  /* Writes a message, and wakes whoever reads it when it says something new. What goes round a ring of belts can chase itself for ever, so each ring has a place that takes half steps, and after a while so does whatever turns back on itself. */
  const put = (a, k, v, who) => { v = v < TINY ? 0 : v > MOST ? MOST : v; const old = a[k]; if (old === v) return; const d = Math.abs(v - old) / Math.max(v, old, 1e-3); if (d < 1e-10) return; if (self?.soft && sweeps > 8) { if (d > 1e-8) { v = (v + old) / 2; stale.add(self); } } else if (damp) { const turns = a.way ||= new Int8Array(a.length), up = v > old ? 1 : -1; if (turns[k] === -up && d > 1e-9) { v = (v + old) / 2; stale.add(self); } turns[k] = up; } a[k] = v; if (d > moved) moved = d; if (who) stale.add(who); };
  const cell = (visit, more) => { const v = { n: cells.length, visit, joins: [], bad: false, ...more }; cells.push(v); return v; };

  /* ---- links: from a lane to the next, or to a splitter ---- */
  const link = (a, b, items, cap) => { const l = { a, b, items, off: full(items.length, cap), ask: full(items.length, cap), pile: full(items.length, 1) }; a.joins.push(b); b.joins.push(a); return l; };
  const lane = p => place[p] = cell(visitLane, { p, items: real[p], cap: lifted('belts', t.own[p]) ? MOST : speed(p), prev: [], next: null, drops: [], takes: [], open: null, enter: null, P: full(real[p].length, 0), F: full(real[p].length, 0), pile: full(real[p].length, 1), Q: full(real[p].length, 0) });
  for (let p = 0; p < N; p++) lane(p);
  const joined = new Set();
  for (let p = 0; p < N; p++) {
    const v = list[t.own[p]]; if (/splitter/.test(v.b.t) && t.out[p].length > 1) { if (joined.has(p)) continue; const outs = t.out[p], ins = t.into[outs[0].to]; ins.forEach(q => joined.add(q));
      const side = s => ['left', 'right'].indexOf(s), wide = v.b.t === 'splitter', first = wide ? side(v.e.input_priority) : -1, out = side(v.e.output_priority), items = [...new Set(ins.flatMap(q => real[q]))], J = cell(visitSplit, { items, ins: [], outs: [], first, out: outs.some(o => o.only || o.not) ? -1 : out });
      const passes = (o, i) => o.only ? named(o.only) === i : o.not ? named(o.not) !== i : true;
      J.ins = ins.map(q => { const l = link(place[q], J, items, speed(q)); place[q].next = l; l.from = items.map(i => at[q].get(i) ?? -1); l.to = items.map((_, k) => k); return l; }); J.outs = outs.map(o => { const l = link(J, place[o.to], items, speed(o.to)); l.to = items.map(i => at[o.to].get(i) ?? -1); l.pass = items.map(i => passes(o, i)); place[o.to].prev.push({ l, rank: 0 }); return l; }); continue; }
    if (t.out[p].length !== 1) continue; const q = t.out[p][0].to, l = link(place[p], place[q], real[p], speed(p)), w = list[t.own[q]]; l.from = l.items.map((_, k) => k); l.to = l.items.map(i => at[q].get(i) ?? -1); place[p].next = l; place[q].prev.push({ l, rank: v.d === w.d || t.curves.has(t.own[q]) ? 0 : 1 });
  }
  for (let p = 0; p < N; p++) if (place[p].prev.length > 1) place[p].prev.sort((a, b) => a.rank - b.rank);
  /* Where a belt stops. It is a way out for what nothing on the way here takes, unless something stands right in front of it. */
  const ground = groundOf(seen), AHEAD = { 0: [0, -1], 4: [1, 0], 8: [0, 1], 12: [-1, 0] }, exits = [];
  for (const e of t.ends) { if (e.why !== 'open') continue; const [dx, dy] = AHEAD[e.d]; if (ground.has((e.x + dx) + ',' + (e.y + dy))) continue;
    for (const p of e.nodes) { const back = new Set([p]), todo = [p], taken = new Set(); while (todo.length) { const q = todo.pop(); for (const w of c.ways[q]) if (w.by >= 0) for (const i of real[q]) if (goes(w, i) && at[w.to].has(i)) taken.add(i); for (const r of t.into[q]) if (!back.has(r)) { back.add(r); todo.push(r); } } const open = real[p].map(i => !taken.has(i)); if (open.some(Boolean)) { place[p].open = open; exits.push({ kind: 'belt', k: e.e, p }); } } }

  /* ---- boxes, spots on the ground, and machines ---- */
  for (let p = N; p < c.has.length; p++) { const n = real[p].length, k = c.who[p]; if (c.part[p] === 'box' || c.part[p] === 'ground') place[p] = cell(visitBox, { p, items: real[p], drops: [], takes: [], give: full(n, 0), open: false, F: full(n, 0), pile: full(n, 1) }); else if (c.part[p] === 'in') { const M = place[p] = machineOf(k, p, p + 1); place[p + 1] = M; } }
  for (const p of c.boxes.values()) if (!c.ways[p].length) { place[p].open = true; exits.push({ kind: 'chest', k: c.who[p], p }); }

  /* What a building needs, makes and how fast, from the planner's own rules. */
  function machineOf(k, pin, pout) {
    const M = c.machines.get(k), v = list[k], got = real[pin], fits = got.filter(i => M.fuel && c.facts.fuels.get(i)?.includes(M.fuel) && !M.wants.includes(i)), o = { ...defaults(mode), planet: set.planet, off: {}, mining: set.mining, research: set.research, fuel: fits[0] || '' }, ways = [], cell_ = cell(visitMachine, { k, pin, pout, ways, burns: fits[0] || '', bad: false, why: '', wet: [], drops: [], takes: [], feeds: [], known: true });
    const run = (r, DD = D) => { if (!r) return; const out = ruledOut(D, r, set.planet), key = [v.name, r.id, v.q, fits[0], JSON.stringify(v.items), JSON.stringify(near(v))].join('|'); if (out) { cell_.why = 'planet'; cell_.says = out; } if (!cfgs.has(key)) cfgs.set(key, configure(DD, { ...o, machine: { [r.id]: v.name }, fit: { quality: levelOf(D, v.q), mods: modsOf(D, v), beacons: near(v) } }, r)); const cfg = cfgs.get(key); if (!cfg || cfg.mid !== v.name) { cell_.why ||= 'planet'; return; } if (!out) ways.push({ r, cfg, most: cfg.perMachine * (lifted('machines', k) ? 1e4 : 1), x: 0, ins: cfg.ins, outs: r.id === 'rocket-part' ? [] : cfg.outs }); };
    const fixed = c.facts.recipes.get(v.recipe || D.machines[v.name]?.fr);
    if (M.furnace) { for (const i of got) for (const r of turning(M.furnace, i)) run(r); if (!ways.length) cell_.why ||= 'idle'; }
    else if (M.lab) { const packs = got.filter(c.facts.science); if (packs.length) run({ id: 'research', n: 'Research', c: ['research'], t: SCIENCE, i: packs.map(i => [i, v.name === 'biolab' ? 0.5 : 1]), o: [], k: 'craft', p: 1 }, DL); else cell_.why = 'idle'; }
    else if (M.cell) run(D.recipes.find(r => r.id === 'burn:uranium-fuel-cell')); else if (v.b.t === 'boiler') { run(D.recipes.find(r => r.id === 'boil:steam')); for (const w of ways) w.outs = []; } else if (fixed) run(D.recipes.find(r => r.id === fixed.id) || fixed); else cell_.why = 'none';
    if (M.circuit) cell_.why = 'unknown';
    /* Every item once, whichever recipes use it. */
    cell_.ins = [...new Set(ways.flatMap(w => w.ins.map(e => e[0])))]; cell_.outs = [...new Set(ways.flatMap(w => w.outs.map(e => e[0])))]; cell_.got = full(cell_.ins.length, 0); cell_.room = full(cell_.outs.length, 0); for (const w of ways) { w.need = w.ins.map(([i, a]) => [cell_.ins.indexOf(i), a]); w.give = w.outs.map(([i, a]) => [cell_.outs.indexOf(i), a]); }
    return cell_;
  }

  /* ---- what moves things between places ---- */
  const byArm = new Map(); c.ways.forEach((l, p) => { for (const w of l) if (w.by >= 0) { const key = w.by + '>' + w.to + (/loader/.test(list[w.by].b.t) ? '<' + p : ''); byArm.has(key) ? byArm.get(key).from.push([p, w]) : byArm.set(key, { k: w.by, to: w.to, from: [[p, w]] }); } });
  const outer = new Map(); for (const [p, i, w] of c.begin) if (w.src !== undefined && !unknown(i)) { const s = c.sources[w.src]; if (s.kind === 'entrance') { (place[p].enter ||= { s, items: [], rate: null }).items.push(i); } else if (w.by >= 0) { const key = w.by + '>' + p; outer.has(key) ? outer.get(key).items.push(i) : outer.set(key, { k: w.by, to: p, s, items: [i] }); } else if (c.part[p] === 'box') { place[p].give[at[p].get(i)] = MOST; place[p].s = s; } }
  for (const a of byArm.values()) add(a.k, a.to, a.from); for (const a of outer.values()) add(a.k, a.to, [], a);
  function add(k, to, from, out) {
    const v = list[k], b = v.b, items = (out ? out.items : [...new Set(from.flatMap(([p, w]) => real[p].filter(i => goes(w, i))))]).filter(i => at[to].has(i)); if (!items.length) return; const n = items.length, onBelt = to < N, off = from.length && from[0][0] < N;
    const A = cell(visitArm, { k, items, to: place[to], toP: to, off: full(n, 1), ask: full(n, MOST), pile: full(n, 1), sides: [], src: out?.s || null, cap: MOST, most: MOST, hand: 0, drill: null }); arms.push(A);
    if (b.t === 'inserter') { A.level = levelOf(D, v.q); A.hand = handOf(b, { ...set, pile }, v.e); A.b = b; A.putOn = onBelt ? speed(to) : 0; A.takeOff = off ? speed(from[0][0]) : 0; if (onBelt && b.pile) A.pile.fill(Math.min(pile, A.hand)); A.free = lifted('arms', k); reach_(A, 1); }
    else if (/loader/.test(b.t)) { A.cap = A.most = lifted('arms', k) ? MOST : b.s / 2; }
    else if (b.t === 'mining-drill' && out) { const rates = items.map(i => { const r = D.recipes.find(r => r.k === 'mine' && r.o[0][0] === i && !r.o.some(o => c.facts.wet(o[0]))); const cfg = r && configure(D, { ...defaults(mode), planet: set.planet, off: {}, mining: set.mining, research: set.research, machine: { [r.id]: v.name }, fit: { quality: levelOf(D, v.q), mods: modsOf(D, v), beacons: near(v) } }, r); if (cfg && cfg.mid === v.name) A.cfg = cfg; return cfg && cfg.mid === v.name ? cfg.outs[0][1] * cfg.perMachine : 0; }); A.drill = rates.map(r => r / n * (lifted('machines', k) ? 1e4 : 1)); A.cap = A.most = sum(A.drill, x => x); if (b.pile && onBelt) A.pile.fill(pile); }
    A.into = items.map(i => at[to].get(i)); place[to].drops.push(A); place[to].joins.push(A); A.joins.push(place[to]); A.busy = 0;
    for (const [p, w] of from) { const s = { p, cell: place[p], of: items.map(i => at[p].has(i) && goes(w, i) ? at[p].get(i) : -1), off: full(n, 1), ask: full(n, 1), pile: full(n, 1), at: new Int32Array(real[p].length).fill(-1), A }; s.of.forEach((i, x) => { if (i >= 0) s.at[i] = x; }); A.sides.push(s); place[p].takes.push(s); if (place[p].ways && p === place[p].pin) place[p].chain = true; place[p].joins.push(A); A.joins.push(place[p]); }
    if (!from.length) A.sides.push({ p: -1, cell: null, off: Float64Array.from(items, (_, x) => A.drill ? A.drill[x] : MOST), ask: full(n, 0), pile: full(n, 1), A });
  }
  function reach_(A, had) { A.most = A.cap = A.free ? MOST : armRate(A.b, A.level, A.hand, A.takeOff, A.putOn, A.pile[0], had); A.had = had; }

  /* ---- fluids: one cell for each fluid in each set of networks that pumps join ---- */
  { const up = P.nets.map((_, k) => k), root = a => { while (up[a] !== a) a = up[a]; return a; }; for (const [a, b] of P.pushes) up[root(a.net)] = root(b.net);
    /* A pipe end that lets things both in and out passes a fluid on through the machine, from one slot to the other. */
    for (const [k, l] of P.at) { const v = list[k], thru = v.b.po ? l.filter(b => b.net >= 0 && (b.want || b.make) && v.b.pipes[b.slot]?.c.some(e => e.f === 'both')) : []; for (const a of thru) for (const b of thru) if (a !== b && a.want === b.want && a.make === b.make) up[root(a.net)] = root(b.net); }
    const wet = new Map();
    const fluid = (net, i) => { const r = root(net), key = r + ' ' + i; if (!wet.has(key)) wet.set(key, cell(visitFluid, { i, makes: [], uses: [], wells: 0, given: false, open: false, from: new Set(), F: 0 })); return wet.get(key); };
    for (const M of new Set(place.filter(m => m && m.ways))) { const boxes = P.at.get(M.k) || []; for (const [l, side, key] of [[M.ins, 'uses', 'want'], [M.outs, 'makes', 'make']]) l.forEach((i, x) => { if (!c.facts.wet(i)) return; /* A fluid can have several slots to choose from. The one that is joined to something counts. */
      const size = b => P.nets[b.net]?.boxes.length || 0, box = boxes.filter(b => b[key] === i).sort((a, b) => size(b) - size(a))[0]; if (!box) return; const f = fluid(box.net, i), m = { M, x, off: full(1, side === 'uses' ? MOST : 0), ask: full(1, MOST), cell: f, side }; f[side].push(m); f.joins.push(M); M.joins.push(f); M.wet.push(m); }); }
    for (const [key, f] of wet) { const r = +key.split(' ')[0], nets = P.nets.filter(n => root(n.n) === r); f.open = nets.some(n => n.open); f.nets = nets; for (const n of nets) for (const w of n.wells) { const v = list[w.k]; if (v.b.t !== 'mining-drill') { f.given = true; continue; } const r = D.recipes.find(r => r.k === 'mine' && r.o[0][0] === f.i), cfg = r && configure(D, { ...defaults(mode), planet: set.planet, off: {}, mining: set.mining, research: set.research, yield: set.yield ?? 100, machine: { [r.id]: v.name }, fit: { quality: levelOf(D, v.q), mods: modsOf(D, v), beacons: near(v) } }, r); if (cfg && cfg.mid === v.name) { f.cfg = cfg; f.wells += cfg.perMachine * cfg.outs[0][1] * (lifted('machines', w.k) ? 1e4 : 1); f.from.add(w.k); } }
      if (nets.some(n => n.said?.includes(f.i)) && !f.wells || !f.makes.length && !f.wells && nets.some(n => n.open || n.odd || n.dim)) f.given = true; } c.wet = [...wet.values()]; }

  /* ---- the visits ---- */
  function visitLane(v) {
    const { items, prev, next, drops, takes, cap, Q, P: pot, F, pile: dens } = v, n = items.length; if (!n) { if (next) next.items.forEach((_, k) => put(next.off, k, 0, next.b)); for (const { l } of prev) l.items.forEach((_, k) => put(l.ask, k, 0, l.a)); return; }
    /* What can leave from here on: what is taken here, and what the next lane has room for. */
    for (let i = 0; i < n; i++) { let q = 0; for (const s of takes) { const k = indexIn(s, i); if (k >= 0) q += s.ask[k]; } v.here[i] = q; } if (next) next.items.forEach((_, k) => { const i = next.from[k]; if (i >= 0) v.here[i] += next.ask[k]; }); for (let i = 0; i < n; i++) Q[i] = v.open && v.open[i] ? MOST : v.here[i];
    const left = Float64Array.from(Q), slots = new Float64Array(n); let room = cap; pot.fill(0);
    /* One stream into this lane, all its items moving together: `off` is what it brings, `most` the places it may fill. Gives what it could bring of each, and through `ask` what it may. */
    const stream = (l, off, piles, to, most, askOf, who) => { let tot = 0; const m = off.length; for (let k = 0; k < m; k++) if (to[k] >= 0) tot += off[k] / piles[k]; let used = 0; const f = new Float64Array(m); for (let k = 0; k < m; k++) if (to[k] >= 0) { f[k] = Math.min(off[k], left[to[k]]); used += f[k] / piles[k]; }
      const fit = used > most ? most / used : 1; let real_ = 0; for (let k = 0; k < m; k++) { f[k] *= fit; real_ += f[k] / piles[k]; } for (let k = 0; k < m; k++) { const i = to[k]; if (i < 0) { if (askOf) put(askOf, k, 0, who); continue; } const spare = (most - real_) * piles[k] + f[k], can = Math.min(off[k], Math.max(spare, tot > 0 ? off[k] * Math.min(1, most / tot) : 0)); pot[i] += can; slots[i] += can / piles[k]; if (askOf) put(askOf, k, Math.min(left[i], spare), who); }
      for (let k = 0; k < m; k++) if (to[k] >= 0) left[to[k]] = Math.max(0, left[to[k]] - f[k]); room = Math.max(0, room - real_); };
    if (v.enter) { const e = v.enter, m = e.items.length, each = (e.rate ?? cap) / m; let hold = 1; const off = new Float64Array(m); for (let k = 0; k < m; k++) { hold = 1; for (let j = 0; j < m; j++) if (j !== k) hold = Math.min(hold, Q[e.to[j]] / each); off[k] = each * hold; } stream(null, off, e.pile, e.to, cap, null, null); }
    for (let k = 0; k < prev.length;) { let j = k; while (j < prev.length && prev[j].rank === prev[k].rank) j++; if (j - k === 1) stream(prev[k].l, prev[k].l.off, prev[k].l.pile, prev[k].l.to, room, prev[k].l.ask, prev[k].l.a); else { const g = prev.slice(k, j).map(q => q.l), want = g.map(l => { let s = 0; l.off.forEach((o, x) => { if (l.to[x] >= 0) s += Math.min(o, Q[l.to[x]]) / l.pile[x]; }); return s; }), all = room, had = Float64Array.from(left); const spent = new Float64Array(n); g.forEach((l, x) => { room = all; for (let i = 0; i < n; i++) left[i] = l.to.includes(i) ? share(had[i], g.map(o => { const y = o.to.indexOf(i); return y < 0 ? 0 : o.off[y]; }), x) : had[i]; const was = Float64Array.from(left); stream(l, l.off, l.pile, l.to, share(all, want, x), l.ask, l.a); for (let i = 0; i < n; i++) spent[i] += was[i] - left[i]; }); let s = 0; for (let i = 0; i < n; i++) { left[i] = Math.max(0, had[i] - spent[i]); s += spent[i]; } room = Math.max(0, all - s); } k = j; }
    if (drops.length === 1) { const a = drops[0]; stream(a, a.off, a.pile, a.into, room, a.ask, a); }
    else if (drops.length) { const all = room, had = Float64Array.from(left), want = drops.map(a => { let s = 0; a.off.forEach((o, x) => { s += Math.min(o, had[a.into[x]]) / a.pile[x]; }); return s; }); drops.forEach((a, x) => { room = all; for (let i = 0; i < n; i++) left[i] = a.into.includes(i) ? share(had[i], drops.map(o => { const y = o.into.indexOf(i); return y < 0 ? 0 : o.off[y]; }), x) : had[i]; stream(a, a.off, a.pile, a.into, share(all, want, x), a.ask, a); }); }
    for (let i = 0; i < n; i++) { if (slots[i] > 0) dens[i] = pot[i] / slots[i]; pot[i] = Math.min(pot[i], cap * dens[i]); F[i] = Math.min(pot[i], Q[i]); }
    /* First come, first served, then the rest goes on. */
    for (let i = 0; i < n; i++) { let took = 0; const on = []; for (const s of takes) { const k = indexIn(s, i); if (k >= 0) on.push([s, k]); } if (on.length) { const caps = on.map(([s, k]) => s.ask[k]); on.forEach(([s, k], x) => { put(s.off, k, share(pot[i], caps, x), s.A); put(s.pile, k, dens[i], s.A); took += caps[x]; }); } v.left[i] = Math.max(0, pot[i] - took); }
    if (next) for (let k = 0; k < next.items.length; k++) { const i = next.from[k]; put(next.off, k, i >= 0 ? v.left[i] : 0, next.b); if (i >= 0) put(next.pile, k, dens[i], next.b); }
  }
  function visitSplit(J) {
    const two = (total, other, mine, first) => first < 0 ? Math.max(total / 2, total - other) : first === mine ? total : Math.max(0, total - other), [a, b] = J.ins, [p, q] = J.outs;
    for (let i = 0; i < J.items.length; i++) { const T = a.off[i] + (b ? b.off[i] : 0), dens = T > 0 ? T / (a.off[i] / a.pile[i] + (b ? b.off[i] / b.pile[i] : 0)) : 1, x = p.pass[i] && p.to[i] >= 0, y = q.pass[i] && q.to[i] >= 0;
      put(p.off, i, x ? y ? two(T, q.ask[i], 0, J.out) : T : 0, p.b); put(q.off, i, y ? x ? two(T, p.ask[i], 1, J.out) : T : 0, q.b); put(p.pile, i, dens, p.b); put(q.pile, i, dens, q.b);
      const A = (x ? p.ask[i] : 0) + (y ? q.ask[i] : 0); put(a.ask, i, b ? two(A, b.off[i], 0, J.first) : A, a.a); if (b) put(b.ask, i, two(A, a.off[i], 1, J.first), b.a); }
  }
  function visitArm(A) {
    const n = A.items.length, { off, ask, sides, cap } = A; let asked = 0, busy = 0; if (A.takeOff && pile > 1) { let had = 0, w = 0; for (const s of sides) for (let k = 0; k < n; k++) { had += s.pile[k] * s.off[k]; w += s.off[k]; } had = w > 0 ? had / w : 1; if (Math.abs(had - A.had) > 1e-3) reach_(A, had); }
    const come = new Float64Array(n), got = new Float64Array(n); for (let k = 0; k < n; k++) { for (const s of sides) if (!s.of || s.of[k] >= 0) come[k] += s.off[k]; got[k] = Math.min(ask[k], come[k]); asked += Math.min(ask[k], A.cap); busy += got[k]; }
    if (A.drill) { for (let k = 0; k < n; k++) put(off, k, come[k], A.to); return; }
    if (A.tied) { let step = Infinity, all = 0, next = Infinity, low = -1; for (let k = 0; k < n; k++) if (A.tied[k] && ask[k] > 0) { all += ask[k]; const r = come[k] / ask[k]; if (r < step) { next = step; step = r; low = k; } else if (r < next) next = r; } const left = all > 0 ? Math.max(cap / n, cap - sum(ask.keys(), k => A.tied[k] ? 0 : got[k])) / all : 0;
      for (let k = 0; k < n; k++) if (A.tied[k]) { const on = sides.filter(s => !s.of || s.of[k] >= 0), caps = on.map(s => s.off[k]), want = all > 0 ? ask[k] * Math.min(1, left, k === low ? next : step) : 0; put(off, k, all > 0 ? ask[k] * Math.min(left, step) : Math.min(cap / n, come[k]), A.to); on.forEach((s, x) => put(s.ask, k, share(want, caps, x), s.cell)); } }
    for (let k = 0; k < n; k++) { if (A.tied?.[k]) continue; const mine = n === 1 ? A.cap : Math.max(asked > 0 ? A.cap * Math.min(ask[k], A.cap) / asked : 0, A.cap - (busy - got[k])), want = Math.min(ask[k], mine); put(off, k, Math.min(mine, come[k]), A.to);
      const on = sides.filter(s => !s.of || s.of[k] >= 0); if (on.length) { const caps = on.map(s => s.off[k]); on.forEach((s, x) => put(s.ask, k, share(want, caps, x), s.cell)); } }
  }
  /* A chest, or a spot on the ground: what comes in goes on, or stays for good where nothing takes it out. */
  function visitBox(v) {
    const { items, drops, takes } = v; for (let i = 0; i < items.length; i++) { const ins = drops.map(a => [a, a.into.indexOf(i)]).filter(q => q[1] >= 0), outs = takes.map(s => [s, indexIn(s, i)]).filter(q => q[1] >= 0), asks_ = outs.map(([s, k]) => s.ask[k]), offs = ins.map(([a, k]) => a.off[k]), T = v.give[i] || sum(offs, x => x), A = v.open || v.give[i] ? MOST : sum(asks_, x => x);
      outs.forEach(([s, k], x) => put(s.off, k, share(T, asks_, x), s.A)); ins.forEach(([a, k], x) => put(a.ask, k, share(A, offs, x), a)); v.F[i] = Math.min(T, A); }
  }
  function visitMachine(M) {
    const { ins, outs, ways, got, room } = M;
    /* From a lab, or a boiler, an inserter can take things on to the next one. Then it has an equal share with them. */
    const on = i => M.takes.flatMap(p => { const k = p.p === M.pin ? p.A.items.indexOf(i) : -1; return k >= 0 && p.of[k] >= 0 ? [[p, k]] : []; }), come = i => { let s = 0; for (const a of M.drops) { const k = a.items.indexOf(i); if (k >= 0) s += a.off[k]; } return s; };
    ins.forEach((i, x) => { let s = come(i); for (const m of M.wet) if (m.side === 'uses' && m.x === x) s += m.off[0]; const l = M.chain ? on(i) : []; got[x] = l.length ? share(s, [0, ...l.map(([p, k]) => p.ask[k])], 0) : s; });
    outs.forEach((i, x) => { let s = 0; for (const p of M.takes) { if (p.p !== M.pout) continue; const k = p.A.items.indexOf(i); if (k >= 0 && p.of[k] >= 0) s += p.ask[k]; } for (const m of M.wet) if (m.side === 'makes' && m.x === x) s += m.ask[0]; room[x] = s; });
    /* A furnace with several things to smelt shares its time between them. */
    const lim = (w, skipIn, skipOut) => { let x = w.most; for (const [k, a] of w.need) if (k !== skipIn && a > 0 && (skipIn < 0 || !M.tied.has(k) || M.tied.get(k) !== M.tied.get(skipIn))) x = Math.min(x, got[k] / a); for (const [k, a] of w.give) if (k !== skipOut && a > 0) x = Math.min(x, room[k] / a); return x; };
    let load = 0; for (const w of ways) { w.want = lim(w, -1, -1); load += w.want / w.most; } const time = w => ways.length < 2 ? 1 : Math.max(1 / ways.length, 1 - (load - w.want / w.most)), cut = load > 1 && ways.length > 1 ? 1 / load : 1; for (const w of ways) w.x = w.want * cut;
    const need = full(ins.length, 0), make = full(outs.length, 0); for (const w of ways) { const top = w.most * Math.min(1, time(w)); for (const [k, a] of w.need) need[k] += Math.min(top, lim(w, k, -1)) * a; for (const [k, a] of w.give) make[k] += Math.min(top, lim(w, -1, k)) * a; }
    for (const a of M.drops) a.items.forEach((i, k) => { const x = ins.indexOf(i), all = (x < 0 ? 0 : need[x]) + (M.chain ? sum(on(i), ([p, y]) => p.ask[y]) : 0); if (M.drops.length < 2) return put(a.ask, k, all, a); const mine = M.drops.filter(o => o.items.includes(i)); put(a.ask, k, share(all, mine.map(o => o.off[o.items.indexOf(i)]), mine.indexOf(a)), a); });
    for (const m of M.wet) put(m.side === 'uses' ? m.ask : m.off, 0, m.side === 'uses' ? need[m.x] : make[m.x], m.cell);
    for (const s of M.takes) s.A.items.forEach((i, k) => { if (s.of[k] < 0) return; const x = (s.p === M.pin ? ins : outs).indexOf(i);
      if (s.p === M.pin) { const l = on(i); return put(s.off, k, share(come(i), [x < 0 ? 0 : need[x], ...l.map(([p, y]) => p.ask[y])], l.findIndex(q => q[0] === s) + 1), s.A); }
      const all = M.takes.filter(o => o.p === M.pout && o.A.items.includes(i)); put(s.off, k, x < 0 ? 0 : share(make[x], all.map(o => o.ask[o.A.items.indexOf(i)]), all.indexOf(s)), s.A); });
  }
  /* Everyone who wants a fluid gets an equal share. What is left can leave where a pipe goes on outside. */
  function visitFluid(f) {
    const asks_ = f.uses.map(m => m.ask[0]), offs = f.makes.map(m => m.off[0]), T = f.given ? MOST : f.wells + sum(offs, x => x), A = f.open ? MOST : sum(asks_, x => x); f.F = Math.min(T, sum(asks_, x => x)); f.made = T;
    f.uses.forEach((m, x) => put(m.off, 0, f.given ? MOST : share(T, asks_, x), m.M)); f.makes.forEach((m, x) => put(m.ask, 0, A >= MOST ? MOST : share(Math.max(0, A - f.wells), offs, x), m.M));
  }

  /* What one inserter alone brings to a machine, when that is several things, it brings in step: having less of one leaves the others waiting in its machine. */
  for (const M of new Set(place.filter(m => m && m.ways))) { M.tied = new Map(); if (M.ways.length !== 1) continue; for (const A of M.drops) { if (A.drill) continue; const only = A.items.map(i => M.ins.includes(i) && M.drops.every(o => o === A || !o.items.includes(i))); if (only.filter(Boolean).length > 1) { A.tied = only; for (const [k, y] of only.entries()) if (y) M.tied.set(M.ins.indexOf(A.items[k]), A); } } }

  /* ---- sweep ---- */
  for (const v of cells) if (v.visit === visitLane) { v.here = new Float64Array(v.items.length); v.left = new Float64Array(v.items.length); if (v.enter) { const e = v.enter; e.to = e.items.map(i => at[v.p].get(i)); e.pile = full(e.items.length, 1); const typed = doc.rates?.[e.s.key]?.[t.lane[v.p]]; if (typeof typed === 'number') { e.rate = Math.min(typed, v.cap * pile); if (typed > v.cap) e.pile.fill(pile); } if (lifted('ways', e.s.key)) { e.rate = MOST; v.cap = MOST; } } }
  const loops = rings(t); for (const r of loops) place[r[0]].soft = true;
  const order = inOrder(cells), rank = v => v.at; order.forEach((v, k) => { v.at = k; stale.add(v); });
  let visits = 0, kept = false; const carried = A => A.items.map((_, k) => Math.min(A.off[k], A.ask[k])); for (; sweeps < SWEEPS && visits < WORK && stale.size; sweeps++) { if (!kept && (visits > WORK * 0.66 || sweeps > SWEEPS * 0.66)) { kept = true; for (const A of arms) A.was = carried(A); } moved = 0; damp = sweeps > 24; const visit = v => { if (stale.delete(v)) { self = v; visits++; v.visit(v); } }, l = sweeps % 2 ? (a, b) => rank(b) - rank(a) : (a, b) => rank(a) - rank(b); if (stale.size > cells.length / 4) { for (let k = 0; k < order.length; k++) visit(order[sweeps % 2 ? order.length - 1 - k : k]); } else for (const v of [...stale].sort(l)) visit(v); if (moved < 1e-10) break; }

  /* ---- does it add up? ----
     What each place is given must be what it uses, within 0.2%, and must not have changed over the last third of the work. */
  const same = (a, b) => Math.abs(a - b) <= 2e-3 * Math.max(0.05, Math.abs(a), Math.abs(b)), bad = new Set(); if (stale.size) for (const A of arms) if (A.was && carried(A).some((v, k) => !same(v, A.was[k]))) bad.add(A);
  for (const A of arms) { A.got = carried(A); if (A.drill) continue; A.items.forEach((_, k) => { const from = sum(A.sides, s => !s.of || s.of[k] >= 0 ? Math.min(s.off[k], s.ask[k]) : 0); if (!same(from, A.got[k])) bad.add(A); }); if (sum(A.got, x => x) > A.cap * 1.002 + 1e-4) bad.add(A); }
  for (const M of new Set(place.filter(m => m && m.ways))) { M.ins.forEach((i, x) => { let come = 0, use = 0; for (const a of M.drops) { const k = a.items.indexOf(i); if (k >= 0) come += a.got[k]; } for (const s of M.takes) if (s.p === M.pin) { const k = s.A.items.indexOf(i); if (k >= 0 && s.of[k] >= 0) come -= Math.min(s.off[k], s.ask[k]); } for (const m of M.wet) if (m.side === 'uses' && m.x === x) come += Math.min(m.off[0], m.ask[0]); for (const w of M.ways) for (const [k, a] of w.need) if (k === x) use += w.x * a; if (!same(come, use)) bad.add(M); }); }
  for (let p = 0; p < N; p++) { const v = place[p]; for (let i = 0; i < v.items.length; i++) { let come = v.enter ? v.enter.items.includes(v.items[i]) ? NaN : 0 : 0, go = 0; for (const { l } of v.prev) l.to.forEach((j, k) => { if (j === i) come += Math.min(l.off[k], l.ask[k]); }); for (const a of v.drops) a.into.forEach((j, k) => { if (j === i) come += a.got[k]; }); for (const s of v.takes) { const k = indexIn(s, i); if (k >= 0) go += Math.min(s.off[k], s.ask[k]); } if (v.next) v.next.items.forEach((_, k) => { if (v.next.from[k] === i) go += Math.min(v.next.off[k], v.next.ask[k]); }); v.out ||= new Float64Array(v.items.length); v.out[i] = v.open?.[i] ? Math.max(0, v.F[i] - go) : 0; if (v.enter && come !== come) { v.enter.got ||= []; let rest = 0; for (const { l } of v.prev) l.to.forEach((j, k) => { if (j === i) rest += Math.min(l.off[k], l.ask[k]); }); for (const a of v.drops) a.into.forEach((j, k) => { if (j === i) rest += a.got[k]; }); v.enter.got[v.enter.items.indexOf(v.items[i])] = Math.max(0, go + v.out[i] - rest); } else if (!same(come, go + v.out[i])) bad.add(v); } }
  for (const J of cells) if (J.visit === visitSplit) J.items.forEach((_, i) => { const f = l => Math.min(l.off[i], l.ask[i]); if (!same(sum(J.ins, f), sum(J.outs, f))) bad.add(J); });
  /* Several things going round on one ring of belts never settle into a rate that can be worked out. */
  for (const r of loops) { const live = new Set(); for (const p of r) place[p].items.forEach((i, k) => { if (place[p].F[k] > 1e-6) live.add(i); }); if (live.size > 1) r.forEach(p => { bad.add(place[p]); place[p].ring = true; }); }
  const odd = [...bad].map(v => ({ k: v.k ?? (v.p < N ? t.own[v.p] : v.ins?.[0]?.a.p !== undefined ? t.own[v.ins[0].a.p] : -1), what: v.visit.name.slice(5).toLowerCase(), ring: !!v.ring }));
  { const todo = [...bad]; for (const v of todo) v.bad = true; while (todo.length) for (const w of todo.pop().joins) if (!w.bad) { w.bad = true; todo.push(w); } }

  /* ---- what comes of it ---- */
  const out = { machines: new Map(), arms: new Map(), lanes: new Map(), ways: [], exits: [], digs: new Map(), asks, guessed, odd, carry: c, unsure: 0, sweeps, visits, set }, some = (l, f) => l.map((i, k) => [i, f(k)]).filter(e => e[1] > 1e-9);
  for (const M of new Set(place.filter(m => m && m.ways))) { let why = M.why, short = '', best = null; for (const w of M.ways) if (!best || w.x * best.most >= best.x * w.most) best = w; const x = sum(M.ways, w => w.x), load = sum(M.ways, w => w.x / w.most), lost = c.needs.some(n => n.m === M.k && n.from.some(f => asks.some(s => s.n === f.s))); if (best) { if (load > 1 - 1e-6) why = 'speed'; else { let low = Infinity; for (const [k, a] of best.need) if (a > 0 && M.got[k] / a < low * (1 - 1e-7)) { low = M.got[k] / a; why = 'input'; short = M.ins[k]; } for (const [k, a] of best.give) if (a > 0 && M.room[k] / a < low * (1 - 1e-7)) { low = M.room[k] / a; why = 'output'; short = M.outs[k]; } } } if (lost && x < 1e-9) why = 'unknown';
    const total = (key, l) => some(l, k => sum(M.ways, w => sum(w[key], ([j, a]) => j === k ? w.x * a : 0))); out.machines.set(M.k, { k: M.k, crafts: x, most: best ? best.most : 0, load, cfg: best?.cfg || null, recipe: best?.r || null, ins: total('need', M.ins), outs: total('give', M.outs), why, short, says: M.says || '', kw: best ? best.cfg.kw : 0, unsure: M.bad }); }
  for (const A of arms) if (A.cfg) out.digs.set(A.k, A.cfg);
  for (const A of arms) { const rate = sum(A.got, x => x), had = out.arms.get(A.k), v = { k: A.k, rate, most: A.most, hand: A.hand, items: some(A.items, k => A.got[k]), wants: A.items.map((i, k) => [i, A.ask[k]]), could: A.items.map((i, k) => [i, sum(A.sides, s => !s.of || s.of[k] >= 0 ? s.off[k] : 0)]), to: A.toP, from: A.sides.map(s => s.p), src: A.src, drill: !!A.drill, unsure: A.bad }; if (had) { had.rate += rate; had.most += had.drill || list[A.k].b.t === 'inserter' ? 0 : A.most; had.items.push(...v.items); had.wants.push(...v.wants); had.could.push(...v.could); had.from.push(...v.from); had.unsure ||= A.bad; } else out.arms.set(A.k, v); }
  for (let p = 0; p < N; p++) { const v = place[p]; if (!v.items.length) continue; const rate = sum(v.F, x => x); out.lanes.set(p, { rate, most: speed(p), busy: Math.min(1, sum([...v.F.keys()], i => v.F[i] / v.pile[i]) / speed(p)), items: some(v.items, i => v.F[i]), want: some(v.items, i => Math.min(v.Q[i], MOST)), unsure: v.bad, exit: !!v.open }); if (v.enter) out.ways.push({ s: v.enter.s, p, lane: t.lane[p], items: v.enter.items.map((i, k) => [i, v.enter.got?.[k] || 0]), most: v.enter.rate ?? speed(p), typed: v.enter.rate !== null, unsure: v.bad }); }
  for (const e of exits) { const v = place[e.p], items = e.kind === 'belt' ? some(v.items, i => v.out[i]) : some(v.items, i => sum(v.drops, a => { const k = a.into.indexOf(i); return k >= 0 ? a.got[k] : 0; })); out.exits.push({ ...e, items, unsure: v.bad }); }
  out.fluids = c.wet.map(f => ({ i: f.i, given: f.given, open: f.open, used: f.F, made: f.given ? null : f.made, from: f.from, nets: f.nets, cfg: f.cfg, spare: f.given || !f.open ? 0 : Math.max(0, f.made - f.F), makes: f.makes.map(m => m.M.k), uses: f.uses.map(m => m.M.k), unsure: f.bad }));
  out.chests = [...c.boxes.values()].filter(p => place[p].s).map(p => ({ k: c.who[p], p, items: some(real[p], i => place[p].give[i] ? sum(place[p].takes, s => { const k = indexIn(s, i); return k >= 0 ? Math.min(s.off[k], s.ask[k]) : 0; }) : 0), unsure: place[p].bad }));
  out.unsure = cells.filter(v => v.bad && (v.ways || v.visit === visitArm)).length; out.settled = !out.unsure; return out;
}
