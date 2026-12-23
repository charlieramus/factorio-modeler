/* What a building is set to: recipe, modules, quality, filters and priorities, read from its entry and written back in the way its blueprint has them. No page code.
   Each set…() takes an item, as buildedit.js has them, and gives a new one or the same when nothing changes. `old` says the blueprint is from 1.1. What fits is decided by moduleFits() and refit(), the same as for a plan. */
import { formerly, modernOne } from './blueprint.js';
import { planMove } from './buildedit.js';
import { isModule, moduleItems } from './buildgroup.js';
import { refit } from './loadout.js';
import { beaconFits, moduleFits } from './solver.js';

const list = v => Array.isArray(v) ? v : [], FREE = { p: 1 }, nameOf = v => typeof v === 'string' ? v : v && typeof v === 'object' && typeof v.name === 'string' ? v.name : null, own = (o, k) => Object.hasOwn(o, k) ? o[k] : null;
/* The entry of an item in 2.x terms, to read from. */
const now = (it, old) => old ? modernOne(it.more) : it.more;
const without = (o, ...keys) => { const m = { ...o }; for (const k of keys) delete m[k]; return m; }, alter = (it, more) => JSON.stringify(more) === JSON.stringify(it.more) ? it : { ...it, more };
const byId = new WeakMap(), recipeIn = (D, id) => { if (!byId.has(D)) byId.set(D, new Map(D.recipes.map(r => [r.id, r]))); return byId.get(D).get(id) || null; };

/* ---- recipes ---- */
/* The recipes a machine can be told to make. Furnaces choose for themselves, and a silo has only one. */
export function recipesFor(D, L, name) { const M = own(D.machines, name); return M && L.buildings[name]?.t === 'assembling-machine' ? D.recipes.filter(r => M.c.some(k => r.c.includes(k)) && r.k !== 'spoil' && r.k !== 'burn') : []; }
export function setRecipe(D, L, it, id, old) {
  if (id && !recipesFor(D, L, it.name).some(r => r.id === id)) return it; if ((nameOf(now(it, old).recipe) || '') === (id || '')) return it;
  const more = without(it.more, 'recipe', 'recipe_quality'); if (id) more.recipe = old ? formerly(id, true) : id; const next = { ...it, more }; return setModules(D, L, next, modulesOf(L, next, old), old);
}

/* ---- modules ---- */
/* What is in each slot, as [{ name, q }], with null for an empty one. 1.1 only says how many there are, so they fill the slots in order. */
export function modulesOf(L, it, old) {
  const room = L.buildings[it.name]?.m || 0, out = Array(room).fill(null), items = now(it, old).items, put = (m, k) => { if (!(k >= 0 && k < room) || out[k]) k = out.indexOf(null); if (k >= 0) out[k] = m; };
  if (Array.isArray(items)) for (const v of items) { const name = nameOf(v?.id); if (!name || !isModule(name)) continue; for (const s of list(v.items?.in_inventory)) for (let n = Number.isInteger(s?.count) ? Math.min(s.count, room) : 1; n > 0; n--) put({ name, q: typeof v.id.quality === 'string' ? v.id.quality : 'normal' }, s?.stack); }
  else if (items && typeof items === 'object') for (const [name, n] of Object.entries(items)) if (isModule(name)) for (let k = Math.min(n, room); k > 0; k--) put({ name, q: 'normal' }, -1); return out;
}
/* Whether a module may go in a building with the recipe it has. Without a recipe, whatever could go in for some recipe. */
export function takes(D, L, it, id, old) {
  const b = L.buildings[it.name]; if (!b?.m) return false; if (b.t === 'beacon') return beaconFits(D, id); const r = recipeIn(D, nameOf(now(it, old).recipe)); return moduleFits(D, { m: b.m, ae: b.ae }, r || FREE, id);
}
/* Put modules in the slots. What does not fit is left out, and other things a building asks for stay. */
export function setModules(D, L, it, mods, old) {
  const b = L.buildings[it.name]; if (!b?.m) return it; const load = { q: null, beacons: [], mods: mods.map(m => m && { id: m.name, q: m.q }) }, r = recipeIn(D, nameOf(now(it, old).recipe)) || FREE;
  const l = b.t === 'beacon' ? Array.from({ length: b.m }, (_, k) => mods[k] && beaconFits(D, mods[k].name) ? mods[k] : null) : refit(D, { m: b.m, ae: b.ae, nb: 1 }, r, load).load.mods.map(m => m && { name: m.id, q: m.q }), had = it.more.items;
  const rest = Array.isArray(had) ? had.filter(v => !isModule(nameOf(v?.id) || '')) : had && typeof had === 'object' ? Object.fromEntries(Object.entries(had).filter(([k]) => !isModule(k))) : null, w = moduleItems(b, l, old); if (JSON.stringify(modulesOf(L, it, old)) === JSON.stringify(l)) return it;
  const items = old ? { ...rest, ...w } : [...list(rest), ...list(w)], more = { ...it.more, items }; if (!Object.keys(items).length) delete more.items; return { ...it, more };
}

/* ---- quality, filters and priorities ---- */
export const setQuality = (it, q) => alter(it, q === 'normal' ? without(it.more, 'quality') : { ...it.more, quality: q });
/* An inserter's filters, one for each slot, and whether they say what to leave alone. In 1.1 only the filter inserters had them. */
export const canFilter = (L, it, old) => { const b = L.buildings[it.name]; return b?.t === 'inserter' && (!old || /^(fast|bulk)-inserter$/.test(it.name)) ? b.fn || 5 : 0; };
export function filtersOf(L, it, old) { const e = now(it, old), n = L.buildings[it.name]?.fn || 5, out = Array(n).fill(null); if (e.use_filters === false) return { slots: out, not: false }; list(e.filters).forEach((f, k) => { const i = Number.isInteger(f?.index) ? f.index - 1 : k, name = nameOf(f); if (name && i >= 0 && i < n) out[i] = name; }); return { slots: out, not: e.filter_mode === 'blacklist' }; }
export function setFilters(L, it, slots, not, old) {
  if (!canFilter(L, it, old)) return it; const had = filtersOf(L, it, old), more = without(it.more, 'filters', 'filter_mode', 'use_filters'), was = new Map(list(it.more.filters).map((f, k) => [Number.isInteger(f?.index) ? f.index - 1 : k, f])); if (JSON.stringify(had) === JSON.stringify({ slots, not: not && slots.some(Boolean) })) return it;
  const l = slots.map((name, k) => !name ? null : name === had.slots[k] ? { ...was.get(k), index: k + 1 } : old ? { index: k + 1, name: formerly(name) } : { index: k + 1, name, quality: 'normal', comparator: '=' }).filter(Boolean); if (l.length) { more.filters = l; if (!old) more.use_filters = true; if (not) more.filter_mode = 'blacklist'; } return { ...it, more, sieve: old && l.length > 0 };
}
const SIDES = new Set(['left', 'right']);
export function splitterOf(it, old) { const e = now(it, old); return { in: SIDES.has(e.input_priority) ? e.input_priority : '', out: SIDES.has(e.output_priority) ? e.output_priority : '', filter: nameOf(e.filter) || '' }; }
/* A filter needs a side to send its item to, and the game takes the left when none is chosen. */
export function setSplitter(it, o, old) {
  const s = { ...splitterOf(it, old), ...o }, was = splitterOf(it, old); if (s.filter && !s.out) { if (o.out === '') s.filter = ''; else s.out = 'left'; } if (JSON.stringify(s) === JSON.stringify(was)) return it;
  const more = without(it.more, 'input_priority', 'output_priority'); if (s.in) more.input_priority = s.in; if (s.out) more.output_priority = s.out; if (s.filter !== was.filter) { delete more.filter; if (s.filter) more.filter = old ? formerly(s.filter) : { name: s.filter, quality: 'normal', comparator: '=' }; } return { ...it, more };
}

/* ---- copying settings ---- */
/* Which settings go from one building to another of the same kind besides those above. Quality and wires belong to the building itself. */
const REST = ['bar', 'control_behavior', 'override_stack_size', 'request_filters', 'request_from_buffers', 'color', 'auto_launch'];
/* Give a building the settings of another, both written the same way. Gives the same item back when there is nothing it can take. */
export function giveSettings(D, L, it, from, old) {
  const a = L.buildings[from.name], b = L.buildings[it.name]; if (!a || !b) return it; let out = it; const mods = modulesOf(L, from, old); if (a.t !== b.t) return b.m && mods.some(Boolean) ? setModules(D, L, it, mods, old) : it;
  if (a.t === 'assembling-machine') out = setRecipe(D, L, out, nameOf(now(from, old).recipe), old); if (b.m) out = setModules(D, L, out, mods, old); if (b.t === 'inserter') { const f = filtersOf(L, from, old); out = setFilters(L, out, f.slots, f.not, old); } if (b.t === 'splitter') out = setSplitter(out, splitterOf(from, old), old);
  const more = without(out.more, ...REST); for (const k of REST) if (from.more[k] !== undefined) more[k] = from.more[k]; return alter(out, more);
}
/* A plan that sets some buildings. f gives the item each becomes. */
export const planSet = (L, doc, places, f) => planMove(L, doc, places, f);
