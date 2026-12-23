/* What a build is: real buildings on the ground, as a blueprint holds them. No page code.
   A build is { blueprint }, kept exactly as it came from the string, so that nothing in it is lost, understood or not. see() makes a separate, checked reading of it to
   draw and check. Nothing else should read the blueprint itself: it is untrusted.
   `said` is there once the user has said what comes in somewhere: by spot, such as "4.5,0.5", a list of item names for each lane, or null for a lane not spoken of.
   `rates` is the same for how much comes in: by spot, items a second for each lane, or null for as much as fits. `set` is what the rates are worked out with, as in SET, holding only what differs. */
import { object } from './doc.js';
import { CURRENT, isOld, modernOne, shallow, versionOf } from './blueprint.js';
import { rail, size } from './tiles.js';

export const MOST = 100000;
const list = v => Array.isArray(v) ? v : [], FAR = 1e6, LONG = 200;
const SPOTS = 5000, ITEMS = 50, SPOT = /^-?[\d.]{1,12},-?[\d.]{1,12}$/;
function told(raw) {
  const out = {}; for (const [k, v] of Object.entries(object(raw)).slice(0, SPOTS)) { if (!SPOT.test(k)) continue; const l = list(v).slice(0, 2).map(x => Array.isArray(x) ? [...new Set(x.filter(i => typeof i === 'string' && i && i.length <= LONG && !/^[?~]/.test(i)))].slice(0, ITEMS) : null); if (l.some(Boolean)) out[k] = l; }
  return out;
}
/* `hand` is the level of inserter capacity research, 0 to 7, `pile` how many things stack on one place of a belt, 1 to 4, and `mining` the mining productivity in percent. */
export const SET = { planet: 'nauvis', hand: 0, pile: 1, mining: 0 };
const whole = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi, FITS = { planet: v => typeof v === 'string' && /^[a-z-]{1,40}$/.test(v), hand: v => whole(v, 0, 7), pile: v => whole(v, 1, 4), mining: v => typeof v === 'number' && v >= 0 && v <= 1e5 };
const tuned = raw => { const s = object(raw), out = {}; for (const k in SET) if (Object.hasOwn(s, k) && FITS[k](s[k]) && s[k] !== SET[k]) out[k] = s[k]; return out; };
const fast = v => typeof v === 'number' && v >= 0 && v <= 1e4 ? v : null;
function rated(raw) { const out = {}; for (const [k, v] of Object.entries(object(raw)).slice(0, SPOTS)) { if (!SPOT.test(k)) continue; const l = list(v).slice(0, 2).map(fast); if (l.some(x => x !== null)) out[k] = l; } return out; }
const some = (k, o) => Object.keys(o).length ? { [k]: o } : {};
/* A build with nothing in it. */
export const blank = () => ({ blueprint: { item: 'blueprint', version: CURRENT, entities: [] } });
export const clean = raw => { const b = object(object(raw).blueprint), r = object(raw); return { blueprint: shallow(b) ? b : {}, ...some('said', told(r.said)), ...some('rates', rated(r.rates)), ...some('set', tuned(r.set)) }; };
/* Change what comes in at a spot, on a build being edited. Null for a lane takes back what was said. */
export function tell(d, key, lanes) { const said = { ...d.said }; if (lanes && lanes.some(Boolean)) said[key] = lanes; else delete said[key]; if (Object.keys(said).length) d.said = said; else delete d.said; }
/* The same for how much comes in there a second, and for one of the settings. */
export function tellRate(d, key, lane, v) { const l = [...(d.rates?.[key] || [null, null])]; l[lane] = fast(v); const rates = rated({ ...d.rates, [key]: l }); if (Object.keys(rates).length) d.rates = rates; else delete d.rates; }
export function tune(d, k, v) { const set = tuned({ ...d.set, [k]: v }); if (Object.keys(set).length) d.set = set; else delete d.set; }

/* A name on its own, or { name, quality } as 2.x writes it. Null when it is neither. */
const named = v => { const n = typeof v === 'string' ? v : object(v).name, q = object(v).quality; return typeof n === 'string' && n && n.length <= LONG ? { name: n, q: typeof q === 'string' && q.length <= LONG ? q : 'normal' } : null; };
/* What a building asks to have put into it, such as modules, as [{ name, q, n }]. 1.1 writes { name: count }, 2.x a list that says which slot each one is for. */
function wants(items) {
  const sum = new Map(), add = (v, n) => { const w = named(v); if (!w || !(n > 0) || !Number.isFinite(n)) return; const k = w.name + '@' + w.q; sum.has(k) ? sum.get(k).n += n : sum.set(k, { ...w, n }); };
  if (Array.isArray(items)) for (const v of items) { const at = object(object(v).items); add(object(v).id, list(at.in_inventory).reduce((s, x) => s + (Number.isInteger(object(x).count) ? x.count : 1), 0) + (Number.isInteger(at.grid_count) ? at.grid_count : 0)); }
  else for (const [k, n] of Object.entries(object(items))) add(k, n);
  return [...sum.values()];
}
/* The box a building fills, measured from its middle: whole tiles for what follows the grid, its real shape for rails, and a guess of one tile for what we do not know. */
const RAIL = /rail(-[ab])?$/;
const onGrid = b => !!b && b.d > 0 && !RAIL.test(b.t);
function box(b, d, name) { if (!b) return [-0.5, -0.5, 0.5, 0.5]; const way = RAIL.test(b.t) && rail(name, d); if (way) { const [[p, q], , [r, s]] = way; return [Math.min(p, r, -0.7), Math.min(q, s, -0.7), Math.max(p, r, 0.7), Math.max(q, s, 0.7)]; } if (onGrid(b)) { const [w, h] = size(b, d); return [-w / 2, -h / 2, w / 2, h / 2]; } const [x1, y1, x2, y2] = b.b, a = d * Math.PI / 8, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)), w = Math.max(x2 - x1, 0.6) / 2, h = Math.max(y2 - y1, 0.6) / 2, X = w * c + h * s, Y = w * s + h * c; return [-X, -Y, X, Y]; }

/* One building as the rest of the app sees it, from its entry in 2.x terms. Null when it is not a building at all. */
export function stand(L, e, i = -1) {
  const who = named(e && typeof e === 'object' && e.name), p = object(object(e).position); if (!who || ![p.x, p.y].every(v => Number.isFinite(v) && Math.abs(v) <= FAR)) return null;
  const b = Object.hasOwn(L.buildings, who.name) ? L.buildings[who.name] : null, d = Number.isInteger(e.direction) && e.direction >= 0 && e.direction < 16 ? e.direction : 0, z = box(b, d, who.name), r = named(e.recipe);
  return { i, name: who.name, b, x: p.x, y: p.y, d, box: [p.x + z[0], p.y + z[1], p.x + z[2], p.y + z[3]], out: e.type === 'output', recipe: r ? r.name : '', q: typeof e.quality === 'string' ? e.quality.slice(0, LONG) : 'normal', items: wants(e.items), e };
}
/* Entries are never changed in place, so what was read from one holds for as long as it is in a build, and an edit reads only what it changed. */
const read = new WeakMap(), ones = new WeakMap();
function oneOf(L, raw, i, old) {
  if (!raw || typeof raw !== 'object') return null; let had = ones.get(raw); if (!had || had.L !== L || had.old !== old) ones.set(raw, had = { L, old, v: stand(L, old ? modernOne(raw) : raw, i) });
  if (had.v && had.v.i !== i) had.v = { ...had.v, i }; return had.v;
}
/* The buildings in a build, checked, in 2.x terms. L is the building data, for both games.
   Gives { list, unknown, odd, updated, version }. Each in `list` is { i, name, b, x, y, d, box, out, recipe, q, items, e }: its place in the blueprint, the data for it or null, its middle, its direction,
   the box it fills on the ground, whether an underground is the way out, its recipe, its quality, what it asks for, and all of it as inert data. `unknown` counts the names we have no data for, `odd` entries that are not buildings at all. */
export function see(L, doc) {
  const bp = doc.blueprint; if (read.has(doc)) return read.get(doc); const updated = isOld(bp), out = { list: [], unknown: new Map(), odd: 0, updated, version: versionOf(bp) };
  list(bp.entities).slice(0, MOST).forEach((raw, i) => { const v = oneOf(L, raw, i, updated); if (!v) { out.odd++; return; } if (!v.b) out.unknown.set(v.name, (out.unknown.get(v.name) || 0) + 1); out.list.push(v); });
  read.set(doc, out); return out;
}
/* Which buildings stand on each tile, by "x,y" of its top left corner. */
const grounds = new WeakMap();
export function groundOf(seen) { let on = grounds.get(seen); if (!on) { grounds.set(seen, on = new Map()); for (const v of seen.list) for (const k of tilesOf(v)) { const l = on.get(k); l ? l.push(v) : on.set(k, [v]); } } return on; }
const under = new WeakMap(); export function tilesOf(v) { let l = under.get(v); if (!l) { l = []; for (let x = Math.floor(v.box[0]); x < v.box[2]; x++) for (let y = Math.floor(v.box[1]); y < v.box[3]; y++) l.push(x + ',' + y); under.set(v, l); } return l; }
/* The game a build is from: the base game unless something in it needs Space Age. L here is the base game's own building data. */
export function gameOf(DATA, L, seen) {
  const [had, more] = ['base', 'sa'].map(m => new Set(DATA[m].recipes.map(r => r.id))), only = (k, a, b) => Object.hasOwn(a, k) && !Object.hasOwn(b, k);
  return seen.list.some(v => v.q !== 'normal' || (v.b && !Object.hasOwn(L.buildings, v.name)) || (more.has(v.recipe) && !had.has(v.recipe)) || v.items.some(m => m.q !== 'normal' || only(m.name, DATA.sa.modules, DATA.base.modules))) ? 'sa' : 'base';
}
/* Every building name with how many there are, most first. */
export const tally = seen => { const m = new Map(); for (const v of seen.list) m.set(v.name, (m.get(v.name) || 0) + 1); return [...m].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)); };
export const bounds = list => list.reduce((a, { box: b }) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])], [1 / 0, 1 / 0, -1 / 0, -1 / 0]);
