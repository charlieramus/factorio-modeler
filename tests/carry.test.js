/* What belts carry: inserters, drills, chests, machines and filters. Every layout is checked facing all four ways. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fromString } from '../src/blueprint.js';
import { clean, gameOf, see, tell } from '../src/builddoc.js';
import { size, turn } from '../src/tiles.js';
import { carry, origins, path, sourceOf, spotOf, unknown } from '../src/trace.js';
const load = f => JSON.parse(readFileSync(new URL('../src/data/' + f + '.json', import.meta.url), 'utf8')), L = load('layout-sa'), LB = load('layout-base'), DATA = { base: load('base'), sa: load('sa') };
let fail = 0, n = 0; const ok = (name, good, extra = '') => { n++; if (!good) { fail++; console.log('FAIL', name, extra); } }, same = (name, a, b) => ok(name, JSON.stringify(a) === JSON.stringify(b), `\n  ${JSON.stringify(a)}\n  ${JSON.stringify(b)}`);
const WAY = { '^': 0, '>': 4, v: 8, '<': 12 }, V20 = 562949955518465;
/* A building by its top left tile. An inserter's sign is the way it moves things. */
const put = (name, x, y, way = '^', more = {}) => { const d = name.endsWith('inserter') ? (WAY[way] + 8) % 16 : WAY[way], [w, h] = size(L.buildings[name], d); return { name, position: { x: x + w / 2, y: y + h / 2 }, direction: d, ...more }; };
const belt = (x, y, way, len = 1, name = 'transport-belt') => { const [dx, dy] = { '^': [0, -1], '>': [1, 0], v: [0, 1], '<': [-1, 0] }[way]; return Array.from({ length: len }, (_, k) => put(name, x + dx * k, y + dy * k, way)); };
const chest = (x, y, more) => put('iron-chest', x, y, '^', more), arm = (x, y, way, more, name = 'inserter') => put(name, x, y, way, more), am = (x, y, recipe, name = 'assembling-machine-2') => put(name, x, y, '^', { recipe });
const spun = (es, d) => es.map(e => { const [x, y] = turn([e.position.x, e.position.y], d); return { ...e, position: { x, y }, direction: (e.direction + d) % 16 }; });
const at = (x, y, d) => spotOf(...turn([x, y], d).map(v => v + 0));
/* `said` is by the spot as drawn, before turning. */
function four(name, es, check, said = {}) { es = es.flat(Infinity); for (const d of [0, 4, 8, 12]) { const doc = clean({ blueprint: { version: V20, entities: spun(es, d) }, said: Object.fromEntries(Object.entries(said).map(([k, v]) => [at(...k.split(',').map(Number), d), v])) }), c = carry(L, DATA, see(L, doc), doc.said); check(c, `${name}, turned ${d}`, d, k => es.findIndex((_, i) => i === k)); } }
/* What is on a belt, as [left, right], with every unknown thing as "?". */
const items = (m, c) => [...new Set([...m.keys()].filter(i => !unknown(i) || !c.sources[sourceOf(i)].idle).map(i => unknown(i) ? i[0] : i))].sort().join('+'), on = (c, k) => c.t.nodes.get(k).slice(0, 2).map(p => items(c.has[p], c)), box = (c, k) => items(c.has[c.boxes.get(k)], c), gets = (c, k) => items(c.has[c.machines.get(k).in], c), gives = (c, k) => items(c.has[c.machines.get(k).out], c), lacks = (c, k) => c.needs.filter(v => v.m === k).map(v => [v.item, v.from.length]);

/* Lanes an inserter drops on. Belt first, then a chest full of coal and the inserter. */
const COAL = { '0.5,0.5': [['coal']] }, drop = (way, extra = []) => [chest(0, 0), arm(0, 1, 'v'), belt(0, 2, way), extra];
four('across, going right', drop('>'), (c, s) => same(s, on(c, 2), ['', 'coal']), COAL); four('across, going left', drop('<'), (c, s) => same(s, on(c, 2), ['coal', '']), COAL);
four('away', drop('v'), (c, s) => same(s, on(c, 2), ['', 'coal']), COAL); four('towards', drop('^'), (c, s) => same(s, on(c, 2), ['', 'coal']), COAL);
/* On a bend the inside is the far side, wherever the inserter stands. */
four('bend, from its back', [chest(0, 0), arm(0, 1, 'v'), belt(0, 2, 'v'), belt(-1, 2, '>')], (c, s) => same(s, on(c, 2), ['', 'coal']), COAL); four('bend, from its side', [chest(-2, 2), arm(-1, 2, '>'), belt(0, 2, '^'), belt(1, 2, '<')], (c, s) => same(s, on(c, 2), ['', 'coal']), { '-1.5,2.5': [['coal']] });
four('long', [chest(0, 0), arm(0, 2, 'v', {}, 'long-handed-inserter'), belt(0, 4, '>')], (c, s) => same(s, on(c, 2), ['', 'coal']), COAL);
four('onto an underground', [chest(0, 0), arm(0, 1, 'v'), put('underground-belt', 0, 2, '>', { type: 'input' }), put('underground-belt', 3, 2, '>', { type: 'output' })], (c, s) => same(s, on(c, 3), ['', 'coal']), COAL);
four('onto half a splitter', [chest(0, 0), arm(0, 1, 'v'), put('splitter', 0, 2, '>'), belt(1, 2, '>'), belt(1, 3, '>')], (c, s) => same(s, [on(c, 3), on(c, 4)], [['?', '?+coal'], ['?', '?+coal']]), COAL);
four('takes from both lanes', [belt(0, 0, '>', 3), arm(1, 1, 'v'), chest(1, 2)], (c, s) => same(s, [box(c, 4), c.sources.length], ['coal+stone', 1]), { '0.5,0.5': [['coal'], ['stone']] });
four('only what comes after', [belt(0, 2, '>', 5), chest(2, 0), arm(2, 1, 'v'), arm(0, 3, 'v'), chest(0, 4), arm(4, 3, 'v'), chest(4, 4)], (c, s) => same(s, [box(c, 8), box(c, 10)], ['?', '?+coal']), { '2.5,0.5': [['coal']] });

four('taken off before anything is put on', [belt(0, 2, '>', 5), arm(1, 1, '^'), am(0, -2, 'iron-gear-wheel'), arm(3, 1, 'v'), chest(3, 0), arm(3, 3, '^'), chest(3, 4)], (c, s) => same(s, [lacks(c, 6), c.sources.find(v => v.kind === 'entrance').guess], [[['iron-plate', 1]], [['iron-plate'], ['iron-plate']]]));

/* Filters. */
const sift = more => [chest(0, 0), arm(0, 1, 'v', more), chest(0, 2)], TWO = { '0.5,0.5': [['coal', 'stone']] };
four('no filter', sift(), (c, s) => same(s, box(c, 2), 'coal+stone'), TWO); four('whitelist', sift({ use_filters: true, filters: [{ index: 1, name: 'coal' }] }), (c, s) => same(s, box(c, 2), 'coal'), TWO); four('blacklist', sift({ use_filters: true, filter_mode: 'blacklist', filters: [{ index: 1, name: 'coal' }] }), (c, s) => same(s, box(c, 2), 'stone'), TWO);
four('unknown past a filter', sift({ use_filters: true, filters: [{ index: 1, name: 'coal' }] }), (c, s) => same(s, [box(c, 2), c.sources[0].guess], ['coal', [['coal']]]));
four('filtered splitter', [belt(0, 0, '>'), put('splitter', 1, 0, '>', { output_priority: 'left', filter: { name: 'coal' } }), belt(2, 0, '>'), belt(2, 1, '>')], (c, s) => same(s, [on(c, 2), on(c, 3)], [['coal', ''], ['', 'stone']]), { '0.5,0.5': [['coal'], ['stone']] });

/* Red science from two belts: gears on the near one, copper from the far one by long inserters. */
const red = [belt(0, 0, '>', 9), belt(0, 1, '>', 9), am(1, 3, 'automation-science-pack'), am(5, 3, 'automation-science-pack'), arm(1, 2, 'v'), arm(2, 2, 'v', {}, 'long-handed-inserter'), arm(5, 2, 'v'), arm(6, 2, 'v', {}, 'long-handed-inserter'), arm(2, 6, 'v'), arm(6, 6, 'v'), belt(0, 7, '>', 9)];
four('red science', red, (c, s) => { same(s, [gets(c, 18), lacks(c, 18), on(c, 26 + 6)], ['copper-plate+iron-gear-wheel', [], ['', 'automation-science-pack']]); const { make } = origins(c, c.t.nodes.get(32)[1], 'automation-science-pack'); same(s + ', from', make.sort(), [18, 19]); }, { '0.5,0.5': [['copper-plate'], ['copper-plate']], '0.5,1.5': [['iron-gear-wheel'], ['iron-gear-wheel']] });
four('red science, not told', red, (c, s) => { const g = c.sources.filter(v => v.guess).map(v => v.guess); ok(s, g.length === 2 && g.every(v => v[0][0] === v[1][0]) && g.map(v => v[0][0]).sort().join() === 'copper-plate,iron-gear-wheel', JSON.stringify(g)); same(s + ', nothing is certain', c.needs.every(v => v.from.length > 0), true); });
/* Smelting, with ore and coal sharing a belt. */
const smelt = [belt(0, 0, '>', 6), arm(1, 1, 'v'), put('stone-furnace', 1, 2), arm(1, 4, 'v'), belt(0, 5, '>', 6), arm(4, 1, 'v'), put('stone-furnace', 4, 2), arm(4, 4, 'v')], ORE = [['iron-ore'], ['coal']];
four('smelting', smelt, (c, s) => { same(s, [gets(c, 7), lacks(c, 7), on(c, 14)], ['coal+iron-ore', [], ['', 'iron-plate']]); const l = path(c, c.t.nodes.get(14)[1], 'iron-plate'); same(s + ', the way there', [l[0].i, c.who[l[0].p], l.at(-1).i], ['iron-ore', 0, 'iron-plate']); }, { '0.5,0.5': ORE });
four('smelting for a machine', [smelt, arm(5, 6, 'v'), am(4, 7, 'iron-gear-wheel')], (c, s) => { const g = c.sources.find(v => v.guess); same(s, [c.sources.filter(v => v.guess).length, g.guess.flat().sort()], [1, ['coal', 'iron-ore']]); });
four('a filter keeps the coal out', [smelt.flat(), arm(3, 1, 'v', { use_filters: true, filters: [{ name: 'coal' }] }), put('stone-furnace', 2, 2)], (c, s) => same(s, lacks(c, 19), [['smelt', 0]]), { '0.5,0.5': ORE });
/* Straight from one machine to the next. */
four('direct', [am(0, 0, 'copper-cable'), arm(1, 3, 'v'), am(0, 4, 'electronic-circuit'), chest(1, 8), arm(1, 7, '^')], (c, s) => same(s, [gets(c, 2), lacks(c, 2)], ['copper-cable+iron-plate', []]), { '1.5,8.5': [['iron-plate', 'stone']] });
four('a machine takes only what it wants', [chest(0, 0), arm(0, 1, 'v'), am(-1, 2, 'iron-gear-wheel')], (c, s) => same(s, [gets(c, 2), lacks(c, 2)], ['', [['iron-plate', 0]]]), COAL);
four('over the ground', [chest(0, 0), arm(0, 1, 'v'), arm(0, 3, 'v'), chest(0, 4)], (c, s) => same(s, box(c, 3), 'coal'), COAL); four('from lab to lab', [chest(1, 0), arm(1, 1, 'v'), put('lab', 0, 2), arm(1, 5, 'v'), put('lab', 0, 6)], (c, s) => same(s, [gets(c, 4), lacks(c, 4)], ['automation-science-pack', []]), { '1.5,0.5': [['automation-science-pack', 'coal']] });
four('drill onto a belt', [put('electric-mining-drill', 0, 0, 'v'), belt(0, 3, '>', 4), put('electric-mining-drill', 0, 4, '^')], (c, s) => { same(s, [on(c, 4), c.sources.filter(v => v.kind === 'drill').map(v => v.list)], [['?', '?'], [[0, 5]]]); ok(s + ', no way in', !c.sources.some(v => v.kind === 'entrance')); });
four('drills, told once', [put('electric-mining-drill', 0, 0, 'v'), belt(0, 3, '>', 4), put('electric-mining-drill', 0, 4, '^')], (c, s) => same(s, on(c, 4), ['stone', 'stone']), { '1.5,5.5': [['stone']] });
four('a drill into a furnace', [put('burner-mining-drill', 0, 0, 'v'), put('stone-furnace', 0, 2)], (c, s) => same(s, [gets(c, 1), gives(c, 1)], ['?', '~'])); four('a recycler', [chest(0, 6), arm(0, 5, '^'), put('recycler', 0, 1, '^'), belt(0, 0, '>', 3)], (c, s) => ok(s, on(c, 5).join('').includes('iron-plate') && gets(c, 2) === 'iron-gear-wheel', on(c, 5) + gets(c, 2)), { '0.5,6.5': [['iron-gear-wheel']] });
four('loaders', [chest(0, 0), put('loader', 0, 1, 'v', { type: 'output' }), belt(0, 3, 'v', 2), put('loader', 0, 5, 'v', { type: 'input' }), chest(0, 7)], (c, s) => same(s, box(c, 5), 'coal'), COAL);

/* Ways in. */
four('a loop finishes', [belt(0, 0, '>', 2), belt(2, 0, 'v', 2), belt(2, 2, '<', 2), belt(0, 2, '^', 2), chest(1, 4), arm(1, 3, '^')], (c, s) => same(s, [on(c, 0), c.sources.length], [['', 'coal'], 1]), { '1.5,4.5': [['coal']] });
four('turned the wrong way', [belt(0, 0, '>', 2), belt(2, 0, '^'), belt(3, 0, '>', 3)], (c, s) => same(s, [c.cuts.map(v => [v.k, v.by]), on(c, 4), c.sources.length], [[[3, 2]], ['', ''], 1])); four('one missing', [belt(0, 0, '>', 2), belt(3, 0, '>', 3)], (c, s) => same(s, [c.cuts.map(v => [v.k, v.by]), on(c, 3)], [[[2, 1]], ['', '']]));
four('said to be empty', [belt(0, 0, '>', 3), arm(2, 1, 'v'), am(1, 2, 'iron-gear-wheel')], (c, s) => same(s, [on(c, 2), lacks(c, 4)], [['', ''], [['iron-plate', 0]]]), { '0.5,0.5': [[], []] }); four('one lane said', [belt(0, 0, '>', 3)], (c, s) => same(s, on(c, 2), ['coal', '?']), { '0.5,0.5': [['coal'], null] });
four('requester', [put('requester-chest', 0, 0, '^', { request_filters: { sections: [{ index: 1, filters: [{ index: 1, name: 'iron-plate', count: 50 }] }] } }), arm(0, 1, 'v'), am(-1, 2, 'iron-gear-wheel')], (c, s) => same(s, lacks(c, 2), []));

/* Saying and taking back, and nonsense. */
{ const d = clean({ blueprint: { entities: [] } }); tell(d, '0.5,0.5', [['coal'], null]); same('said', clean(JSON.parse(JSON.stringify(d))).said, { '0.5,0.5': [['coal'], null] }); tell(d, '0.5,0.5', [null, null]); same('taken back', d, { blueprint: {  entities: [] } }); same('nonsense', clean({ blueprint: {}, said: { x: [['a']], '1,1': 'no', '2,2': [[5, '?1', 'coal', 'coal']], '3,3': [null], __proto__: [['a']] } }), { blueprint: {}, said: { '2,2': [['coal']] } }); }
for (const e of [{ filters: 'x' }, { filters: [null, 5] }, { request_filters: 5 }, { request_filters: { sections: [null, { filters: 5 }] } }, { infinity_settings: [] }]) { const doc = clean({ blueprint: { version: V20, entities: [chest(0, 0, e), arm(0, 1, 'v', e), chest(0, 2, e), null, { name: 'no-such', position: { x: 0.5, y: 3.5 } }] } }); ok('odd ' + JSON.stringify(e), carry(L, DATA, see(L, doc)).sources.length === 1); }

/* Things that must hold for any build: nothing is anywhere without a way there that began somewhere. */
function sound(c, name) { let bad = 0; c.has.forEach((m, p) => { for (const i of m.keys()) { const l = path(c, p, i); if (l.at(-1).p !== p || l.length > c.has.length + 2) bad++; } }); ok(name + ' is sound', !bad, bad); }
const big = []; for (let r = 0; r < 25; r++) for (let k = 0; k < 10; k++) big.push(...red.flat().map(e => ({ ...e, position: { x: e.position.x + k * 9, y: e.position.y + r * 9 } }))); while (big.length < 8000) big.push(put('pipe', big.length, 400));
const bigDoc = clean({ blueprint: { version: V20, entities: big.slice(0, 8000) } }), five = clean({ blueprint: { version: V20, entities: big.slice(0, 5000) } }), times = []; for (let k = 0; k < 7; k++) { const s = see(L, { ...five }), t0 = performance.now(), c = carry(L, DATA, s); times.push(performance.now() - t0); if (!k) sound(c, 'large'); } ok('is quick', times.sort((a, b) => a - b)[3] < 400, times[3]); sound(carry(L, DATA, see(L, bigDoc)), 'larger');

const dir = process.argv[2] || new URL('./blueprints/', import.meta.url); let prints = 0, slow = [0, ''], certain = 0, asked = 0;
if (existsSync(dir)) for (const f of readdirSync(dir).filter(f => f.endsWith('.txt'))) for (const v of (await fromString(readFileSync(process.argv[2] ? dir + '/' + f : new URL(f, dir), 'utf8'))).found || []) { const s = see(L, clean({ blueprint: v.blueprint })), mode = gameOf(DATA, LB, s), t0 = performance.now(), c = carry(L, DATA, s, {}, mode), ms = performance.now() - t0; prints++; if (ms > slow[0]) slow = [ms, `${v.label} (${s.list.length})`]; sound(c, v.label); const l = c.needs.filter(q => !q.from.length); certain += l.length; asked += c.needs.length - l.length; if (process.argv[3] && l.length) console.log(f, v.path.join('.'), v.label, l.length, [...new Set(l.map(q => s.list[q.m].name + ': ' + q.item))].slice(0, 4).join(', ')); }
console.log(`${n - fail} of ${n} carry checks passed; 5000 buildings in ${times[3].toFixed(0)} ms; real: ${prints} blueprints, slowest ${slow[0].toFixed(0)} ms ${slow[1]}, ${certain} wants with nothing to bring them, ${asked} that may come from outside`); process.exit(fail ? 1 : 0);
