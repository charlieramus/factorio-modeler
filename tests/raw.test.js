/* Raw inputs and build costs: the same answer as the planner for the same demand, and rows that add up to their total. */
import { readFileSync } from 'node:fs';
import { evaluate } from '../src/flow.js';
import { blank, clean } from '../src/doc.js';
import { autobuild } from '../src/autobuild.js';
import * as S from '../src/solver.js';
import { costOf, stats } from '../src/stats.js';
import { addUp, rawDrawn, rawItems, stillNeeded, workBack } from '../src/raw.js';
import { rng } from './random.js';
const load = m => JSON.parse(readFileSync(new URL('../src/data/' + m + '.json', import.meta.url), 'utf8')), DATA = { base: load('base'), sa: load('sa') }, show = process.argv.includes('--show');
let fail = 0, n = 0; const ok = (name, good, extra = '') => { n++; if (!good) { fail++; console.log('FAIL', name, extra); } }, near = (a, b) => Math.abs(a - b) <= 1e-5 * Math.max(1e-6, Math.abs(a), Math.abs(b)), alike = (name, a, b) => { const bad = [...new Set([...Object.keys(a), ...Object.keys(b)])].find(k => !near(a[k] || 0, b[k] || 0)); ok(name, !bad, `${bad}: ${a[bad]}, expected ${b[bad]}`); };
/* What the planner itself digs up, set up here by hand. */
const mined = (D, mode, planet, targets) => { const P = S.solve(D, { ...S.defaults(mode), planet, off: mode === 'sa' ? S.lockedFor(planet) : {}, recycle: planet === 'fulgora', targets }), out = {}; if (P.error) return null; for (const r of P.rows) if (['mine', 'gather', 'farm'].includes(r.kind)) for (const [i, a] of r.outs) out[i] = (out[i] || 0) + a; return { out, imports: P.imports, P }; };

/* By hand: an assembling machine 1 is 3 green circuits, 5 gears and 9 plates. Iron 3 + 10 + 9 = 22, copper 3 x 1.5 = 4.5. */
{ const w = workBack(DATA.base, blank(DATA.base, 'base').settings, { 'assembling-machine-1': 1 }); alike('assembling machine 1', w.raw, { 'iron-ore': 22, 'copper-ore': 4.5 }); ok('nothing stuck', !w.stuck.length); }
{ const b = rawItems(DATA.base, 'nauvis'), f = rawItems(DATA.sa, 'fulgora'), g = rawItems(DATA.sa, 'gleba'); ok('raw on Nauvis', ['iron-ore', 'water', 'crude-oil', 'wood', 'coal'].every(i => b.has(i)) && !['iron-plate', 'heavy-oil', 'steam'].some(i => b.has(i)), [...b]); ok('raw on Fulgora', f.has('scrap') && f.has('heavy-oil') && !f.has('iron-ore'), [...f]); ok('raw on Gleba', g.has('yumako') && g.has('jellynut'), [...g]); }

/* The drawn factory, the same factory with only its last machine left, and the planner all need the same raw items. */
let built = 0; for (const [mode, planet, items] of [['base', 'nauvis', ['processing-unit', 'automation-science-pack', 'low-density-structure', 'rocket-fuel', 'electric-furnace', 'chemical-science-pack', 'plastic-bar', 'iron-plate']], ['sa', 'nauvis', ['processing-unit', 'flying-robot-frame', 'speed-module-2']], ['sa', 'vulcanus', ['metallurgic-science-pack', 'electronic-circuit']]]) for (const item of items) { const D = DATA[mode], d = blank(D, mode); d.settings.planet = planet;
  const raws = rawItems(D, planet), r = autobuild(D, d, { item, rate: 1.5 }); if (r.error) { ok(item, false, r.error); continue; } built++; const doc = clean(D, mode, { ...d, nodes: r.nodes, links: r.links }), want = mined(D, mode, planet, [{ id: item, rate: 1.5 }]), t = stats(D, doc, evaluate(D, doc, doc.settings)), drawn = Object.fromEntries(rawDrawn(t, raws).map(e => [e.id, e.rate]));
  alike(`${item} on ${planet}, as drawn`, drawn, want.out); alike('and nothing else is needed', stillNeeded(t, raws), want.imports); if (show) console.log(item, planet, drawn);
  const last = clean(D, mode, { ...d, nodes: r.nodes.filter(v => v.aim === item) }), u = stats(D, last, evaluate(D, last, last.settings)), need = stillNeeded(u, raws), w = workBack(D, last.settings, need), direct = Object.fromEntries(rawDrawn(u, raws).map(e => [e.id, e.rate]));
  const own = mined(D, mode, planet, Object.entries(need).map(([id, rate]) => ({ id, rate }))); alike(`${item}, worked back as the planner does`, w.raw, own ? own.out : {}); alike(`${item}, down to raw from the last machine`, addUp([{ id: 0, n: 1 }], () => Object.fromEntries([...new Set([...Object.keys(direct), ...Object.keys(w.raw)])].map(i => [i, (direct[i] || 0) + (w.raw[i] || 0)]))), want.out); }

/* Something that cannot be made here is listed as itself, and does not spoil the rest. */
{ const D = DATA.sa, s = blank(D, 'sa').settings, w = workBack(D, s, { 'tungsten-plate': 2, 'iron-plate': 3 }); ok('tungsten is stuck', w.stuck.length > 0 && w.stuck.every(e => /tungsten/.test(e.id) && e.n > 0 && /Nauvis/.test(e.why)), JSON.stringify(w)); ok('iron is not', near(w.raw['iron-ore'], 3), JSON.stringify(w.raw));
  const v = workBack(D, s, { 'lava': 2, 'iron-plate': 3 }); ok('neither is it beside a fluid', near(v.raw['iron-ore'], 3) && v.stuck.some(e => e.id === 'lava' && near(e.n, 2) && e.why), JSON.stringify(v)); same('nothing asked', workBack(D, s, {}), { raw: {}, stuck: [] }); }
function same(name, a, b) { ok(name, JSON.stringify(a) === JSON.stringify(b), JSON.stringify(a)); }

/* Rows of machines, modules and beacons add up to the total, in parts and in raw items. */
const { rnd, pick } = rng(8); let checked = 0; for (let k = 0; k < 60; k++) { const mode = k % 2 ? 'sa' : 'base', D = DATA[mode], mods = Object.keys(D.modules), q = () => mode === 'sa' ? pick([null, 1, 3]) : null, doc = clean(D, mode, { nodes: Array.from({ length: 6 }, (_, i) => ({ id: 'n' + (i + 1), recipe: pick(['iron-gear-wheel', 'electronic-circuit', 'iron-plate', 'plastic-bar']), limit: +(rnd() * 9).toFixed(2), quality: q(), mods: Array.from({ length: 4 }, () => rnd() < 0.3 ? null : [pick(mods), q()]), beacons: rnd() < 0.5 ? [{ n: 1 + Math.floor(rnd() * 8), q: q(), mods: [['speed-module-2', q()], null] }] : [] })) });
  const R = evaluate(D, doc, doc.settings), t = stats(D, doc, R), all = [...t.build, ...t.fit], unit = new Map(), raw = id => { if (!unit.has(mode + id)) { const w = workBack(D, doc.settings, { [id]: 1 }); unit.set(mode + id, { ...w.raw, ...Object.fromEntries(w.stuck.map(e => [e.id, (w.raw[e.id] || 0) + e.n])) }); } return unit.get(mode + id); };
  alike('parts match the sidebar ' + k, addUp(all, id => costOf(D, id)), Object.fromEntries(t.cost.map(e => [e.id, e.n]))); for (const parts of [id => costOf(D, id), raw]) { const sum = {}; for (const e of all) for (const [i, a] of Object.entries(addUp([e], parts))) sum[i] = (sum[i] || 0) + a; checked += all.length; alike('rows add up ' + k, sum, addUp(all, parts)); }
  /* Counted again from the nodes: each rounds up on its own. */
  const made = { machines: 0, modules: 0, beacons: 0 }; for (const v of doc.nodes) { const r = R.nodes.get(v.id), many = Math.ceil(r.machines - 1e-6), l = r.cfg.load; made.machines += many; made.modules += many * (l.mods.filter(Boolean).length + l.beacons.reduce((s, g) => s + g.n * g.mods.filter(Boolean).length, 0)); made.beacons += many * l.beacons.reduce((s, g) => s + g.n, 0); }
  const sum = l => l.reduce((s, e) => s + e.n, 0); same('counts ' + k, [sum(t.build), sum(t.fit.filter(e => e.id !== 'beacon')), sum(t.fit.filter(e => e.id === 'beacon'))], [made.machines, made.modules, made.beacons]); }
console.log(`raw: ${built} factories match the planner, drawn in full and down to their last machine; ${checked} rows add up`); console.log(fail ? fail + ' FAILED of ' + n : 'all ' + n + ' checks passed'); process.exit(fail ? 1 : 0);
