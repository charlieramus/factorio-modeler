/* Finds placement mistakes in a build. No page code. A false alarm is worse than a missed mistake, so a rule that cannot be sure stays quiet, and unchecked() says what was left out. */
import { bounds } from './builddoc.js';
import { moduleFits } from './solver.js';
import { turn } from './tiles.js';
import { between, plumbOf, trace } from './trace.js';

/* Each rule in the order it is shown: what it is called, and why it matters. */
export const RULES = {
  overlap: ['On top of each other', 'The game cannot place two buildings on the same ground.'],
  underground: ['Underground without a partner', 'It needs its other end in line, facing the right way and within reach.'],
  inserter: ['Inserter with nothing there', 'An inserter needs something to take from and something to put into.'],
  power: ['No power', 'Outside the area of every pole here.'],
  recipe: ['Recipe it cannot make', 'This machine does not do that kind of recipe.'],
  module: ['Module it cannot use', 'The game does not allow it in this building.'],
  fluids: ['Two fluids in the same pipes', 'Fluids do not mix, and the wrong one blocks the way.'],
  dry: ['Fluid that cannot get in', 'The machine waits for it and never starts.'],
  full: ['Fluid that cannot get out', 'Once the machine is full of it, it stops.'],
  faces: ['Pipe end that meets nothing', 'What it points at has no pipe connection there.'],
  network: ['Poles not joined', 'Power in one group of poles does not reach the others.'],
  empty: ['No recipe set', 'It does nothing until it has one.'],
  poles: ['No poles', 'So power was not checked.'],
};
const SIDE = [[0, -1], [1, 0], [0, 1], [-1, 0]], way = d => SIDE[(d % 16) / 4] || null, tile = (x, y) => Math.floor(x) + ',' + Math.floor(y);
const RAIL = /rail/, TRAIN = /wagon|locomotive/, SIGNAL = /^rail-(chain-)?signal$/;

/* A pole's reach at its quality. Each level adds one tile to every side of the area and two to the wire (wiki.factorio.com/Quality). */
const level = (DATA, q) => (DATA.sa.quality.find(v => v[0].toLowerCase() === q) || [0, 0])[1];
export const poleReach = (DATA, v) => { const at = level(DATA, v.q); return { area: v.b.area + at, wire: v.b.wire + 2 * at }; };

/* ---- the rules. Each gets the build as c, below, and reports with c.say(rule, level, text, buildings) ---- */
/* Layers that say how things are drawn or what tiles they suit, not what they collide with. */
const NOT_SOLID = new Set(['is_object', 'is_lower_object', 'water_tile']);
/* Rails cross each other, gates and signals by design, as src/core/PositionGrid.ts in FBE lists, and we do not know the exact ground a curve covers. So rails are left out, and signals only meet what is not a rail. */
const solid = v => v.b && v.b.d > 0 && !(RAIL.test(v.b.t) && !SIGNAL.test(v.b.t)) && !TRAIN.test(v.b.t);
function overlaps(c) {
  const solids = c.L.masks.map(m => new Set(m.filter(k => !NOT_SOLID.has(k)))), meet = new Map(), hit = (a, b) => { const p = solids[a.b.c], q = solids[b.b.c]; for (const k of p) if (q.has(k)) return true; return false; };
  /* The real collision box, which is a little smaller than the tiles, turned with the building. */
  const real = v => { const [x1, y1, x2, y2] = v.b.b, [p, q] = [turn([x1, y1], v.d), turn([x2, y2], v.d)]; return [v.x + Math.min(p[0], q[0]), v.y + Math.min(p[1], q[1]), v.x + Math.max(p[0], q[0]), v.y + Math.max(p[1], q[1])]; }, boxes = new Map();
  for (const [k, l] of c.on) if (l.length > 1) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const a = l[i], b = l[j], id = a.i + ' ' + b.i; if (meet.has(id) || !solid(a) || !solid(b)) continue; const [p, q] = [a, b].map(v => boxes.get(v) || (boxes.set(v, real(v)), boxes.get(v))); meet.set(id, hit(a, b) && p[0] < q[2] - 0.01 && q[0] < p[2] - 0.01 && p[1] < q[3] - 0.01 && q[1] < p[3] - 0.01 ? [a, b] : null); }
  for (const pair of meet.values()) if (pair) { const [a, b] = pair.map(v => v.b.n); c.say('overlap', 'error', a === b ? `Two of ${a}` : `${a} and ${b}`, pair); }
}
/* Whether going from a building this way for `far` tiles leaves the build, so that the other end may be in the part we do not have. */
const leaves = (c, v, [dx, dy], far) => { const [a, b, z, o] = c.edge, x = v.x + dx * far, y = v.y + dy * far; return x < a || x > z || y < b || y > o; };
function undergrounds(c) {
  const lone = (v, dir, far, others, text) => { const maybe = leaves(c, v, dir, far) || others; c.say('underground', maybe ? 'look' : 'error', text + (leaves(c, v, dir, far) ? ', unless it is outside this blueprint' : ''), [v]); };
  const list = c.list.filter(v => v.b && v.b.t === 'underground-belt' && way(v.d)); if (list.length) {
    const { pairs } = trace(c.L, list.map(v => ({ name: v.name, position: { x: v.x, y: v.y }, direction: v.d, type: v.out ? 'output' : 'input' }))), at = new Map(list.map(v => [tile(v.x, v.y), v]));
    list.forEach((v, k) => { if (pairs.has(k)) return; const [dx, dy] = way(v.out ? (v.d + 8) % 16 : v.d); let behind = false; for (let n = 1; n <= v.b.reach; n++) { const o = at.get(tile(v.x + dx * n, v.y + dy * n)); if (o && o.name === v.name && o.d === v.d && o.out !== v.out) behind = true; } lone(v, [dx, dy], v.b.reach, behind, `${v.b.n} ${v.out ? 'has no way in' : 'has no way out'}`); });
  }
  const pipes = c.list.filter(v => v.b && v.b.t === 'pipe-to-ground' && way(v.d)), under = v => v.b.pipes.flatMap(p => p.c).find(q => q.u); if (!pipes.length) return; const spot = new Map(pipes.map(v => [tile(v.x, v.y), v]));
  for (const v of pipes) { const u = under(v), dir = u && way((u.d + v.d) % 16); if (!dir) continue; let found = false; for (let n = 1; n <= u.u && !found; n++) { const o = spot.get(tile(v.x + dir[0] * n, v.y + dir[1] * n)); found = !!o && o.d === (v.d + 8) % 16; } if (!found) lone(v, dir, u.u, false, `${v.b.n} has no other end`); }
}
/* Things that hold nothing an inserter could take or give. Anything not listed, such as a rail where a wagon can stop, counts as something. */
const HOLDS_NOTHING = new Set('electric-pole pipe pipe-to-ground storage-tank pump valve wall inserter lamp arithmetic-combinator decider-combinator selector-combinator constant-combinator display-panel programmable-speaker power-switch solar-panel accumulator heat-pipe rail-signal rail-chain-signal'.split(' '));
function inserters(c) {
  const all = c.list.filter(v => v.b && v.b.t === 'inserter' && way(v.d) && !v.e.pickup_position && !v.e.drop_position), spot = (v, p) => { const [x, y] = turn(p, v.d); return [v.x + x, v.y + y]; };
  /* Things may also go by way of the ground: from an inserter or a drill to the next inserter. */
  const picked = new Set(all.map(v => tile(...spot(v, v.b.pick)))), dropped = new Set(c.list.filter(v => v.b && v.b.drop).map(v => tile(...spot(v, v.b.drop))));
  const holds = k => (c.on.get(k) || []).some(o => !o.b || !HOLDS_NOTHING.has(o.b.t));
  /* Bare ground with nothing further on is the edge of what we were given. So is a gap wide enough for a track, two tiles, that runs out of the build: stations are often saved without their rails. */
  const clear = (x, y, dx, dy, far) => { for (let n = 0; n < far; n++) if (c.on.has(tile(x + dx * n, y + dy * n))) return false; return true; }, SPAN = Math.max(c.edge[2] - c.edge[0], c.edge[3] - c.edge[1]);
  const open = (v, [x, y]) => { const dx = Math.sign(Math.round(x - v.x)), dy = Math.sign(Math.round(y - v.y)); return clear(x, y, dx, dy, 4) || (clear(x, y, dx, dy, 2) && (clear(x, y, dy, dx, SPAN) || clear(x, y, -dy, -dx, SPAN))); };
  for (const v of all) { const p = spot(v, v.b.pick), q = spot(v, v.b.drop), from = holds(tile(...p)) || dropped.has(tile(...p)), to = holds(tile(...q)) || picked.has(tile(...q)); if (from && to) continue;
    const edge = (from || open(v, p)) && (to || open(v, q)); c.say('inserter', edge ? 'look' : 'error', `${v.b.n} has ${from ? 'nowhere to put things' : to ? 'nothing to take from' : 'nothing on either side'}${edge ? ', unless it is outside this blueprint' : ''}`, [v]); }
}
/* On a space platform everything has power without poles. A building we do not know may be a pole. */
const platform = c => c.list.some(v => v.name === 'space-platform-hub') || (Array.isArray(c.blueprint.tiles) && c.blueprint.tiles.some(t => t && t.name === 'space-platform-foundation'));
const oddPole = c => c.list.some(v => !v.b && /pole|substation|pylon|power/i.test(v.name));
const needsPower = v => v.b && v.b.e === 'electric' && v.b.d > 0;
function powered(c) {
  if (platform(c) || oddPole(c)) return; const poles = c.list.filter(v => v.b && v.b.t === 'electric-pole'), all = c.list.filter(needsPower); if (!all.length) return;
  if (!poles.length) return c.say('poles', 'look', `${all.length.toLocaleString('en-US')} building${all.length > 1 ? 's' : ''} here need${all.length > 1 ? '' : 's'} power, and there is no pole`, []);
  const CELL = 16, cells = new Map(), over = ([a, b, z, o], f) => { for (let x = Math.floor(a / CELL); x <= Math.floor(z / CELL); x++) for (let y = Math.floor(b / CELL); y <= Math.floor(o / CELL); y++) f(x + ',' + y); };
  for (const p of poles) { const { area } = poleReach(c.DATA, p), box = [p.x - area, p.y - area, p.x + area, p.y + area]; over(box, k => { const l = cells.get(k); l ? l.push(box) : cells.set(k, [box]); }); }
  for (const v of all) { let lit = false; const q = v.box; over(q, k => { lit ||= (cells.get(k) || []).some(p => p[0] < q[2] && q[0] < p[2] && p[1] < q[3] && q[1] < p[3]); }); if (!lit) c.say('power', 'error', `${v.b.n} is outside every pole’s area`, [v]); }
}
/* The groups poles form, by the copper wires in the blueprint. Without any it is what the game would join by itself, so anything within reach. A power switch joins its two sides. */
const COPPER = new Set([5, 6]);
function networks(c) {
  const nodes = c.list.filter(v => v.b && (v.b.t === 'electric-pole' || v.b.t === 'power-switch')), poles = nodes.filter(v => v.b.t === 'electric-pole'); if (poles.length < 2 || platform(c) || oddPole(c)) return;
  const up = new Map(nodes.map(v => [v, v])), root = v => { while (up.get(v) !== v) { up.set(v, up.get(up.get(v))); v = up.get(v); } return v; }, byNo = new Map(nodes.map(v => [v.e.entity_number, v])); let wired = false;
  const join = (a, b) => { const p = byNo.get(a), q = byNo.get(b); if (p && q && p !== q) { wired = true; up.set(root(p), root(q)); } }, list = v => Array.isArray(v) ? v : [];
  for (const w of list(c.blueprint.wires)) if (Array.isArray(w) && COPPER.has(w[1]) && COPPER.has(w[3])) join(w[0], w[2]);
  for (const v of nodes) { for (const n of list(v.e.neighbours)) join(v.e.entity_number, n); const l = v.e.connections; if (l && typeof l === 'object') for (const k of ['Cu0', 'Cu1']) for (const w of list(l[k])) if (w) join(v.e.entity_number, w.entity_id); }
  if (!wired) { const CELL = 48, cells = new Map(), key = (x, y) => Math.floor(x / CELL) + ',' + Math.floor(y / CELL); for (const v of poles) { const r = poleReach(c.DATA, v).wire; for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) for (const o of cells.get(key(v.x + dx * CELL, v.y + dy * CELL)) || []) if (Math.hypot(o.x - v.x, o.y - v.y) <= Math.min(r, poleReach(c.DATA, o).wire) + 0.5) up.set(root(v), root(o)); const k = key(v.x, v.y); cells.has(k) ? cells.get(k).push(v) : cells.set(k, [v]); } }
  const groups = new Map(); for (const v of poles) { const r = root(v); groups.has(r) ? groups.get(r).push(v) : groups.set(r, [v]); } const [, ...rest] = [...groups.values()].sort((a, b) => b.length - a.length);
  for (const g of rest) c.say('network', 'look', g.length > 1 ? `${g.length} poles are not joined to the rest` : `${g[0].b.n} is not joined to the rest`, g);
}
const DATASETS = ['sa', 'base'];
function settings(c) {
  const books = c.books;
  for (const v of c.list) {
    if (!v.b) continue; const rs = v.recipe ? DATASETS.map(m => [c.DATA[m], books[m].get(v.recipe)]).filter(q => q[1]) : [];
    if (v.b.t === 'assembling-machine') { const behaviour = v.e.control_behavior;
      if (!v.recipe) { if (v.e.recipe === undefined && !(behaviour && behaviour.set_recipe) && Object.hasOwn(c.DATA.sa.machines, v.name)) c.say('empty', 'look', v.b.n, [v]); }
      else { const does = rs.map(([D, r]) => [D.machines[v.name], r]).filter(q => q[0]); if (does.length && !does.some(([M, r]) => M.c.some(k => r.c.includes(k)))) c.say('recipe', 'error', `${v.b.n} cannot make ${rs[0][1].n.toLowerCase()}`, [v]); } }
    const mods = v.items.filter(m => DATASETS.some(k => Object.hasOwn(c.DATA[k].modules, m.name))); if (!mods.length) continue; const M = { m: v.b.m || 0, ae: v.b.ae }, use = rs.length ? rs : [[c.DATA.sa, { p: 1 }]];
    const bad = mods.filter(m => !use.some(([D, r]) => moduleFits(D, M, r, m.name))), name = m => (c.DATA.sa.modules[m.name] || c.DATA.base.modules[m.name]).n.toLowerCase(), many = mods.reduce((s, m) => s + m.n, 0);
    if (!M.m) c.say('module', 'error', `${v.b.n} takes no modules`, [v]); else if (bad.length) c.say('module', 'error', `${v.b.n} cannot use ${bad.map(name).join(' or ')}${rs.length && bad.every(m => moduleFits(c.DATA.sa, M, { p: 1 }, m.name)) ? ` while making ${rs[0][1].n.toLowerCase()}` : ''}`, [v]); else if (many > M.m) c.say('module', 'error', `${v.b.n} has ${M.m} slots, not ${many}`, [v]);
  }
}

/* Fluids. A slot joined to nothing, and networks where two fluids meet. What a network without a source holds is not known, which is no mistake. */
const FLUIDS = new Set(['pipe', 'pipe-to-ground', 'storage-tank', 'pump', 'valve']);
function plumbing(c) {
  const p = plumbOf(c.L, c.DATA, c.seen, c.doc, c.mode), at = b => c.list[b.k], fluid = i => (c.DATA.sa.items[i] || c.DATA.base.items[i] || { n: i }).n.toLowerCase(), many = (l, one) => l.length > 1 ? `${l.length} machines` : one;
  for (const net of p.nets) {
    /* Where they meet: the shortest way between a building with one fluid and a building with another. */
    const ends = new Map(net.has); for (const [i, l] of net.wants) if (!ends.has(i)) ends.set(i, l[0]);
    if (ends.size > 1) { const [[i, a], [j, b]] = ends, way = between(a, b).map(at), both = net.has.has(i) && net.has.has(j), out = [i, j].map(fluid); c.say('fluids', 'error', both ? `${out[0][0].toUpperCase() + out[0].slice(1)} and ${out[1]} meet${ends.size > 2 ? `, with ${ends.size - 2} more` : ''}` : net.has.size ? `${fluid(i)[0].toUpperCase() + fluid(i).slice(1)} runs to ${at(b).b.n.toLowerCase()}, which wants ${out[1]}` : `The same pipes go to a machine that wants ${out[0]} and one that wants ${out[1]}`, [way[Math.floor(way.length / 2)], ...way.filter((_, k) => k !== Math.floor(way.length / 2))]); continue; }
    /* Pipes that stop short of the next one, with nothing else to fill them. */
    const gap = net.boxes.find(b => b.gap !== undefined); if (gap && net.wants.size && !net.has.size && !net.dim) { const [[i, l]] = net.wants; c.say('dry', 'error', `No ${fluid(i)} for ${many(l, at(l[0]).b.n.toLowerCase())}: the pipe stops short of the next one`, [at(gap), c.list[gap.gap], ...l.map(at)]); }
    if (gap && net.makes.length && !net.wants.size && !net.open && !net.boxes.some(b => at(b).b.t === 'storage-tank' || VALVES.has(at(b).b.t))) c.say('full', 'error', `Nowhere for ${fluid(net.makes[0].make)} to go: the pipe stops short of the next one`, [at(gap), c.list[gap.gap], ...net.makes.map(at)]);
  }
  for (const b of p.boxes) {
    const v = at(b), i = b.make || b.want; if (v.b.t.startsWith('fusion')) continue; const same = p.at.get(b.k).filter(o => o.make === b.make && o.want === b.want); if (b.idle || same[0] !== b || same.some(o => o.joined.length)) continue; const ends = same.flatMap(o => o.ends), faced = ends.map(p.facing).filter(k => k >= 0).map(k => c.list[k]), out = ends.some(e => e.free) || faced.some(o => !o.b); if (ends.some(e => e.cat)) continue;
    if (i) c.say(b.make ? 'full' : 'dry', out ? 'look' : 'error', `${v.b.n} ${b.make ? 'has nowhere to put' : 'gets no'} ${fluid(i)}${faced[0]?.b?.pipes ? `: ${faced[0].b.n.toLowerCase()} beside it has no connection there` : ''}${out ? ', unless it goes on outside this blueprint' : ''}`, [v]);
  }
  for (const [k] of p.at) { const v = c.list[k]; if (v.b.t !== 'pipe-to-ground' && v.b.t !== 'pump') continue; for (const b of p.at.get(k)) for (const e of b.ends) { if (e.met || e.u) continue; const o = c.list[p.facing(e)]; if (o && o.b && o.b.pipes && !FLUIDS.has(o.b.t)) c.say('faces', 'look', `${v.b.n} points at ${o.b.n.toLowerCase()}, which has no connection there`, [v, o]); } }
}
const VALVES = new Set(['pump', 'valve']);

const books = new WeakMap(), bookOf = DATA => { if (!books.has(DATA)) books.set(DATA, Object.fromEntries(DATASETS.map(m => [m, new Map(DATA[m].recipes.map(r => [r.id, r]))]))); return books.get(DATA); };
const done = new WeakMap();
/* Every problem in a build, as [{ rule, level, text, of }]: a key of RULES, 'error' or 'look' (worth a look), plain words, and the buildings, as see() gives them. Errors come first, then in the order of RULES. */
export function check(L, DATA, seen, doc, mode = 'sa') {
  if (done.has(seen)) return done.get(seen); const out = [], on = new Map(); if (!seen.list.length) return out;
  for (const v of seen.list) for (let x = Math.floor(v.box[0]); x < v.box[2]; x++) for (let y = Math.floor(v.box[1]); y < v.box[3]; y++) { const k = x + ',' + y, l = on.get(k); l ? l.push(v) : on.set(k, [v]); }
  const c = { L, DATA, seen, doc, mode, list: seen.list, on, edge: bounds(seen.list), blueprint: doc.blueprint, books: bookOf(DATA), say: (rule, level, text, of) => out.push({ rule, level, text, of }) };
  for (const f of [overlaps, undergrounds, inserters, plumbing, powered, networks, settings]) f(c); const order = Object.keys(RULES);
  out.sort((a, b) => (a.level === b.level ? 0 : a.level === 'error' ? -1 : 1) || order.indexOf(a.rule) - order.indexOf(b.rule)); done.set(seen, out); return out;
}
/* What was not looked at in this build, in plain words. */
export function unchecked(seen, doc) {
  const c = { list: seen.list, blueprint: doc.blueprint }, has = f => seen.list.some(f), wired = v => v.e.control_behavior || v.e.connections;
  return ['What belts bring to each machine, or how fast anything runs.', has(v => v.b && (RAIL.test(v.b.t) || TRAIN.test(v.b.t) || v.b.t === 'train-stop')) && 'Rails, signals and trains.', has(v => v.b && (/combinator/.test(v.b.t) || wired(v))) && 'Circuit wires and what they switch.', seen.unknown.size > 0 && 'Anything about buildings that are not in the game’s own data.', (platform(c) || oddPole(c)) && (platform(c) ? 'Power, because a space platform needs no poles.' : 'Power, because one of the unknown buildings may be a pole.')].filter(Boolean);
}
