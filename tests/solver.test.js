/* Hand-checked ratios, then an independent mass balance over every item on every planet. Optional argument: mode/planet. */
import { readFileSync } from 'node:fs';
import * as S from '../src/solver.js';
const load = m => JSON.parse(readFileSync(new URL('../src/data/' + m + '.json', import.meta.url), 'utf8'));
const FDATA = { base: load('base'), sa: load('sa'), aai: load('aai'), kr2: load('kr2') };
let fail = 0, n = 0;
const near = (name, got, want, tol = 1e-3) => { n++; if (!(Math.abs(got - want) <= tol * Math.max(1, Math.abs(want)))) { fail++; console.log('FAIL', name, 'got', got, 'want', want); } };
const run = (mode, id, rate, extra = {}) => S.solve(FDATA[mode], { ...S.defaults(mode), targets: [{ id, rate }], ...extra });
const m = (r, id) => (r.rows.find(x => x.id === id) || {}).machines || 0;
const AM3off = { off: { 'assembling-machine-3': 1 } };
let r = run('base', 'electronic-circuit', 1, AM3off);
near('circuit AM2', m(r, 'electronic-circuit'), 0.5 / 0.75); near('cable AM2', m(r, 'copper-cable'), 1); near('iron ore', r.items['iron-ore'].made, 1); near('copper ore', r.items['copper-ore'].made, 1.5); near('iron smelters', m(r, 'iron-plate'), 1.6);
r = run('base', 'automation-science-pack', 0.75, AM3off); near('red science', m(r, 'automation-science-pack'), 5);
r = run('base', 'petroleum-gas', 97.5, { avoid: { 'basic-oil-processing': 1, 'coal-liquefaction': 1 } });
near('refineries', m(r, 'advanced-oil-processing'), 5); near('heavy cracking', m(r, 'heavy-oil-cracking'), 25 / 20); near('light cracking', m(r, 'light-oil-cracking'), 63.75 / 15); near('no surplus', Object.keys(r.surplus).length, 0);
r = run('base', 'uranium-235', 1 / 60, { avoid: { 'uranium-processing': 0 } }); near('u235 balance', r.items['uranium-235'].made - r.items['uranium-235'].used, 1 / 60, 1e-6);
r = run('base', 'uranium-ore', 1); near('acid per uranium ore', r.items['sulfuric-acid'].used, 1);
r = run('base', 'space-science-pack', 1000); near('rocket parts per launch', r.items['rocket-part'].made, 100);
r = run('base', 'electronic-circuit', 1, { module: 'productivity-module-3' }); near('AM3 4x prod3', r.rows.find(x => x.id === 'electronic-circuit').cfg.prod, 0.4); near('AM3 speed', r.rows.find(x => x.id === 'electronic-circuit').cfg.speed, 1.25 * 0.4);
r = run('base', 'iron-plate', 1, { beacon: 'speed-module-3', beaconN: 8 }); near('8 beacon e-furnace speed', r.rows.find(x => x.id === 'iron-plate').cfg.speed, 2 * (1 + 8 * 2 * 1.5 * 0.5 * 0.3535));
r = run('base', 'steam', 60); near('boiler', m(r, 'boil:steam'), 1); near('boiler coal', r.items.coal.used, 0.45); near('boiler water', r.items.water.used, 6);
r = run('sa', 'electronic-circuit', 1, { off: {} }); near('EM plant prod', r.rows.find(x => x.id === 'electronic-circuit').cfg.prod, 0.5);
r = run('sa', 'scrap', 1, { planet: 'fulgora' }); near('scrap', r.items.scrap.made, 1);
near('legendary prod3', S.moduleEffect(FDATA.sa, 'productivity-module-3', 5).productivity, 0.25); near('uncommon prod1', S.moduleEffect(FDATA.sa, 'productivity-module', 1).productivity, 0.05);
r = run('sa', 'agricultural-science-pack', 1, { planet: 'gleba', off: S.lockedFor('gleba') }); near('agri makes itself on gleba', m(r, 'agricultural-science-pack') > 0 ? 1 : 0, 1);
for (const planet of ['nauvis', 'vulcanus', 'fulgora', 'gleba', 'aquilo', 'space-platform']) { const r = run('sa', 'electromagnetic-science-pack', 1, { planet, recycle: true, off: {} }); near('no imports to shred ' + planet, r.rows.filter(w => (w.kind === 'recycle' || w.id === 'scrap-recycling') && w.ins.some(([i]) => r.imports[i])).length, 0); }
/* Uranium-238 is given at a price, and is also what is left of enriching. No recipe may run on ingredients that nobody counted. */
for (const [item, given] of [['captive-biter-spawner', 'uranium-238'], ['fusion-generator', 'quantum-processor'], ['carbon-fiber', 'yumako-mash']]) { const r = run('sa', item, 1, { planet: 'aquilo', off: {}, inputs: { [given]: 100 } }), made = new Set([...r.rows.flatMap(w => w.outs.map(o => o[0])), ...Object.keys(r.imports)]); near('all of it is accounted for: ' + item, r.error ? 1 : r.rows.flatMap(w => w.ins).filter(([i]) => !made.has(i)).length, 0); }
const only = process.argv[2]; // optional: mode/planet, so sweeps can run side by side
for (const mode in FDATA) for (const planet in FDATA[mode].planets) {
  if (only && only !== mode + '/' + planet) continue;
  const D = FDATA[mode]; let ok = 0, none = [], wide = [], slow = 0, imported = 0; const t0 = Date.now();
  for (const id in D.items) { if (D.items[id].h) continue; const o = { ...S.defaults(mode), planet, off: mode === 'sa' ? S.lockedFor(planet) : {}, recycle: planet === 'fulgora', targets: [{ id, rate: 1 }] }; const t = Date.now(); let r; try { r = S.solve(D, o); } catch (e) { fail++; console.log('THROW', mode, planet, id, e.message); continue; } slow = Math.max(slow, Date.now() - t);
    if (r.error) { none.push(id); continue; } if (r.wide) wide.push(id); if (r.imports[id]) imported++;
    const bal = {}, by = Object.fromEntries(D.recipes.map(x => [x.id, x])); let big = 1;
    for (const w of r.rows) { const R = by[w.id], y = R.c[0] === 'mine:basic-fluid' ? 1 : 1; for (const [i, a] of R.i) { bal[i] = (bal[i] || 0) - a * w.crafts; } if (w.cfg.fuel) bal[w.cfg.fuel] = (bal[w.cfg.fuel] || 0) - w.cfg.fuelMW * w.machines / D.fuels.find(f => f[0] === w.cfg.fuel)[1]; for (const [i, a, p] of R.o) bal[i] = (bal[i] || 0) + (a + p * w.cfg.prod) * y * w.crafts; big = Math.max(big, w.crafts); }
    for (const i in r.imports) bal[i] = (bal[i] || 0) + r.imports[i]; bal[id] = (bal[id] || 0) - 1;
    const bad = Object.entries(bal).filter(([i, v]) => v < -1e-6 * big); n++; if (bad.length) { fail++; console.log('BALANCE', mode, planet, id, bad.slice(0, 3)); } else ok++; }
  console.log(mode, planet, 'balanced', ok, '| imported outright', imported, '| needs loop-breaking imports', wide.length, wide.slice(0, 6).join(), '| impossible', none.length, none.join(), '| slowest', slow + 'ms, total', Date.now() - t0 + 'ms');
}
console.log(fail ? fail + ' FAILED of ' + n : 'all ' + n + ' checks passed'); process.exit(fail ? 1 : 0);
