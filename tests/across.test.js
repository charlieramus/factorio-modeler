/* Auto-build over several planets: the sections, machines and links that come of a plan, worked out again by the flow engine. */
import { readFileSync } from 'node:fs';
import { evaluate } from '../src/flow.js';
import { blank, clean, prune, survey, things } from '../src/doc.js';
import { size } from '../src/layout.js';
import { grounded, places } from '../src/place.js';
import { buildOver, seatOf } from '../src/across.js';
import { autobuild } from '../src/autobuild.js';
import { makers, spread } from '../src/spread.js';
import { stats } from '../src/stats.js';
import { perPlanet, workOut } from '../src/raw.js';
const D = JSON.parse(readFileSync(new URL('../src/data/sa.json', import.meta.url), 'utf8')), fresh = (planet = 'nauvis') => { const d = blank(D, 'sa'); d.settings.planet = planet; return d; };
let fail = 0, n = 0; const ok = (name, good, extra = '') => { n++; if (!good) { fail++; console.log('FAIL', name, extra); } }, near = (a, b, tol = 1e-5) => Math.abs(a - b) <= tol * Math.max(1e-6, Math.abs(a), Math.abs(b));
const canon = v => JSON.stringify(v, (k, o) => o && typeof o === 'object' && !Array.isArray(o) ? Object.fromEntries(Object.entries(o).sort(([a], [b]) => a < b ? -1 : 1)) : o);
const flat = (R, item) => R.total.missing[item] || 0;

function check(name, S, doc, B, before = doc) {
  const d = B.doc, R = evaluate(D, d, d.settings), at = places(d), add = new Set(B.rows.map(v => v.n.id)); ok(name + ' settles', !R.errors.length, R.errors[0]); ok(name + ' matches the plan', !B.off && B.rows.every(({ r, n }) => near(n.machine ? R.nodes.get(n.id).machines : R.nodes.get(n.id).crafts, r.machines || r.crafts)), `${B.off} off`);
  ok(name + ': prune and clean change nothing', canon(prune(D, structuredClone(d)).links) === canon(d.links) && canon(clean(D, 'sa', d)) === canon(d)); ok(name + ': no fluid flies', !grounded(D, d).size);
  ok(name + ': every planet once', S.parts.every(p => at(B.seats[p.planet]).planet === p.planet) && new Set(Object.values(B.seats)).size === S.parts.length); ok(name + ': every recipe on its planet', B.rows.every(v => at(v.n.in).planet === S.parts[v.k].planet));
  /* What crosses is what was planned. */
  for (const v of S.sends) { const got = d.links.filter(l => l.item === v.item && add.has(l.from) && add.has(l.to)).filter(l => { const of = id => at(d.nodes.find(n => n.id === id).in).planet; return of(l.from) === v.from && of(l.to) === v.to; }).reduce((t, l) => t + R.links.get(l.id), 0); ok(`${name}: ${v.item} to ${v.to}`, near(got, v.rate), got + ' ' + v.rate); }
  ok(name + ': nothing that was there moved', things(before).every(v => { const w = things(d).find(z => z.id === v.id); return w && w.x === v.x && w.y === v.y && w.in === v.in; }));
  for (const lvl of new Set([...Object.values(B.seats), ''])) { const seen = survey(d, R, lvl), l = things(d).filter(v => v.in === lvl && v.id[0] !== 't').map(v => ({ id: v.id, x: v.x, y: v.y, ...(v.id[0] === 'g' ? size(seen.boxes.get(v.id), 'section') : { w: 140, h: 114 }) })); for (const a of l) for (const b of l) if (a.id < b.id && !(B.crowded && things(before).some(v => v.id === a.id) && things(before).some(v => v.id === b.id)) && a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) ok(`${name}: ${a.id} and ${b.id} overlap in ${lvl || 'the main factory'}`, false); }
  return R;
}
/* The planner's own mines, planet by planet, against what the sidebar says the drawn factory needs. */
const rawsOf = (S, doc, R, name) => { const all = perPlanet(D, doc, R); for (const p of S.parts) { const want = {}; for (const r of p.plan.rows) if (['mine', 'gather', 'farm'].includes(r.kind)) for (const [i, a] of r.outs) want[i] = (want[i] || 0) + a; const e = all.get(p.planet), got = Object.fromEntries(e.drawn.map(v => [v.id, v.rate])); ok(`${name}: raw items of ${p.planet}`, [...new Set([...Object.keys(want), ...Object.keys(got)])].every(i => near(want[i] || 0, got[i] || 0, 1e-4) || Math.abs((want[i] || 0) - (got[i] || 0)) < 1e-6), JSON.stringify([want, got])); ok(`${name}: nothing else on ${p.planet}`, Object.values(e.need).every(v => v < 1e-5), JSON.stringify(e.need)); } };
/* An argument from 1 to 3 takes a third of the items, so that they can run side by side. The rest runs with the first. */
const share = +process.argv[2] || 0, mine = k => !share || k % 3 === share - 1; let turn = 0;
let slow = 0, many = 0; const run = (doc, ask, o = {}) => { const S = spread(D, { ...doc.settings, planet: ask.home || doc.settings.planet }, { rate: 1, ...ask }); if (S.error) return { S }; const t = performance.now(), B = buildOver(D, doc, S, o); slow = Math.max(slow, performance.now() - t); return { S, B }; };
/* Every item that takes several planets, from an empty factory. */
for (const item in D.items) { if (D.items[item].h || item === 'fluid-unknown') continue; const doc = fresh(), was = JSON.stringify(doc), S = mine(turn++) ? spread(D, doc.settings, { item, rate: 1 }) : { error: 'not in this share' }; if (S.error || S.parts.length < 2) continue; many++; const { B } = run(doc, { item }), R = check(item, S, doc, B); ok(item + ' comes out', near(R.total.spare[item] || 0, 1, 1e-4), R.total.spare[item]); ok(item + ' lacks nothing', !Object.keys(R.total.missing).length, JSON.stringify(R.total.missing)); ok('source untouched', JSON.stringify(doc) === was); rawsOf(S, B.doc, R, item);
  ok(item + ': the main factory is not left empty', B.rows.some(v => v.n.in === '') && B.fresh.length === S.parts.length - 1); }

/* Sections that are there are used, and what is in them stays. */
{ const doc = fresh(); doc.nodes.push({ id: 'n1', recipe: 'iron-gear-wheel', machine: 'assembling-machine-2', limit: 2, x: 0, y: 0, in: '' }, { id: 'n2', recipe: 'mine:tungsten-ore', limit: 1, x: 40, y: 80, in: 'g1' }); doc.outposts.push({ id: 'g1', name: 'Tungsten', planet: 'vulcanus', x: 300, y: 0, in: '' }, { id: 'g2', name: 'Another', planet: 'vulcanus', x: 600, y: 0, in: '' }); const d = clean(D, 'sa', doc), { S, B } = run(d, { item: 'quantum-processor' }); check('beside what is there', S, d, B);
  ok('Vulcanus is not added again', B.seats.vulcanus === 'g1' && B.doc.outposts.filter(g => g.planet === 'vulcanus').length === 2 && B.seats.nauvis === '' && B.fresh.length === 3); const again = run(B.doc, { item: 'promethium-science-pack' }); check('and once more', again.S, B.doc, again.B); ok('only the platform is new', again.B.fresh.length === 1);
  const from = run(d, { item: 'quantum-processor', home: 'vulcanus' }, { level: 'g2' }); check('from inside a section', from.S, d, from.B); ok('the open section is used', from.B.seats.vulcanus === 'g2' && from.S.sends.some(v => v.item === 'processing-unit' && v.from === 'vulcanus')); ok('seats', seatOf(d, 'g2', 'vulcanus') === 'g2' && seatOf(d, '', 'vulcanus') === 'g1' && seatOf(d, 'g1', 'nauvis') === '' && seatOf(d, '', 'gleba') === null); }
/* An empty factory with no part in it goes where the product is made. One with machines stays. */
{ const { B } = run(fresh(), { item: 'cryogenic-science-pack' }); ok('goes to Aquilo', B.doc.settings.planet === 'aquilo' && B.fresh.length === 1); const d = fresh(); d.nodes.push({ id: 'n1', recipe: 'pipe', machine: 'assembling-machine-2', limit: 1, x: 0, y: 0, in: '' }); const c = clean(D, 'sa', d), r = run(c, { item: 'holmium-plate' }); check('one planet beside another', r.S, c, r.B); ok('stays on Nauvis', r.B.doc.settings.planet === 'nauvis' && r.B.fresh.length === 1); }
/* A red input is fed from another planet, and follows what it feeds. */
{ const d = clean(D, 'sa', { settings: { planet: 'nauvis' }, nodes: [{ id: 'n1', recipe: 'artillery-turret', machine: 'assembling-machine-3', limit: 1, x: 0, y: 0 }] }), R0 = evaluate(D, d, d.settings), short = flat(R0, 'tungsten-plate'), { S, B } = run(d, { item: 'tungsten-plate', rate: short, home: 'vulcanus', at: { 'tungsten-plate': 'vulcanus' } }, { join: [{ id: 'n1' }] }), R = evaluate(D, B.doc, B.doc.settings);
  ok('red input', short > 0); ok('left of what it feeds', B.doc.outposts.every(g => g.x + 200 < 0)); ok('offered from where it is from', makers(D, d.settings, 'tungsten-plate').join() === 'vulcanus' && makers(D, d.settings, 'lithium-plate').includes('aquilo') && !makers(D, d.settings, 'fusion-plasma').length); ok('is fed', !flat(R, 'tungsten-plate') && B.fresh.length === 1 && B.doc.settings.planet === 'nauvis' && !B.off, JSON.stringify(R.total.missing)); const c = structuredClone(B.doc); c.nodes[0].limit = 3; const T = evaluate(D, c, c.settings), plate = B.rows.find(v => v.r.id === 'tungsten-plate').n.id; ok('and follows', near(T.nodes.get(plate).machines, 3 * R.nodes.get(plate).machines) && !flat(T, 'tungsten-plate')); }
/* Moves and supplied items build too. */
for (const o of [{ at: { 'processing-unit': 'vulcanus' } }, { at: { 'speed-module-3': 'nauvis' }, item: 'speed-module-3' }, { given: ['superconductor'] }]) { const d = fresh(), { S, B } = run(d, { item: 'quantum-processor', ...o }); const R = check('with ' + JSON.stringify(o), S, d, B); if (o.given) ok('supplied stays red', near(flat(R, 'superconductor'), 2 / 3)); }
ok('a single planet is untouched by all this', !autobuild(D, fresh(), { item: 'processing-unit', rate: 1 }).error);
console.log(`across: ${many} items over several planets, slowest ${slow.toFixed(0)}ms`); console.log(fail ? fail + ' FAILED of ' + n : 'all ' + n + ' checks passed'); process.exit(fail ? 1 : 0);
