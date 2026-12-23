/* The factory document: grouping into outposts, copying, and cleaning up whatever is loaded. */
import { readFileSync } from 'node:fs';
import { evaluate, isSplitter } from '../src/flow.js';
import { blank, clean, deep, drop, freshId, grab, group, newSplitter, prune, survey, trail, ungroup } from '../src/doc.js';
import { rng, randomGraph } from './random.js';
const load = m => JSON.parse(readFileSync(new URL('../src/data/' + m + '.json', import.meta.url), 'utf8')), DATA = { base: load('base'), sa: load('sa') };
let fail = 0, n = 0; const ok = (name, good, extra = '') => { n++; if (!good) { fail++; console.log('FAIL', name, extra); } }, same = (name, a, b) => ok(name, JSON.stringify(a) === JSON.stringify(b), `\n  ${JSON.stringify(a).slice(0, 300)}\n  ${JSON.stringify(b).slice(0, 300)}`);
const { rnd, pick } = rng(77);
/* A random document: a random graph with splitters dropped into some links. */
function make(mode, size) {
  const D = DATA[mode], g = randomGraph(D, size, true, { rnd, pick }), d = { ...blank(D, mode), nodes: g.nodes.map((v, k) => ({ id: 'n' + (k + 1), recipe: v.recipe, limit: v.limit, x: k * 10, y: k * 20, in: '' })), links: g.links.map(l => ({ ...l, from: 'n' + (+l.from.slice(1) + 1), to: 'n' + (+l.to.slice(1) + 1) })) };
  for (const l of prune(D, d).links.slice()) if (rnd() < 0.3 && l.from !== l.to) { const v = newSplitter(d, 0, 0, ''); v.outFirst = pick([null, 0, 1]); d.links = d.links.filter(x => x !== l); d.links.push({ from: l.from, to: v.id, item: l.item }, { from: v.id, to: l.to, item: l.item }); }
  return clean(D, mode, d);
}
const numbers = (D, d) => { const R = evaluate(D, d, d.settings); return [[...R.nodes].map(([i, v]) => [i, v.crafts, v.machines, v.problem, v.ins, v.outs]).sort(), [...R.links].sort(), R.total, R.errors]; };

/* Grouping never changes a number, however deep, and ungrouping puts everything back where it was. */
let nested = 0, crossed = 0;
for (let k = 0; k < 300; k++) { const mode = k % 2 ? 'sa' : 'base', D = DATA[mode], d = make(mode, 4 + Math.floor(rnd() * 24)), before = numbers(D, d), was = JSON.stringify(d), made = [];
  for (let j = 0; j < 4; j++) { const at = made.length && rnd() < 0.4 ? pick(made) : '', here = [...d.nodes, ...d.outposts].filter(v => v.in === at && rnd() < 0.5).map(v => v.id), id = group(d, new Set(here), at); if (id) { made.push(id); if (trail(d, id).length > 1) nested++; } }
  prune(D, d); same('grouping keeps every number ' + k, numbers(D, d), before); same('grouped factory survives saving ' + k, clean(D, mode, JSON.parse(JSON.stringify(d))), d);
  /* Each outpost's edge must balance: what comes in and is made equals what goes out and is used. */
  const R = evaluate(D, d, d.settings), top = survey(d, R, ''); for (const [id, box] of top.boxes) { const mine = deep(d, [id]), bal = {}, big = {}; const put = (i, v) => { bal[i] = (bal[i] || 0) + v; big[i] = Math.max(big[i] || 0, Math.abs(v)); };
    for (const q of d.nodes) if (mine.has(q.id) && !isSplitter(q)) { const v = R.nodes.get(q.id); v.ins.forEach(p => put(p.item, -p.rate)); v.outs.forEach(p => put(p.item, p.rate)); }
    box.ins.forEach(p => { crossed++; put(p.item, p.rate + p.amount); }); box.outs.forEach(p => { crossed++; put(p.item, -p.rate - p.amount); });
    const bad = R.errors.length ? null : Object.keys(bal).find(i => Math.abs(bal[i]) > 1e-6 * Math.max(1, big[i])); ok('outpost edge balances ' + k, !bad, bad + ' ' + bal[bad]); }
  for (const id of made.reverse()) ungroup(d, id); same('ungrouping restores ' + k, d, JSON.parse(was)); }
ok('some outposts were nested', nested > 50, nested);

/* Copying an outpost copies what is in it, however deep, with its links and splitter settings. */
for (let k = 0; k < 60; k++) { const D = DATA.base, d = make('base', 12), a = group(d, new Set(d.nodes.slice(0, 8).map(v => v.id)), ''), b = group(d, new Set(d.nodes.slice(0, 4).map(v => v.id)), a), set = grab(d, new Set([a])), count = [d.nodes.length, d.outposts.length, d.links.length];
  const [c] = drop(d, set, 40, 40, ''); prune(D, d); const mine = deep(d, [c]), old = deep(d, [a]); ok('copy holds as much ' + k, mine.size === old.size && c !== a && ![...mine].some(i => old.has(i)), mine.size + ' ' + old.size);
  same('copy adds the same links ' + k, [d.nodes.length - count[0], d.outposts.length - count[1], d.links.length - count[2]], [set.nodes.length, set.outposts.length, set.links.length]); ok('nested copy sits inside ' + k, d.outposts.some(g => g.in === c) && b !== a); }

/* Splitters hold two links a side, and outposts cannot contain themselves. */
{ const D = DATA.base, d = clean(D, 'base', { nodes: [{ id: 'n1', recipe: 'iron-plate' }, { id: 'n2', kind: 'splitter', outFirst: 7, filter: 'nonsense' }, ...[3, 4, 5].map(i => ({ id: 'n' + i, recipe: 'pipe' }))], links: [{ from: 'n1', to: 'n2', item: 'iron-plate' }, { from: 'n2', to: 'n2', item: 'iron-plate' }, ...[3, 4, 5].map(i => ({ from: 'n2', to: 'n' + i, item: 'iron-plate', fromSlot: 1 }))] });
  same('two links out', d.links.map(l => [l.to, l.fromSlot]), [['n2', undefined], ['n3', 1], ['n4', 0]]); ok('bad splitter settings dropped', d.nodes[1].outFirst === null && d.nodes[1].filter === '');
  const loop = clean(D, 'base', { outposts: [{ id: 'g1', name: 'a', in: 'g2' }, { id: 'g2', name: 'b', in: 'g1' }, { id: 'g3', name: '', in: 'g9' }], nodes: [{ id: 'n1', recipe: 'pipe', in: 'g1' }] }); ok('outposts always reach the top', loop.outposts.every(g => trail(loop, g.id)[0].in === '')); ok('fresh ids', freshId(loop.outposts, 'g') === 'g4'); }
for (const junk of [null, 5, 'x', [], { nodes: 'x', links: {}, outposts: 3 }, { nodes: [null, 1, { id: 'n1' }, { id: '__proto__', recipe: 'pipe' }, { id: 'n2', recipe: 'constructor' }], links: [null, { from: 'n1' }], settings: { planet: '__proto__', research: 4 } }]) { const d = clean(DATA.base, 'base', junk); ok('junk gives an empty factory', !d.nodes.length && !d.links.length && !d.outposts.length && d.settings.planet === 'nauvis' && d.settings.yield === 100, JSON.stringify(d)); }
console.log(`doc: 300 random factories grouped, ${nested} nested outposts, ${crossed} edge rates balanced`); console.log(fail ? fail + ' FAILED of ' + n : 'all ' + n + ' checks passed'); process.exit(fail ? 1 : 0);
