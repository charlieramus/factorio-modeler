/* Blueprint strings: nothing lost on a round trip, old ones updated, bad ones refused. Strings exported from the game go in tests/blueprints/ as .txt and are checked too. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { deflateSync, inflateSync } from 'node:zlib';
import { blueprints, fromString, modern, toString, versionOf } from '../src/blueprint.js';
let fail = 0, n = 0; const ok = (name, good, extra = '') => { n++; if (!good) { fail++; console.log('FAIL', name, extra); } }, same = (name, a, b) => ok(name, JSON.stringify(a) === JSON.stringify(b), `\n  ${JSON.stringify(a)?.slice(0, 300)}\n  ${JSON.stringify(b)?.slice(0, 300)}`);
/* Packed by Node's zlib, not by our own code, so reading is tested on its own. */
const pack = v => '0' + deflateSync(typeof v === 'string' ? v : JSON.stringify(v), { level: 9 }).toString('base64'), unpack = s => JSON.parse(inflateSync(Buffer.from(s.slice(1), 'base64')).toString());
const V11 = 281479275675648, V20 = 562949955518465, bp = (entities, version = V20, more = {}) => ({ blueprint: { item: 'blueprint', label: 'x', entities, version, ...more } });

same('version 1.1', versionOf({ version: V11 }), [1, 1, 61]); same('version 2.0.28', versionOf({ version: V20 }), [2, 0, 32]); same('no version', versionOf({}), null);

/* Unknown fields, modded buildings, wires, unicode and odd numbers all survive. */
const rich = bp([{ entity_number: 1, name: 'modded-thing', position: { x: -0.5, y: 1e-7 }, tags: { deep: [{ a: null, b: false }] }, 'strange key': 4294967295 }, { entity_number: 2, name: 'stack-inserter', position: { x: 1.5, y: 2 }, direction: 12 }], V20, { wires: [[1, 5, 2, 5]], label: 'žluťoučký 工厂 🏭', 'snap-to-grid': { x: 2, y: 2 } });
const got = await fromString(pack(rich)); same('read keeps all', got.data, rich); same('write keeps all', unpack(await toString(got.data)), rich); same('read back', (await fromString(await toString(rich))).data, rich);
same('bare JSON', (await fromString('\n ' + JSON.stringify(rich))).data, rich); same('line breaks', (await fromString(pack(rich).replace(/(.{40})/g, '$1\r\n'))).data, rich);
const proto = '{"blueprint":{"entities":[{"name":"a","__proto__":{"bad":1}}],"version":281479275675648}}', p = await fromString(pack(proto)); same('odd key kept', unpack(await toString(p.data)), JSON.parse(proto)); modern(p.data.blueprint); ok('prototype untouched', {}.bad === undefined);

/* Books, with one inside another, a planner and an empty slot. */
const book = { blueprint_book: { item: 'blueprint-book', label: 'A', active_index: 0, version: V20, blueprints: [{ index: 0, ...bp([], V20, { label: 'one' }) }, { index: 3, deconstruction_planner: {} }, { index: 4, blueprint_book: { label: 'B', blueprints: [{ index: 0, ...bp([{ name: 'lab' }], V11, { label: 'two' }) }] } }, null] } }, b = await fromString(pack(book));
same('book list', b.found.map(v => [v.label, v.path, v.books, v.count]), [['one', [0], ['A'], 0], ['two', [2, 0], ['A', 'B'], 1]]); same('book kept', unpack(await toString(b.data)), book);

/* 1.1 to 2.x. */
const was = bp([{ name: 'stack-inserter', direction: 6 }, { name: 'stack-filter-inserter', filters: [{ index: 1, name: 'effectivity-module-2' }] }, { name: 'filter-inserter' }, { name: 'straight-rail', direction: 7 }, { name: 'assembling-machine-3', recipe: 'fill-water-barrel', items: { 'effectivity-module': 2, 'efficiency-module': 1 } }, { name: 'train-stop', station: 'stack-inserter', tags: { name: 'stack-inserter' } }, { name: 'logistic-chest-requester', request_filters: [{ index: 1, name: 'straight-rail', count: 5 }] }, null], V11, { label: 'filter-inserter' }).blueprint, before = JSON.stringify(was), now = modern(was), E = now.blueprint.entities;
same('renamed', E.slice(0, 7).map(e => e.name), ['bulk-inserter', 'bulk-inserter', 'fast-inserter', 'legacy-straight-rail', 'assembling-machine-3', 'train-stop', 'requester-chest']); same('directions', [E[0].direction, E[3].direction, E[1].direction], [12, 14, undefined]);
ok('filters on', E[1].use_filters && E[2].use_filters && !('use_filters' in E[0])); same('names inside', [E[1].filters[0].name, E[4].recipe, E[4].items], ['efficiency-module-2', 'water-barrel', { 'efficiency-module': 3 }]);
same('player text left alone', [now.blueprint.label, E[5].station, E[5].tags.name], ['filter-inserter', 'stack-inserter', 'stack-inserter']); same('rail item keeps its name', E[6].request_filters[0].name, 'straight-rail'); same('what is still old', now.old, ['items', 'request_filters']);
ok('original untouched', JSON.stringify(was) === before); ok('twice is once', JSON.stringify(modern(now.blueprint).blueprint) === JSON.stringify(now.blueprint)); same('2.x stack inserter is left alone', modern(rich.blueprint).blueprint, rich.blueprint);
/* Every new name is one the game data knows, where it covers that kind of thing. */
const sa = readFileSync(new URL('../src/data/sa.json', import.meta.url), 'utf8'); for (const k of ['stack-inserter', 'filter-inserter', 'stack-filter-inserter', 'empty-barrel', 'fusion-reactor-equipment', 'used-up-uranium-fuel-cell', 'logistic-chest-buffer', 'effectivity-module-3', 'fill-sulfuric-acid-barrel']) { const to = modern({ version: V11, entities: [{ recipe: k }] }).blueprint.entities[0].recipe; ok('known: ' + to, to !== k && sa.includes(`"${to}"`)); }

/* Refused, each with a sentence and never a crash. */
const says = async (name, s, part) => { const r = await fromString(s); ok(name, r.error?.includes(part) && !r.data, r.error); }, good = pack(rich);
for (const [name, s] of [['empty', ''], ['not text', 5], ['words', 'hello there'], ['cut short', good.slice(0, -30)], ['not packed', '0' + btoa('{"blueprint":{}}')], ['not JSON', pack('nope')], ['array', pack([])], ['null', pack('null')], ['no blueprint', pack({ a: 1 })], ['wrong shape', pack({ blueprint: [] })], ['very deep', pack('{"blueprint":{"a":' + '['.repeat(1e5) + ']'.repeat(1e5) + '}}')], ['a share link', 'q1YqU7IqKSpN1VFKLkksSVWyio6tBQA']]) await says(name, s, 'not a blueprint string');
await says('newer format', '1' + good.slice(1), 'newer'); await says('planner', pack({ deconstruction_planner: {} }), 'deconstruction planner'); await says('upgrade', pack({ upgrade_planner: {} }), 'upgrade planner'); await says('empty book', pack({ blueprint_book: { blueprints: [] } }), 'no blueprints'); await says('long text', '0' + 'A'.repeat(9e6), 'too large');
const bomb = pack('{"blueprint":{"label":"' + 'a'.repeat(7e7) + '"}}'); ok('bomb is small', bomb.length < 2e5); await says('unfolds too far', bomb, 'too large');
for (const v of [{ blueprint: { entities: 5, version: 'x' } }, { blueprint: { entities: { a: 1 }, version: V11, icons: 3, schedules: 'no' } }]) { const r = await fromString(pack(v)); ok('odd fields', r.found?.[0].count === 0 && !!modern(r.found[0].blueprint)); }

/* Strings from the game, or any folder given as an argument. */
const dir = process.argv[2] || new URL('./blueprints/', import.meta.url); let files = 0, prints = 0, things = 0;
if (existsSync(dir)) for (const f of readdirSync(dir).filter(f => f.endsWith('.txt'))) { const s = readFileSync(process.argv[2] ? dir + '/' + f : new URL(f, dir), 'utf8').trim(), r = await fromString(s); files++; if (r.error) { ok(f, false, r.error); continue; } same(f, unpack(await toString(r.data)), s[0] === '{' ? JSON.parse(s) : unpack(s)); for (const v of r.found) { prints++; things += v.count; const m = modern(v.blueprint).blueprint; ok(f + ' directions', list(m.entities).every(e => e.direction === undefined || e.direction >= 0 && e.direction < 16)); } }
function list(v) { return Array.isArray(v) ? v : []; }
console.log(`${n - fail} of ${n} blueprint checks passed; ${files} real strings, ${prints} blueprints, ${things} buildings`); process.exit(fail ? 1 : 0);
