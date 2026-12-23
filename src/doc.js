/* What a factory document is and how it may be edited: nodes, splitters, links, outposts, notes and areas. No page code.
   Everything lives in flat lists. `in` names the outpost a node or outpost sits in ('' for the top), so outposts are only
   a way of looking at the factory: src/flow.js never sees them. */
import { capOf, carried, isSplitter, limitFor, nodeConfig, passes, recipe, settings } from './flow.js';

import { STYLES } from './paths.js';
import { readLoad } from './loadout.js';
import { places } from './place.js';

export const GRID = 10, NAME = 60, COLOURS = 6;
const NOTE = 2000; export const BENDS = 50;
export const snap = v => Math.round(v / GRID) * GRID;
const num = (v, lo, hi, or) => typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : or;
const list = v => Array.isArray(v) ? v : [];
export const object = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
const pickKey = (o, k) => typeof k === 'string' && Object.hasOwn(o, k) ? k : '';
const text = (v, max) => typeof v === 'string' ? v.slice(0, max) : '';
const slot = v => v === 0 || v === 1 ? v : null;

export const freshId = (l, prefix = 'n') => { let n = 0; for (const v of l) n = Math.max(n, +v.id.slice(1)); return prefix + (n + 1); };
export const newSplitter = (d, x, y, at) => { const n = { id: freshId(d.nodes), kind: 'splitter', inFirst: null, outFirst: null, filter: '', x: snap(x), y: snap(y), in: at }; d.nodes.push(n); return n; };

/* The fuel of the machine that was chosen, whether or not it can run here. */
const fuelOf = (D, n) => { const M = Object.hasOwn(D.machines, n.machine || '') && D.machines[n.machine], l = M && M.fuel ? D.fuels.filter(f => f[2].some(c => M.fuel.includes(c))) : [], f = l.find(v => v[0] === n.fuel) || l[0]; return f ? [f] : []; };
/* What a recipe node takes and gives, in display order. Falls back to the bare recipe and its fuel when no machine can run it here, so its links stay. */
export function ports(D, n, s, cfg = nodeConfig(D, n, s)) {
  const r = recipe(D, n.recipe), ids = l => [...new Set(l.map(x => x[0]))];
  return { ins: ids(cfg ? cfg.ins : [...r.i, ...fuelOf(D, n)]), outs: ids(cfg ? cfg.outs : r.o) };
}

/* Drop links that no longer fit, e.g. coal into a furnace that is now electric, and seat splitter links in their two slots a side. */
export function prune(D, d) {
  const here = places(d), by = new Map(d.nodes.map(n => [n.id, isSplitter(n) ? null : ports(D, n, here(n.in).s)])), seen = new Set(), taken = new Set(), kept = [];
  const holds = new Map(d.nodes.map(n => [n.id, n.in])), above = new Map((d.outposts || []).map(g => [g.id, g.in])), up = id => { const out = []; for (let at = holds.get(id) || ''; ; at = above.get(at) || '') { out.push(at); if (!at) return out; } };
  /* A link is drawn where both its ends show apart, and as a loose end in each outpost that holds only one of them. Waypoints anywhere else go. */
  const looks = l => { const e = {}; if (STYLES.some(s => s[0] === l.style)) e.style = l.style; if (!l.bends) return e; const a = up(l.from), b = up(l.to), both = a.find(at => b.includes(at)), here = Object.keys(l.bends).filter(at => l.bends[at].length && (at === both || a.includes(at) !== b.includes(at))); if (here.length) e.bends = Object.fromEntries(here.map(at => [at, l.bends[at]])); return e; };
  const seat = (id, side, want) => { for (const k of [want, 0, 1]) if ((k === 0 || k === 1) && !taken.has(id + side + k)) return k; return null; };
  for (const l of d.links) {
    const key = l.from + '>' + l.to + ':' + l.item; if (!by.has(l.from) || !by.has(l.to) || seen.has(key)) continue;
    const a = by.get(l.from), b = by.get(l.to); if ((a && !a.outs.includes(l.item)) || (b && !b.ins.includes(l.item)) || !Object.hasOwn(D.items, l.item)) continue;
    if (!a && l.from === l.to) continue;
    const s = a ? null : seat(l.from, 'out', l.fromSlot), t = b ? null : seat(l.to, 'in', l.toSlot); if ((!a && s === null) || (!b && t === null)) continue;
    const e = { id: key, from: l.from, to: l.to, item: l.item }; if (!a) { e.fromSlot = s; taken.add(l.from + 'out' + s); } if (!b) { e.toSlot = t; taken.add(l.to + 'in' + t); }
    seen.add(key); kept.push(Object.assign(e, looks(l)));
  }
  d.links = kept; return d;
}

/* A node counted by rate: which output, and how much per second. It then has no limit of its own. */
const target = (D, n) => typeof n.aim === 'string' && recipe(D, n.recipe).o.some(o => o[0] === n.aim) ? { limit: null, aim: n.aim, rate: num(n.rate, 0, 1e9, null) } : {};
export const blank = (D, mode) => clean(D, mode, null);
/* Build a sound document out of anything. Unknown recipes, bad numbers and dangling links are left out. */
export function clean(D, mode, raw) {
  const d = object(raw), s = object(d.settings), std = settings(mode), top = D.quality[D.quality.length - 1][1], nodes = [], outposts = [], notes = [], ids = new Set(), had = new Map();
  const spot = n => ({ x: snap(num(n.x, -1e6, 1e6, 0)), y: snap(num(n.y, -1e6, 1e6, 0)), in: text(n.in, 12) }), fresh = (n, form) => { if (typeof n.id !== 'string' || !form.test(n.id) || ids.has(n.id)) return false; ids.add(n.id); return true; };
  for (const v of list(d.outposts)) { const g = object(v); if (fresh(g, /^g\d{1,9}$/)) outposts.push({ id: g.id, name: text(g.name, NAME) || 'Outpost', ...(mode === 'sa' && pickKey(D.planets, g.planet) ? { planet: g.planet } : {}), ...spot(g) }); }
  for (const v of list(d.nodes)) { const n = object(v), split = n.kind === 'splitter'; if (!split && (typeof n.recipe !== 'string' || !recipe(D, n.recipe))) continue; if (!fresh(n, /^n\d{1,9}$/)) continue;
    nodes.push(split ? { id: n.id, kind: 'splitter', inFirst: slot(n.inFirst), outFirst: slot(n.outFirst), filter: pickKey(D.items, n.filter), ...spot(n) }
      : { id: n.id, recipe: n.recipe, machine: pickKey(D.machines, n.machine), module: pickKey(D.modules, n.module), beacon: pickKey(D.modules, n.beacon), beaconN: Math.round(num(n.beaconN, 0, 30, 0)), fuel: D.fuels.some(f => f[0] === n.fuel) ? n.fuel : 'coal', limit: num(n.limit, 0, 1e9, null), ...target(D, n), ...(n.up === true ? { up: true, was: num(n.was, 0, 1e9, null) } : {}), ...spot(n) }); had.set(nodes[nodes.length - 1], n); }
  for (const v of list(d.notes)) { const n = object(v); if (fresh(n, /^t\d{1,9}$/)) notes.push({ id: n.id, area: n.area === true, text: text(n.text, NOTE), colour: Math.round(num(n.colour, 0, COLOURS - 1, 0)), w: snap(num(n.w, 60, 1e5, 200)), h: snap(num(n.h, 30, 1e5, 80)), ...spot(n) }); }
  /* An outpost inside itself, or inside one that is not there, moves to the top. */
  const box = new Map(outposts.map(g => [g.id, g])); for (const v of [...outposts, ...nodes, ...notes]) if (!box.has(v.in)) v.in = '';
  for (const g of outposts) { const seen = new Set([g.id]); for (let p = g; p.in; p = box.get(p.in)) { if (seen.has(p.in)) { p.in = ''; break; } seen.add(p.in); } }
  const paths = v => { const o = object(v), out = {}; for (const at of ['', ...box.keys()]) if (Object.hasOwn(o, at)) out[at] = list(o[at]).slice(0, BENDS).filter(p => Array.isArray(p) && [0, 1].every(k => Number.isFinite(p[k]))).map(p => [0, 1].map(k => Math.round(num(p[k], -1e6, 1e6, 0)))); return out; };
  const research = {}; for (const k in D.research) { const v = num(object(s.research)[k], 0, 1000, 0); if (v) research[k] = v; }
  const known = { mode, planet: pickKey(D.planets, s.planet) || std.planet, moduleQ: num(s.moduleQ, 0, top, 0), machineQ: num(s.machineQ, 0, top, 0), beaconQ: num(s.beaconQ, 0, top, 0), beaconModQ: num(s.beaconModQ, 0, top, 0), mining: num(s.mining, 0, 1e5, 0), yield: num(s.yield, 1, 1e6, 100), research };
  const here = places({ settings: known, outposts }); for (const n of nodes) if (!isSplitter(n)) readLoad(D, n, had.get(n), here(n.in).s);
  return prune(D, { nodes, outposts, notes, links: list(d.links).map(object).filter(l => ids.has(l.from) && ids.has(l.to) && typeof l.item === 'string').map(({ from, to, item, fromSlot, toSlot, style, bends }) => ({ from, to, item, fromSlot, toSlot, style, bends: paths(bends) })),
    settings: known });
}

/* ---- outposts ---- */
/* The outposts from the top down to `at`. Stops early if one is gone. */
export function trail(d, at) { const box = new Map(d.outposts.map(g => [g.id, g])), out = []; for (let g = box.get(at); g; g = box.get(g.in)) out.unshift(g); return out; }
/* These things and everything inside them. */
export function deep(d, ids) { const all = new Set(ids); for (let n = -1; n !== all.size;) { n = all.size; for (const g of d.outposts) if (all.has(g.in)) all.add(g.id); } for (const n of [...d.nodes, ...d.notes]) if (all.has(n.in)) all.add(n.id); return all; }
export const things = d => [...d.outposts, ...d.nodes, ...d.notes];

/* ---- waypoints ---- */
/* A link keeps its waypoints per level, as bends: { outpost id or '': [[x, y]] }. A drawn wire can stand for several links, which then share them. */
export function setBends(d, ids, at, list) { for (const l of d.links) if (ids.includes(l.id)) { l.bends = { ...l.bends, [at]: list.map(p => p.slice()) }; if (!list.length) delete l.bends[at]; if (!Object.keys(l.bends).length) delete l.bends; } }
/* Which links share a wire with each link at this level. */
const bundles = (d, at) => { const m = new Map(); for (const w of survey(d, { links: new Map(), nodes: new Map() }, at).wires.values()) { const all = w.ids.slice().sort().join(); w.ids.forEach(i => m.set(i, all)); } return m; };
/* After things moved in or out of outposts, a wire that now stands for other links than before goes back to its plain shape. */
const unbend = (d, at, was) => { for (const [id, all] of bundles(d, at)) if (was.get(id) !== all) setBends(d, [id], at, []); };
/* The waypoints between things that all moved from one level to another go with them. */
function carry(d, ids, from, to, dx = 0, dy = 0) { for (const l of d.links) if (l.bends && l.bends[from] && ids.has(l.from) && ids.has(l.to)) { l.bends = { ...l.bends, [to]: l.bends[from].map(([x, y]) => [x + dx, y + dy]) }; delete l.bends[from]; } }

const middle = l => ['x', 'y'].map(k => snap(l.reduce((s, v) => s + v[k], 0) / l.length));
export function group(d, ids, at, name) {
  const mine = things(d).filter(v => v.in === at && ids.has(v.id)); if (!mine.length) return null;
  const [x, y] = middle(mine), g = { id: freshId(d.outposts, 'g'), name: name || 'Outpost ' + (d.outposts.length + 1), x, y, in: at }, was = bundles(d, at), all = deep(d, mine.map(v => v.id)); mine.forEach(v => { v.in = g.id; }); d.outposts.push(g); carry(d, all, at, g.id); unbend(d, at, was); return g.id;
}
/* Puts the contents back around the place the outpost now stands. Returns their ids. */
export function ungroup(d, id) {
  const g = d.outposts.find(v => v.id === id), mine = g ? things(d).filter(v => v.in === id) : []; if (!g) return [];
  const was = bundles(d, g.in), all = deep(d, [id]), [x, y] = mine.length ? middle(mine) : [g.x, g.y]; mine.forEach(v => { v.x += g.x - x; v.y += g.y - y; v.in = g.in; });
  d.outposts = d.outposts.filter(v => v !== g); unbend(d, g.in, was); carry(d, all, id, g.in, g.x - x, g.y - y); return mine.map(v => v.id);
}

/* What one level of the factory looks like: a wire for each visible connection, and for each outpost whatever crosses its edge.
   Inputs nothing supplies and output nobody takes cross it too, because they have to come from or go somewhere else.
   docks is the spaceport of this level: a row for each item and each other place whose links leave this planet from here, or arrive. A wire to a row has it as `dock`. */
export function survey(d, R, at) {
  const where = places(d), here = where(at), docks = { in: new Map(), out: new Map() };
  const home = new Map(things(d).map(v => [v.id, v.in])), split = new Map(d.nodes.filter(isSplitter).map(n => [n.id, n]));
  const rep = id => { for (let p; (p = home.get(id)) !== at; id = p) if (!p) return null; return id; };
  const boxes = new Map(d.outposts.filter(g => g.in === at).map(g => [g.id, { ins: new Map(), outs: new Map(), kw: 0, fuelMW: 0, nodes: 0, unsized: 0 }])), wires = new Map();
  const port = (box, side, item) => { const m = box[side]; if (!m.has(item)) m.set(item, { item, rate: 0, amount: 0, linked: false, open: [], via: [] }); return m.get(item); };
  for (const l of d.links) { const a = rep(l.from), b = rep(l.to), rate = R.links.get(l.id) || 0; if ((!a && !b) || (a === b && boxes.has(a))) continue;
    const outside = a ? b ? null : l.to : l.from, far = outside && where(home.get(outside)), side = a ? 'out' : 'in'; let dock = null;
    if (far && far.site !== here.site) { const k = `${far.id}/${l.item}`, m = docks[side]; if (!m.has(k)) m.set(k, { key: k, side, item: l.item, place: far.id, planet: far.planet, rate: 0, ids: [], far: [] }); dock = m.get(k); dock.rate += rate; dock.ids.push(l.id); if (!dock.far.includes(outside)) dock.far.push(outside); }
    const end = (seen, id, s) => !seen ? '' : seen === id && split.has(id) ? String(s) : l.item, fromKey = end(a, l.from, l.fromSlot), toKey = end(b, l.to, l.toSlot), key = `${a || ''}/${fromKey}>${b || ''}/${toKey}:${l.item}${dock ? '@' + dock.place : ''}`;
    let w = wires.get(key); if (!w) wires.set(key, w = { key, from: a, to: b, item: l.item, fromKey, toKey, dock, ids: [], rate: 0, first: false, bends: [], style: '' }); w.ids.push(l.id); w.rate += rate; if (!w.bends.length && l.bends && l.bends[at]) w.bends = l.bends[at]; w.style ||= l.style || '';
    const s = a === l.from && split.get(a), t = b === l.to && split.get(b); if ((s && !s.filter && s.outFirst === l.fromSlot) || (t && t.inFirst === l.toSlot)) w.first = true;
    for (const [seen, side, id] of [[a, 'outs', l.from], [b, 'ins', l.to]]) if (boxes.has(seen)) { const p = port(boxes.get(seen), side, l.item); p.rate += rate; p.linked = true; if (!p.via.includes(id)) p.via.push(id); } }
  for (const n of d.nodes) { const box = boxes.get(rep(n.id)), v = box && R.nodes.get(n.id); if (!v) continue; box.kw += v.kw; box.fuelMW += v.fuelMW; box.nodes++; if (v.problem) box.unsized++;
    for (const p of v.ins) if (!p.linked) { const q = port(box, 'ins', p.item); q.open.push(n.id); q.amount += p.missing; }
    for (const p of v.outs) if (!p.linked || p.spare > 0) { const q = port(box, 'outs', p.item); q.open.push(n.id); q.amount += p.spare; } }
  for (const b of boxes.values()) for (const side of ['ins', 'outs']) b[side] = [...b[side].values()].sort((p, q) => p.item < q.item ? -1 : 1);
  const rank = new Map(d.outposts.map((g, k) => [g.id, k])); for (const side of ['in', 'out']) docks[side] = [...docks[side].values()].sort((p, q) => (rank.get(p.place) ?? -1) - (rank.get(q.place) ?? -1) || (p.item < q.item ? -1 : 1));
  return { boxes, wires, rep, docks };
}
/* The two slots on each side of a splitter: what each one carries, or would carry if linked. */
export function slots(n, links, R) {
  const items = carried(n, links), side = (from, key, mine) => { const at = [0, 1].map(k => links.find(l => l[mine] === n.id && l[key] === k)), left = R[from].filter(p => !p.linked && (from === 'ins' || passes(n, 0, p.item) || passes(n, 1, p.item)));
    return at.map((l, k) => { if (l) return { key: String(k), item: l.item, linked: true, open: false, amount: 0 }; const j = left.findIndex(p => from === 'ins' || passes(n, k, p.item)), p = j < 0 ? null : left.splice(j, 1)[0];
      return { key: String(k), item: p ? p.item : items.find(i => from === 'ins' || passes(n, k, i)) || null, linked: false, open: !!p, amount: p ? from === 'ins' ? p.missing : p.spare : 0 }; }); };
  return { ins: side('ins', 'toSlot', 'to'), outs: side('outs', 'fromSlot', 'from') };
}

/* ---- limits and targets ---- */
const neat = v => v === null ? null : +v.toPrecision(12);
/* Count a node's limit in machines (aim '') or as a rate of one of its outputs. Its size stays the same. c is its nodeConfig(). */
export function countBy(n, c, aim) {
  if (isSplitter(n) || !c || aim === (n.aim || '')) return; const one = aim ? limitFor(c, aim, 1) : 1; if (!one) return;
  const as = v => v === null ? null : neat(v / one), now = capOf(n, c), was = n.up && n.was !== null && n.aim ? limitFor(c, n.aim, n.was) : n.was;
  if (aim) { n.aim = aim; n.rate = as(now); n.limit = null; } else { delete n.aim; delete n.rate; n.limit = as(now); } if (n.up) n.was = as(was);
}
/* Run no more than the next whole machine, or put back what was there before. R is the factory as it now runs. */
export function roundUp(d, R, ids, on = true) {
  for (const n of d.nodes) { if (!ids.has(n.id) || isSplitter(n)) continue; const v = R.nodes.get(n.id);
    if (!on) { if (n.up) { n[n.aim ? 'rate' : 'limit'] = n.was; delete n.up; delete n.was; } } else if (!n.up && v.cfg && v.cfg.mid && v.machines > 0) { n.up = true; if (n.aim) { n.was = n.rate; n.rate = neat(v.machines / limitFor(v.cfg, n.aim, 1)); } else { n.was = n.limit; n.limit = Math.ceil(v.machines - 1e-6); } } }
}

/* ---- copy and paste ---- */
export function grab(d, ids) { const all = deep(d, ids), has = v => all.has(v.id); return structuredClone({ top: [...ids], nodes: d.nodes.filter(has), outposts: d.outposts.filter(has), notes: d.notes.filter(has), links: d.links.filter(l => all.has(l.from) && all.has(l.to)) }); }
/* Returns the ids of the copies that landed at this level. */
export function drop(d, set, dx, dy, at) {
  const ids = new Map(), top = new Set(set.top);
  for (const [name, prefix] of [['outposts', 'g'], ['nodes', 'n'], ['notes', 't']]) for (const v of set[name]) { const id = freshId(d[name], prefix); ids.set(v.id, id); d[name].push({ ...structuredClone(v), id }); }
  for (const v of things(set)) { const c = things(d).find(z => z.id === ids.get(v.id)); if (top.has(v.id)) { c.in = at; c.x = snap(v.x + dx); c.y = snap(v.y + dy); } else c.in = ids.get(v.in); }
  const home = (things(set).find(v => top.has(v.id)) || {}).in;
  for (const l of set.links) { const bends = {}; for (const k in l.bends) if (k === home) bends[at] = l.bends[k].map(([x, y]) => [x + snap(dx), y + snap(dy)]); else if (ids.has(k)) bends[ids.get(k)] = l.bends[k].map(p => p.slice()); d.links.push({ ...l, from: ids.get(l.from), to: ids.get(l.to), bends }); }
  return set.top.map(i => ids.get(i)).filter(Boolean);
}
