/* The numbers in the sidebar, for any part of a factory. No page code.
   Every item balances: made + mined + brought in + missing = used + spare + sent out. Splitters pass items on and make nothing. */
import { isSplitter, recipe } from './flow.js';
import { addUp } from './raw.js';
import { places } from './place.js';

/* Machines to place for a node that needs this many. */
export const whole = v => Math.ceil(v - 1e-6);
const mined = r => ['mine', 'gather'].includes(r.k) || r.c[0] === 'pump';

/* What it takes to craft one of something, one step deep: { item: amount }. The ordinary recipe is the one named after it, never recycling.
   Something with no recipe costs itself. */
export function costOf(D, id) {
  const makes = r => r.k === 'craft' && r.o.some(o => o[0] === id), named = recipe(D, id), r = named && makes(named) ? named : D.recipes.find(r => makes(r) && !D.late?.recipes.includes(r.id)) || D.recipes.find(makes); if (!r) return { [id]: 1 };
  const each = r.o.reduce((s, [i, a]) => s + (i === id ? a : 0), 0), out = {}; for (const [i, a] of r.i) out[i] = (out[i] || 0) + a / each; return out;
}

/* What flies between planets, to or from these nodes: [{ id, from, to, rate, ids }], largest first. from and to are what places() gives. ids are the nodes of ours at either end. */
export function flown(d, R, ids = null) {
  if (!d.outposts.some(g => g.planet)) return []; const here = places(d), at = new Map(d.nodes.map(n => [n.id, here(n.in)])), out = new Map(), has = id => !ids || ids.has(id);
  for (const l of d.links) { const from = at.get(l.from), to = at.get(l.to), rate = R.links.get(l.id) || 0, ours = [l.from, l.to].filter(has); if (from.site === to.site || !(rate > 1e-9) || !ours.length) continue; const k = [l.item, from.site, to.site].join('|'); if (!out.has(k)) out.set(k, { id: l.item, from, to, rate: 0, ids: new Set() }); const e = out.get(k); e.rate += rate; ours.forEach(i => e.ids.add(i)); }
  return [...out.values()].map(e => ({ ...e, ids: [...e.ids] })).sort((a, b) => b.rate - a.rate || (a.id < b.id ? -1 : 1));
}

/* The power beacons use, as [which beacon, kW]. */
function beaconPower(groups, all, many) { const kinds = [...new Set(groups.map(g => g.b || 'beacon'))]; return kinds.length < 2 ? [[kinds[0] || 'beacon', all.kw]] : kinds.map(k => [k, groups.reduce((s, g) => s + ((g.b || 'beacon') === k ? many * g.n * g.kw : 0), 0)]); }

/* build is the machines to make and fit the modules and beacons, both by quality level (`at`). cost is one step deep, for all of it.
   d: the document, R: what evaluate() made of it, ids: a Set of node ids, or null for everything. Rates are per second. Lists are sorted, largest first,
   and each row has `ids`, the nodes behind it. When ids is only one planet's share of what is looked at, `scope` is all of it, so that links inside it do not count as from outside. */
export function stats(D, d, R, ids = null, scope = ids) {
  const has = id => !ids || ids.has(id), items = new Map(), use = new Map(), burn = new Map(), build = new Map(), fit = new Map(), t = { nodes: 0, count: 0, kw: 0, fullKw: 0, mw: 0, fullMw: 0, beacons: 0, unsized: 0 };
  const row = (m, id, fresh) => { if (!m.has(id)) m.set(id, { id, ...fresh, ids: new Set() }); return m.get(id); }, put = (m, id, fresh, key, v, from) => { if (!(v > 1e-9)) return; const e = row(m, id, fresh); e[key] += v; e.ids.add(from); };
  const item = (id, key, v, from) => { if (!(v > 1e-9)) return; if (!items.has(id)) items.set(id, { id, by: {} }); const e = items.get(id); e[key] = (e[key] || 0) + v; (e.by[key] ||= new Set()).add(from); };
  const place = (m, id, at, many, from) => { const key = id + '@' + at; if (!m.has(key)) m.set(key, { id, at, n: 0, ids: new Set() }); const e = m.get(key); e.n += many; e.ids.add(from); };
  for (const n of d.nodes) { if (!has(n.id)) continue; const v = R.nodes.get(n.id), c = v.cfg; t.nodes++; if (v.problem) t.unsized++;
    for (const p of v.ins) { if (!isSplitter(n)) item(p.item, 'used', p.rate, n.id); item(p.item, 'missing', p.missing, n.id); } for (const p of v.outs) { if (!isSplitter(n)) item(p.item, mined(recipe(D, n.recipe)) ? 'mined' : 'made', p.rate, n.id); item(p.item, 'spare', p.spare, n.id); if (n.recipe && recipe(D, n.recipe)?.k === 'farm') item(p.item, 'farmed', p.rate, n.id); }   // also counted as made
    if (!c || !c.mid) continue; const many = whole(v.machines); if (!many) continue; t.count += many; place(build, c.mid, c.load.at, many, n.id); for (const v of c.load.mods) if (v) place(fit, v.id, v.at, many, n.id);
    for (const [m, id, now, full, a, b] of [[use, c.mid, c.kw * v.machines, c.kw * many, 'kw', 'fullKw'], [burn, c.mid, c.fuelMW * v.machines, c.fuelMW * many, 'mw', 'fullMw'], ...beaconPower(c.load.beacons, v.beacons, many).map(([id, kw]) => [use, id, kw, kw, 'kw', 'fullKw'])]) { const fresh = { [a]: 0, [b]: 0 }; put(m, id, fresh, a, now, n.id); put(m, id, fresh, b, full, n.id); t[a] += now; t[b] += full; }
    if (v.beacons.n) { t.beacons += v.beacons.n; for (const g of c.load.beacons) { place(fit, g.b || 'beacon', g.at, many * g.n, n.id); for (const m of g.mods) if (m) place(fit, m.id, m.at, many * g.n, n.id); } } }
  const cost = addUp([...build.values(), ...fit.values()], id => costOf(D, id));
  if (scope) for (const l of d.links) { const a = scope.has(l.from), b = scope.has(l.to); if (a !== b && has(a ? l.from : l.to)) item(l.item, a ? 'sent' : 'brought', R.links.get(l.id) || 0, a ? l.from : l.to); }
  const list = (m, key) => [...m.values()].map(e => ({ ...e, ids: [...e.ids] })).sort((a, b) => b[key] - a[key] || (a.id < b.id ? -1 : 1)), of = (e, ...keys) => [...new Set(keys.flatMap(k => [...(e.by[k] || [])]))], flat = [...items.values()].map(e => ({ made: 0, mined: 0, missing: 0, brought: 0, farmed: 0, used: 0, spare: 0, sent: 0, ...e }));
  const by = key => (a, b) => b[key] - a[key] || (a.id < b.id ? -1 : 1);
  return { ...t, use: list(use, 'kw'), burn: list(burn, 'mw'), build: list(build, 'n'), fit: list(fit, 'n'), cost: Object.entries(cost).map(([id, n]) => ({ id, n })).sort((a, b) => b.n - a.n || (a.id < b.id ? -1 : 1)), items: flat,
    made: flat.filter(e => e.made > 0).map(e => ({ id: e.id, made: e.made, net: e.spare + e.sent, ids: of(e, 'made') })).sort(by('made')),
    net: flat.filter(e => e.spare + e.sent > 0).map(e => ({ id: e.id, net: e.spare + e.sent, spare: e.spare, sent: e.sent, ids: of(e, 'spare', 'sent') })).sort(by('net')),
    inputs: ['missing', 'brought', 'mined'].flatMap(how => flat.filter(e => e[how] > 0).map(e => ({ id: e.id, how, rate: e[how], ids: of(e, how) })).sort(by('rate'))) };
}
