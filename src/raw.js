/* Working things back to raw items: what a factory still needs, and what its machines cost to build. No page code.
   A raw item is mined, pumped, gathered or farmed on this planet. The planner's solve() does the work, set up as for auto-build. */
import { solve } from './solver.js';
import { planOptions } from './autobuild.js';

const NATURE = ['mine', 'gather', 'farm'];
/* The raw items of a planet. Heavy oil is raw on Fulgora, where it is pumped, and not on Nauvis. */
export function rawItems(D, planet) {
  const P = D.planets[planet], fits = sc => (sc || []).every(([p, lo, hi]) => (lo == null || P.props[p] >= lo) && (hi == null || P.props[p] <= hi));
  return new Set(D.recipes.filter(r => r.k === 'farm' ? fits(r.sc) : NATURE.includes(r.k) && P.src.includes(r.id)).flatMap(r => r.o.map(o => o[0])));
}
const takenIn = e => e.missing + e.brought + e.mined, largest = l => l.sort((a, b) => b.rate - a.rate || (a.id < b.id ? -1 : 1));
/* From stats(): the raw items this part of a factory takes in, and { item: rate } for whatever else it still has to be given. */
export const rawDrawn = (t, raws) => largest(t.items.filter(e => raws.has(e.id) && takenIn(e) > 0).map(e => ({ id: e.id, rate: takenIn(e), ids: [...new Set(['missing', 'brought', 'mined'].flatMap(k => [...(e.by[k] || [])]))] })));
export const stillNeeded = (t, raws) => Object.fromEntries(t.items.filter(e => !raws.has(e.id) && e.missing + e.brought > 0).map(e => [e.id, e.missing + e.brought]));

/* need: { item: rate or amount }. Returns { raw: { item: amount }, stuck: [{ id, n, why }] }, where stuck items could not be worked back. */
export function workBack(D, s, need, last = {}) {
  const raw = {}, stuck = new Map(), ids = Object.keys(need), o = planOptions(D, s, last), place = D.planets[s.planet].n, plus = (id, n, why) => { const e = stuck.get(id) || { id, n: 0, why }; e.n += n; stuck.set(id, e); };
  const run = list => { let P; try { P = solve(D, { ...o, targets: list.map(id => ({ id, rate: need[id] })) }); } catch (e) { return false; } if (P.error) return false;
    for (const r of P.rows) if (NATURE.includes(r.kind)) for (const [i, a] of r.outs) raw[i] = (raw[i] || 0) + a;
    for (const i in P.imports) plus(i, P.imports[i], P.rows.some(r => r.outs.some(v => v[0] === i)) ? 'Needed to keep a loop going' : `Cannot be made on ${place}`); return true; };
  /* One item without a way to make it would spoil the whole plan, so then each is worked back alone. */
  if (ids.length && !run(ids)) for (const id of ids) if (ids.length === 1 || !run([id])) plus(id, need[id], `No way to make this on ${place} with these Settings`);
  return { raw, stuck: [...stuck.values()] };
}
/* Add up rows of [{ id, n }], where parts(id) gives { item: amount } for one of them. */
export function addUp(rows, parts) { const out = {}; for (const e of rows) for (const [i, a] of Object.entries(parts(e.id))) out[i] = (out[i] || 0) + a * e.n; return out; }
