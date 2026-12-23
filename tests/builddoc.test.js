/* Builds: nothing in a blueprint is lost, and what is read from it is checked. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fromString, toString } from '../src/blueprint.js';
import { bounds, clean, gameOf, see, tally } from '../src/builddoc.js';
const load = f => JSON.parse(readFileSync(new URL('../src/data/' + f + '.json', import.meta.url), 'utf8')), L = load('layout-sa'), B = load('layout-base'), DATA = { base: load('base'), sa: load('sa') };
let fail = 0, n = 0; const ok = (name, good, extra = '') => { n++; if (!good) { fail++; console.log('FAIL', name, extra); } }, same = (name, a, b) => ok(name, JSON.stringify(a) === JSON.stringify(b), `\n  ${JSON.stringify(a)?.slice(0, 400)}\n  ${JSON.stringify(b)?.slice(0, 400)}`);
const V11 = 281479275675648, V20 = 562949955518465, at = (x, y) => ({ x, y }), doc = (entities, version = V20) => clean({ blueprint: { item: 'blueprint', entities, version } });

/* Everything survives, understood or not, there and back through a string. */
const rich = { item: 'blueprint', label: 'žluťoučký 工厂', version: V20, wires: [[1, 5, 2, 5]], schedules: [{ odd: true }], tiles: [{ name: 'landfill', position: at(1, 2) }], entities: [{ entity_number: 1, name: 'mod-thing', position: at(-0.5, 0.5), tags: { a: [null] } }, { name: 5 }, 'junk', { entity_number: 2, name: 'inserter', position: at(1.5, 0.5), direction: 4, control_behavior: { x: 1 } }] };
const d = clean({ blueprint: rich }), before = JSON.stringify(d); same('clean keeps all', d.blueprint, rich); same('a saved build comes back', clean(JSON.parse(before)), d); same('a string of it', (await fromString(await toString(d))).data.blueprint, rich);
const s = see(L, d); same('read', s.list.map(v => [v.i, v.name, !!v.b, v.d]), [[0, 'mod-thing', false, 0], [3, 'inserter', true, 4]]); same('unknown', [...s.unknown], [['mod-thing', 1]]); ok('odd', s.odd === 2); ok('reading changes nothing', JSON.stringify(d) === before); ok('read once', see(L, d) === s);

/* Anything at all makes a build, and a bad field is only that field. */
for (const v of [null, 5, 'x', [], {}, { blueprint: 3 }, { blueprint: [] }, { blueprint: { entities: { a: 1 } } }, { blueprint: { entities: 'no' } }, { blueprint: { entities: [null, 0, [], {}, { name: 'lab' }, { name: 'lab', position: at('1', 2) }, { name: 'lab', position: at(1e300, 0) }, { name: '', position: at(1, 1) }] } }]) ok('junk ' + JSON.stringify(v), see(L, clean(v)).list.length === 0);
let deep = {}; for (let k = 0; k < 1e4; k++) deep = { deep }; same('too deep', clean({ blueprint: deep }), { blueprint: {} });
const bad = see(L, doc([{ name: 'lab', position: at(1.5, 1.5), direction: 'up', recipe: 7, quality: {}, items: 'none' }, { name: 'lab', position: at(1.5, 1.5), direction: 99, recipe: { name: 'x'.repeat(999) }, items: [null, { id: 3 }, { id: { name: 'speed-module' }, items: { in_inventory: 'x' } }] }, { name: '__proto__', position: at(0, 0) }, { name: 'constructor', position: at(0, 0) }])); same('bad fields', bad.list.map(v => [v.d, v.recipe, v.q, v.items, !!v.b]), [[0, '', 'normal', [], true], [0, '', 'normal', [], true], [0, '', 'normal', [], false], [0, '', 'normal', [], false]]);

/* Modules in both spellings, and 1.1 names and directions. */
same('1.1', see(L, doc([{ name: 'stack-inserter', position: at(0.5, 0.5), direction: 2 }, { name: 'assembling-machine-3', position: at(1.5, 1.5), recipe: 'fill-water-barrel', items: { 'effectivity-module': 2 } }], V11)).list.map(v => [v.name, v.d, v.recipe, v.items]), [['bulk-inserter', 4, '', []], ['assembling-machine-3', 0, 'water-barrel', [{ name: 'efficiency-module', q: 'normal', n: 2 }]]]);
const two = see(L, doc([{ name: 'beacon', position: at(1.5, 1.5), items: [{ id: { name: 'speed-module', quality: 'rare' }, items: { in_inventory: [{ inventory: 1, stack: 0 }, { inventory: 1, stack: 1 }] } }, { id: { name: 'speed-module' }, items: { in_inventory: [{ inventory: 1, stack: 2, count: 3 }] } }] }])); same('2.x', two.list[0].items, [{ name: 'speed-module', q: 'rare', n: 2 }, { name: 'speed-module', q: 'normal', n: 3 }]);

/* Boxes: turned buildings, and rails, which do not follow the grid. */
same('boxes', see(L, doc([{ name: 'steam-engine', position: at(2.5, 1.5), direction: 4 }, { name: 'splitter', position: at(1, 0.5) }, { name: 'splitter', position: at(0.5, 1), direction: 12 }])).list.map(v => v.box), [[0, 0, 5, 3], [0, 0, 2, 1], [0, 0, 1, 2]]);
const [r] = see(L, doc([{ name: 'straight-rail', position: at(1, 1), direction: 2 }])).list; same('slanted rail', r.box, [0, 0, 2, 2]); same('1.1 curve', see(L, doc([{ name: 'curved-rail', position: at(4, 4) }], V11)).list[0].box, [2, 1, 5, 8]); same('bounds', bounds(see(L, doc([{ name: 'lab', position: at(1.5, 1.5) }, { name: 'pipe', position: at(-3.5, 9.5) }])).list), [-4, 0, 3, 10]);
same('tally', tally(see(L, doc([{ name: 'pipe', position: at(0, 0) }, { name: 'lab', position: at(0, 0) }, { name: 'pipe', position: at(0, 0) }]))), [['pipe', 2], ['lab', 1]]);

/* Which game. */
const game = e => gameOf(DATA, B, see(L, doc([{ name: 'inserter', position: at(0, 0) }, { position: at(0, 0), ...e }]))); same('game', [{ name: 'lab' }, { name: 'a-mod' }, { name: 'biolab' }, { name: 'lab', quality: 'rare' }, { name: 'assembling-machine-2', recipe: 'iron-gear-wheel' }, { name: 'assembling-machine-2', recipe: 'tungsten-carbide' }, { name: 'lab', items: { 'speed-module': 1 } }, { name: 'lab', items: { 'quality-module': 1 } }].map(game), ['base', 'base', 'sa', 'sa', 'base', 'sa', 'base', 'sa']);

/* Strings from the game, or any folder given as an argument. */
const dir = process.argv[2] || new URL('./blueprints/', import.meta.url); let prints = 0, real = 0, odd = 0, slow = 0;
if (existsSync(dir)) for (const f of readdirSync(dir).filter(f => f.endsWith('.txt'))) for (const v of (await fromString(readFileSync(process.argv[2] ? dir + '/' + f : new URL(f, dir), 'utf8'))).found || []) { const was = JSON.stringify(v.blueprint), c = clean({ blueprint: v.blueprint }), t = performance.now(), q = see(L, c); slow = Math.max(slow, performance.now() - t); prints++; real += q.list.length; odd += [...q.unknown.values()].reduce((a, b) => a + b, 0); ok(f + ' kept', JSON.stringify(c.blueprint) === was); ok(f + ' all read', q.odd === 0 && q.list.length === v.count, `${q.odd} odd`); }
console.log(`${n - fail} of ${n} build checks passed; ${prints} real blueprints, ${real} buildings, ${odd} modded, slowest read ${slow.toFixed(0)} ms`); process.exit(fail ? 1 : 0);
