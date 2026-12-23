/* A plan beside the build that is linked to it: what is still to place, what differs, and what each of them makes. No page code.
   Only the part of the plan that the link names counts: one planet of it, or one outpost. */
import { evaluate, isSplitter, recipe } from './flow.js';
import { deep } from './doc.js';
import { onSite, places } from './place.js';
import { flown, stats, whole } from './stats.js';
import { beaconsOn, levelOf, modsOf } from './throughput.js';
import { setModules, setQuality, setRecipe } from './buildset.js';
import { plural } from './results.js';

/* ---- the part of a plan ---- */
/* What a build can be linked to, as [{ at, name }]: the factory or each of its planets, and each outpost. `at` is an outpost id, or '' for the main factory. */
export function partsOf(D, d) {
  const here = places(d), { several } = onSite(d, ''), had = new Set([here('').site]), out = [{ at: '', name: several ? D.planets[d.settings.planet].n : '' }];
  for (const g of d.outposts) { if (g.planet) { const { site } = here(g.id); if (had.has(site)) continue; had.add(site); } out.push({ at: g.id, name: g.name }); } return out;
}
/* The part that a level of the plan belongs to: an outpost is one itself, and sections that share a planet are one part. */
export function partAt(D, d, at) { const g = d.outposts.find(v => v.id === at); if (g && !g.planet) return at; const here = places(d); return partsOf(D, d).find(p => here(p.at).site === here(at).site && (!p.at || d.outposts.find(v => v.id === p.at).planet)).at; }
/* { ids: its nodes, several: whether the plan uses more planets, planet, site, s: the settings there, name }, or null when it is gone. */
export function partOf(D, d, at) {
  const g = d.outposts.find(v => v.id === at); if (at && !g) return null; const { planet, site, s } = places(d)(at), on = onSite(d, at), own = g && !g.planet ? deep(d, [at]) : null;
  return { ids: new Set([...on.ids].filter(i => !own || own.has(i))), several: on.several, planet, site, s, name: own ? g.name : !on.several ? '' : planet === 'space-platform' && g ? g.name : D.planets[planet].n };
}
/* What a linked build takes from its plan to work out its rates with. */
export const setFrom = s => ({ planet: s.planet, mining: s.mining, research: s.research, yield: s.yield });
const sums = new WeakMap(); export const worked = (D, d) => { if (!sums.has(d)) sums.set(d, evaluate(D, d, d.settings)); return sums.get(d); };

/* ---- counting ---- */
const sorted = l => [...l].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1])), modKey = l => sorted(l).map(m => m.join('@')).join();
/* The same beacons together, whatever order they came in. */
function groups(l) { const m = new Map(); for (const g of l) { const k = g.q + ' ' + modKey(g.mods); m.has(k) ? m.get(k).n += g.n : m.set(k, { n: g.n, q: g.q, mods: g.mods }); } return [...m].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(e => e[1]); }
const beaconKey = l => l.map(g => `${g.n}x${g.q}:${modKey(g.mods)}`).join('|'), count = l => l.reduce((s, g) => s + g.n, 0), kindKey = k => [k.name, k.q, modKey(k.mods), beaconKey(k.beacons)].join('/');
export { kindKey };
/* A kind of machine: { name, q: its quality level, mods: [[id, level]], beacons: [{ n, q, mods }] }. */
const planned = c => ({ name: c.mid, q: c.load.at, mods: c.load.mods.filter(Boolean).map(m => [m.id, m.at]), beacons: groups(c.load.beacons.map(g => ({ n: g.n, q: g.at, mods: g.mods.filter(Boolean).map(m => [m.id, m.at]) }))) });
export const placedAs = (D, v, near) => ({ name: v.name, q: levelOf(D, v.q), mods: modsOf(D, v), beacons: groups(near(v)) });

/* What the plan needs here, by recipe. */
function needs(D, d, R, ids) {
  const rows = new Map(); let unsized = 0;
  for (const n of d.nodes) {
    if (!ids.has(n.id) || isSplitter(n)) continue; const v = R.nodes.get(n.id), c = v.cfg; if (v.problem) unsized++; if (!c?.mid) continue; const many = whole(v.machines); if (!many) continue;
    const item = recipe(D, n.recipe).o[0]?.[0] || '', r = rows.get(n.recipe) || { recipe: n.recipe, item, need: 0, want: 0, kinds: new Map() }, k = planned(c), key = kindKey(k); rows.set(n.recipe, r); r.need += many; r.want += v.outs.find(o => o.item === item)?.rate || 0; r.kinds.has(key) ? r.kinds.get(key).n += many : r.kinds.set(key, { ...k, n: many });
  } return { rows: [...rows.values()].map(r => ({ ...r, kinds: [...r.kinds.values()] })), unsized };
}
/* `told` says what the rates found out: from a building's entry to { recipe, outs }, `makes` what the build makes, or null while that is not known.
   `first` lists recipes whose machines were taken up from here.
   Gives null when the part is gone, or { rows, extra, loose, goods, receives, sends, unsized, need, placed, ...the part }:
   rows: [{ recipe, item, need, placed, guess: how many of those have no recipe yet, want, got: the rates planned and real or null, left: the kinds still to place, odd: what differs }], and
   goods: [{ id, want, got, unsure }], without what is only left over: from something the plan uses itself, or beside what a recipe is there for. */
export function compare(D, d, at, seen, told = new Map(), makes = null, first = []) {
  const part = partOf(D, d, at); if (!part) return null; const R = worked(D, d), { rows, unsized } = needs(D, d, R, part.ids), near = beaconsOn(D, seen), by = new Map(), loose = new Map(), add = (m, k, v) => { m.has(k) ? m.get(k).push(v) : m.set(k, [v]); };
  for (const v of seen.list) { const M = Object.hasOwn(D.machines, v.name) && D.machines[v.name]; if (!M) continue; const id = v.recipe || told.get(v.e)?.recipe || M.fr; id ? add(by, id, v) : add(loose, v.name, v); }
  /* A furnace or a drill says what it does only once something reaches it. Until then it counts for what is still missing, beginning with what was asked for first. */
  const turn = r => (first.indexOf(r.recipe) + 1) || Infinity, sure = new Map(rows.map(r => [r, by.get(r.recipe)?.length || 0])); for (const r of [...rows].sort((a, b) => turn(a) - turn(b) || 0)) { const l = by.get(r.recipe) || []; by.set(r.recipe, l); for (const k of r.kinds) { const free = loose.get(k.name) || []; while (l.length < r.need && free.length) l.push(free.shift()); } }
  const out = rows.map(r => { const l = by.get(r.recipe), known = sure.get(r); by.delete(r.recipe);
    const left = r.kinds.map(k => ({ ...k })), rest = [], odd = new Map(); for (const v of l) { const have = placedAs(D, v, near), k = left.find(o => o.n > 0 && kindKey(o) === kindKey(have)); if (k) k.n--; else rest.push(have); }
    const differs = (what, has, plan) => { const key = JSON.stringify([what, has, plan]); odd.has(key) ? odd.get(key).n++ : odd.set(key, { what, has, plan, n: 1 }); };
    for (const have of rest) { const open = left.filter(o => o.n > 0), score = o => (o.name === have.name) * 4 + (modKey(o.mods) === modKey(have.mods)) * 2 + (beaconKey(o.beacons) === beaconKey(have.beacons)), k = open.sort((a, b) => score(b) - score(a))[0]; if (!k) continue; k.n--;   // more than the plan needs is no difference
      if (k.name !== have.name) differs('machine', have.name, k.name); if (k.q !== have.q) differs('quality', have.q, k.q); if (modKey(k.mods) !== modKey(have.mods)) differs('modules', sorted(have.mods), sorted(k.mods)); if (beaconKey(k.beacons) !== beaconKey(have.beacons)) differs('beacons', have.beacons, k.beacons); }
    const got = makes && l.reduce((s, v) => s + (told.get(v.e)?.outs?.find(o => o[0] === r.item)?.[1] || 0), 0);
    return { recipe: r.recipe, item: r.item, need: r.need, placed: l.length, guess: l.length - known, want: r.want, got, kinds: r.kinds, left: left.filter(k => k.n > 0), odd: [...odd.values()], of: l };
  });
  const S = stats(D, d, R, part.ids), fly = flown(d, R, part.ids), fed = new Map(S.items.map(e => [e.id, e])), aims = new Set(d.nodes.filter(n => part.ids.has(n.id)).map(n => n.aim).filter(Boolean)), alone = i => d.nodes.some(n => part.ids.has(n.id) && !isSplitter(n) && recipe(D, n.recipe).o.length === 1 && recipe(D, n.recipe).o[0][0] === i), real = S.net.filter(e => e.sent > 0 || aims.has(e.id) || !(fed.get(e.id).used > 1e-9) && alone(e.id)), goods = (real.length ? real : S.net).map(e => { const m = makes?.find(o => o.id === e.id); return { id: e.id, want: e.net, got: makes && (m?.rate || 0), unsure: !!m?.unsure }; });
  const extra = [...by].map(([id, l]) => ({ recipe: id, n: l.length, of: l })), rest = [...loose].filter(([, l]) => l.length).map(([name, l]) => ({ name, n: l.length, of: l }));
  return { ...part, rows: out, extra, loose: rest, goods, receives: fly.filter(e => e.to.site === part.site), sends: fly.filter(e => e.from.site === part.site), unsized, need: out.reduce((s, r) => s + r.need, 0), placed: out.reduce((s, r) => s + Math.min(r.need, r.placed), 0) };
}

/* ---- what goes in the hand ---- */
const nameOfLevel = (D, at) => D.quality.find(v => v[1] === at)?.[0].toLowerCase() || 'normal';
/* A machine of this kind for the hand, with its recipe and modules in it, as { name, more }. A build from Factorio 1.1 has no quality. */
export function brushFor(D, L, k, id, old = false) {
  let it = { name: k.name, more: {} }; if (id) it = setRecipe(D, L, it, id, old); it = setModules(D, L, it, Array.from({ length: L.buildings[k.name]?.m || 0 }, (_, j) => k.mods[j] ? { name: k.mods[j][0], q: nameOfLevel(D, k.mods[j][1]) } : null), old); if (k.q && !old) it = setQuality(it, nameOfLevel(D, k.q)); return it;
}
export const beaconFor = g => ({ name: 'beacon', q: g.q, mods: g.mods });

/* ---- in words ---- */
const some = (n, one) => `${n.toLocaleString('en-US')} ${n === 1 ? one : plural(one)}`;
/* "Your plan needs 8 assembling machines 2, you placed 6". say: { building(name), module(id), level(at): '' for normal }. */
export function counts(r, say) { const names = [...new Set(r.kinds.map(k => k.name))], one = names.length > 1 ? 'machine' : say.building(names[0]); return `Your plan needs ${some(r.need, one)}, you placed ${r.placed ? r.placed.toLocaleString('en-US') : 'none'}`; }
const modules = (l, say) => { if (!l.length) return 'no modules'; const m = new Map(); for (const [id, at] of l) { const t = [say.level(at), say.module(id)].filter(Boolean).join(' '); m.set(t, (m.get(t) || 0) + 1); } return [...m].map(([t, n]) => some(n, t)).join(' and '); };
const around = (l, say) => l.map(g => `${some(g.n, [say.level(g.q), 'beacon'].filter(Boolean).join(' '))} with ${modules(g.mods, say)}`).join(' and ');
export function differs(o, say) {
  const one = o.n === 1, are = one ? 'is' : 'are', have = one ? 'has' : 'have', kind = (k, n) => (n === 1 ? (/^[aeiou]/.test(k) ? 'an ' : 'a ') + k : plural(k)), level = at => say.level(at) || 'normal';
  if (o.what === 'machine') return `${o.n} ${are} ${kind(say.building(o.has), o.n)}, the plan has ${plural(say.building(o.plan))}`; if (o.what === 'quality') return `${o.n} ${are} ${level(o.has)}, the plan has ${level(o.plan)} ones`;
  if (o.what === 'modules') return `${o.n} ${have} ${modules(o.has, say)}, the plan has ${modules(o.plan, say)} in each`;
  return `${o.n} ${are} in reach of ${o.has.length ? around(o.has, say) : 'no beacon'}, the plan has ${o.plan.length ? around(o.plan, say) : 'none'} at each`;
}
export const beaconsLeft = r => r.odd.filter(o => o.what === 'beacons' && count(o.plan) > count(o.has)).flatMap(o => o.plan)[0] || (r.left.find(k => k.beacons.length)?.beacons[0] ?? null);
