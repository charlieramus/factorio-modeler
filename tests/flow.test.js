/* The canvas engine: golden examples from docs/DECISIONS.md, known Factorio ratios, loops, then random graphs checked independently. */
import { readFileSync } from 'node:fs';
import { flow, evaluate, isSplitter, passes, settings } from '../src/flow.js';
import { rng, randomGraph } from './random.js';
const load = m => JSON.parse(readFileSync(new URL('../src/data/' + m + '.json', import.meta.url), 'utf8'));
const DATA = { base: load('base'), sa: load('sa') }, show = process.argv.includes('--show');
let fail = 0, n = 0;
const ok = (name, good, extra = '') => { n++; if (!good) { fail++; console.log('FAIL', name, extra); } };
const near = (name, got, want, tol = 1e-6) => { ok(name, Math.abs(got - want) <= tol * Math.max(1, Math.abs(want)), `got ${got} want ${want}`); if (show) console.log(name.padEnd(28), 'got', (+got).toFixed(3).padStart(9), ' want', (+want).toFixed(3).padStart(9)); };
const link = (from, to, item) => ({ id: from + '>' + to + ':' + item, from, to, item });

/* Golden A and B use Satisfactory's per-minute rates. Expected values are printed to 2 decimals there. */
{ const N = [['smelt', 2, [['ore', 30]], [['ingot', 30]]], ['rod', null, [['ingot', 15]], [['rod', 15]]], ['screw', null, [['ingot', 12.5]], [['screw', 50]]], ['plate', null, [['ingot', 30]], [['plate', 20]]], ['rotor', null, [['rod', 20], ['screw', 100]], [['rotor', 4]]]].map(([id, limit, ins, outs]) => ({ id, limit, ins, outs }));
  const r = flow(N, [link('smelt', 'rod', 'ingot'), link('smelt', 'screw', 'ingot'), link('smelt', 'plate', 'ingot'), link('rod', 'rotor', 'rod'), link('screw', 'rotor', 'screw')]), u = i => r.nodes.get(i).units, l = i => r.links.get(i);
  near('A ingots to rods', l('smelt>rod:ingot'), 17.14, 5e-3); near('A ingots to screws', l('smelt>screw:ingot'), 21.43, 5e-3); near('A ingots to plates', l('smelt>plate:ingot'), 21.43, 5e-3);
  near('A rod machines', u('rod'), 1.14, 5e-3); near('A screw machines', u('screw'), 1.71, 5e-3); near('A plate machines', u('plate'), 0.71, 5e-3); near('A rotor machines', u('rotor'), 0.86, 5e-3);
  near('A spare rotors', u('rotor') * 4, 3.43, 5e-3); near('A spare plates', u('plate') * 20, 14.29, 5e-3); }
{ const N = [['smelt', 2, [['ore', 30]], [['ingot', 30]]], ['plate', null, [['ingot', 30]], [['plate', 20]]], ['rod', null, [['ingot', 15]], [['rod', 15]]], ['screw', null, [['rod', 10]], [['screw', 40]]], ['rip', null, [['plate', 30], ['screw', 60]], [['rip', 5]]], ['frame', null, [['rip', 3], ['rod', 12]], [['frame', 2]]]].map(([id, limit, ins, outs]) => ({ id, limit, ins, outs }));
  const r = flow(N, [link('smelt', 'plate', 'ingot'), link('smelt', 'rod', 'ingot'), link('rod', 'screw', 'rod'), link('rod', 'frame', 'rod'), link('plate', 'rip', 'plate'), link('screw', 'rip', 'screw'), link('rip', 'frame', 'rip')]), u = i => r.nodes.get(i).units, l = i => r.links.get(i);
  near('B ingots to plates', l('smelt>plate:ingot'), 33.75); near('B ingots to rods', l('smelt>rod:ingot'), 26.25); near('B rods to screws', l('rod>screw:rod'), 11.25); near('B rods to frames', l('rod>frame:rod'), 15);
  near('B plate machines', u('plate'), 1.125); near('B rod machines', u('rod'), 1.75); near('B screw machines', u('screw'), 1.125); near('B reinforced machines', u('rip'), 0.75); near('B frame machines', u('frame'), 1.25); near('B spare frames', u('frame') * 2, 2.5); }

/* The Modeler's own recycled plastic and rubber screenshot: each feeds the other half of what it makes. */
{ const N = [['fuel', 16, [], [['fuel', 100]]], ['pl', null, [['rubber', 30], ['fuel', 30]], [['plastic', 60]]], ['ru', null, [['plastic', 30], ['fuel', 30]], [['rubber', 60]]], ['outP', null, [['plastic', 1]], []], ['outR', null, [['rubber', 1]], []]].map(([id, limit, ins, outs]) => ({ id, limit, ins, outs }));
  const r = flow(N, [link('fuel', 'pl', 'fuel'), link('fuel', 'ru', 'fuel'), link('pl', 'ru', 'plastic'), link('ru', 'pl', 'rubber'), link('pl', 'outP', 'plastic'), link('ru', 'outR', 'rubber')]);
  near('D recycled plastic machines', r.nodes.get('pl').units, 26.67, 5e-3); near('D recycled rubber machines', r.nodes.get('ru').units, 26.67, 5e-3); near('D plastic out', r.links.get('pl>outP:plastic'), 800); near('D plastic looped', r.links.get('pl>ru:plastic'), 800); }

/* Golden C: 60 coal down a chain of splitters, each feeding one generator and the next splitter. */
{ const N = [{ id: 'coal', limit: 1, ins: [], outs: [['coal', 60]] }], L = []; let from = 'coal';
  for (let k = 1; k <= 8; k++) { N.push({ id: 'g' + k, limit: 1, ins: [['coal', 15]], outs: [] }); if (k < 8) { N.push({ id: 's' + k, pass: true, limit: null, ins: [['coal', 1]], outs: [['coal', 1]] }); L.push(link(from, 's' + k, 'coal')); from = 's' + k; } L.push(link(from, 'g' + k, 'coal')); }
  const r = flow(N, L); [15, 15, 15, 7.5, 3.75, 1.88, 0.94, 0.94].forEach((want, k) => near('C generator ' + (k + 1), r.links.get(L.find(l => l.to === 'g' + (k + 1)).id), want, 5e-3)); }

const S = { base: settings('base'), sa: settings('sa') };
const node = (id, recipe, machine, limit = null, x = {}) => ({ id, recipe, machine, limit, ...x });
const run = (mode, nodes, links, s = {}) => evaluate(DATA[mode], { nodes, links }, { ...S[mode], ...s });

/* Green circuits, sized from the end: 3 cable machines to 2 circuit machines. */
const E = 'electric-furnace', A2 = 'assembling-machine-2', DRILL = 'electric-mining-drill';
let r = run('base', [node('ci', 'electronic-circuit', A2, 2), node('ca', 'copper-cable', A2), node('fe', 'iron-plate', E), node('cu', 'copper-plate', E), node('mi', 'mine:iron-ore', DRILL), node('mc', 'mine:copper-ore', DRILL)],
  [link('ca', 'ci', 'copper-cable'), link('fe', 'ci', 'iron-plate'), link('cu', 'ca', 'copper-plate'), link('mi', 'fe', 'iron-ore'), link('mc', 'cu', 'copper-ore')]);
const m = i => r.nodes.get(i).machines;
near('circuits', r.nodes.get('ci').outs[0].spare, 3); near('cable machines', m('ca'), 3); near('iron furnaces', m('fe'), 4.8); near('copper furnaces', m('cu'), 7.2); near('iron drills', m('mi'), 6); near('copper drills', m('mc'), 9); ok('circuits need nothing else', !Object.keys(r.total.missing).length);
/* The same factory pushed from the ore end instead. */
r = run('base', [node('ci', 'electronic-circuit', A2), node('ca', 'copper-cable', A2), node('fe', 'iron-plate', E, 4.8), node('cu', 'copper-plate', E, 100)], [link('ca', 'ci', 'copper-cable'), link('fe', 'ci', 'iron-plate'), link('cu', 'ca', 'copper-plate')]);
near('pushed circuits', m('ci'), 2); near('limited node keeps running', m('cu'), 100); near('and shows spare', r.nodes.get('cu').outs[0].spare, 62.5 - 4.5);

/* Golden A's shape with Factorio recipes: 75 plates a minute into pipes and gears for offshore pumps, and sticks. */
r = run('base', [node('s', 'iron-plate', E, 2), node('p', 'pipe', A2), node('g', 'iron-gear-wheel', A2), node('t', 'iron-stick', A2), node('o', 'offshore-pump', A2)], [link('s', 'p', 'iron-plate'), link('s', 'g', 'iron-plate'), link('s', 't', 'iron-plate'), link('p', 'o', 'pipe'), link('g', 'o', 'iron-gear-wheel')]);
near('plates to pipes', r.links.get('s>p:iron-plate') * 60, 75 * 3 / 11); near('plates to gears', r.links.get('s>g:iron-plate') * 60, 75 * 4 / 11); near('plates to sticks', r.links.get('s>t:iron-plate') * 60, 75 * 4 / 11);

/* Advanced oil, everything cracked to petroleum: 5 refineries, 1.25 heavy and 4.25 light crackers, 97.5 per second. */
const REF = 'oil-refinery', CHEM = 'chemical-plant';
const oil = (lim, lim2) => [[node('ref', 'advanced-oil-processing', REF, lim), node('hc', 'heavy-oil-cracking', CHEM), node('lc', 'light-oil-cracking', CHEM), node('pl', 'plastic-bar', CHEM, lim2)],
  [link('ref', 'hc', 'heavy-oil'), link('ref', 'lc', 'light-oil'), link('hc', 'lc', 'light-oil'), link('ref', 'pl', 'petroleum-gas'), link('lc', 'pl', 'petroleum-gas')]];
r = run('base', ...oil(5, null)); near('heavy cracking', m('hc'), 1.25); near('light cracking', m('lc'), 4.25); near('plastic machines', m('pl'), 97.5 / 20); ok('oil leaves nothing but plastic', Object.keys(r.total.spare).join() === 'plastic-bar', JSON.stringify(r.total.spare));
r = run('base', ...oil(null, 97.5 / 20)); near('refineries from plastic', m('ref'), 5); near('light cracking from plastic', m('lc'), 4.25);

/* Loops. Kovarex returns 41 for 40, whether it is limited, fed by a limited node, or sized by what uses it. */
const KOV = 'kovarex-enrichment-process', UP = 'uranium-processing', CEN = 'centrifuge', own = link('k', 'k', 'uranium-235'), self = [own, link('k', 'k', 'uranium-238')];
r = run('base', [node('k', KOV, CEN, 60)], [own]); near('kovarex limited', m('k'), 60); near('kovarex gains 1', r.nodes.get('k').outs.find(o => o.item === 'uranium-235').spare, 1);
r = run('base', [node('u', UP, CEN, 10), node('k', KOV, CEN)], [...self, link('u', 'k', 'uranium-238')]); near('kovarex fed by ore', r.nodes.get('k').crafts, 10 / 12 * 0.993 / 3);
r = run('base', [node('k', KOV, CEN), node('f', 'uranium-fuel-cell', A2, 1)], [own, link('k', 'f', 'uranium-235')]); near('kovarex sized by use', r.nodes.get('k').crafts, 0.75 / 10);
r = run('base', [node('k', KOV, CEN, 60), node('f', 'uranium-fuel-cell', A2)], [own, link('k', 'f', 'uranium-235')]); near('kovarex feeds itself first', m('k'), 60); near('and shares only its gain', r.links.get('k>f:uranium-235'), 1);
/* A loop that gives half its output away and has no way to be fed first does run down. */
{ const k = (id, limit) => ({ id, limit, ins: [['u', 40]], outs: [['u', 41]] }), c = limit => ({ id: 'c', limit, ins: [['u', 1]], outs: [] }), L = [link('a', 'b', 'u'), link('b', 'a', 'u'), link('b', 'c', 'u')];
  near('two-machine loop sized by its user', flow([k('a', null), k('b', null), c(1)], L).nodes.get('b').units, 41 / 81); near('two-machine loop drained by an open user', flow([k('a', 3), k('b', null), c(null)], L).nodes.get('a').units, 0); }
/* Coal liquefaction feeds 25 of its 90 heavy oil back to itself. */
r = run('base', [node('c', 'coal-liquefaction', REF, 1), node('hc', 'heavy-oil-cracking', CHEM)], [link('c', 'c', 'heavy-oil'), link('c', 'hc', 'heavy-oil')]); near('liquefaction runs', m('c'), 1); near('liquefaction heavy to cracking', r.links.get('c>hc:heavy-oil'), 13);
/* A loop that loses material and has no other supply must stop, not coast. */
r = run('sa', [node('g', 'iron-gear-wheel', A2, 1), node('rc', 'iron-gear-wheel-recycling', 'recycler')], [link('g', 'rc', 'iron-gear-wheel'), link('rc', 'g', 'iron-plate')]); near('losing loop stops', m('g'), 0);

/* Splitters. Two electric furnaces give 75 plates a minute; a gear machine uses 90 a minute and a pipe machine 45 at limit 0.5. */
const split = (id, x = {}) => ({ id, kind: 'splitter', inFirst: null, outFirst: null, filter: '', ...x }), via = (from, to, item, fromSlot, toSlot) => ({ ...link(from, to, item), fromSlot, toSlot }), P = 'iron-plate', GEAR = 'iron-gear-wheel';
const fork = x => run('base', [node('s', P, E, 2), split('v', x), node('g', GEAR, A2, 0.5), node('p', 'pipe', A2, 0.5)], [via('s', 'v', P, undefined, 0), via('v', 'g', P, 0), via('v', 'p', P, 1)]), sent = i => r.links.get(i) * 60;
r = fork(); near('splitter shares equally', sent('v>g:' + P), 37.5); near('splitter passes all on', r.nodes.get('v').outs[0].rate * 60, 75); ok('splitter has no spare', !r.nodes.get('v').outs[0].spare);
r = fork({ outFirst: 0 }); near('output priority to gears', sent('v>g:' + P), 75); near('leaves pipes none', sent('v>p:' + P), 0);
r = fork({ outFirst: 1 }); near('output priority to pipes', sent('v>p:' + P), 45); near('gears get the rest', sent('v>g:' + P), 30);
const join2 = x => run('base', [node('a', P, E, 2), node('b', P, E, 2), split('v', x), node('g', GEAR, A2, 0.5)], [via('a', 'v', P, undefined, 0), via('b', 'v', P, undefined, 1), via('v', 'g', P, 0)]);
r = join2(); near('two sources asked equally', sent('a>v:' + P), 45); r = join2({ inFirst: 0 }); near('input priority drains the first', sent('a>v:' + P), 75); near('then the second', sent('b>v:' + P), 15); near('second has the spare', r.nodes.get('b').outs[0].spare * 60, 60);
r = join2({ inFirst: 1 }); near('input priority either side', sent('b>v:' + P), 75);
/* A filter: iron goes up and only iron, copper goes down. A link on the wrong side brings nothing. */
const mixed = x => run('base', [node('a', P, E, 1), node('b', 'copper-plate', E, 1), split('v', x), node('g', GEAR, A2), node('c', 'copper-cable', A2)], [via('a', 'v', P, undefined, 0), via('b', 'v', 'copper-plate', undefined, 1), via('v', 'g', P, 0), via('v', 'c', 'copper-plate', 1)]);
r = mixed({ filter: P, outFirst: 0 }); near('filtered iron', sent('v>g:' + P), 37.5); near('the rest goes the other way', sent('v>c:copper-plate'), 37.5);
r = mixed({ filter: P, outFirst: 1 }); near('iron cannot use the other side', sent('v>g:' + P), 0); near('nor copper the filtered one', sent('v>c:copper-plate'), 0); near('shut-out iron is spare', r.nodes.get('v').outs.find(o => o.item === P).spare * 60, 37.5);
r = run('base', [split('v'), node('g', GEAR, A2, 0.5)], [via('v', 'g', P, 0)]); near('splitter with nothing in shows what is missing', r.total.missing[P] * 60, 90);
/* Kovarex returning its U-235 through a splitter keeps going only when the way back comes first. */
const belt = x => run('base', [node('k', KOV, CEN, 60), split('v', x), node('f', 'uranium-fuel-cell', A2)], [via('k', 'v', 'uranium-235', undefined, 0), via('v', 'k', 'uranium-235', 0), via('v', 'f', 'uranium-235', 1)]);
r = belt({ outFirst: 0 }); near('belt loop with priority keeps running', m('k'), 60); near('and gives away its gain', r.links.get('v>f:uranium-235'), 1); r = belt(); near('without priority it runs down', m('k'), 0);
/* A ring of splitters, as on a main bus that returns to its start. What circulates does not matter; what leaves does. */
const ring = (lim, x) => run('base', [node('s', P, E, 2), split('v'), split('w', x), node('p', 'pipe', A2, lim)], [via('s', 'v', P, undefined, 0), via('v', 'w', P, 0, 0), via('w', 'v', P, 1, 1), via('w', 'p', P, 0)]);
r = ring(0.5); near('ring feeds a limited user', sent('w>p:' + P), 45); near('and backs up its source', r.nodes.get('s').outs[0].spare * 60, 30); r = ring(null); near('ring passes everything on', sent('w>p:' + P), 75); r = ring(0.5, { outFirst: 1 }); ok('ring that feeds itself first settles', !r.errors.length);
const shutRing = (ns, ls) => run('base', [split('v'), split('w'), ...ns], [via('v', 'w', P, 0, 0), via('w', 'v', P, 0, 1), ...ls]);
r = shutRing([node('p', 'pipe', A2, 0.5)], [via('w', 'p', P, 1)]); near('ring with no source makes nothing', sent('w>p:' + P), 0); near('so its user stops', m('p'), 0);
r = shutRing([node('s', P, E), node('p', 'pipe', A2, 0.5)], [via('s', 'v', P, undefined, 0), via('v', 'p', P, 1)]); near('ring with no exit takes nothing', sent('s>v:' + P), 45); near('and leaves no spare', r.nodes.get('w').outs[0].spare, 0);

/* No limit means no size, for a whole group or for one branch. */
r = run('base', [node('a', 'iron-plate', E), node('b', 'iron-gear-wheel', A2)], [link('a', 'b', 'iron-plate')]); ok('needs a limit', ['a', 'b'].every(i => r.nodes.get(i).problem === 'needs-limit' && !m(i)));
r = run('base', [node('a', 'iron-plate', E), node('b', 'iron-gear-wheel', A2, 1), node('c', 'pipe', A2)], [link('a', 'b', 'iron-plate'), link('a', 'c', 'iron-plate')]); ok('only the open branch is flagged', r.nodes.get('c').problem === 'needs-limit' && !r.nodes.get('a').problem); near('the rest is still sized', m('a'), 3 / 0.625);
/* Burner fuel is an input; hand-gathered things take crafts per second. */
r = run('base', [node('s', 'iron-plate', 'stone-furnace', 1), node('c', 'mine:coal', DRILL)], [link('c', 's', 'coal')]); near('furnace coal', r.links.get('c>s:coal'), 0.09 / 4); near('fuel power', r.total.fuelMW, 0.09);
r = run('base', [node('w', 'gather:wood', null, 2), node('p', 'wooden-chest', A2)], [link('w', 'p', 'wood')]); near('gathered wood', r.nodes.get('p').crafts, 1);
r = run('base', [node('x', 'no-such-recipe', null, 1)], []); ok('unknown recipe is flagged', r.nodes.get('x').problem === 'unavailable');

/* Random graphs, fixed seed. Balance is recomputed here from the raw recipes, not from the engine's own figures. */
const dice = rng(20261222), { rnd, pick } = dice, random = (D, size, loops) => randomGraph(D, size, loops, dice);
/* Put splitters into a graph: some links go through one, some pairs share one, and some splitters chain. */
function withSplitters(g) {
  const links = [], nodes = [...g.nodes], waiting = new Map(); let k = 0;
  const slot = () => rnd() < 0.4 ? null : rnd() < 0.5 ? 0 : 1, put = (l, fromSlot, toSlot) => links.push({ ...l, id: l.from + '>' + l.to + ':' + l.item, fromSlot, toSlot });
  for (const l of g.links) { const w = waiting.get(l.from + l.item); if (w) { put({ ...l, from: w }, 1); waiting.delete(l.from + l.item); continue; }
    if (rnd() < 0.5) { put(l); continue; } const v = split('v' + k++, { inFirst: slot(), outFirst: slot(), filter: rnd() < 0.1 ? l.item : '' }); nodes.push(v); put({ ...l, to: v.id }, undefined, 0); put({ ...l, from: v.id }, 0); waiting.set(l.from + l.item, v.id); }
  for (const [key, id] of waiting) if (rnd() < 0.3) { const item = key.slice(g.nodes.find(n => key.startsWith(n.id) && !/\d/.test(key[n.id.length])).id.length), to = nodes.find(n => isSplitter(n) && n.id !== id && links.some(l => l.to === n.id && l.item === item) && !links.some(l => l.to === n.id && l.toSlot === 1)); if (to) put({ from: id, to: to.id, item }, 1, 1); }
  return { nodes, links };
}
/* Splitters neither make nor lose anything, and a priority link is never short while the other still gets some. */
function splitterFault(g, R) {
  const has = (i, side, item) => R.nodes.get(i)[side].some(p => p.item === item), live = g.links.filter(l => has(l.from, 'outs', l.item) && has(l.to, 'ins', l.item)); // the generator also makes links that fit nothing, which count as no link
  for (const v of g.nodes.filter(isSplitter)) { const ins = live.filter(l => l.to === v.id), outs = live.filter(l => l.from === v.id), sum = l => l.reduce((s, x) => s + R.links.get(x.id), 0);
    for (const i of new Set(ins.map(l => l.item))) { const a = sum(ins.filter(l => l.item === i)), b = sum(outs.filter(l => l.item === i)); if (b > a + 1e-6 * Math.max(1, a)) return 'splitter makes ' + i; const open = outs.filter(l => l.item === i && passes(v, l.fromSlot, i)); if (open.length && a > b + 1e-6 * Math.max(1, a)) return 'splitter loses ' + i; }
    const first = v.filter ? null : outs.find(l => l.fromSlot === v.outFirst), other = first && outs.find(l => l !== first && l.item === first.item); if (other && R.links.get(other.id) > 1e-6) { const t = R.nodes.get(first.to); if (t.why === 'input' && t.short === first.item) return 'priority link is short'; } }
  return '';
}
let graphs = 0, unsettled = 0, busy = 0, sharedOut = 0; const by = { base: new Map(DATA.base.recipes.map(q => [q.id, q])), sa: new Map(DATA.sa.recipes.map(q => [q.id, q])) };
for (let k = 0; k < 3000; k++) { const mode = k % 2 ? 'sa' : 'base', D = DATA[mode], base = random(D, 3 + Math.floor(rnd() * 30), k % 3 > 0), g = k < 1500 ? base : withSplitters(base), R = run(mode, g.nodes, g.links); graphs++; if (R.errors.length) unsettled++; if (k >= 1500 && !R.errors.length) sharedOut += g.nodes.filter(isSplitter).length;
  const into = {}, from = {}; let bad = R.errors.length ? '' : splitterFault(g, R); const runs = i => R.nodes.get(i).splitter || R.nodes.get(i).cfg; for (const l of g.links) { if (!runs(l.from) || !runs(l.to)) continue; const v = R.links.get(l.id); if (!(v >= 0)) bad = 'negative link'; into[l.to + l.item] = (into[l.to + l.item] || 0) + v; from[l.from + l.item] = (from[l.from + l.item] || 0) + v; }
  for (const v of g.nodes) { const w = R.nodes.get(v.id), q = by[mode].get(v.recipe); if (!w.cfg) continue; if (w.crafts) busy++; const need = {}, made = {}; q.i.forEach(([i, a]) => need[i] = (need[i] || 0) + a * w.crafts); if (w.fuel) need[w.fuel] = (need[w.fuel] || 0) + w.fuelMW / D.fuels.find(f => f[0] === w.fuel)[1]; q.o.forEach(([i, a, p]) => made[i] = (made[i] || 0) + (a + p * w.cfg.prod) * w.crafts);
    const tol = 1e-6 * Math.max(1, w.crafts); if (v.limit !== null && w.machines > v.limit + tol) bad = 'over limit'; for (const i in need) if (into[v.id + i] !== undefined && Math.abs(into[v.id + i] - need[i]) > tol * Math.max(1, need[i])) bad = `${v.recipe} takes ${into[v.id + i]} ${i}, needs ${need[i]}`; for (const i in made) if ((from[v.id + i] || 0) > made[i] + tol * Math.max(1, made[i])) bad = `${v.recipe} sends more ${i} than it makes`; }
  ok('random graph ' + k, !bad, bad); }
ok('random graphs settle', unsettled <= graphs * 0.01, unsettled + ' did not'); ok('random graphs do something', busy > graphs * 2);

const speeds = []; for (let k = 0; k < 12; k++) { const g = random(DATA.sa, 200, k % 2), t = performance.now(), R = run('sa', g.nodes, g.links); speeds.push(performance.now() - t); ok('200 nodes settle', !R.errors.length); } speeds.sort((a, b) => a - b);
console.log(`flow: ${graphs} random graphs balanced, ${unsettled} refused as unsettled, ${busy} running nodes, ${sharedOut} splitters | 200 nodes: median ${speeds[6].toFixed(1)}ms, slowest ${speeds[11].toFixed(1)}ms`);
console.log(fail ? fail + ' FAILED of ' + n : 'all ' + n + ' checks passed'); process.exit(fail ? 1 : 0);
