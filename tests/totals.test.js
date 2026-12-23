/* The planets of a factory add up to all of it, whatever flies between them, on random factories. Then raw items worked back over several planets, by hand. */
import { readFileSync } from 'node:fs';
import { evaluate } from '../src/flow.js';
import { blank, clean, group, prune } from '../src/doc.js';
import { onSite } from '../src/place.js';
import { perPlanet, workOut } from '../src/raw.js';
import { flown, stats } from '../src/stats.js';
import { rng, randomGraph } from './random.js';
const D = JSON.parse(readFileSync(new URL('../src/data/sa.json', import.meta.url), 'utf8')), dice = rng(1212), { rnd, pick } = dice, planets = Object.keys(D.planets), KEYS = ['made', 'mined', 'missing', 'used', 'spare'];
let fail = 0, n = 0, crossed = 0, compared = 0; const ok = (name, good, extra = '') => { n++; if (!good) { fail++; console.log('FAIL', name, extra); } }, near = (a, b) => Math.abs(a - b) <= 1e-6 * Math.max(1e-3, Math.abs(a), Math.abs(b)), sum = l => l.reduce((a, b) => a + b, 0);
const tally = l => { const out = {}; for (const [k, v] of l) out[k] = (out[k] || 0) + v; return out; }, alike = (name, a, b) => { const bad = [...new Set([...Object.keys(a), ...Object.keys(b)])].find(k => !near(a[k] || 0, b[k] || 0)); compared++; ok(name, bad === undefined, `${bad}: ${a[bad]}, expected ${b[bad]}`); };
const needs = m => tally([...m].flatMap(([p, e]) => [...e.drawn.map(v => [`${p} raw ${v.id}`, v.rate]), ...Object.entries(e.need).map(([i, v]) => [`${p} needs ${i}`, v])]));

for (let k = 0; k < 300; k++) {
  const g = randomGraph(D, 6 + Math.floor(rnd() * 25), true, dice), id = i => 'n' + (+i.slice(1) + 1), d = { ...blank(D, 'sa'), nodes: g.nodes.map(v => ({ id: id(v.id), recipe: v.recipe, limit: v.limit, module: '', beacon: '', beaconN: 0, in: '' })), links: g.links.map(l => ({ from: id(l.from), to: id(l.to), item: l.item })) }; d.settings.planet = pick(planets); prune(D, d);
  /* Up to four sections, now and then two on one planet or two platforms, and an ordinary outpost in one of them. */
  const made = []; for (let j = 0; j < 4; j++) { const s = group(d, new Set(d.nodes.filter(v => !v.in && rnd() < 0.35).map(v => v.id)), ''); if (s) { d.outposts.find(v => v.id === s).planet = pick(planets); made.push(s); } } if (made.length) group(d, new Set(d.nodes.filter(v => v.in === made[0] && rnd() < 0.5).map(v => v.id)), made[0]);
  const doc = clean(D, 'sa', d), R = evaluate(D, doc, doc.settings), all = stats(D, doc, R), sites = []; for (const at of ['', ...made]) { const { ids } = onSite(doc, at); if (!sites.some(s => [...ids].join() === [...s].join())) sites.push(ids); }
  ok('every machine is in one ' + k, sum(sites.map(s => s.size)) === doc.nodes.length && new Set(sites.flatMap(s => [...s])).size === doc.nodes.length); const parts = sites.map(ids => stats(D, doc, R, ids));
  for (const key of ['kw', 'fullKw', 'mw', 'fullMw', 'count', 'beacons', 'nodes']) ok(`${key} adds up ${k}`, near(sum(parts.map(p => p[key])), all[key]), all[key]);
  for (const key of KEYS) alike(`${key} adds up ${k}`, tally(parts.flatMap(p => p.items.map(e => [e.id, e[key]]))), tally(all.items.map(e => [e.id, e[key]]))); alike('cost adds up ' + k, tally(parts.flatMap(p => p.cost.map(e => [e.id, e.n]))), tally(all.cost.map(e => [e.id, e.n])));
  /* What flies is in neither total, is sent as often as it is received, and is what the list between planets says. */
  ok('nothing flown counts in everything ' + k, all.items.every(e => !e.sent && !e.brought)); const fly = flown(doc, R), flies = tally(fly.map(e => [e.id, e.rate])); if (fly.length) crossed++; for (const key of ['sent', 'brought']) alike(`${key} is what flies ${k}`, tally(parts.flatMap(p => p.items.map(e => [e.id, e[key]]))), flies);
  sites.forEach((ids, j) => { const own = flown(doc, R, ids); alike(`one planet's list ${k}`, tally(own.map(e => [e.id, e.rate])), tally(parts[j].items.map(e => [e.id, e.sent + e.brought]))); ok('and its machines ' + k, own.every(e => e.ids.length && e.ids.every(i => ids.has(i)))); });
  alike('raw items add up ' + k, tally(sites.flatMap(ids => Object.entries(needs(perPlanet(D, doc, R, ids, true))))), needs(perPlanet(D, doc, R)));
  /* Any other part takes in what stats() says it does. */
  const some = new Set(doc.nodes.filter(() => rnd() < 0.5).map(v => v.id)); if (some.size) alike('a selection takes in the same ' + k, tally([...perPlanet(D, doc, R, some)].flatMap(([, e]) => [...e.drawn.map(v => [v.id, v.rate]), ...Object.entries(e.need)])), tally(stats(D, doc, R, some).items.map(e => [e.id, e.missing + e.brought + e.mined + e.farmed])));
}

/* By hand: a farm's crop is raw where it grows, and so is ore from a mine that is "not here". */
{ const d = clean(D, 'sa', { nodes: [{ id: 'n1', recipe: D.recipes.find(r => r.k === 'farm' && r.o.some(o => o[0] === 'yumako')).id, limit: 1 }, { id: 'n2', recipe: D.recipes.find(r => r.k === 'mine' && r.o[0][0] === 'tungsten-ore').id, limit: 1 }], links: [], settings: { planet: 'gleba' } }), l = perPlanet(D, d, evaluate(D, d, d.settings)).get('gleba').drawn; ok('farmed and stray', ['yumako', 'tungsten-ore'].every(i => l.some(e => e.id === i && e.rate > 0)), JSON.stringify(l)); }

/* By hand. Tungsten plate is no use to Nauvis's mines, so it is worked back on Vulcanus. Iron stays home. Lava is a fluid and stays stuck. */
{ const s = blank(D, 'sa').settings, w = workOut(D, s, { 'tungsten-plate': 2, 'iron-plate': 3, lava: 5 }); ok('tungsten on Vulcanus', w.raw.vulcanus && w.raw.vulcanus['tungsten-ore'] > 0 && !w.raw.nauvis['tungsten-ore'], JSON.stringify(w)); ok('iron at home', near(w.raw.nauvis['iron-ore'], 3), JSON.stringify(w.raw)); ok('lava stuck', w.stuck.length === 1 && w.stuck[0].id === 'lava' && near(w.stuck[0].n, 5), JSON.stringify(w.stuck));
  const q = workOut(D, s, { 'quantum-processor': 1 }); ok('a quantum processor reaches the ground everywhere', !q.stuck.length && ['vulcanus', 'fulgora', 'gleba', 'aquilo'].every(p => q.raw[p]), JSON.stringify(q)); }
console.log(`totals: 300 random factories, ${crossed} with goods flying, ${compared} lists compared`); console.log(fail ? fail + ' FAILED of ' + n : 'all ' + n + ' checks passed'); process.exit(fail ? 1 : 0);
