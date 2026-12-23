/* Loadouts: mixed modules and beacons, quality overrides and the game's limits, worked by hand from the wiki's formulas. */
import { readFileSync } from 'node:fs';
import { evaluate, nodeConfig, recipe } from '../src/flow.js';
import { clean, drop, grab, prune } from '../src/doc.js';
import { fit, keepLoad, loadOf } from '../src/loadout.js';
import { beaconFits, moduleFits } from '../src/solver.js';
import { fromLink, pack, toLink } from '../src/share.js';
import { stats } from '../src/stats.js';
import { rng } from './random.js';
const load = m => JSON.parse(readFileSync(new URL('../src/data/' + m + '.json', import.meta.url), 'utf8')), DATA = { base: load('base'), sa: load('sa') }, show = process.argv.includes('--show');
let fail = 0, n = 0; const ok = (name, good, extra = '') => { n++; if (!good) { fail++; console.log('FAIL', name, extra); } }, near = (name, a, b, tol = 1e-9) => { if (show) console.log(name, a); ok(name, Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a}, expected ${b}`); }, same = (name, a, b) => ok(name, JSON.stringify(a) === JSON.stringify(b), `\n  ${JSON.stringify(a)}\n  ${JSON.stringify(b)}`);
const one = (mode, v, settings = {}) => clean(DATA[mode], mode, { settings, nodes: [{ id: 'n1', limit: 1, ...v }] }), cfg = (mode, d) => nodeConfig(DATA[mode], d.nodes[0], d.settings), P = t => t + '-module-3';

/* 1. Assembling machine 3 (speed 1.25, 375 kW, drain 12.5): 2 productivity 3, 1 speed 3, 1 efficiency 3.
      Speed 1.25 x (1 - 2x0.15 + 0.5) = 1.5. Productivity 2x10% = 20%. Power 375 x (1 + 2x0.8 + 0.7 - 0.5) + 12.5 = 1062.5 kW. */
{ const c = cfg('base', one('base', { recipe: 'electronic-circuit', machine: 'assembling-machine-3', mods: [[P('productivity'), null], [P('speed'), null], [P('productivity'), null], [P('efficiency'), null]] })); near('1 speed', c.speed, 1.5); near('1 productivity', c.prod, 0.2); near('1 power', c.kw, 1062.5); same('1 no limit reached', c.held, { speed: false, power: false, prod: false }); }

/* 2. Rare electric furnace (speed 2 x 1.6, 180 kW, drain 6) with a legendary speed 3 (+125%) and a legendary productivity 3 (+25%), and 8 beacons:
      5 normal with 2 speed 3 each, 3 epic with a rare speed 2 (0.3 x 1.6 = +48%) and an efficiency 3.
      Strength is efficiency / sqrt(8): normal 1.5, epic 1.5 + 3 x 0.2 = 2.1. The game data rounds 1/sqrt(8) to 0.3535, so 0.53025 and 0.74235.
      Speed 3.2 x (1 + 1.25 - 0.15 + 5x2x0.5x0.53025 + 3x0.48x0.74235). Power 180 x (1 + 0.7 + 0.8 + 5x2x0.7x0.53025 + 3x(0.6 - 0.5)x0.74235) + 6. Beacons 5x480 + 3x240. */
{ const d = one('sa', { recipe: 'iron-plate', machine: 'electric-furnace', quality: 2, mods: [[P('speed'), 5], [P('productivity'), 5]], beacons: [{ n: 5, q: null, mods: [[P('speed'), null], [P('speed'), null]] }, { n: 3, q: 3, mods: [['speed-module-2', 2], [P('efficiency'), null]] }] }), c = cfg('sa', d), v = evaluate(DATA.sa, d, d.settings).nodes.get('n1');
  near('2 speed', c.speed, 3.2 * (2.1 + 2.65125 + 1.068984)); near('2 productivity', c.prod, 0.25); near('2 power', c.kw, 180 * (2.5 + 3.71175 + 0.222705) + 6); near('2 beacons', v.beacons.kw, 3120); ok('2 beacon count', v.beacons.n === 8);
  near('2 against the wiki without rounding', c.speed, 3.2 * (2.1 + (5 * 2 * 0.5 * 1.5 + 3 * 0.48 * 2.1) / Math.sqrt(8)), 2e-4); }

/* 3. The limits. Two efficiency 3 would take 100% off: power stops at 20%, 150 x 0.2 + 5 = 35 kW. Eight productivity 3 would take 120% off a cryogenic plant's speed: it stops at 20%, 2 x 0.2 = 0.4.
      An electromagnetic plant (+50%) with 5 legendary productivity 3 (+125%) and 20 levels of research (+200%) would reach +375%: it stops at +300%. */
{ const a = cfg('base', one('base', { recipe: 'pipe', machine: 'assembling-machine-2', module: P('efficiency') })); near('3 power floor', a.kw, 35); ok('3 says so', a.held.power && !a.held.speed);
  const cryo = DATA.sa.recipes.find(r => r.p && DATA.sa.machines['cryogenic-plant'].c.some(k => r.c.includes(k)) && nodeConfig(DATA.sa, { recipe: r.id, machine: 'cryogenic-plant' }, one('sa', { recipe: 'pipe' }).settings)?.mid === 'cryogenic-plant'), b = cfg('sa', one('sa', { recipe: cryo.id, machine: 'cryogenic-plant', module: P('productivity') })); near('3 speed floor', b.speed, 0.4); near('3 its productivity', b.prod, 0.8); ok('3 says so too', b.held.speed && !b.held.prod);
  const c = cfg('sa', one('sa', { recipe: 'processing-unit', machine: 'electromagnetic-plant', mods: Array(5).fill([P('productivity'), 5]) }, { research: { 'processing-unit-productivity': 20 } })); near('3 productivity cap', c.prod, 3); ok('3 and so does the cap', c.held.prod); }

/* A blank quality follows Settings, and an override does not. */
{ const at = (s, q) => cfg('sa', one('sa', { recipe: 'pipe', machine: 'assembling-machine-3', mods: Array(4).fill([P('speed'), q]), quality: q }, s)).speed; near('follows Settings', at({ machineQ: 1, moduleQ: 1 }, null), 1.25 * 1.3 * (1 + 4 * 0.65)); near('override', at({ machineQ: 1, moduleQ: 1 }, 0), 1.25 * 3); near('legendary', at({}, 5), 1.25 * 2.5 * 6); }

/* Only what the machine, the recipe and the beacon allow. */
{ const D = DATA.sa, M = id => D.machines[id], r = id => recipe(D, id); ok('no productivity in a final product', !moduleFits(D, M('assembling-machine-3'), r('pipe'), P('productivity'))); ok('no quality in a refinery', !moduleFits(D, M('oil-refinery'), r('advanced-oil-processing'), P('quality'))); ok('no slots', !moduleFits(D, M('assembling-machine-1'), r('pipe'), P('speed')));
  same('beacons take', Object.keys(D.modules).filter(i => beaconFits(D, i)).sort(), ['efficiency-module', 'efficiency-module-2', 'efficiency-module-3', 'speed-module', 'speed-module-2', 'speed-module-3']);
  const d = one('sa', { recipe: 'pipe', machine: 'assembling-machine-3', mods: [[P('speed'), 4], [P('productivity'), 1], ['__proto__', 0], null, [P('speed'), 0]], beacons: [{ n: 40, q: 9, mods: [[P('quality'), 1], [P('speed'), 2], [P('speed'), 2]] }, { n: 3, mods: [] }, null, { n: 'x' }], quality: 7 }).nodes[0]; same('cleaned', [d.mods, d.beacons, d.quality], [[[P('speed'), null], null, null, null], [{ n: 30, q: null, mods: [null, [P('speed'), 2]] }], undefined]);
  const b = one('base', { recipe: 'pipe', machine: 'assembling-machine-3', mods: [[P('speed'), 5]], quality: 5 }).nodes[0]; same('no quality in the base game', [b.mods, b.quality], [[[P('speed'), null], null, null, null], undefined]); }

/* Changing the machine keeps what fits and says what does not. */
{ const D = DATA.base, d = one('base', { recipe: 'electronic-circuit', machine: 'assembling-machine-3', mods: [[P('speed'), null], [P('productivity'), null], null, [P('efficiency'), null]], beacons: [{ n: 2, mods: [[P('speed'), null], null] }] }), v = d.nodes[0], to = id => keepLoad(D, v, d.settings, x => { x.machine = id; });
  same('two slots', to('assembling-machine-2'), [[P('efficiency'), 1]]); same('kept in place', v.mods, [[P('speed'), null], [P('productivity'), null]]); same('no slots', to('assembling-machine-1'), [[P('speed'), 1], [P('productivity'), 1], ['beacon', 2]]); same('nothing left', [v.module, v.mods, v.beacons], ['', undefined, undefined]);
  v.module = P('speed'); v.machine = 'assembling-machine-2'; same('one kind fills the new slots', to('assembling-machine-3'), []); ok('still one kind', v.module === P('speed') && loadOf(D, v, d.settings).mods.every(m => m.id === P('speed')));
  fit(D, v, d.settings, { q: null, mods: Array(4).fill({ id: P('productivity'), q: null }), beacons: [] }); same('another recipe', keepLoad(D, v, d.settings, x => { x.recipe = 'pipe'; }), [[P('productivity'), 4]]); }

/* The short and the full way of writing the same loadout give exactly the same numbers. Every effective loadout survives storing, copying, files and links. */
const { rnd, pick } = rng(2024); let full = 0;
for (let k = 0; k < 600; k++) { const mode = k % 2 ? 'sa' : 'base', D = DATA[mode], mods = Object.keys(D.modules), r = pick(D.recipes.filter(q => q.c.length)), c0 = nodeConfig(D, { recipe: r.id }, one(mode, { recipe: 'pipe' }).settings); if (!c0) continue; const machine = pick(c0.all), slots = D.machines[machine].m, q = () => mode === 'sa' ? pick([null, null, 0, 1, 2, 3, 5]) : null, s = mode === 'sa' ? { moduleQ: pick([0, 2]), machineQ: 1, beaconQ: pick([0, 3]), beaconModQ: 1 } : {}, a = pick(mods), b = pick(['', ...mods.filter(i => beaconFits(D, i))]), bn = b ? 1 + Math.floor(rnd() * 12) : 0;
  const short = one(mode, { recipe: r.id, machine, module: a, beacon: b, beaconN: bn }, s), long = one(mode, { recipe: r.id, machine, mods: Array(slots).fill([a, null]), beacons: b ? [{ n: bn, mods: [[b, null], [b, null]] }] : [] }, s), R = d => evaluate(D, d, d.settings), nums = d => { const v = R(d).nodes.get('n1'), t = stats(D, d, R(d)); return [v.crafts, v.kw, v.beacons, v.ins, v.outs, t.cost]; };
  same('one kind, both ways ' + k, nums(short), nums(long)); const F = one(mode, { recipe: r.id, machine, mods: Array.from({ length: slots }, () => rnd() < 0.2 ? null : [pick(mods), q()]), beacons: Array.from({ length: Math.floor(rnd() * 3) }, () => ({ n: 1 + Math.floor(rnd() * 9), q: q(), mods: [0, 1].map(() => rnd() < 0.2 ? null : [pick(mods), q()]) })), quality: q() }, s), v = F.nodes[0]; if (v.mods || v.beacons) full++;
  const c = cfg(mode, F); ok('within the limits ' + k, c.speed > 0 && c.kw >= 0 && c.prod >= 0 && (c.prod <= 3 || D.machines[machine].mine)); same('cleaning again changes nothing ' + k, clean(D, mode, F), F);
  const back = (await fromLink(DATA, await toLink({ name: 'x', mode, doc: F }))).doc; same('link ' + k, back, F); same('version ' + k, pack({ name: 'x', mode, doc: F }).v, v.mods || v.beacons || v.quality !== undefined ? 3 : 1); same('stored and read ' + k, (fit(D, v, F.settings, loadOf(D, v, F.settings)), JSON.stringify(cfg(mode, F))), JSON.stringify(c));
  drop(F, grab(F, new Set(['n1'])), 40, 40, ''); prune(D, F); same('copy ' + k, JSON.stringify(nodeConfig(D, F.nodes[1], F.settings)), JSON.stringify(c)); }
ok('mixed loadouts were tried', full > 200, full);
/* An edit must never show remembered numbers. */
{ const d = one('sa', { recipe: 'pipe', machine: 'assembling-machine-3', mods: [[P('speed'), 1], null, null, null] }), v = d.nodes[0], a = cfg('sa', d).speed; v.mods = [[P('speed'), 2], null, null, null]; const b = cfg('sa', d).speed; v.quality = 1; ok('remembered by everything fitted', new Set([a, b, cfg('sa', d).speed]).size === 3); }
console.log(`loadout: ${full} mixed loadouts stored, linked and copied`); console.log(fail ? fail + ' FAILED of ' + n : 'all ' + n + ' checks passed'); process.exit(fail ? 1 : 0);
