/* Working things back to raw items: what a factory still needs, and what its machines cost to build. No page code.
   A raw item is mined, pumped, gathered or farmed on this planet. The planner's solve() does the work, set up as for auto-build. */
import { solve } from './solver.js';
import { planOptions } from './autobuild.js';
import { stats } from './stats.js';
import { places, shares } from './place.js';
import { makers } from './spread.js';

const NATURE = ['mine', 'gather', 'farm'];
/* The raw items of a planet. Heavy oil is raw on Fulgora, where it is pumped, and not on Nauvis. */
export function rawItems(D, planet) {
  const P = D.planets[planet], fits = sc => (sc || []).every(([p, lo, hi]) => (lo == null || P.props[p] >= lo) && (hi == null || P.props[p] <= hi));
  return new Set(D.recipes.filter(r => r.k === 'farm' ? fits(r.sc) : NATURE.includes(r.k) && P.src.includes(r.id)).flatMap(r => r.o.map(o => o[0])));
}
/* Whatever is dug up or farmed here is raw, also by a machine that is "not here". What is only taken in is raw when this planet has it. */
const ways = (e, raws) => ['mined', 'farmed', ...(raws.has(e.id) ? ['missing', 'brought'] : [])], takenIn = (e, raws) => ways(e, raws).reduce((t, k) => t + e[k], 0), largest = l => l.sort((a, b) => b.rate - a.rate || (a.id < b.id ? -1 : 1));
/* From stats(): the raw items this part of a factory takes in, and { item: rate } for whatever else it still has to be given. */
export const rawDrawn = (t, raws) => largest(t.items.filter(e => takenIn(e, raws) > 0).map(e => ({ id: e.id, rate: takenIn(e, raws), ids: [...new Set(ways(e, raws).flatMap(k => [...(e.by[k] || [])]))] })));
export const stillNeeded = (t, raws) => Object.fromEntries(t.items.filter(e => !raws.has(e.id) && e.missing + e.brought > 0).map(e => [e.id, e.missing + e.brought]));

/* The two above for every planet these nodes draw on: Map planet -> { s, drawn, need }. What comes in from a machine outside them is worked back on the planet
   of that machine, because it is made there. elsewhere: leave out what is flown in, because it counts on the planet that sends it. Then the planets add up to everything. */
export function perPlanet(D, d, R, ids = null, elsewhere = false) {
  const out = new Map(), at = (planet, s) => { if (!out.has(planet)) out.set(planet, { s, raws: rawItems(D, planet), drawn: [], need: {} }); return out.get(planet); };
  for (const { planet, s, ids: own } of shares(d, ids)) { const e = at(planet, s), t = stats(D, d, R, own, null); e.drawn = rawDrawn(t, e.raws); e.need = stillNeeded(t, e.raws); }
  if (ids) { const here = places(d), home = new Map(d.nodes.map(n => [n.id, here(n.in)])); for (const l of d.links) { const rate = R.links.get(l.id) || 0; if (!ids.has(l.to) || ids.has(l.from) || !(rate > 1e-9)) continue; const from = home.get(l.from); if (elsewhere && from.site !== home.get(l.to).site) continue;
    const e = at(from.planet, from.s); if (!e.raws.has(l.item)) { e.need[l.item] = (e.need[l.item] || 0) + rate; continue; } let v = e.drawn.find(q => q.id === l.item); if (!v) e.drawn.push(v = { id: l.item, rate: 0, ids: [] }); v.rate += rate; if (!v.ids.includes(l.to)) v.ids.push(l.to); } }
  return out;
}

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
/* The same, and what this planet cannot make is worked back on one that can. Returns { raw: { planet: { item: amount } }, stuck }. Fluids do not fly, so those stay stuck. */
export function workOut(D, s, need, last = {}) {
  const raw = {}, stuck = [], tried = new Set(), go = (planet, need) => { const w = workBack(D, { ...s, planet }, need, last), to = raw[planet] ||= {}; for (const i in w.raw) to[i] = (to[i] || 0) + w.raw[i];
    for (const e of w.stuck) { tried.add(planet + ' ' + e.id); const next = D.items[e.id].f ? null : makers(D, { ...s, planet }, e.id, [], last).find(p => !tried.has(p + ' ' + e.id)); if (next) go(next, { [e.id]: e.n }); else stuck.push(e); } };
  go(s.planet, need); return { raw: Object.fromEntries(Object.entries(raw).filter(([, r]) => Object.keys(r).length)), stuck };
}
/* Add up rows of [{ id, n }], where parts(id) gives { item: amount } for one of them. */
export function addUp(rows, parts) { const out = {}; for (const e of rows) for (const [i, a] of Object.entries(parts(e.id))) out[i] = (out[i] || 0) + a * e.n; return out; }
