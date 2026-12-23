/* The rules for changing a build: placing, removing, moving, turning and mirroring buildings. No page code.
   An item is a building that is not in a build yet, or where one is going: { name, x, y, d, out, mirror, more, no }. `d` is its direction in 16 steps, `out` whether an underground is the way out,
   `more` everything else in its entry, understood or not, `no` its number in the blueprint it came from, and `sieve` whether it is one of the filter inserters of 1.1, when that is known.
   Nothing here changes what it is given. plan…() works out an edit and what is in its way, and commit() writes it on a copy. So the same plan can be shown before it is made. */
import { formerly, isOld } from './blueprint.js';
import { groundOf, see, stand, tilesOf } from './builddoc.js';
import { clash } from './check.js';
import { size, turn } from './tiles.js';
import { endsOf } from './trace.js';

const list = v => Array.isArray(v) ? v : [], BELT = 'transport-belt', ENDS = new Set(['underground-belt', 'loader', 'linked-belt']);
/* Rails and trains are kept as they are: curves and signals follow rules the app does not know. */
export const locked = v => !!v.b && /rail|train|wagon|locomotive/.test(v.b.t);
/* What a player can pick to build. */
export const placeable = b => b.d > 0 && !b.x && !/rail|train|platform-hub|simple-entity|plant|robot|proxy|linked|infinity|energy-interface/.test(b.t);

/* ---- items ---- */
export function itemFrom(v, raw) { const { entity_number: no, name, position, direction, type, mirror, ...more } = raw; return { name: v.name, x: v.x, y: v.y, d: v.d, out: v.out, mirror: v.e.mirror === true, more: ENDS.has(v.b?.t) || type === undefined ? more : { ...more, type }, no }; }
export const standing = (L, it) => stand(L, { name: it.name, position: { x: it.x, y: it.y }, direction: it.d, type: it.out ? 'output' : 'input', mirror: it.mirror, ...(it.more?.quality ? { quality: it.more.quality } : {}) });
/* Where a building goes when it is held over a point: always on whole tiles. */
export function snap(L, it, x, y) { const [w, h] = size(L.buildings[it.name], it.d); return { ...it, x: Math.round(x - w / 2) + w / 2, y: Math.round(y - h / 2) + h / 2 }; }

/* ---- turning and mirroring ---- */
const wide = d => d % 8 === 4;
/* One building turned where it stands, or null when the game does not turn it. One that is longer than wide moves half a tile, and back on the next turn, to stay on whole tiles. */
export function turned(L, it, by = 1) {
  const b = L.buildings[it.name]; if (!b || b.d < 4) return null; const d = (it.d + by * 16 / b.d + 16) % 16, odd = (b.w + b.h) % 2 ? wide(d) - wide(it.d) : 0; return { ...it, d, x: it.x - odd / 2, y: it.y + odd / 2 };
}
/* What tells one side of a building from the other: its pipe ends and where it drops things. */
const marks = (b, d, mirror) => [...endsOf({ b, d, x: 0.5 * (b.w % 2), y: 0.5 * (b.h % 2), e: { mirror } }).map(e => [e.slot, e.x, e.y, e.d, e.f, e.u].join()), ...(b.drop && b.t !== 'inserter' ? [turn(mirror ? [-b.drop[0], b.drop[1]] : b.drop, d).map(v => (v + 0).toFixed(3)).join()] : [])].sort().join(' ');
/* How far a building has to be turned to look like its mirror image, or null when no turn does. */
const same = new Map(); function likeness(b) { if (!same.has(b)) { const want = marks(b, 0, true), r = b.d < 4 ? marks(b, 0, false) === want ? 0 : undefined : [0, 4, 12, 8].find(r => (r % 8 === 0 || b.w === b.h) && marks(b, r, false) === want); same.set(b, r ?? null); } return same.get(b); }
const SIDES = { left: 'right', right: 'left' }, swapped = o => { const m = { ...o }; for (const k of ['input_priority', 'output_priority']) if (SIDES[m[k]]) m[k] = SIDES[m[k]]; return m; };
/* One building mirrored where it stands: left to right, or top to bottom when `down`. */
export function mirrored(L, it, down = false) {
  const b = L.buildings[it.name], r = b ? likeness(b) : 0, base = (down ? 24 : 16) - it.d, more = it.more ? swapped(it.more) : it.more; if (b && b.d < 4) return r === null && !down ? { ...it, mirror: !it.mirror } : it; /* a thruster cannot be stood on its head */
  return { ...it, more, flip: !it.flip, ...(r === null ? { d: base % 16, mirror: !it.mirror } : { d: (base + (it.mirror ? 16 - r : r)) % 16 }) };
}

/* ---- plans ----
   { set, drop, add, same, blocked, why }: `set` is a Map from a building's place in the blueprint to the item it becomes, `drop` the places of those that go, `add` new items,
   `same` how many were there already, `met` which of those stands for which item by its number, `why` a reason the whole plan is refused, and `blocked` the ones that cannot go where they are, as { v, by } with what is in the way. */
const ELDER = 'A blueprint from Factorio 1.1 cannot hold a mirrored building.';
const none = () => ({ set: new Map(), drop: new Set(), add: [], same: 0, met: new Map(), blocked: [], why: '' });
/* Whether one building goes straight over another, keeping its settings, as the game's fast replace does. */
export const replaces = (v, o) => !!v.b && !!o.b && v.x === o.x && v.y === o.y && v.box[2] - v.box[0] === o.box[2] - o.box[0] && v.box[3] - v.box[1] === o.box[3] - o.box[1] && (v.name === o.name || !!v.b.over && v.b.over === o.b.over);
/* Everything a building would stand on that the game does not allow, apart from those in `but`. */
function inWay(L, on, v, but) { const l = new Set(); for (const k of tilesOf(v)) for (const o of on.get(k) || []) if (!but?.has(o.i) && !l.has(o) && clash(L, v, o)) l.add(o); return [...l]; }

/* A machine with fewer slots keeps the modules it has room for, as when the game hands the rest back. */
function roomFor(b, more) {
  const { items, ...rest } = more, room = b?.m || 0, mod = k => typeof k === 'string' && /-module(-\d)?$/.test(k); if (!items || typeof items !== 'object') return more; let left = room;
  const l = Array.isArray(items) ? items.map(v => !mod(v?.id?.name) || !Array.isArray(v.items?.in_inventory) ? v : { ...v, items: { ...v.items, in_inventory: v.items.in_inventory.filter(s => !(s?.stack >= room)) } }).filter(v => !mod(v?.id?.name) || v.items?.in_inventory?.length !== 0) : Object.entries(items).map(([k, n]) => { if (!mod(k)) return [k, n]; const c = Math.min(n, left); left -= c; return [k, c]; }).filter(([, n]) => n > 0);
  return !l.length ? rest : JSON.stringify(Array.isArray(items) ? l : Object.fromEntries(l)) === JSON.stringify(items) ? more : { ...rest, items: Array.isArray(items) ? l : Object.fromEntries(l) };
}
/* Put items on the ground. */
export function planPut(L, doc, items) {
  const s = see(L, doc), on = groundOf(s), p = none(), taken = new Set();
  if (isOld(doc.blueprint) && items.some(it => it.mirror)) return { ...p, why: ELDER };
  for (const it of items) {
    const v = standing(L, it), by = inWay(L, on, v, p.drop); if (!by.length) { p.add.push(it); continue; }
    const [o] = by; if (by.length === 1 && replaces(v, o) && !taken.has(o.i)) {
      taken.add(o.i); const ends = ENDS.has(o.b.t); if (v.name === o.name && v.d === o.d && (!ends || v.out === o.out) && !Object.keys(it.more || {}).length) { p.same++; p.met.set(it.no, o.i); continue; }
      const had = itemFrom(o, list(doc.blueprint.entities)[o.i]); p.set.set(o.i, { ...it, mirror: v.name === o.name ? it.mirror : false, more: v.name === o.name ? { ...had.more, ...it.more } : roomFor(v.b, { ...had.more, ...it.more }) }); continue;
    }
    /* A splitter goes over the belts it stands on. */
    if (v.b?.t === 'splitter' && by.every(b => b.b.over === BELT && b.b.w === 1 && !taken.has(b.i))) { by.forEach(b => p.drop.add(b.i)); p.add.push(it); continue; }
    p.blocked.push({ v, by });
  }
  return p;
}
/* Take buildings away. Rails and trains stay. */
export function planRemove(L, doc, places) { const p = none(), byPlace = new Map(see(L, doc).list.map(v => [v.i, v])); for (const i of places) { const v = byPlace.get(i); if (v && !locked(v)) p.drop.add(i); } return p; }
/* Put buildings that are here somewhere else. f(item, v) gives the item it becomes, or null to leave it. */
export function planMove(L, doc, places, f) {
  const s = see(L, doc), p = none(), on = groundOf(s), ids = new Set(places), raw = list(doc.blueprint.entities);
  for (const v of s.list) { if (!ids.has(v.i) || locked(v)) continue; const it = itemFrom(v, raw[v.i]), to = f(it, v); if (!to) continue; if (to.x === it.x && to.y === it.y && to.d === it.d && to.out === it.out && to.mirror === it.mirror && to.more === it.more && to.name === it.name) { p.same++; continue; } p.set.set(v.i, to.name === it.name ? to : { ...to, more: roomFor(L.buildings[to.name], to.more) }); if (to.mirror && !it.mirror && isOld(doc.blueprint)) return { ...none(), why: ELDER }; }
  const moving = new Set(p.set.keys()); for (const to of p.set.values()) { const v = standing(L, to), by = inWay(L, on, v, moving); if (by.length) p.blocked.push({ v, by }); } return p;
}
/* Turn one building that stands somewhere. An underground turns round instead, together with its other end, as in the game. `pair` gives the place of that end, or undefined. */
export function planTurn(L, doc, i, by, pair) {
  const v = see(L, doc).list.find(o => o.i === i); if (!v || locked(v)) return null; if (v.b?.t === 'underground-belt') return planMove(L, doc, pair === undefined ? [i] : [i, pair], it => ({ ...it, d: (it.d + 8) % 16, out: !it.out }));
  if (!v.b || v.b.d < 4) return null; return planMove(L, doc, [i], it => turned(L, it, by));
}
/* ---- what is held at the cursor ---- */
const AHEAD = { 0: [0, -1], 4: [1, 0], 8: [0, 1], 12: [-1, 0] }, UNDER = new Set(['underground-belt', 'pipe-to-ground']);
/* Which way a building goes under the ground, and how far, or null. */
export const below = v => v.b?.t === 'underground-belt' ? { d: v.out ? (v.d + 8) % 16 : v.d, far: v.b.reach } : v.b?.t === 'pipe-to-ground' ? { d: (v.d + 8) % 16, far: v.b.pipes.flatMap(p => p.c).find(q => q.u).u } : null;
/* The other end of an underground, by place, if it has one. */
export function partner(L, s, v) {
  const u = below(v), way = u && AHEAD[u.d]; if (!way) return undefined; const on = groundOf(s);
  for (let n = 1; n <= u.far; n++) { const o = (on.get(Math.floor(v.x + way[0] * n) + ',' + Math.floor(v.y + way[1] * n)) || []).find(o => o.name === v.name && o.d % 8 === v.d % 8); if (!o) continue; const w = below(o); return w.d === (u.d + 8) % 16 && (v.b.t !== 'underground-belt' || o.d === v.d) ? o.i : undefined; } return undefined;
}
/* An underground held in line with an end that has no partner becomes its other end by itself, as in the game. */
export function asEnd(L, s, it) {
  const b = L.buildings[it.name]; if (!b || !UNDER.has(b.t)) return it; const other = b.t === 'underground-belt' ? { ...it, out: true } : { ...it, d: (it.d + 8) % 16 }; if (it.out) return it;
  const v = standing(L, other), k = partner(L, s, v), o = k !== undefined && s.list.find(q => q.i === k); if (!o || o.x === it.x && o.y === it.y) return it; const now = partner(L, s, o); return now === undefined ? other : it;
}
/* The same building many times along a drag, side by side. */
export function spread(L, l) { const on = new Set(), out = []; for (const it of l) { const k = tilesOf(standing(L, it)); if (k.some(q => on.has(q))) continue; k.forEach(q => on.add(q)); out.push(it); } return out; }

/* Whether there is nothing in a plan to do. */
export const idle = p => !p.set.size && !p.drop.size && !p.add.length;

/* ---- writing ---- */
/* An entry for an item, or the one it had with only what is different changed. In a 1.1 blueprint it is written the 1.1 way. */
function write(L, it, no, old, raw = null, v = null) {
  const e = raw ? { ...raw } : { ...(no === undefined ? {} : { entity_number: no }), name: '' }, b = L.buildings[it.name], d = old ? it.d >> 1 : it.d;
  const sieve = it.sieve ?? (/filter-/.test(raw?.name) || !raw && it.more?.filters?.length > 0);
  if (v?.name !== it.name || old && it.sieve !== undefined && it.sieve !== /filter-/.test(raw.name)) e.name = !old ? it.name : sieve && /^(fast|bulk)-inserter$/.test(it.name) ? it.name === 'fast-inserter' ? 'filter-inserter' : 'stack-filter-inserter' : formerly(it.name);
  if (v?.x !== it.x || v.y !== it.y) e.position = { x: it.x, y: it.y }; if (v?.d !== it.d) { if (d) e.direction = d; else delete e.direction; }
  if (b && ENDS.has(b.t)) { if (v?.out !== it.out || v.name !== it.name) e.type = it.out ? 'output' : 'input'; } else if (v && ENDS.has(v.b?.t)) delete e.type; if ((e.mirror === true) !== !!it.mirror) { if (it.mirror) e.mirror = true; else delete e.mirror; }
  const more = it.more || {}; for (const k in e) if (!OWN.has(k) && !Object.hasOwn(more, k)) delete e[k]; for (const k in more) if (e[k] !== more[k]) e[k] = more[k]; return e;
}
const OWN = new Set(['entity_number', 'name', 'position', 'direction', 'type', 'mirror']);
/* Wires to buildings that are gone, in both ways of writing them. */
function unwired(e, gone) {
  let out = e; const cut = l => l.filter(w => !gone.has(typeof w === 'object' && w ? w.entity_id : w)), put = (k, v) => { if (out === e) out = { ...e }; if (v === undefined) delete out[k]; else out[k] = v; };
  if (list(e.neighbours).some(n => gone.has(n))) put('neighbours', cut(e.neighbours)); if (!e.connections || typeof e.connections !== 'object') return out;
  const hits = v => Array.isArray(v) ? v.some(w => w && gone.has(w.entity_id)) : !!v && typeof v === 'object' && Object.values(v).some(hits), prune = v => { if (Array.isArray(v)) return cut(v); if (!v || typeof v !== 'object') return v; const o = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, prune(x)]).filter(([, x]) => !(Array.isArray(x) && !x.length) && !(x && typeof x === 'object' && !Object.keys(x).length))); return o; };
  if (hits(e.connections)) { const c = prune(e.connections); put('connections', Object.keys(c).length ? c : undefined); } return out;
}
/* Make a planned edit on a build being changed. Everything not in the plan stays the very same object. Gives the numbers of the new buildings. */
export function commit(L, d, p) {
  const bp = d.blueprint, old = isOld(bp), raw = list(bp.entities), s = see(L, { blueprint: bp }), gone = new Set(), moved = new Map(), out = []; let top = 0; for (const e of raw) if (Number.isInteger(e?.entity_number) && e.entity_number > top) top = e.entity_number;
  const byPlace = p.drop.size || p.set.size ? new Map(s.list.map(v => [v.i, v])) : null; for (const i of p.drop) if (raw[i]?.entity_number !== undefined) gone.add(raw[i].entity_number);
  raw.forEach((e, i) => { if (p.drop.has(i)) return; const to = p.set.get(i); let now = e; if (to) { now = write(L, to, e.entity_number, old, e, byPlace.get(i)); moved.set(i, to); } out.push(gone.size && now && typeof now === 'object' ? unwired(now, gone) : now); });
  const added = p.add.map(it => { const no = ++top; out.push(write(L, it, no, old)); return no; }), wires = list(bp.wires).filter(w => !Array.isArray(w) || !gone.has(w[0]) && !gone.has(w[2]));
  d.blueprint = { ...bp, entities: out, ...(Array.isArray(bp.wires) && wires.length !== bp.wires.length ? { wires } : {}) };
  /* What the user said comes in at a spot goes with the building there. */
  if (d.said) { const said = { ...d.said }, take = v => { const l = []; for (const k in said) { const [x, y] = k.split(',').map(Number); if (x >= v.box[0] && x <= v.box[2] && y >= v.box[1] && y <= v.box[3]) { l.push([x - v.x, y - v.y, said[k]]); delete said[k]; } } return l; }, back = [];
    for (const i of p.drop) { const v = byPlace.get(i); if (v) take(v); } for (const [i, to] of moved) { const v = byPlace.get(i), l = take(v); if (v.name === to.name || v.b?.t === L.buildings[to.name]?.t) for (const [x, y, o] of l) { const at = turn([x, y], (16 - v.d) % 16); if (to.flip) at[0] = -at[0]; const [a, b] = turn(at, to.d); back.push([(to.x + a) + ',' + (to.y + b), to.flip && o.length > 1 ? [o[1], o[0]] : o]); } }
    for (const [k, o] of back) said[k] = o; if (Object.keys(said).length) d.said = said; else delete d.said; }
  return added;
}
