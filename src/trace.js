/* Where things on belts can go, lane by lane. It answers what can arrive, never how fast or when. No page code.
   A node is one lane of one belt piece, numbered; lane 0 is left and 1 is right, facing the way the belt moves. A splitter has nodes on the way in and others on the way out. */
import { size, turn } from './tiles.js';

const list = v => Array.isArray(v) ? v : [], key = (x, y) => (y + 1048576) * 4194304 + x + 1048576, AHEAD = { 0: [0, -1], 4: [1, 0], 8: [0, 1], 12: [-1, 0] };
const BELTS = new Set(['transport-belt', 'underground-belt', 'splitter', 'lane-splitter', 'loader', 'linked-belt']);

/* `L` is the building data, `entities` a blueprint's list in 2.x terms (see modern()). Anything that is not a belt is passed over. Buildings are named by their place in the list.
   Gives, for each node: `own` its building, `lane`, `out` its ways on as { to } with `only` or `not` when a splitter filters, `into` the nodes before it, `seg` and `pos` its run and place in it.
   `runs` are stretches with one way in and one way on, in order, as { nodes, loop }. Something put on part way along a run only reaches what comes after it, unless it is a loop.
   `starts` and `ends` are where belts begin and stop, as { e, nodes, why }: "open" for a plain end, "half" for the unused side of a splitter, "lone" for an underground without its partner, "loader" for a chest or machine beyond.
   `pairs` joins undergrounds, both ways round. `curves` gives the lane on the inside of each bend. */
export function trace(L, entities) {
  const own = [], lane = [], out = [], into = [], pieces = [], at = new Map(), byE = new Map(), pairs = new Map(), curves = new Map(), starts = [], ends = [];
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
    if (p.d === q.d || q.side === 'any' && q.fed.length === 1) { if (p.d !== q.d) curves.set(q.e, (p.d - q.d + 16) % 16 === 4 ? 0 : 1); [0, 1].forEach(l => link(p.out[l], q.in[l])); continue; }
    const near = (p.d - q.d + 16) % 16 === 4 ? 0 : 1, open = q.side === 'any' ? [0, 1] : [(p.d + 12) % 16 === (q.side === 'late' ? q.d : (q.d + 8) % 16) ? 0 : 1]; for (const l of open) link(p.out[l], q.in[near]);
  }

  const sides = new Map(); for (const p of pieces) if (p.half) (sides.get(p.e) || sides.set(p.e, []).get(p.e)).push(p);
  for (const p of pieces) {
    const lone = p.under && !pairs.has(p.e), other = (test) => p.half && sides.get(p.e).some(q => q !== p && test(q));
    if (!p.fed.length && !(p.under === 'out' && !lone)) starts.push({ e: p.e, x: p.x, y: p.y, d: p.d, nodes: p.in, why: p.loader && !p.behind ? 'loader' : lone && p.under === 'out' ? 'lone' : other(q => q.fed.length) ? 'half' : 'open' });
    if (p.stops || !p.out && !(p.under === 'in' && !lone)) ends.push({ e: p.e, x: p.x, y: p.y, d: p.d, nodes: p.out || p.in, why: p.loader && p.behind ? 'loader' : lone && p.under === 'in' ? 'lone' : other(q => !q.stops) ? 'half' : 'open' });
  }

  const N = own.length, seg = new Int32Array(N).fill(-1), pos = new Int32Array(N), runs = [], next = a => out[a].length === 1 && !out[a][0].only && !out[a][0].not && into[out[a][0].to].length === 1 ? out[a][0].to : -1;
  const follow = a => { const nodes = []; let c = a; while (c >= 0 && seg[c] < 0) { seg[c] = runs.length; pos[c] = nodes.length; nodes.push(c); c = next(c); } runs.push({ nodes, loop: c === a }); };
  for (let a = 0; a < N; a++) if (seg[a] < 0 && !(into[a].length === 1 && next(into[a][0]) === a)) follow(a);
  for (let a = 0; a < N; a++) if (seg[a] < 0) follow(a);
  return { own, lane, out, into, seg, pos, runs, starts, ends, pairs, curves, nodes: byE };
}

/* The belts of a build, as see() gives it. Here buildings are named by their place in its list. */
const belts = new WeakMap(); export function beltsOf(L, seen) { let t = belts.get(seen); if (!t) belts.set(seen, t = trace(L, seen.list.map(v => ({ name: v.name, position: v, direction: v.d, type: v.out ? 'output' : 'input', output_priority: v.e.output_priority, filter: v.e.filter })))); return t; }

/* Every node reached from these, onward or back. The ones it began with are included only when a loop leads to them. */
export function reach(t, from, back = false) { const seen = new Set(), todo = [...from]; while (todo.length) { const a = todo.pop(); for (const o of back ? t.into[a] : t.out[a]) { const b = back ? o : o.to; if (!seen.has(b)) { seen.add(b); todo.push(b); } } } return seen; }
/* The buildings before and after one, for highlighting. In a loop the same building is in both. */
export const around = (t, e) => { const own = t.nodes.get(e) || [], of = back => { const s = new Set([...reach(t, own, back)].map(a => t.own[a])); s.delete(e); return s; }; return { up: of(true), down: of(false) }; };

/* ---- what is on them ----
   carry() finds which items can be in each place, and how they get there. A place is a lane of a belt (the same numbers as in trace()), what a machine takes in or gives out, a chest, or a spot of ground between two inserters.
   What comes from outside is not known, and is followed as "?3": something from source 3. In a furnace it becomes "~3": that thing, smelted. An unknown never proves a mistake. */
const RAIL = /rail/, BOX = new Set('container logistic-container infinity-container linked-container proxy-container cargo-landing-pad cargo-bay space-platform-hub car spider-vehicle cargo-wagon'.split(' ')), OPEN = new Set('infinity-container linked-container proxy-container cargo-landing-pad cargo-bay space-platform-hub car spider-vehicle cargo-wagon'.split(' '));
const ANY = new Set('ammo-turret artillery-turret roboport rocket-silo agricultural-tower artillery-wagon locomotive'.split(' ')), SMELT = 'smelting';
export const unknown = i => i[0] === '?' || i[0] === '~', sourceOf = i => +i.slice(1), spotOf = (x, y) => x + ',' + y;
const nameIn = v => typeof v === 'string' ? v : v && typeof v === 'object' && typeof v.name === 'string' ? v.name : '';

/* What the recipe data says. The build's own game comes first where the two differ. */
const facts = new WeakMap();
function factsOf(DATA, mode) {
  const own = DATA[mode === 'base' ? 'base' : 'sa']; if (facts.has(own)) return facts.get(own); const both = own === DATA.sa ? [DATA.sa, DATA.base] : [DATA.base, DATA.sa], recipes = new Map(), turns = new Map(), wet = i => !!(DATA.sa.items[i] || DATA.base.items[i] || {}).f, fuels = new Map(), ores = new Set(), from = new Map();
  for (const D of both) { for (const [i, , l] of D.fuels) if (!fuels.has(i)) fuels.set(i, l); for (const r of D.recipes) { if (recipes.has(r.id)) continue; recipes.set(r.id, r); const dry = r.i.filter(([i]) => !wet(i)); if (r.id.startsWith('mine:')) for (const [i] of r.o) if (!wet(i)) ores.add(i);
    if (dry.length === 1 && r.i.length === 1) for (const c of r.c) if (c === SMELT || c === 'recycling') { const k = c + ' ' + dry[0][0]; if (!turns.has(k)) turns.set(k, []); turns.get(k).push(...r.o.map(o => o[0]).filter(i => !wet(i))); if (c === SMELT) for (const [o] of r.o) if (!from.has(o)) from.set(o, dry[0][0]); } } }
  const f = { recipes, turns, wet, fuels, ores, from, machine: k => both[0].machines[k] || both[1].machines[k] || null, science: i => /-science-pack$/.test(i) }; facts.set(own, f); return f;
}
const FUEL = { chemical: 'coal', nutrients: 'nutrients', food: 'bioflux', nuclear: 'uranium-fuel-cell', fusion: 'fusion-power-cell' };

/* `said` is what the user told us, by spot: a list of items for each lane of an entrance, or one list for a chest or a drill. Null means not said, an empty list nothing.
   Gives { t, has, who, sources, machines, needs }:
   `has[place]` is a Map from each item to the ways it got there, the shortest first, as { p, i, by }: the place and item before, and the building that moved it, or { src } or { make } where it began. `who[place]` is its building, `part[place]` 'lane', 'in', 'out', 'box' or 'ground'.
   `sources` are where unknown things come in, as { kind, list, key, lanes, said, guess, idle }: 'entrance', 'chest', 'drill', 'train', or 'other' for what the user cannot say.
   `begin` lists where things start, as [place, item, { src or make, by }]. `ways` are the ways on from each place, as { to, by, only, not }, where `by` is -1 for a belt.
   `machines` is a Map from a building to { in, out, wants, fuel, any }. `needs` is what they lack, as { m, item, from }, with the sources that might bring it. An item can also be "fuel", "smelt" or "science". */
export function carry(L, DATA, seen, said = {}, mode = 'sa') {
  const t = beltsOf(L, seen), F = factsOf(DATA, mode), list = seen.list, N = t.own.length, has = Array.from({ length: N }, () => new Map()), who = [...t.own], part = new Array(N).fill('lane'), ways = t.out.map(l => l.map(v => ({ to: v.to, by: -1, only: v.only && nameIn(v.only) ? [nameIn(v.only)] : null, not: v.not && nameIn(v.not) ? [nameIn(v.not)] : null })));
  const place = (k, what) => { has.push(new Map()); who.push(k); part.push(what); ways.push([]); return has.length - 1; }, takes = new Map(), turnsTo = new Map(), machines = new Map(), boxes = new Map(), ground = new Map(), on = new Map(), sources = [], begin = [], tile = (x, y) => Math.floor(x) + ',' + Math.floor(y);
  const fuelsFor = b => b.fuel ? [...F.fuels].filter(([, l]) => l.some(c => b.fuel.includes(c))).map(([i]) => i) : [];

  /* ---- the places ---- */
  list.forEach((v, k) => {
    for (let x = Math.floor(v.box[0]); x < v.box[2]; x++) for (let y = Math.floor(v.box[1]); y < v.box[3]; y++) { const at = x + ',' + y; if (!on.has(at) || on.get(at).rail) on.set(at, { k, rail: !!v.b && RAIL.test(v.b.t) }); }
    const b = v.b; if (!b || BELTS.has(b.t)) return; if (BOX.has(b.t)) return void boxes.set(k, place(k, 'box'));
    const kind = F.machine(v.name), r = F.recipes.get(v.recipe || kind?.fr), burns = fuelsFor(b), make = b.t === 'assembling-machine' || b.t === 'rocket-silo', M = { in: -1, out: -1, wants: [], fuel: burns.length ? b.fuel[0] : '', any: false, circuit: false };
    if (make || b.t === 'furnace' || b.t === 'lab' || b.t === 'mining-drill' || b.t === 'agricultural-tower' || b.t === 'asteroid-collector' || burns.length && b.t !== 'inserter' || ANY.has(b.t)) machines.set(k, M); else return;
    M.in = place(k, 'in'); M.out = place(k, 'out'); let accept = new Set(burns);
    if (make && r) { M.wants = r.i.map(e => e[0]).filter(i => !F.wet(i)); M.wants.forEach(i => accept.add(i)); if (b.t !== 'rocket-silo') for (const [i] of r.o) if (!F.wet(i)) begin.push([M.out, i, { p: -1, make: k }]); } else if (make) { M.any = M.circuit = true; }
    if (b.t === 'furnace') { const c = kind ? kind.c : [SMELT]; M.furnace = c.includes(SMELT) ? SMELT : c[0]; for (const q of F.turns.keys()) if (q.startsWith(M.furnace + ' ')) accept.add(q.slice(M.furnace.length + 1)); turnsTo.set(M.in, M); }
    if (b.t === 'lab') { M.lab = true; accept = null; } if (ANY.has(b.t)) M.any = true; if (b.t === 'rocket-silo') begin.push([M.out, 'space-science-pack', { p: -1, make: k }]); if (b.t === 'reactor' && b.fuel.includes('nuclear')) M.cell = true;
    takes.set(M.in, M.lab ? F.science : M.any ? () => true : i => accept.has(i));
  });

  /* ---- what moves things between them ---- */
  const lanesAt = ({ k }, x, y) => { const l = t.nodes.get(k), v = list[k]; if (l.length < 8) return l.slice(0, 2); const [dx, dy] = turn([-0.5, 0], v.d); return Math.floor(v.x + dx) === Math.floor(x) && Math.floor(v.y + dy) === Math.floor(y) ? l.slice(0, 4) : l.slice(4, 8); };
  /* Things land on the lane they are dropped over, which for an inserter is the far one. Dropped along the belt's middle they go right, and on a bend to its inside (wiki.factorio.com/Inserters). */
  const laneFor = (at, x, y) => { const v = list[at.k], [dx] = turn([x - Math.floor(x) - 0.5, y - Math.floor(y) - 0.5], (16 - v.d) % 16); return lanesAt(at, x, y)[Math.abs(dx) > 0.05 ? dx < 0 ? 0 : 1 : t.curves.get(at.k) ?? 1]; };
  const isBelt = at => at && list[at.k].b && BELTS.has(list[at.k].b.t), spot = (v, p) => { const [x, y] = turn(v.e.mirror === true ? [-p[0], p[1]] : p, v.d); return [v.x + x, v.y + y]; };
  const arms = [], picks = new Set(); list.forEach((v, k) => { if (v.b && v.b.t === 'inserter' && v.d % 4 === 0 && !v.e.pickup_position && !v.e.drop_position) { const from = spot(v, v.b.pick); arms.push({ k, from, to: spot(v, v.b.drop) }); picks.add(tile(...from)); } });
  const landing = (x, y) => { const at = on.get(tile(x, y)); if (isBelt(at)) return laneFor(at, x, y); if (at && boxes.has(at.k)) return boxes.get(at.k); if (at && machines.has(at.k)) return machines.get(at.k).in; if (at && !at.rail && list[at.k].b) return -1; if (at || !picks.has(tile(x, y))) return -1; const g = tile(x, y); if (!ground.has(g)) ground.set(g, place(-1, 'ground')); return ground.get(g); };
  const rule = e => { const l = (Array.isArray(e.filters) ? e.filters : []).map(nameIn).filter(Boolean); if (!l.length || e.use_filters === false) return {}; return e.filter_mode === 'blacklist' ? { not: l } : { only: l }; };
  const dropped = new Set(), taken = new Set(), fed = new Set(), outside = []; const move = (from, to, by, more) => { ways[from].push({ to, by, only: null, not: null, ...more }); };
  const lands = to => { if (to < 0) return; if (to < N) dropped.add(to); else fed.add(to); };
  /* Drills, and machines that drop what they make by themselves. */
  list.forEach((v, k) => { if (!v.b || !v.b.drop || v.b.t === 'inserter') return; const to = landing(...spot(v, v.b.drop)); lands(to); if (to < 0) return; if (v.b.t === 'mining-drill') outside.push({ kind: 'drill', k, to }); else if (machines.has(k)) move(machines.get(k).out, to, k); });
  for (const a of arms) a.to2 = landing(...a.to); for (const a of arms) lands(a.to2);
  for (const { k, from: [x, y], to2: to } of arms) {
    if (to < 0) continue; const at = on.get(tile(x, y)), more = rule(list[k].e), lab = at && machines.get(at.k);
    if (isBelt(at)) { for (const p of lanesAt(at, x, y)) { taken.add(p); move(p, to, k, more); } } else if (at && boxes.has(at.k)) move(boxes.get(at.k), to, k, more);
    else if (lab) { move(lab.out, to, k, more); if (lab.lab && part[to] === 'in' && machines.get(who[to]).lab) move(lab.in, to, k, more); /* Fuel goes on from one boiler to the next in the same way. */ if (lab.fuel && !lab.wants.length && !lab.furnace && part[to] === 'in' && machines.get(who[to]).fuel === lab.fuel) move(lab.in, to, k, more); } else if (at && at.rail) outside.push({ kind: 'train', k, to, more }); else if (at && !list[at.k].b) outside.push({ kind: 'other', k, to, more }); else if (!at && ground.has(tile(x, y))) move(ground.get(tile(x, y)), to, k, more); else if (!at) outside.push({ kind: 'other', k, to, more });
  }
  /* Loaders: one going in empties onto what is ahead of it, one coming out is filled by what is behind it. */
  const beyond = (e, way) => { const [dx, dy] = AHEAD[e.d], at = on.get((e.x + dx * way) + ',' + (e.y + dy * way)); return at && (boxes.has(at.k) || machines.has(at.k)) ? at.k : -1; }, loaded = new Set();
  for (const e of t.ends) if (e.why === 'loader') { const k = beyond({ ...e, x: e.x + AHEAD[e.d][0], y: e.y + AHEAD[e.d][1] }, 1); if (k >= 0) { const to = boxes.get(k) ?? machines.get(k).in; lands(to); for (const p of e.nodes) move(p, to, e.e); } }
  for (const e of t.starts) if (e.why === 'loader') { const k = beyond({ ...e, x: e.x - AHEAD[e.d][0], y: e.y - AHEAD[e.d][1] }, -1); if (k >= 0) { loaded.add(e); for (const p of e.nodes) move(boxes.get(k) ?? machines.get(k).out, p, e.e); } }

  /* ---- where things come in ---- */
  const known = (key, k) => { const l = Object.hasOwn(said, key) ? said[key] : null; return Array.isArray(l) && Array.isArray(l[k]) ? l[k] : null; };
  const source = (kind, at, key, spots) => { const s = { n: sources.length, kind, list: at, key, lanes: spots.map(v => v.lane), said: spots.map(v => known(key, v.lane)), guess: null, idle: false, wants: new Set() }; sources.push(s); return s; };
  const enter = (s, to, l, more = {}, by = -1) => { const items = s.said[l]; for (const i of items || ['?' + s.n]) for (const j of pass(i, more)) begin.push([to, j, { p: -1, src: s.n, by }]); };
  /* What gets past a filter. An unknown thing at a filter for coal can only be coal from there on. */
  const pass = (i, { only, not }) => only ? unknown(i) ? (sources[sourceOf(i)].hints ||= new Set(), only.forEach(o => sources[sourceOf(i)].hints.add(o)), only) : only.includes(i) ? [i] : [] : not && not.includes(i) ? [] : [i];
  /* A belt that starts right in front of another one, or in line with one across a gap, was not meant as a way in: nothing can come from there. */
  const cut = e => { const [dx, dy] = AHEAD[e.d]; for (let n = 1; n <= 3; n++) { const at = on.get((e.x - dx * n) + ',' + (e.y - dy * n)); if (!at) continue; return isBelt(at) && (n === 1 || list[at.k].d === e.d && !(list[at.k].b.t === 'underground-belt' && !list[at.k].out)) ? at.k : -1; } return -1; };
  /* Where something is put on a lane before anything is taken off, the belt begins there. */
  const cuts = [], runDrops = p => { for (const q of t.runs[t.seg[p]].nodes) { if (dropped.has(q)) return true; if (taken.has(q)) return false; } return false; };
  for (const e of t.starts) {
    if (e.why === 'half' || loaded.has(e)) continue; const by = e.why === 'open' ? cut(e) : -1; if (by >= 0) { cuts.push({ k: e.e, by, nodes: e.nodes }); continue; }
    const spots = e.nodes.map((p, lane) => ({ p, lane })).filter(v => !runDrops(v.p)); if (!spots.length) continue; const s = source('entrance', [e.e], spotOf(e.x + 0.5, e.y + 0.5), spots); s.part = spots.length < 2; spots.forEach((v, l) => enter(s, v.p, l));
  }
  for (const [k, p] of boxes) { const v = list[k], e = v.e, asks = [e.request_filters, e.infinity_settings?.filters].flatMap(l => Array.isArray(l) ? l : Array.isArray(l?.sections) ? l.sections.flatMap(s => Array.isArray(s?.filters) ? s.filters : []) : []).map(nameIn).filter(Boolean), robots = v.name === 'requester-chest' || v.name === 'buffer-chest';
    if (fed.has(p) && !OPEN.has(v.b.t) && !robots) continue; if (!ways[p].length && !robots) continue; const s = source('chest', [k], spotOf(v.x, v.y), [{ lane: 0 }]); s.robots = robots; if (asks.length && !s.said[0]) { s.asks = asks; for (const i of asks) begin.push([p, i, { p: -1, src: s.n, by: -1 }]); } enter(s, p, 0); }
  /* Drills, and inserters at a track, count as one source when what they give ends up on the same belts or in the same chests. */
  { const up = Int32Array.from(has, (_, k) => k), root = a => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; }; ways.forEach((l, a) => { for (const v of l) if (part[a] !== 'out' && part[v.to] !== 'in') up[root(a)] = root(v.to); }); for (let e = 0; e < N; e += 2) up[root(e)] = root(e + 1);
    const groups = new Map(); for (const o of outside) { const g = o.kind + root(o.to); groups.has(g) ? groups.get(g).push(o) : groups.set(g, [o]); }
    for (const l of groups.values()) { const v = l.map(o => spotOf(list[o.k].x, list[o.k].y)), s = source(l[0].kind, l.map(o => o.k), v.find(k => known(k, 0)) || v[0], [{ lane: 0 }]); for (const o of l) enter(s, o.to, 0, o.more, o.k); } }
  for (const [k, M] of machines) { const ty = list[k].b.t; if (ty === 'agricultural-tower' || ty === 'asteroid-collector' || M.circuit) enter(source('other', [k], '', [{ lane: 0 }]), M.out, 0); }

  /* ---- spread it until nothing changes ---- */
  const todo = [], add = (p, i, way) => { const m = has[p], l = m.get(i); if (l) { if (l.length < 40) l.push(way); return; } const test = takes.get(p); if (test && !unknown(i) && !test(i)) return; m.set(i, [way]); todo.push([p, i]); };
  for (const b of begin) add(...b);
  for (let n = 0; n < todo.length; n++) {
    const [p, i] = todo[n]; for (const w of ways[p]) for (const j of pass(i, w)) add(w.to, j, { p, i, by: w.by });
    if (part[p] === 'in') { const M = machines.get(who[p]); if (turnsTo.has(p)) { if (i[0] === '?') add(M.out, '~' + i.slice(1), { p, i, by: who[p] }); else if (i[0] === '~') add(M.out, i, { p, i, by: who[p] }); else for (const o of F.turns.get(M.furnace + ' ' + i) || []) add(M.out, o, { p, i, by: who[p] }); } if (M.cell && i === 'uranium-fuel-cell') add(M.out, 'depleted-uranium-fuel-cell', { p, i, by: who[p] }); }
  }

  /* ---- what is still wanted, and what the unknown things probably are ---- */
  const needs = [], can = (i, need, M) => { const s = sources[sourceOf(i)], ok = x => s.kind !== 'drill' || F.ores.has(x); if (need === 'science') return s.kind === 'drill' ? '' : 'science'; if (need === 'smelt') return i[0] === '?' ? 'smelt' : ''; const x = need === 'fuel' ? FUEL[M.fuel] || '' : need; if (i[0] === '?') return ok(x) ? x : ''; const o = F.from.get(x); return o && ok(o) ? o : ''; };
  for (const [k, M] of machines) { const h = has[M.in], got = [...h.keys()], real = got.filter(i => !unknown(i)); if (M.any && !M.wants.length) continue; const lack = M.wants.filter(i => !h.has(i)); if (M.fuel && !real.some(i => F.fuels.get(i)?.includes(M.fuel))) lack.push('fuel'); if (M.furnace && !real.some(i => F.turns.has(M.furnace + ' ' + i))) lack.push('smelt'); if (M.lab && !real.length) lack.push('science');
    for (const item of lack) { const from = got.filter(unknown).map(i => ({ s: sourceOf(i), is: can(i, item, M) })).filter(v => v.is), full = from.filter(v => !sources[v.s].part); needs.push({ m: k, item, from: full.length ? full : from }); } }
  guess(sources, needs, has, t); for (const s of sources) s.idle = s.kind === 'entrance' && s.part && !s.wants.size && !s.said.some(Boolean);
  return { t, has, who, part, ways, begin, sources, machines, needs, cuts, boxes, arms: arms.map(a => ({ k: a.k, from: on.get(tile(...a.from))?.k ?? -1, to: a.to2 })), facts: F };
}
/* Shares out what is wanted over the unknown sources: the most wanted first, each to the source with the least on it so far. A machine that has been given its iron no longer asks the next belt for it. */
function guess(sources, needs) {
  const left = needs.filter(n => n.from.length && !['smelt', 'science'].includes(n.item)), votes = new Map(), on = sources.map(() => new Map());
  for (const n of left) for (const f of n.from) { const k = f.s + ' ' + f.is; sources[f.s].wants.add(f.is); if (!votes.has(k)) votes.set(k, { s: f.s, is: f.is, l: [] }); votes.get(k).l.push(n); }
  for (const n of needs) for (const f of n.from) if (['smelt', 'science'].includes(n.item)) sources[f.s].wants.add(n.item);
  for (const s of sources) if (s.hints) for (const i of s.hints) { s.wants.add(i); on[s.n].set(i, 1e9); }
  const met = new Set(), all = [...votes.values()]; while (all.length) { let best = null, most = 0; for (const v of all) { v.l = v.l.filter(n => !met.has(n)); const score = v.l.length / (1 + 4 * on[v.s].size + (on[v.s].has(v.is) ? -4 : 0)); if (v.l.length && score > most) { best = v; most = score; } } if (!best) break; on[best.s].set(best.is, best.l.length); best.l.forEach(n => met.add(n)); all.splice(all.indexOf(best), 1); }
  for (const s of sources) { const l = [...on[s.n]].sort((a, b) => b[1] - a[1]).map(v => v[0]); if (!l.length || s.kind === 'other') continue; const n = s.lanes.length; s.guess = s.lanes.map((_, k) => l.length <= n ? [l[k % l.length]] : l); }
}

/* How an item got to a place, from where it began: [{ p, i, by }], ending with the place itself. */
export function path(c, p, i) { const l = []; while (p >= 0) { const w = c.has[p].get(i)[0]; l.push({ p, i, by: w.by ?? -1 }); if (w.p < 0) break; p = w.p; i = w.i; } return l.reverse(); }
/* Everywhere an item in a place can have come from: { make: buildings, src: sources }. */
export function origins(c, p, i) {
  const seen = new Set(), todo = [[p, i]], make = new Set(), src = new Set(); while (todo.length) { const [q, j] = todo.pop(), k = q + ' ' + j; if (seen.has(k)) continue; seen.add(k); for (const w of c.has[q].get(j)) { if (w.p < 0) { if (w.make !== undefined) make.add(w.make); else src.add(w.src); } else if (c.part[q] === 'out') make.add(c.who[q]); else todo.push([w.p, w.i]); } }
  return { make: [...make], src: [...src] };
}

/* ---- pipes ----
   plumb() joins everything that holds fluid into networks. A box is one of a building's fluid slots; a pump has one on each side. */
const VALVE = new Set(['pump', 'valve']), PASSIVE = new Set(['pipe', 'pipe-to-ground', 'storage-tank']);
/* Which slot a fluid goes to is its place in the recipe. A fluid alone on its side can use any slot there, and two over three slots use the outer ones: neither is written down anywhere, but it is how real blueprints are joined up. Some recipes name the slot themselves (fluidbox_index in the game's base/prototypes/recipe.lua and space-age/prototypes/recipe.lua, 2.1.28). */
const SLOT = { 'basic-oil-processing': { in: [1], out: [2] }, 'simple-coal-liquefaction': { out: [0] } };
/* A building's ends on the ground, as [{ slot, x, y, d, f, u, cat }]: the tile the end is on, and the way it points. A mirrored building is flipped left to right before it is turned. */
export function endsOf(v) {
  if (!v.b || !v.b.pipes || v.d % 4) return []; const flip = v.e.mirror === true;
  return v.b.pipes.flatMap((p, slot) => p.c.map(c => { const [x, y] = turn([flip ? -c.at[0] : c.at[0], c.at[1]], v.d); return { slot, x: Math.floor(v.x + x), y: Math.floor(v.y + y), d: ((flip ? 16 - c.d : c.d) + v.d) % 16, f: c.f, u: c.u || 0, cat: c.cat || null }; }));
}
/* Which fluid a recipe puts in each slot of a building, by slot. A slot it does not use is left out. */
export function slotsOf(v, r, wet) {
  const out = new Map(); if (!r || !v.b.pipes) return out;
  for (const [k, l] of [['in', r.i], ['out', r.o]]) { const slots = v.b.pipes.map((p, i) => [p, i]).filter(([p]) => p.k === k).map(q => q[1]), named = SLOT[r.id]?.[k], fluids = l.map(e => e[0]).filter(wet); if (fluids.length === 1 && !named) slots.forEach(s => out.set(s, fluids[0])); else fluids.forEach((i, n) => { const s = slots[named?.[n] ?? (fluids.length > 1 && fluids.length < slots.length ? Math.round(n * (slots.length - 1) / (fluids.length - 1)) : n)]; if (s !== undefined) out.set(s, i); }); }
  return out;
}
/* Gives { boxes, nets, at, sources }. A box is { k, slot, make, want, ends, joined, net }: its building, the fluid it makes or wants if any, and the boxes it is joined to.
   A net is { boxes, has, wants, open, key }: `has` a Map from each fluid in it to the box where it comes in, `wants` a Map from each fluid to the boxes that ask for it, `open` whether pipes may go on outside. `at` gives a building's boxes. `sources` are as in carry(), one for each network whose fluid nothing here tells. */
export function plumb(L, DATA, seen, said = {}, mode = 'sa') {
  const F = factsOf(DATA, mode), list = seen.list, boxes = [], at = new Map(), spots = new Map(), on = new Map(), pushes = [], key = (x, y, d) => x + ',' + y + ',' + d;
  list.forEach((v, k) => { for (let x = Math.floor(v.box[0]); x < v.box[2]; x++) for (let y = Math.floor(v.box[1]); y < v.box[3]; y++) on.set(x + ',' + y, k); });
  list.forEach((v, k) => {
    const ends = endsOf(v); if (!ends.length) return; const t = v.b.t, r = F.recipes.get(v.recipe || F.machine(v.name)?.fr), use = t === 'assembling-machine' || t === 'furnace' ? slotsOf(v, r, F.wet) : null, mine = []; at.set(k, mine);
    const box = (slot, l, more) => { const b = { n: boxes.length, k, slot, make: '', want: '', ends: l, joined: [], net: -1, ...more }; boxes.push(b); mine.push(b); for (const e of l) { e.box = b; const q = key(e.x, e.y, e.d); if (!spots.has(q)) spots.set(q, []); spots.get(q).push(e); } return b; };
    if (VALVE.has(t)) { const [a, b] = [false, true].map(f => box(0, ends.filter(e => (e.f === 'out') === f))); pushes.push([a, b]); return; }
    v.b.pipes.forEach((p, slot) => { const fluid = use ? use.get(slot) : p.fl; if (use && !fluid && v.b.po) return; box(slot, ends.filter(e => e.slot === slot), { make: fluid && p.k === 'out' ? fluid : '', want: fluid && p.k !== 'out' ? fluid : '', idle: !!use && !fluid, well: t === 'mining-drill' && p.c.every(c => c.f === 'out') || t === 'offshore-pump' }); });
  });
  /* An end meets one that points back at it from the next tile, or for a pipe going under, from the nearest tile within reach. */
  const meets = (a, b) => !a.cat && !b.cat || (a.cat || ['default']).some(c => (b.cat || ['default']).includes(c)), across = e => { const [dx, dy] = AHEAD[e.d]; for (let n = 1; n <= e.u; n++) { const o = (spots.get(key(e.x + dx * n, e.y + dy * n, (e.d + 8) % 16)) || []).find(q => q.u && n <= q.u); if (o) return o; } return null; };
  for (const b of boxes) for (const e of b.ends) { const [dx, dy] = AHEAD[e.d]; let o; if (e.u) { o = across(e); if (o && across(o) !== e) o = null; } else o = (spots.get(key(e.x + dx, e.y + dy, (e.d + 8) % 16)) || []).find(q => !q.u && meets(e, q)); if (o) { e.met = true; b.joined.push(o.box); } }

  const nets = []; for (const b of boxes) if (b.net < 0) { const net = { n: nets.length, boxes: [], has: new Map(), wants: new Map(), makes: [], wells: [], open: false, odd: false, key: '' }, todo = [b]; nets.push(net); b.net = net.n; while (todo.length) { const c = todo.pop(); net.boxes.push(c); for (const o of c.joined) if (o.net < 0) { o.net = net.n; todo.push(o); } } net.boxes.sort((a, c) => a.n - c.n); }
  /* Whether an end points at open ground, so that it may go on outside the build. */
  const clear = (x, y, d) => { const [dx, dy] = AHEAD[d]; for (let n = 1; n <= 4; n++) if (on.has((x + dx * n) + ',' + (y + dy * n))) return false; return true; };
  const facing = e => { const [dx, dy] = AHEAD[e.d]; return on.get((e.x + dx) + ',' + (e.y + dy)) ?? -1; };
  /* A line of pipes comes from outside at its end, not at its sides. When the line goes on after a gap it was meant to be joined, and `gap` is the building beyond. */
  const goesOut = b => {
    if (list[b.k].b.t !== 'pipe') return b.ends.some(e => e.free) && (b.want ? b.joined.length > 0 : true); const met = b.ends.filter(e => e.met); if (met.length > 1) return false;
    for (const m of met) { const d = (m.d + 8) % 16, e = b.ends.find(q => q.d === d); if (!e) continue; const [dx, dy] = AHEAD[d]; for (let n = 2; n <= 4; n++) { const k = on.get((e.x + dx * n) + ',' + (e.y + dy * n)); if (k === undefined) { if (n === 2 && on.has((e.x + dx) + ',' + (e.y + dy))) break; continue; } if (on.has((e.x + dx) + ',' + (e.y + dy))) break; if ((spots.get(key(e.x + dx * n, e.y + dy * n, m.d)) || []).some(q => !q.u)) { b.gap = k; return false; } break; } }
    return b.ends.some(e => e.free);
  };
  for (const net of nets) for (const b of net.boxes) { const v = list[b.k]; if (b.make) net.makes.push(b); if (b.well) net.wells.push(b); if (b.want) net.wants.has(b.want) ? net.wants.get(b.want).push(b) : net.wants.set(b.want, [b]); if (v.b.t === 'infinity-pipe') net.odd = true;
    for (const e of b.ends) if (!e.met && !b.idle) { const f = facing(e); if (f >= 0 && !list[f].b) net.odd = true; else if (e.u ? true : clear(e.x, e.y, e.d)) e.free = true; else if (VALVE.has(v.b.t) && f >= 0 && RAIL.test(list[f].b.t)) net.odd = true; } if (!b.idle && !b.make && !b.well && goesOut(b)) net.open = true; }
  const spot = b => spotOf(list[b.k].x, list[b.k].y), told = net => { const l = net.boxes.filter(b => list[b.k].b.t !== 'mining-drill' || b.well), b = l.find(b => Object.hasOwn(said, spot(b)) && Array.isArray(said[spot(b)]?.[0])); return [b ? spot(b) : spot(net.wells[0] || l.find(b => PASSIVE.has(list[b.k].b.t)) || l[0] || net.boxes[0]), b ? said[spot(b)][0] : null, b]; };
  for (const net of nets) { const [k, l, b] = told(net); net.key = k; net.said = l; for (const m of net.makes) if (!net.has.has(m.make)) net.has.set(m.make, m); for (const i of l || []) if (!net.has.has(i)) net.has.set(i, b); }
  /* Pumps carry on what is before them, and an unknown before one is an unknown after it. */
  const hazy = net => !net.said && !net.has.size && (net.open || net.odd || net.wells.length > 0), dim = new Set(nets.filter(hazy)); for (let more = true; more;) { more = false; for (const [a, b] of pushes) { const p = nets[a.net], q = nets[b.net]; for (const i of p.has.keys()) if (!q.has.has(i)) { q.has.set(i, b); more = true; } if (dim.has(p) && !dim.has(q)) { dim.add(q); more = true; } } }
  const sources = []; const asked = net => { const seenNets = new Set([net]), todo = [net], votes = new Map(); while (todo.length) { const q = todo.pop(); for (const [i, l] of q.wants) votes.set(i, (votes.get(i) || 0) + l.length); for (const [a, b] of pushes) if (nets[a.net] === q && !seenNets.has(nets[b.net])) { seenNets.add(nets[b.net]); todo.push(nets[b.net]); } } return [...votes].sort((a, b) => b[1] - a[1]).map(v => v[0]); };
  for (const net of nets) { net.dim = dim.has(net); if (!net.said && (net.has.size || !hazy(net))) continue; const wants = asked(net), first = net.wells[0] && list[net.wells[0].k].b.t === 'offshore-pump' ? 'water' : net.wells.length ? 'crude-oil' : ''; const pick = wants[0] || first; sources.push({ n: net.n, kind: 'pipes', net, list: [...new Set((net.wells.length ? net.wells : net.boxes).map(b => b.k))], key: net.key, lanes: [0], said: [net.said], guess: pick ? [[pick]] : null, idle: false, wants: new Set(wants) }); }
  return { boxes, nets, at, sources, facing, pushes };
}
/* Both, worked out once for a reading of a build. */
const kept = new WeakMap(), flows = (L, DATA, seen, doc, mode) => { let f = kept.get(seen); if (!f || f.mode !== mode) kept.set(seen, f = { mode }); return f; };
export const carryOf = (L, DATA, seen, doc, mode) => flows(L, DATA, seen, doc, mode).belts ||= carry(L, DATA, seen, doc.said, mode), plumbOf = (L, DATA, seen, doc, mode) => flows(L, DATA, seen, doc, mode).pipes ||= plumb(L, DATA, seen, doc.said, mode);
/* The boxes on the shortest way from one to another in the same network. */
export function between(from, to) { const back = new Map([[from, null]]), todo = [from]; for (let n = 0; n < todo.length && !back.has(to); n++) for (const o of todo[n].joined) if (!back.has(o)) { back.set(o, todo[n]); todo.push(o); } const l = []; if (back.has(to)) for (let b = to; b; b = back.get(b)) l.push(b); return l.reverse(); }
