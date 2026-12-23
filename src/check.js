/* Finds placement mistakes in a build. No page code. A false alarm is worse than a missed mistake, so a rule that cannot be sure stays quiet, and unchecked() says what was left out. */
import { bounds, groundOf } from './builddoc.js';
import { moduleFits } from './solver.js';
import { turn } from './tiles.js';
import { between, carryOf, path, plumbOf, sourceOf, trace, unknown } from './trace.js';

/* Each rule in the order it is shown: what it is called, and why it matters. */
export const RULES = {
  overlap: ['On top of each other', 'The game cannot place two buildings on the same ground.'],
  underground: ['Underground without a partner', 'It needs its other end in line, facing the right way and within reach.'],
  inserter: ['Inserter with nothing there', 'An inserter needs something to take from and something to put into.'],
  power: ['No power', 'Outside the area of every pole here.'],
  recipe: ['Recipe it cannot make', 'This machine does not do that kind of recipe.'],
  module: ['Module it cannot use', 'The game does not allow it in this building.'],
  starved: ['Ingredient that never arrives', 'The machine waits for it and never starts.'],
  fuel: ['Burner without fuel', 'It does nothing until something burns in it.'],
  science: ['Lab without science', 'A lab only takes science packs.'],
  stuck: ['Nothing takes what it makes', 'Once it is full, it stops.'],
  clog: ['Item that blocks a belt', 'Nothing on the way takes it, so it fills the lane and the rest waits behind it.'],
  hungry: ['Too little comes in', 'This is slower than what needs it, so what comes after stands still part of the time.'],
  jammed: ['Too little is taken out', 'The machine fills up and stops part of the time.'],
  crowded: ['Full belt', 'It carries all it can, and more could be used.'],
  mixed: ['Several items in one lane', 'If one of them backs up, the others stop too.'],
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
/* The real collision box, which is a little smaller than the tiles, turned with the building. */
const boxes = new WeakMap(), real = v => { let r = boxes.get(v); if (!r) { const [x1, y1, x2, y2] = v.b.b, [p, q] = [turn([x1, y1], v.d), turn([x2, y2], v.d)]; boxes.set(v, r = [v.x + Math.min(p[0], q[0]), v.y + Math.min(p[1], q[1]), v.x + Math.max(p[0], q[0]), v.y + Math.max(p[1], q[1])]); } return r; };
const layers = new WeakMap(), solids = L => { let l = layers.get(L); if (!l) layers.set(L, l = L.masks.map(m => new Set(m.filter(k => !NOT_SOLID.has(k))))); return l; };
/* Whether the game would refuse to have both of these where they stand. Placing uses the same test. */
export function clash(L, a, b) {
  if (!solid(a) || !solid(b)) return false; const l = solids(L), other = l[b.b.c]; let meet = false; for (const k of l[a.b.c]) if (other.has(k)) { meet = true; break; } if (!meet) return false;
  const p = real(a), q = real(b); return p[0] < q[2] - 0.01 && q[0] < p[2] - 0.01 && p[1] < q[3] - 0.01 && q[1] < p[3] - 0.01;
}
function overlaps(c) {
  const meet = new Map();
  for (const [k, l] of c.on) if (l.length > 1) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const a = l[i], b = l[j], id = a.i + ' ' + b.i; if (!meet.has(id)) meet.set(id, clash(c.L, a, b) ? [a, b] : null); }
  for (const pair of meet.values()) if (pair) { const [a, b] = pair.map(v => v.b.n); c.say('overlap', 'error', a === b ? `Two of ${a}` : `${a} and ${b}`, pair); }
}
/* Whether going from a building this way for `far` tiles leaves the build, so that the other end may be in the part we do not have. */
const leaves = (c, v, [dx, dy], far) => { const [a, b, z, o] = c.edge, x = v.x + dx * far, y = v.y + dy * far; return x < a || x > z || y < b || y > o; };
function undergrounds(c) {
  /* A single end can be there on purpose, to block a lane or the way of another underground. It is only an error when another single end is in line that must have been meant for it: a little too far, of another kind, or turned the wrong way. */
  const alone = [], lone = (v, dir, far, others, text) => alone.push({ v, dir, far, others, text });
  const partner = ({ v, dir: [dx, dy], far, others }) => { if (others) return null; let best = null; for (const { v: o } of alone) { if (o === v || o.b.t !== v.b.t) continue; const n = (o.x - v.x) * dx + (o.y - v.y) * dy; if (n <= 0 || n > far + 3 || Math.abs((o.x - v.x) * dy) + Math.abs((o.y - v.y) * dx) > 0.1) continue; const pipe = v.b.t === 'pipe-to-ground', faces = pipe ? o.d === (v.d + 8) % 16 : o.d === v.d && o.out !== v.out, turned = pipe ? o.d === v.d : o.d === v.d && o.out === v.out && o.name === v.name, why = faces ? n > far && o.name === v.name ? `the one in line is ${n - far} tile${n - far > 1 ? 's' : ''} too far away` : n <= far && o.name !== v.name ? 'the one in line is of another kind' : '' : turned && n <= far ? 'the one in line faces the wrong way' : ''; if (why && (!best || n < best.n)) best = { n, o, why }; } return best; };
  const tell = () => { const said = new Set(); for (const a of alone) { const p = partner(a); if (said.has(a.v)) continue; if (p) { said.add(p.o); c.say('underground', 'error', `${a.text}: ${p.why}`, [a.v, p.o], p.why.endsWith('wrong way') ? { turn: p.o } : {}); } else if (!alone.some(b => partner(b)?.o === a.v)) c.say('underground', 'look', a.text + (leaves(c, a.v, a.dir, a.far) ? ', unless it is outside this blueprint' : ''), [a.v]); } };
  const list = c.list.filter(v => v.b && v.b.t === 'underground-belt' && way(v.d)); if (list.length) {
    const { pairs } = trace(c.L, list.map(v => ({ name: v.name, position: { x: v.x, y: v.y }, direction: v.d, type: v.out ? 'output' : 'input' }))), at = new Map(list.map(v => [tile(v.x, v.y), v]));
    list.forEach((v, k) => { if (pairs.has(k)) return; const [dx, dy] = way(v.out ? (v.d + 8) % 16 : v.d); let behind = false; for (let n = 1; n <= v.b.reach; n++) { const o = at.get(tile(v.x + dx * n, v.y + dy * n)); if (o && o.name === v.name && o.d === v.d && o.out !== v.out) behind = true; } lone(v, [dx, dy], v.b.reach, behind, `${v.b.n} ${v.out ? 'has no way in' : 'has no way out'}`); });
  }
  const pipes = c.list.filter(v => v.b && v.b.t === 'pipe-to-ground' && way(v.d)), under = v => v.b.pipes.flatMap(p => p.c).find(q => q.u); const spot = new Map(pipes.map(v => [tile(v.x, v.y), v]));
  for (const v of pipes) { const u = under(v), dir = u && way((u.d + v.d) % 16); if (!dir) continue; let found = false; for (let n = 1; n <= u.u && !found; n++) { const o = spot.get(tile(v.x + dir[0] * n, v.y + dir[1] * n)); found = !!o && o.d === (v.d + 8) % 16; } if (!found) lone(v, dir, u.u, false, `${v.b.n} has no other end`); }
  tell();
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
  let most = 0; for (const p of poles) { const { area } = poleReach(c.DATA, p); most = Math.max(most, area); const box = [p.x - area, p.y - area, p.x + area, p.y + area]; over(box, k => { const l = cells.get(k); l ? l.push(box) : cells.set(k, [box]); }); }
  for (const v of all) { let lit = false; const q = v.box; over(q, k => { lit ||= (cells.get(k) || []).some(p => p[0] < q[2] && q[0] < p[2] && p[1] < q[3] && q[1] < p[3]); });     /* Close to the edge a pole of the next blueprint may reach it. */
    if (!lit) { const edge = q[0] - c.edge[0] < most || q[1] - c.edge[1] < most || c.edge[2] - q[2] < most || c.edge[3] - q[3] < most; c.say('power', edge ? 'look' : 'error', `${v.b.n} is outside every pole’s area${edge ? ', unless a pole outside this blueprint reaches it' : ''}`, [v]); } }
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
/* Whether anything is joined to a machine yet: an inserter that reaches it, or a pipe. */
function joined(c) {
  let on = null; return v => { if (!on) { on = new Set(); for (const a of c.list) if (a.b && a.b.t === 'inserter') for (const p of [a.b.pick, a.b.drop]) { const [x, y] = turn(p, a.d), l = c.on.get(tile(a.x + x, a.y + y)); if (l) l.forEach(o => on.add(o)); } } return on.has(v) || !!v.b.pipes && (plumbOf(c.L, c.DATA, c.seen, c.doc, c.mode).at.get(c.list.indexOf(v)) || []).some(b => b.joined.length); };
}
function settings(c) {
  const books = c.books, busy = joined(c);
  for (const v of c.list) {
    if (!v.b) continue; const rs = v.recipe ? DATASETS.map(m => [c.DATA[m], books[m].get(v.recipe)]).filter(q => q[1]) : [];
    if (v.b.t === 'assembling-machine') { const behaviour = v.e.control_behavior;
      if (!v.recipe) { if (v.e.recipe === undefined && !(behaviour && behaviour.set_recipe) && Object.hasOwn(c.DATA.sa.machines, v.name)) c.say('empty', busy(v) ? 'look' : 'quiet', v.b.n, [v]); }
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

/* What belts and inserters bring. An unknown thing never makes a mistake, and one mistake is reported once, where it was made: `of` is that place, `hit` the machines that suffer, and `trail` the way things go. */
const SPECIAL = new Set(['fuel', 'smelt', 'science']);
function feeding(c) {
  const f = carryOf(c.L, c.DATA, c.seen, c.doc, c.mode), { t, has, who, part, ways, machines, facts: F, arms, sources } = f, name = i => (c.DATA.sa.items[i] || c.DATA.base.items[i] || { n: i }).n.toLowerCase(), cap = s => s[0].toUpperCase() + s.slice(1), at = k => c.list[k], kinds = l => { const u = [...new Set(l)]; return u.length > 3 ? `${u.slice(0, 2).join(', ')} and ${u.length - 2} more` : u.length > 1 ? u.slice(0, -1).join(', ') + ' and ' + u.at(-1) : u[0]; }, many = l => l.length > 1 ? `${l.length} machines` : at(l[0]).b.n.toLowerCase();
  const known = p => [...has[p].keys()].filter(i => !unknown(i)), into = ways.map(() => []); ways.forEach((l, a) => l.forEach(w => into[w.to].push(a))); for (const M of machines.values()) if (M.furnace) into[M.out].push(M.in);
  /* All the places something reaches one of these from, each with the next one on the way. */
  const upstream = from => { const next = new Map(from.map(p => [p, -1])), todo = [...from]; for (let n = 0; n < todo.length; n++) for (const a of into[todo[n]]) if (!next.has(a)) { next.set(a, todo[n]); todo.push(a); } return next; };
  const route = l => [...new Set(l.filter(p => who[p] >= 0).map(p => at(who[p])))], along = (p, i) => path(f, p, i).flatMap(s => [s.by >= 0 ? at(s.by) : null, who[s.p] >= 0 ? at(who[s.p]) : null]).filter(Boolean);
  const places = k => t.nodes.get(k) || (f.boxes.has(k) ? [f.boxes.get(k)] : machines.has(k) ? [machines.get(k).out] : []), near = (v, x, y) => Math.max(v.box[0] - x, x - v.box[2], v.box[1] - y, y - v.box[3], 0);
  /* Inserters whose arms were moved by a mod or stand askew are not followed, so nothing is said of the machines they may serve. */
  const askew = c.list.filter(v => v.b && v.b.t === 'inserter' && (v.d % 4 || v.e.pickup_position || v.e.drop_position)), skip = v => askew.some(a => near(v, a.x, a.y) < 3), rots = c.list.some(v => /bacteria/.test(v.recipe || ''));
  /* An inserter with a filter was set up with care, often to take spoiled things out, so it is not called turned round. */
  const picky = a => at(a.k).e.use_filters !== false && Array.isArray(at(a.k).e.filters) && at(a.k).e.filters.length > 0;
  /* Whether an item is what a machine lacks, or becomes it in a furnace on the way. */
  const fits = (M, item) => i => item === 'fuel' ? F.fuels.get(i)?.includes(M.fuel) : item === 'smelt' ? F.turns.has(M.furnace + ' ' + i) : item === 'science' ? F.science(i) : i === item || F.from.get(item) === i || F.from.get(F.from.get(item)) === i;
  const holder = (l, ok, maybe) => { for (const p of l) for (const i of has[p].keys()) if (!unknown(i) && ok(i)) return [p, i]; if (maybe) for (const p of l) for (const i of has[p].keys()) if (unknown(i) && maybe(sources[sourceOf(i)])) return [p, i]; return null; };
  /* A belt that begins right behind an underground end was laid over it on purpose, so that is no mistake. */
  const ahead = f.cuts.map(q => { if (at(q.by).b.t === 'underground-belt' && near(at(q.k), at(q.by).x, at(q.by).y) < 0.6) return []; const l = [...(t.nodes.get(q.by) || [])]; for (const e of t.ends) { const [dx, dy] = way(e.d), k = tile(e.x + dx, e.y + dy); if ((c.on.get(k) || []).some(v => v === at(q.by) || v === at(q.k))) l.push(...e.nodes); } return l; });
  const feeds = new Map(); ways.forEach((l, a) => l.forEach(w => { if (part[w.to] === 'in') { const k = who[w.to]; feeds.has(k) ? feeds.get(k).push(a) : feeds.set(k, [a]); } })); const turnedArms = new Set(), lost = new Set(), groups = new Map();

  /* ---- what never arrives ---- */
  for (const q of f.needs) {
    if (q.from.length) continue; const { m, item } = q, M = machines.get(m), v = at(m); if (skip(v) || item === 'spoilage' || rots && /^(iron|copper)-/.test(item)) continue; const ok = fits(M, item), l = feeds.get(m) || []; let cause = null;
    const up = upstream(l), cuts = f.cuts.map((x, n) => n).filter(n => f.cuts[n].nodes.some(p => up.has(p))); for (const maybe of [null, () => true]) for (const n of cuts) { const h = cause ? null : holder(ahead[n], ok, maybe); if (h) { const x = f.cuts[n], start = x.nodes.find(p => up.has(p)), on = []; for (let p = start; p >= 0; p = up.get(p)) on.push(p); const [a, b] = [at(x.by), at(x.k)], gap = Math.abs(a.x - b.x) + Math.abs(a.y - b.y) > 1.6; cause = { id: 'cut' + n, of: [a, b], why: gap ? 'the belt stops short of the next one' : 'this belt does not run into the next one', trail: [...along(...h), ...route(on)] }; } }
    const outs = arms.filter(a => a.from === m); if (!cause && !has[M.out].has(item) && ![...has[M.out].keys()].some(ok)) for (const a of outs) { if (a.to < 0 || picky(a) || (outs.length < 2 && has[M.out].size)) continue; const h = holder(places(who[a.to]), ok, s => s.wants.size > 0); if (h) { turnedArms.add(a.k); cause = { id: 'arm' + a.k, turn: at(a.k), of: [at(a.k)], why: 'this inserter takes things out instead of bringing them, so it looks turned round', trail: along(...h) }; break; } }
    if (!cause && l.length) for (const e of t.ends) { if (e.why !== 'open' || near(v, e.x + 0.5, e.y + 0.5) > 4.6) continue; const h = holder(e.nodes, ok); if (h) { cause = { id: 'end' + e.e, of: [at(e.e)], why: 'the belt with it ends before the machine', trail: along(...h) }; break; } }
    const rule = SPECIAL.has(item) && item !== 'smelt' ? item : 'starved', comes = [...new Set(l.flatMap(known))]; let level = 'error'; if (!cause) { const bad = item === 'science' ? comes.length && !l.some(p => [...has[p].keys()].some(unknown)) : item === 'fuel' && M.fuel === 'chemical' && l.length && has[M.in].size; level = bad ? 'error' : 'look'; const got = comes.filter(i => !ok(i)).map(name); cause = { id: `${level} ${l.length ? got.join() : 'none'} ${item}`, of: [], why: !l.length ? 'no inserter or belt brings anything' : got.length ? `only ${kinds(got)} come${new Set(got).size > 1 ? '' : 's'} this way` : 'nothing here brings it', trail: [] }; }
    lost.add(item); const key = rule + ' ' + cause.id, g = groups.get(key) || groups.set(key, { rule, level, cause, items: new Set(), hit: new Set() }).get(key); g.items.add(item); g.hit.add(m);
  }
  /* What was found at the same spot is one mistake, told where it hurts most. */
  const either = s => s.replace(/ and (?!\d)/, ' or '), merged = []; for (const g of [...groups.values()].sort((a, b) => b.hit.size - a.hit.size)) { const m = g.cause.of.length && merged.find(o => o.cause.of.some(v => g.cause.of.includes(v))); if (!m) { merged.push(g); continue; } g.items.forEach(i => m.items.add(i)); g.hit.forEach(k => m.hit.add(k)); if (g.rule === 'starved') m.rule = 'starved'; }
  for (const { rule, level, cause, items, hit } of merged) { const l = [...hit], what = either(kinds([...items].sort((a, b) => (a === 'fuel') - (b === 'fuel')).map(i => i === 'smelt' ? 'ore' : i === 'science' ? 'science packs' : name(i)))); c.say(rule, level, `${cap(many(l))} never get${l.length > 1 ? '' : 's'} ${what}: ${cause.why}`, cause.of.length ? cause.of : l.map(at), { hit: l.map(at), trail: cause.trail, ...(cause.turn ? { turn: cause.turn } : {}) }); }

  /* ---- what never leaves ---- */
  const left = new Map(); for (const [k, M] of machines) {
    const v = at(k), all = [...has[M.out].keys()], made = all.filter(i => !unknown(i)); if (!all.length || skip(v) || ['rocket-silo', 'agricultural-tower', 'asteroid-collector'].includes(v.b.t) || M.circuit) continue; const what = made.length ? kinds(made.map(name)) : 'anything';
    if (ways[M.out].length) { const no = made.filter(i => ways[M.out].every(w => w.only && !w.only.includes(i) || w.not?.includes(i))); if (no.length) c.say('stuck', 'look', `Nothing takes ${kinds(no.map(name))} out of ${v.b.n.toLowerCase()}: the inserters’ filters keep it in`, [v]); continue; }
    if (!feeds.has(k)) continue; const takes = i => M.wants.includes(i) || M.fuel && F.fuels.get(i)?.includes(M.fuel) || M.furnace && F.turns.has(M.furnace + ' ' + i), idle = arms.find(a => a.to === M.in && a.from >= 0 && !picky(a) && places(a.from).some(p => has[p].size) && !places(a.from).some(p => [...has[p].keys()].some(i => unknown(i) ? sources[sourceOf(i)].wants.size || !sources[sourceOf(i)].part : takes(i))) && arms.some(b => b !== a && b.to === M.in));
    if (idle) { turnedArms.add(idle.k); c.say('stuck', 'error', `Nothing takes ${what} out of ${v.b.n.toLowerCase()}: this inserter puts things in, from where there is nothing it needs, so it looks turned round`, [at(idle.k)], { turn: at(idle.k), hit: [v], trail: route(places(idle.from)) }); } else left.has(what) ? left.get(what).push(k) : left.set(what, [k]);
  }
  for (const [what, l] of left) c.say('stuck', 'look', `Nothing takes ${what} out of ${many(l)}`, l.map(at));
  for (const v of c.list) if (v.b && v.b.t === 'mining-drill' && v.b.drop && v.d % 4 === 0) { const [x, y] = turn(v.e.mirror === true ? [-v.b.drop[0], v.b.drop[1]] : v.b.drop, v.d), k = tile(v.x + x, v.y + y); if (!c.on.has(k) && !who.some((w, p) => part[p] === 'ground')) c.say('stuck', 'look', `${v.b.n} drops onto the ground`, [v]); }

  /* ---- lanes with more than one thing ---- */
  const N = t.own.length, arm = new Map(); for (let p = 0; p < N; p++) for (const w of ways[p]) if (w.by >= 0) arm.has(p) ? arm.get(p).push(w) : arm.set(p, [w]); const uses = (w, i) => has[w.to].has(i) && !(w.only && !w.only.includes(i)) && !w.not?.includes(i), dirty = (p, i) => path(f, p, i).some(s => turnedArms.has(s.by)), blocked = new Set();
  for (const e of t.ends) {
    if (e.why === 'loader') continue; const bad = new Map(); let waits = null; for (const p of e.nodes) { const l = known(p); if (l.length < 2) continue; const up = [...upstream([p]).keys()].filter(q => q < N), taken = l.filter(i => up.some(q => (arm.get(q) || []).some(w => uses(w, i)))); if (!taken.length) continue; for (const i of l) if (!taken.includes(i) && !lost.has(i) && !dirty(p, i)) { bad.set(i, p); waits = taken[0]; } }
    if (!bad.size) continue; const [[i, p]] = bad, [dx, dy] = way(e.d); let open = true; for (let n = 1; n <= 4; n++) if (c.on.has(tile(e.x + dx * n, e.y + dy * n))) open = false; const steps = path(f, p, i), put = steps.find(s => s.by >= 0 && part[s.p] === 'lane') || steps[0], from = at(put.by >= 0 ? put.by : who[put.p]); blocked.add(at(e.e)); for (const s of steps) if (who[s.p] >= 0) blocked.add(at(who[s.p]));
    c.say('clog', open ? 'look' : 'error', `${cap(kinds([...bad.keys()].map(name)))} go${bad.size > 1 ? '' : 'es'} onto a belt where nothing takes ${bad.size > 1 ? 'them' : 'it'}, and ${name(waits)} waits behind${open ? ', unless the belt goes on outside this blueprint' : ''}`, [from, at(e.e)], { trail: along(p, i) });
  }
  const up = Int32Array.from({ length: N }, (_, p) => p), root = a => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; }; t.out.forEach((l, a) => l.forEach(w => { up[root(a)] = root(w.to); })); const lanes = new Map();
  for (const [p, l] of arm) { const items = known(p); if (items.length < 2 || blocked.has(at(who[p])) || items.some(i => dirty(p, i))) continue; for (const w of l) { if (part[w.to] !== 'in' || w.only || machines.get(who[w.to]).any) continue; const some = items.filter(i => uses(w, i)); if (!some.length || some.length === items.length) continue; const r = root(p), g = lanes.get(r) || lanes.set(r, { at: at(who[p]), items: new Set(), hit: new Set() }).get(r); items.forEach(i => g.items.add(i)); g.hit.add(who[w.to]); } }
  for (const g of lanes.values()) { const l = [...g.hit]; c.say('mixed', 'look', `${cap(kinds([...g.items].map(name)))} share a lane, and ${l.length > 1 ? l.length + ' machines want' : at(l[0]).b.n.toLowerCase() + ' wants'} only some of it`, [g.at], { hit: l.map(at) }); }
}

const books = new WeakMap(), bookOf = DATA => { if (!books.has(DATA)) books.set(DATA, Object.fromEntries(DATASETS.map(m => [m, new Map(DATA[m].recipes.map(r => [r.id, r]))]))); return books.get(DATA); };
const done = new WeakMap(), RANK = { error: 0, look: 1, quiet: 2 };
/* Every problem in a build, as [{ rule, level, text, of }]: a key of RULES, 'error', 'look' (worth a look) or 'quiet' (not finished yet, so no problem so far), plain words, and the buildings, as see() gives them. Some also have `hit`, the machines that suffer from it, `trail`, the way it was followed, and `turn`, the building that looks turned round. Errors come first, then in the order of RULES. */
export function check(L, DATA, seen, doc, mode = 'sa') {
  if (done.has(seen)) return done.get(seen); const out = [], on = groundOf(seen); if (!seen.list.length) return out;
  const c = { L, DATA, seen, doc, mode, list: seen.list, on, edge: bounds(seen.list), blueprint: doc.blueprint, books: bookOf(DATA), say: (rule, level, text, of, more) => out.push({ rule, level, text, of, ...more }) };
  for (const f of [overlaps, undergrounds, inserters, feeding, plumbing, powered, networks, settings]) f(c); const order = Object.keys(RULES);
  out.sort((a, b) => (RANK[a.level] - RANK[b.level]) || order.indexOf(a.rule) - order.indexOf(b.rule)); done.set(seen, out); return out;
}
/* What was not looked at in this build, in plain words. */
export function unchecked(seen, doc, DATA) {
  const c = { list: seen.list, blueprint: doc.blueprint }, has = f => seen.list.some(f), wired = v => v.e.control_behavior || v.e.connections, type = (...l) => has(v => v.b && l.includes(v.b.t)), spoils = DATA && (type('agricultural-tower') || DATA.sa.recipes.some(r => [...r.i, ...r.o].some(([i]) => i === 'spoilage' || DATA.sa.items[i]?.sp) && has(v => v.recipe === r.id)));
  return [type('reactor', 'heat-pipe') && 'Heat, and whether it reaches what needs it.', spoils && 'Spoiling, and what things turn into.', type('asteroid-collector') && 'Asteroids, and what is caught.', type('roboport', 'logistic-container') && 'What robots bring and take away.', has(v => v.b && (RAIL.test(v.b.t) || TRAIN.test(v.b.t) || v.b.t === 'train-stop')) && 'Rails, signals and trains.', has(v => v.b && (/combinator/.test(v.b.t) || wired(v))) && 'Circuit wires and what they switch.', seen.unknown.size > 0 && 'Anything about buildings that are not in the game’s own data.', (platform(c) || oddPole(c)) && (platform(c) ? 'Power, because a space platform needs no poles.' : 'Power, because one of the unknown buildings may be a pole.')].filter(Boolean);
}
