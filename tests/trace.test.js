/* Belts followed lane by lane. Every layout is checked facing all four ways. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fromString, modern } from '../src/blueprint.js';
import { clean, see } from '../src/builddoc.js';
import { size, turn } from '../src/tiles.js';
import { around, beltsOf, reach, trace } from '../src/trace.js';
const L = JSON.parse(readFileSync(new URL('../src/data/layout-sa.json', import.meta.url), 'utf8')); let fail = 0, n = 0;
const ok = (name, good, extra = '') => { n++; if (!good) { fail++; console.log('FAIL', name, extra); } }, same = (name, a, b) => ok(name, JSON.stringify(a) === JSON.stringify(b), `${JSON.stringify(a)} is not ${JSON.stringify(b)}`);
const WAY = { '^': 0, '>': 4, v: 8, '<': 12 }, put = (name, x, y, way, more = {}) => { const d = WAY[way], [w, h] = size(L.buildings[name], d); return { name, position: { x: x + w / 2, y: y + h / 2 }, direction: d, ...more }; };
const U = 'underground-belt', under = (x, y, way, type, name = U) => put(name, x, y, way, { type }), split = (x, y, way, more) => put('splitter', x, y, way, more);
/* A picture of plain belts, with other pieces added after. Belts are numbered in reading order. */
const draw = (rows, ...more) => [...rows.flatMap((r, y) => [...r].flatMap((c, x) => WAY[c] === undefined ? [] : [put('transport-belt', x, y, c)])), ...more];
const spun = (es, d) => es.map(e => { const [x, y] = turn([e.position.x, e.position.y], d); return { ...e, position: { x, y }, direction: (e.direction + d) % 16 }; });
const four = (name, es, check) => { for (const d of [0, 4, 8, 12]) check(trace(L, spun(es, d)), `${name}, turned ${d}`); };
/* Which lanes of building b can be reached from a lane of building a: "" none, "0", "1" or "01". For a splitter, only its way out counts. */
const goes = (t, a, l, b) => { const s = reach(t, t.nodes.get(a).filter(k => t.lane[k] === l && (t.nodes.get(a).length < 5 || t.nodes.get(a).indexOf(k) % 4 < 2))); return [0, 1].filter(m => t.nodes.get(b).some(k => s.has(k) && t.lane[k] === m)).join(''); };
const both = (t, a, b) => [goes(t, a, 0, b), goes(t, a, 1, b)], why = l => l.map(v => [v.e, v.why]);

four('straight', draw(['>>>']), (t, s) => { same(s, both(t, 0, 2), ['0', '1']); same(s + ' runs', t.runs.map(r => r.nodes.length), [3, 3]); same(s + ' ends', [why(t.starts), why(t.ends)], [[[0, 'open']], [[2, 'open']]]); });
four('curve from the left', draw(['v ', '>>']), (t, s) => same(s, both(t, 0, 1), ['0', '1']));
four('curves keep lanes', draw(['>v', ' >']), (t, s) => { same(s, both(t, 0, 2), ['0', '1']); same(s + ' run', t.runs.length, 2); });
four('side-load from the left', draw([' v ', '>>>']), (t, s) => { same(s, both(t, 0, 3), ['0', '0']); same(s + ' main', both(t, 1, 3), ['0', '1']); });
four('side-load from the right', draw(['>>>', ' ^ ']), (t, s) => same(s, both(t, 3, 2), ['1', '1']));
four('two sides, none behind', draw(['v', '>', '^']), (t, s) => { same(s, [both(t, 0, 1), both(t, 2, 1)], [['0', '0'], ['1', '1']]); same(s + ' starts', why(t.starts), [[0, 'open'], [2, 'open']]); });
four('head on', draw(['><']), (t, s) => { same(s, [both(t, 0, 1), both(t, 1, 0)], [['', ''], ['', '']]); same(s + ' ends', t.ends.length, 2); });
four('a gap', draw(['> >']), (t, s) => same(s, both(t, 0, 1), ['', '']));

four('underground', draw(['>    >'], under(1, 0, '>', 'input'), under(4, 0, '>', 'output')), (t, s) => { same(s, both(t, 0, 1), ['0', '1']); same(s + ' pair', [t.pairs.get(2), t.pairs.get(3)], [3, 2]); same(s + ' one run', t.runs.length, 2); });
four('underground at full reach', [under(0, 0, '>', 'input'), under(5, 0, '>', 'output')], (t, s) => same(s, t.pairs.get(0), 1));
four('underground too far', [under(0, 0, '>', 'input'), under(6, 0, '>', 'output')], (t, s) => same(s, [t.pairs.size, why(t.ends), why(t.starts)], [0, [[0, 'lone'], [1, 'open']], [[0, 'open'], [1, 'lone']]]));
four('other tier and crossing do not block', [under(0, 2, '>', 'input'), under(4, 2, '>', 'output'), under(1, 2, '>', 'input', 'fast-underground-belt'), under(3, 2, '>', 'output', 'fast-underground-belt'), under(2, 2, '^', 'input')], (t, s) => same(s, [t.pairs.get(0), t.pairs.get(2), t.pairs.has(4)], [1, 3, false]));
four('the nearer entrance wins', [under(0, 0, '>', 'input'), under(1, 0, '>', 'input'), under(3, 0, '>', 'output')], (t, s) => same(s, [t.pairs.has(0), t.pairs.get(1)], [false, 2]));
/* Going east, a belt from the north has its left lane on the east side. An entrance is open at the west, an exit at the east. */
four('side of an entrance', draw(['v'], under(0, 1, '>', 'input'), under(2, 1, '>', 'output')), (t, s) => same(s, both(t, 0, 2), ['', '0']));
four('side of an exit', draw(['  v'], under(0, 1, '>', 'input'), under(2, 1, '>', 'output')), (t, s) => same(s, both(t, 0, 2), ['0', '']));
four('other side of an entrance', draw(['', '', '^'], under(0, 1, '>', 'input'), under(2, 1, '>', 'output')), (t, s) => same(s, both(t, 0, 2), ['1', '']));
four('behind an exit', draw([' >'], under(2, 0, '>', 'output')), (t, s) => same(s, both(t, 0, 1), ['', '']));

const SP = more => draw(['> >', '> >'], split(1, 0, '>', more));
four('splitter', SP(), (t, s) => { for (const a of [0, 2]) for (const b of [1, 3]) same(`${s} ${a} to ${b}`, both(t, a, b), ['0', '1']); });
four('splitter filter', SP({ output_priority: 'left', filter: { name: 'coal' } }), (t, s) => { const rule = b => t.into[t.nodes.get(b)[0]].flatMap(o => t.into[o].map(i => t.out[i].find(v => v.to === o))).map(v => [v.only?.name, v.not?.name]); same(s, [rule(1), rule(3)], [[['coal', undefined], ['coal', undefined]], [[undefined, 'coal'], [undefined, 'coal']]]); });
four('priority alone does not filter', SP({ output_priority: 'right' }), (t, s) => ok(s, t.out.flat().every(v => !v.only && !v.not)));
four('splitter, one side used', draw(['> >'], split(1, 0, '>')), (t, s) => same(s, [why(t.starts), why(t.ends)], [[[0, 'open'], [2, 'half']], [[1, 'open'], [2, 'half']]]));
four('splitter from the side', draw([' v'], split(1, 1, '>')), (t, s) => same(s, both(t, 0, 1), ['', '']));

const ring = draw(['>>v', '^ v', '^<<']);
four('loop', ring, (t, s) => { same(s, [t.runs.length, t.runs.every(r => r.loop && r.nodes.length === 8), t.starts.length, t.ends.length], [2, true, 0, 0]); same(s + ' around', [around(t, 0).up.size, around(t, 0).down.size], [7, 7]); });
four('loop with a way in', draw(['>>>v', ' ^ v', ' ^<<']), (t, s) => { ok(s, t.runs.every(r => !r.loop) && t.runs.flatMap(r => r.nodes).length === t.own.length); /* The loop comes back in from the right, so what began on the left lane ends up on both. */ same(s + ' enters', both(t, 0, 5), ['01', '1']); });
const four4 = draw(['^^^^', '    ', '^  ^', '    ', '^^^^'], split(0, 3, '^'), split(2, 3, '^'), split(1, 2, '^'), split(0, 1, '^'), split(2, 1, '^'));
four('4 to 4', four4, (t, s) => { for (let a = 6; a < 10; a++) for (let b = 0; b < 4; b++) same(`${s} ${a} to ${b}`, both(t, a, b), ['0', '1']); });
{ const t = trace(L, draw(['>>>', ' ^ '])); same('up and down', [[...around(t, 3).up], [...around(t, 3).down].sort(), [...around(t, 1).up].sort()], [[], [1, 2], [0, 3]]); }
{ const s = see(L, clean({ blueprint: { version: 562949955518465, entities: [{ name: 'no-place' }, ...draw(['>>>', ' ^ ']), put('iron-chest', 5, 5, '^')] } })), t = beltsOf(L, s); same('from a build', [[...around(t, 3).down].sort(), [...around(t, 1).up].sort(), t.nodes.has(4), beltsOf(L, s) === t], [[1, 2], [0, 3], false, true]); }
ok('bad input', trace(L, [null, 5, {}, { name: '__proto__' }, { name: U }, { name: U, position: { x: 'a', y: 0 } }, { name: U, position: { x: 0, y: 0 }, direction: 2 }, { name: 'transport-belt', position: { x: 1e300, y: 0 } }]).own.length === 0); ok('no list', trace(L, 'x').runs.length === 0);

/* What must hold for any build: links agree both ways, every node is in one run, and runs follow the links. */
const sound = (t, name) => ok(name, t.out.every((o, a) => o.every(v => t.into[v.to].includes(a))) && t.runs.reduce((s, r) => s + r.nodes.length, 0) === t.own.length && t.runs.every(r => r.nodes.every((a, k) => !k || t.out[r.nodes[k - 1]][0].to === a)));
const big = []; for (let y = 0; y < 50; y++) for (let x = 0; x < 100; x++) big.push(x % 10 === 5 && y % 2 === 0 ? split(x, y, '>') : x % 10 === 5 ? null : put('transport-belt', x, y, x % 10 === 8 && y % 5 ? '^' : '>')); const five = big.filter(Boolean); while (five.length < 5000) five.push(put('transport-belt', five.length, 60, '>'));
const times = []; for (let k = 0; k < 9; k++) { const t0 = performance.now(), t = trace(L, five); times.push(performance.now() - t0); if (!k) sound(t, 'large'); }

const dir = process.argv[2] || new URL('./blueprints/', import.meta.url); let prints = 0, belts = 0, pair = 0, lone = 0;
if (existsSync(dir)) for (const f of readdirSync(dir).filter(f => f.endsWith('.txt'))) for (const v of (await fromString(readFileSync(process.argv[2] ? dir + '/' + f : new URL(f, dir), 'utf8'))).found || []) { const t = trace(L, modern(v.blueprint).blueprint.entities); if (!t.own.length) continue; prints++; belts += t.nodes.size; sound(t, v.label); pair += t.pairs.size; const l = [...t.starts, ...t.ends].filter(x => x.why === 'lone').length; lone += l; if (l) console.log(`      ${l} undergrounds without a partner in "${v.label}"`); }
console.log(`${n - fail} of ${n} trace checks passed; ${five.length} buildings in ${times.slice().sort((a, b) => a - b)[4].toFixed(1)} ms, first time ${times[0].toFixed(1)} ms; real: ${prints} blueprints, ${belts} belt pieces, ${pair} undergrounds joined, ${lone} alone`); process.exit(fail ? 1 : 0);
