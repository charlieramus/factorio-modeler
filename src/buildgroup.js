/* Rules for many buildings at once: lines laid by dragging, poles that join up, turning and mirroring a group, copying, and going a tier up or down. No page code.
   It works with the items and plans of buildedit.js, which says what they are. */
import { CURRENT, formerly, isOld, modernOne } from './blueprint.js';
import { blank, bounds, see } from './builddoc.js';
import { poleReach } from './check.js';
import { below, commit, itemFrom, locked, mirrored, planMove, planPut, snap, standing } from './buildedit.js';

const list = v => Array.isArray(v) ? v : [], WAY = [[0, -1], [1, 0], [0, 1], [-1, 0]];

/* ---- lines ----
   A line follows the cursor in straight legs. One step aside only bends its end, so a hand that shakes does not leave a kink; two steps make a corner that stays, until the cursor comes back.
   { pts, axis, at }: where each leg starts, whether the last one runs across (0) or down (1), and the tile the cursor is on. */
export const lineFrom = at => ({ pts: [at], axis: -1, at });
export function lineTo(l, at) {
  const pts = [...l.pts]; let a = l.axis, p = pts.at(-1); if (a < 0) { if (at[0] === p[0] && at[1] === p[1]) return { ...l, at }; a = Math.abs(at[0] - p[0]) >= Math.abs(at[1] - p[1]) ? 0 : 1; }
  while (pts.length > 1 && at[a] === p[a]) { pts.pop(); p = pts.at(-1); a = 1 - a; }
  if (at[0] === p[0] && at[1] === p[1]) return { pts, axis: pts.length > 1 ? a : -1, at }; if (at[a] === p[a]) a = 1 - a;
  else if (Math.abs(at[1 - a] - p[1 - a]) >= 2) { pts.push(a ? [p[0], at[1]] : [at[0], p[1]]); a = 1 - a; } return { pts, axis: a, at };
}
/* Every tile of a line once, as [x, y, direction], where a corner already faces the new way. */
export function tilesIn(l, d = 0) {
  const p = l.pts.at(-1), all = [...l.pts, ...(l.axis >= 0 && p[1 - l.axis] !== l.at[1 - l.axis] ? [l.axis ? [p[0], l.at[1]] : [l.at[0], p[1]]] : []), l.at], out = new Map(); let [x, y] = all[0]; const set = () => { const k = x + ',' + y; out.delete(k); out.set(k, [x, y, d]); };
  for (const [a, b] of all.slice(1)) { const dx = Math.sign(a - x), dy = Math.sign(b - y); if (!dx && !dy) continue; d = WAY.findIndex(w => w[0] === dx && w[1] === dy) * 4; while (x !== a || y !== b) { set(); x += dx; y += dy; } } set(); return [...out.values()];
}
export const layLine = (L, it, l) => tilesIn(l, it.d).map(([x, y, d]) => snap(L, { ...it, d: L.buildings[it.name].d < 4 ? it.d : d }, x + 0.5, y + 0.5));
/* Pairs that go under the ground, straight along the longer side of the drag. Each reaches as far as it can to a free tile, and the last one ends at the cursor. */
export function layPairs(L, doc, it, from, to) {
  const dx = to[0] - from[0], dy = to[1] - from[1], across = Math.abs(dx) >= Math.abs(dy), n = Math.abs(across ? dx : dy), k4 = across ? dx < 0 ? 3 : 1 : dy < 0 ? 0 : 2, w = WAY[k4], d = n ? k4 * 4 : it.d, belt = L.buildings[it.name].t === 'underground-belt', far = below(standing(L, it)).far;
  const make = (k, out) => snap(L, { ...it, d: belt || out ? d : (d + 8) % 16, out: belt && out }, from[0] + w[0] * k + 0.5, from[1] + w[1] * k + 0.5), free = v => !planPut(L, doc, [v]).blocked.length, out = [];
  for (let k = 0; k < n;) { let e = 0; for (let j = Math.min(far, n - k); j > 0; j--) if (free(make(k + j, true))) { e ||= j; if (k + j === n || free(make(k + j + 1, false))) { e = j; break; } } out.push(make(k, false)); if (!e) break; out.push(make(k + e, true)); k += e + 1; } return out;
}
/* Poles along the way the cursor went, each at the last free spot the wire still reaches. */
export function layPoles(L, DATA, doc, it, path) {
  const far = poleReach(DATA, standing(L, it)).wire, free = v => !planPut(L, doc, [v]).blocked.length; let last = snap(L, it, ...path[0]), next = null; const out = [last], size = L.buildings[it.name].w;
  for (const p of path) { const v = snap(L, it, ...p), near = () => Math.hypot(v.x - last.x, v.y - last.y) <= far; if (!near()) { if (next) { out.push(last = next); next = null; } else if (free(v)) { out.push(last = v); continue; } } if (near() && Math.max(Math.abs(v.x - last.x), Math.abs(v.y - last.y)) >= size && free(v)) next = v; } return out;
}

/* ---- wires ----
   Everywhere here a wire is written as in 2.x, [number, end, number, end], where the ends are 1 and 2 for red and green, 3 and 4 for those on a machine's other side, 5 for copper and 6 for the right side of a power switch.
   1.1 writes them on both buildings instead. */
const POLE = 'electric-pole', COPPER = new Set([5, 6]), wireKey = w => w[0] < w[2] || w[0] === w[2] && w[1] <= w[3] ? w.join() : [w[2], w[3], w[0], w[1]].join();
export function wiresOf(bp) {
  const out = new Map(), add = (...w) => { const k = wireKey(w); if (w.every(Number.isInteger) && !out.has(k)) out.set(k, w); }; if (!isOld(bp)) { for (const w of list(bp.wires)) if (Array.isArray(w)) add(...w.slice(0, 4)); return [...out.values()]; }
  for (const e of list(bp.entities)) { if (!e || typeof e !== 'object') continue; const no = e.entity_number, c = e.connections; for (const n of list(e.neighbours)) add(no, 5, n, 5); if (!c || typeof c !== 'object') continue;
    for (const side of [1, 2]) ['red', 'green'].forEach((k, j) => { for (const w of list(c[side]?.[k])) if (w) add(no, side * 2 - 1 + j, w.entity_id, (w.circuit_id === 2 ? 3 : 1) + j); }); for (const [k, end] of [['Cu0', 5], ['Cu1', 6]]) for (const w of list(c[k])) if (w) add(no, end, w.entity_id, 5); }
  return [...out.values()];
}
const NAMES = [, ['1', 'red'], ['1', 'green'], ['2', 'red'], ['2', 'green']];
/* Put wires in and take others out, on a build being changed. */
export function rewire(d, more, less = []) {
  if (!more.length && !less.length) return; const bp = d.blueprint, had = new Set(wiresOf(bp).map(wireKey)), add = more.filter(w => { const k = wireKey(w); return !had.has(k) && had.add(k); }), cut = new Set(less.map(wireKey)); if (!add.length && !cut.size) return;
  if (!isOld(bp)) { d.blueprint = { ...bp, wires: [...list(bp.wires).filter(w => !Array.isArray(w) || !cut.has(wireKey(w.slice(0, 4)))), ...add] }; return; }
  const on = new Map(), off = new Map(), note = (m, [a, ca, b, cb]) => { for (const [x, cx, y, cy] of [[a, ca, b, cb], [b, cb, a, ca]]) m.has(x) ? m.get(x).push([cx, y, cy]) : m.set(x, [[cx, y, cy]]); }; add.forEach(w => note(on, w)); less.forEach(w => note(off, w));
  d.blueprint = { ...bp, entities: bp.entities.map(e => { const l = on.get(e?.entity_number), x = off.get(e?.entity_number); if (!l && !x) return e; const o = { ...e }; if (x) o.neighbours = list(o.neighbours).filter(n => !x.some(([c, y]) => c === 5 && y === n));
    for (const [c, y, cy] of l || []) if (e.name === 'power-switch' && COPPER.has(c)) o.connections = { ...o.connections, ['Cu' + (c - 5)]: [...list(o.connections?.['Cu' + (c - 5)]), { entity_id: y, wire_id: 0 }] }; else if (c === 5) o.neighbours = [...list(o.neighbours), y]; else if (NAMES[c]) { const [s, k] = NAMES[c]; o.connections = { ...o.connections, [s]: { ...o.connections?.[s], [k]: [...list(o.connections?.[s]?.[k]), { entity_id: y, ...(cy > 2 ? { circuit_id: 2 } : {}) }] } }; } return o; }) };
}
/* A build still being changed is read under another name, because a reading is kept for as long as its build is. */
const now = (L, d) => see(L, { blueprint: d.blueprint });
/* Join poles to those near them as the game does when one is placed: the nearest first, five at most, and none that is already joined to one of them.
   `nos` are the numbers of poles just placed or moved, in order. `mates` were put down together with wires of their own, so they are not joined to each other.
   A blueprint without any copper wires is left so when it has poles that reach each other, because then the game joins them by itself. */
export function joinPoles(L, DATA, d, nos, mates = new Set()) {
  const poles = now(L, d).list.filter(v => v.b?.t === POLE && v.e.entity_number !== undefined), fresh = new Set(nos), of = new Map(poles.map(v => [v.e.entity_number, v])), mine = nos.filter(no => of.has(no)); if (!mine.length) return;
  const reach = new Map(poles.map(v => [v, poleReach(DATA, v).wire])), within = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) <= Math.min(reach.get(a), reach.get(b)) + 0.01, copper = wiresOf(d.blueprint).filter(w => COPPER.has(w[1]) && COPPER.has(w[3]));
  if (!copper.length) { const rest = poles.filter(v => !fresh.has(v.e.entity_number)); if (rest.some((a, k) => rest.some((b, j) => j > k && within(a, b)))) return; }
  const to = new Map(poles.map(v => [v.e.entity_number, new Set()])), tie = (a, b) => { to.get(a)?.add(b); to.get(b)?.add(a); }, cut = [], add = [], torn = new Set();
  for (const w of copper) { const a = of.get(w[0]), b = of.get(w[2]); if (a && b && (fresh.has(w[0]) || fresh.has(w[2])) && !within(a, b)) { cut.push(w); torn.add(w[0]).add(w[2]); } else tie(w[0], w[2]); }
  const wait = new Set(mine); for (const no of mine) { wait.delete(no); const v = of.get(no), own = to.get(no); if (own.size && !torn.has(no) && !mates.has(no)) continue;
    for (const o of poles.filter(o => o !== v && within(o, v)).sort((a, b) => Math.hypot(a.x - v.x, a.y - v.y) - Math.hypot(b.x - v.x, b.y - v.y))) { const n = o.e.entity_number, near = to.get(n); if (own.size >= 5) break; if (wait.has(n) || own.has(n) || near.size >= 5 || mates.has(no) && mates.has(n) || [...near].some(m => own.has(m))) continue; tie(no, n); add.push([no, 5, n, 5]); } }
  rewire(d, add, cut);
}
/* Carry out a plan as one edit, with the wires that belong to it. */
export function apply(L, DATA, d, p) {
  const raw = list(d.blueprint.entities), moved = [...p.set.keys()].map(i => raw[i].entity_number), nos = commit(L, d, p); if (!p.wires) return joinPoles(L, DATA, d, [...nos, ...moved]);
  const to = new Map(p.add.map((it, k) => [it.no, nos[k]])); for (const [i, it] of p.set) to.set(it.no, raw[i].entity_number); for (const [no, i] of p.met) to.set(no, raw[i].entity_number);
  rewire(d, p.wires.map(([a, ca, b, cb]) => [to.get(a), ca, to.get(b), cb]).filter(w => w.every(Number.isInteger))); joinPoles(L, DATA, d, nos, p.wires.some(w => w[1] === 5 && w[3] === 5) ? new Set(nos) : new Set());
}

/* ---- a group ---- */
export const moveBy = (l, dx, dy) => l.map(it => ({ ...it, x: it.x + dx, y: it.y + dy }));
export const boxOf = (L, l) => bounds(l.map(it => standing(L, it)));
/* The point a group turns around: its middle, moved half a tile when it would leave the grid. Turning around the same point four times brings everything back. */
export function pivotOf(L, l) { const [a, b, z, o] = boxOf(L, l), x = (a + z) / 2, y = (b + o) / 2; return [x, (x - y) % 1 ? y + 0.5 : y]; }
/* Turn a group a quarter, places and directions together. Gives { items } or { why }. */
export function spin(L, l, by, [px, py]) {
  const stiff = l.find(it => { const b = L.buildings[it.name]; return b && b.d < 4 && b.w !== b.h; }); if (stiff) return { why: `${L.buildings[stiff.name].n} cannot be turned.` };
  return { items: l.map(it => { const b = L.buildings[it.name], x = it.x - px, y = it.y - py; return { ...it, x: px - by * y, y: py + by * x, d: b && b.d < 4 ? it.d : (it.d + by * 4 + 16) % 16 }; }) };
}
/* Mirror a group in its own middle, left to right or top to bottom. */
export function flip(L, l, down) {
  const [a, b, z, o] = boxOf(L, l), stiff = down && l.find(it => L.buildings[it.name]?.t === 'thruster'); if (stiff) return { why: `${L.buildings[stiff.name].n} cannot be turned upside down.` };
  return { items: l.map(it => { const m = mirrored(L, it, down); return down ? { ...m, y: b + o - it.y } : { ...m, x: a + z - it.x }; }) };
}
/* The items of some buildings, and a plan that puts others in their place. */
export function itemsAt(L, doc, places) { const ids = new Set(places), raw = list(doc.blueprint.entities), out = new Map(); for (const v of see(L, doc).list) if (ids.has(v.i) && !locked(v)) out.set(v.i, itemFrom(v, raw[v.i])); return out; }
export const planItems = (L, doc, at) => planMove(L, doc, at.keys(), (it, v) => at.get(v.i));

/* ---- a tier up or down ---- */
export function tierOf(L, name, by, can = () => true) { const up = L.buildings[name]?.up, to = by > 0 ? up : Object.keys(L.buildings).find(k => L.buildings[k].up === name && can(k)); return to && can(to) ? to : null; }
/* Swap buildings for the next tier. An underground takes its other end with it, or the two would no longer fit. `pair` gives the place of that end. */
export function planTier(L, doc, places, by, can, pair) {
  const all = new Set(places), s = see(L, doc); for (const v of s.list) if (all.has(v.i)) { const o = pair(v); if (o !== undefined) all.add(o); } return planMove(L, doc, all, it => { const name = tierOf(L, it.name, by, can); return name && { ...it, name }; });
}

/* ---- copying ----
   A clip is { old, version, items, wires, left }: whether it is written the 1.1 way, its buildings, the wires between them, and how many were left behind because rails and trains cannot be placed here. */
export function clipOf(L, doc, places) {
  const bp = doc.blueprint, raw = list(bp.entities), at = itemsAt(L, doc, places), nos = new Set([...at.values()].map(it => it.no)), old = isOld(bp);
  return { old, version: bp.version ?? CURRENT, left: new Set(places).size - at.size, wires: wiresOf(bp).filter(w => nos.has(w[0]) && nos.has(w[2])), items: [...at].map(([i, it]) => { if (!old) return it; const { neighbours, connections, ...more } = it.more; return { ...it, more, sieve: /filter-/.test(raw[i].name) }; }) };
}
/* Where each kind of building keeps its modules, in the numbers 2.x uses. */
const STOCK = { 'assembling-machine': 4, furnace: 4, 'rocket-silo': 4, lab: 3, 'mining-drill': 2, beacon: 1 };
export const isModule = k => /-module(-\d)?$/.test(k);
/* Modules as each version writes them. l: [{ name, q }], one for each slot, null for an empty one. */
export function moduleItems(b, l, old) {
  if (old) { const o = {}; for (const m of l) if (m) { const k = formerly(m.name); o[k] = (o[k] || 0) + 1; } return Object.keys(o).length ? o : undefined; }
  const by = new Map(); l.forEach((m, stack) => { if (!m) return; const k = m.name + '@' + m.q; if (!by.has(k)) by.set(k, { id: { name: m.name, ...(m.q === 'normal' ? {} : { quality: m.q }) }, items: { in_inventory: [] } }); by.get(k).items.in_inventory.push({ inventory: STOCK[b.t] ?? 4, stack }); }); return by.size ? [...by.values()] : undefined;
}
/* A clip in the other way of writing. What cannot be carried over safely stays behind, and `lost` says so. */
const plain = v => typeof v === 'string' ? v : v && typeof v === 'object' && typeof v.name === 'string' ? v.name : null;
export function converted(L, clip, old) {
  if (clip.old === old) return { clip, lost: false }; let lost = false;
  const KEEP = new Set(['recipe', 'filters', 'filter_mode', 'use_filters', 'filter', 'input_priority', 'output_priority', 'bar', 'override_stack_size', 'items', 'color', 'orientation', 'auto_launch', 'switch_state', ...(old ? [] : ['tags'])]);
  const items = clip.items.map(it => { const b = L.buildings[it.name], from = old ? it.more : modernOne(it.more), more = {}; for (const k in from) if (KEEP.has(k)) more[k] = from[k]; else if (k !== 'recipe_quality' || from[k] !== 'normal') lost = true;
    if (from.items) { delete more.items; const l = list(seeItems(L, it, from)), mods = l.filter(m => isModule(m.name)).flatMap(m => Array.from({ length: Math.min(m.n, 50) }, () => ({ name: m.name, q: m.q }))); if (mods.length !== l.reduce((s, m) => s + m.n, 0) || old && mods.some(m => m.q !== 'normal')) lost = true; const w = b && moduleItems(b, mods, old); if (w) more.items = w; }
    if (old && more.recipe) more.recipe = formerly(more.recipe, true); if (from.filter) { const f = plain(from.filter); delete more.filter; if (f) more.filter = old ? formerly(f) : { name: f, quality: 'normal', comparator: '=' }; }
    if (Array.isArray(from.filters)) more.filters = from.filters.map((f, k) => ({ index: Number.isInteger(f?.index) ? f.index : k + 1, name: plain(f) })).filter(f => f.name).map(f => old ? { ...f, name: formerly(f.name) } : { ...f, quality: 'normal', comparator: '=' }); if (old) { delete more.use_filters; if (more.filters && b?.t === 'inserter' && !/^(fast|bulk)-/.test(it.name)) { delete more.filters; lost = true; } } else if (it.sieve) more.use_filters = true;
    if (old && it.mirror) lost = true; return { ...it, more, mirror: !old && it.mirror }; });
  const wires = clip.wires.filter(w => w[1] === 5 && w[3] === 5); if (wires.length !== clip.wires.length) lost = true; return { clip: { ...clip, old, version: old ? clip.version : CURRENT, items, wires }, lost };
}
const seeItems = (L, it, more) => see(L, { blueprint: { entities: [{ name: it.name, position: { x: 0, y: 0 }, items: more.items }] } }).list[0]?.items;
/* Paste a clip that is already where it should go. */
export function planPaste(L, doc, items, wires) { const p = planPut(L, doc, items); return { ...p, wires }; }
/* A clip as a blueprint of its own, for the game. Up to four icons say what is in it, the most common building first. */
export function blueprintOf(L, DATA, clip, label = '') {
  const d = blank(); d.blueprint = { ...(label ? { label } : {}), ...d.blueprint, version: clip.version }; apply(L, DATA, d, planPaste(L, d, clip.items, clip.wires)); return { ...d.blueprint, icons: iconsFor(L, now(L, d)) };
}
/* The whole build for the game: just as it is, with the given name, and icons if it has none. */
export function exportOf(L, doc, label) { const b = doc.blueprint, had = Array.isArray(b.icons) && b.icons.length; return { ...b, item: 'blueprint', ...(label ? { label } : {}), ...(had ? {} : { icons: iconsFor(L, see(L, doc)) }) }; }
export function iconsFor(L, s) {
  const n = new Map(), old = s.updated; for (const v of s.list) if (v.b) { const k = v.b.i || v.name; n.set(k, (n.get(k) || 0) + (/belt|pipe|pole|inserter|wall|rail/.test(v.b.t) ? 0.01 : 1)); }
  return [...n].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 4).map(([name], k) => ({ signal: { ...(old ? { type: 'item' } : {}), name: old ? formerly(name) : name }, index: k + 1 }));
}
