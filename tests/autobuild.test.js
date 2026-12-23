/* Auto-build: every item on every planet, drawn on the canvas and worked out again by the flow engine, against the planner's own counts. Optional argument: mode/planet, and which part of how many, as 1/3. */
import { readFileSync } from 'node:fs';
import { evaluate } from '../src/flow.js';
import { blank, prune } from '../src/doc.js';
import { autobuild } from '../src/autobuild.js';
import { layout } from '../src/layout.js';
const load = m => JSON.parse(readFileSync(new URL('../src/data/' + m + '.json', import.meta.url), 'utf8')), DATA = { base: load('base'), sa: load('sa'), aai: load('aai'), kr2: load('kr2') }, only = process.argv[2], show = process.argv.includes('--show'), [part, parts] = (process.argv.find(a => /^\d+\/\d+$/.test(a)) || '1/1').split('/').map(Number);
let fail = 0, n = 0; const ok = (name, good, extra = '') => { n++; if (!good) { fail++; console.log('FAIL', name, extra); } };
const build = (mode, planet, ask) => { const D = DATA[mode], d = blank(D, mode); d.settings.planet = planet; const r = autobuild(D, d, ask); if (r.error) return r; const next = prune(D, { ...d, nodes: r.nodes, links: r.links }); return { ...r, doc: next, R: evaluate(D, next, next.settings) }; };
const report = [];
for (const mode in DATA) for (const planet in DATA[mode].planets) { if (only && only !== mode + '/' + planet) continue;
  const D = DATA[mode]; const late = new Set(D.late?.recipes), slowOnes = new Set(D.late?.machines), whys = {}; let built = 0, refused = 0, one = 0, pins = 0, slow = 0, nodes = 0, apart = 0;
  for (const [k, id] of Object.keys(D.items).entries()) { if (D.items[id].h || id === 'fluid-unknown' || k % parts !== part - 1) continue; const t = performance.now(), r = build(mode, planet, { item: id, rate: 1 }); slow = Math.max(slow, performance.now() - t); if (r.error) { refused++; ok('a reason is given for ' + id, r.error.length > 20); (whys[r.error.replace(D.items[id].n, 'It')] ||= []).push(id); continue; }
    built++; nodes += r.rows.length; if (r.limited <= 1) one++; pins += r.limited; if (r.apart.length) apart++;
    const bad = r.rows.find(v => { const w = r.R.nodes.get(v.n.id), got = v.n.machine ? w.machines : w.crafts, want = v.r.machines || v.r.crafts; return !(Math.abs(got - want) <= 1e-5 * Math.max(1e-6, want)); });
    ok(`${mode} ${planet} ${id} matches the planner`, !bad && !r.R.errors.length, bad ? `${bad.r.id} got ${r.R.nodes.get(bad.n.id).machines} want ${bad.r.machines}` : r.R.errors[0]);
    /* In a mod pack: nothing is only destroyed, nothing goes a way that comes much later than the ordinary one, and a late machine only does what no other can. */
    if (D.late) { ok(`${id} without disposal`, r.rows.every(v => v.r.kind !== 'void')); const odd = r.rows.find(v => late.has(v.r.id) || (slowOnes.has(v.r.cfg.mid) && v.r.cfg.all.some(m => !slowOnes.has(m)))); ok(`${id} the ordinary way`, !odd, odd && odd.r.id + ' ' + odd.r.cfg.mid); }
    /* The product comes out, and nothing is missing but what the planner brings in. */
    const made = r.R.total.spare[id] || 0; if (!r.apart.length) { ok(`${id} comes out`, made > 1 - 1e-5, made); for (const i in r.R.total.missing) ok(`${id} is short of ${i}`, r.plan.imports[i] && Math.abs(r.plan.imports[i] - r.R.total.missing[i]) < 1e-4 * Math.max(1, r.plan.imports[i]), r.R.total.missing[i] + ' vs ' + r.plan.imports[i]); }
    const at = new Map(r.doc.nodes.map(v => [v.id, v])); for (const a of r.doc.nodes) for (const b of r.doc.nodes) if (a.id < b.id && Math.abs(a.x - b.x) < 140 && Math.abs(a.y - b.y) < 114) ok(`${id} nodes do not overlap`, false, a.recipe + ' ' + b.recipe); ok('placed', at.size === r.rows.length); }
  if (D.late) for (const why in whys) console.log(`${why} ${whys[why].join(', ')}`);
  console.log(`${mode} ${planet}: ${built} built, ${refused} refused with a reason | ${one} need one limit, ${(pins / Math.max(1, nodes) * 100).toFixed(1)}% of ${nodes} nodes have one | ${apart} have an item both made and brought in | slowest ${slow.toFixed(0)}ms`); }

if (!only || only === 'base/nauvis') {
  /* The set quoted in the log. */
  for (const [mode, planet, item, rate] of [['base', 'nauvis', 'electronic-circuit', 1], ['base', 'nauvis', 'processing-unit', 1], ['base', 'nauvis', 'plastic-bar', 5], ['base', 'nauvis', 'uranium-235', 1 / 60], ['base', 'nauvis', 'rocket-fuel', 1], ['sa', 'vulcanus', 'metallurgic-science-pack', 1], ['sa', 'gleba', 'agricultural-science-pack', 1], ['sa', 'fulgora', 'electromagnetic-science-pack', 1]]) { const r = build(mode, planet, { item, rate }); ok(item + ' builds', !r.error, r.error); if (r.error) continue;
    if (show) console.log(`${mode} ${planet} ${item} ${rate}/s, ${r.limited} limits: ` + r.rows.map(v => { const w = r.R.nodes.get(v.n.id); return `${v.r.id} ${(v.r.machines || v.r.crafts).toFixed(3)}/${(v.n.machine ? w.machines : w.crafts).toFixed(3)}`; }).join(', ')); }
  /* Things supplied from elsewhere stay red, at the rate the planner says. */
  let r = build('base', 'nauvis', { item: 'electronic-circuit', rate: 1, given: ['iron-plate', 'copper-plate'] }); ok('supplied items are not built', r.rows.length === 2 && Math.abs(r.R.total.missing['iron-plate'] - 1) < 1e-9 && Math.abs(r.R.total.missing['copper-plate'] - 1.5) < 1e-9);
  for (const [ask, word] of [[{ item: 'iron-plate', rate: 1, given: ['iron-plate'] }, 'supplied from elsewhere'], [{ item: 'crude-oil', rate: 1 }, 'on Fulgora']]) { const q = build('sa', 'fulgora', ask); ok('refusal explains itself', q.error && q.error.includes(word), q.error); }
  /* Feeding a red input: the new chain takes its size from what it feeds, and follows it. */
  const D = DATA.base, d = blank(D, 'base'); d.nodes.push({ id: 'n1', recipe: 'electronic-circuit', machine: 'assembling-machine-2', limit: 2, x: 0, y: 0, in: '' }); const gap = evaluate(D, d, d.settings).total.missing['copper-cable'];
  r = autobuild(D, d, { item: 'copper-cable', rate: gap, join: [{ id: 'n1' }] }); const next = prune(D, { ...d, nodes: r.nodes, links: r.links }), R = evaluate(D, next, next.settings), at = id => R.nodes.get(next.nodes.find(v => v.recipe === id).id).machines;
  ok('red input is fed', !R.total.missing['copper-cable'] && r.limited === 0, r.limited); const cable = at('copper-cable'); next.nodes[0].limit = 4; const S = evaluate(D, next, next.settings); ok('and follows its user', Math.abs(S.nodes.get(next.nodes.find(v => v.recipe === 'copper-cable').id).machines - 2 * cable) < 1e-9); ok('source document untouched', d.nodes.length === 1 && !d.links.length);
  /* Layout: links run left to right, and separate factories stay apart. */
  const box = id => ({ id, w: 140, h: 114 }), P = layout(['a', 'b', 'c', 'd', 'e', 'x', 'y'].map(box), [['a', 'b'], ['a', 'c'], ['b', 'd'], ['c', 'd'], ['d', 'a'], ['d', 'e'], ['x', 'y']].map(([from, to]) => ({ from, to }))); ok('left to right', P.get('a').x < P.get('b').x && P.get('b').x < P.get('d').x && P.get('b').x === P.get('c').x); ok('parts apart', P.get('x').y >= P.get('d').y + 114);
}
console.log(fail ? fail + ' FAILED of ' + n : 'all ' + n + ' checks passed'); process.exit(fail ? 1 : 0);
