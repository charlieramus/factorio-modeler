/* Space Age: everything with a recipe can be auto-built on some planet, and the app finds that planet. */
import { readFileSync } from 'node:fs';
import { blank } from '../src/doc.js';
import { autobuild, elsewhere, plan } from '../src/autobuild.js';
const D = JSON.parse(readFileSync(new URL('../src/data/sa.json', import.meta.url), 'utf8')), all = Object.keys(D.planets), on = planet => ({ ...blank(D, 'sa').settings, planet });
let fail = 0, n = 0; const ok = (name, good, extra = '') => { n++; if (!good) { fail++; console.log('FAIL', name, extra); } };

/* Items that no planet makes, each with its reason. A new one must be explained here, and one that starts to work must go. */
const NEVER = {
  'red-wire': 'no recipe, a tool from the shortcut bar', 'green-wire': 'no recipe, a tool from the shortcut bar', 'copper-wire': 'no recipe, a tool from the shortcut bar',
  'discharge-defense-remote': 'no recipe, a tool from the shortcut bar', 'artillery-targeting-remote': 'no recipe, a tool from the shortcut bar',
  'fusion-plasma': 'made inside a fusion reactor, not by a recipe',
};
let made = 0, moved = 0; for (const item of Object.keys(D.items)) { if (D.items[item].h || item === 'fluid-unknown') continue; const ask = { item, rate: 1 }, home = plan(D, on('nauvis'), ask), to = home.error ? elsewhere(D, on('nauvis'), ask) : 'nauvis';
  if (NEVER[item]) { ok(item + ' is still an exception', !to && !D.recipes.some(r => r.o.some(o => o[0] === item)), to); continue; }
  ok(item + ' builds on some planet', to); if (!to) continue; made++; if (to !== 'nauvis') moved++; const P = plan(D, on(to), ask); ok(item + ' is made there, not brought in', !P.error && !P.imports[item] && P.rows.some(r => r.outs.some(o => o[0] === item)), to); }

/* The one brought up by Charlie. */
{ const ask = { item: 'promethium-science-pack', rate: 1 }, to = elsewhere(D, on('nauvis'), ask); ok('promethium science goes to the platform', to === 'space-platform', to); ok('Nauvis says why not', /Nauvis/.test(plan(D, on('nauvis'), ask).error));
  const doc = blank(D, 'sa'); doc.settings.planet = to; const r = autobuild(D, doc, ask); ok('it builds, bringing in only what a platform lacks', !r.error && Object.keys(r.plan.imports).sort().join() === 'biter-egg,quantum-processor', r.error || Object.keys(r.plan.imports).join()); }
/* The one that brings in the least, never the planet it is on, and only one that is allowed. */
ok('least brought in', elsewhere(D, on('nauvis'), { item: 'superconductor', rate: 1 }) === 'fulgora'); ok('another may be ruled out', elsewhere(D, on('nauvis'), { item: 'superconductor', rate: 1 }, p => p !== 'fulgora') !== 'fulgora'); ok('never the same planet', all.every(p => elsewhere(D, on(p), { item: 'iron-gear-wheel', rate: 1 }) !== p));
/* An early platform has no planet machines, so they stay out of what ordinary ones can do. */
{ const P = plan(D, on('space-platform'), { item: 'electronic-circuit', rate: 1 }); ok('no planet machines for circuits on a platform', !P.error && !P.rows.some(r => ['electromagnetic-plant', 'cryogenic-plant', 'foundry'].includes(r.cfg.mid)), P.error); }
console.log(`planets: ${made} items build somewhere, ${moved} of them not on Nauvis, ${Object.keys(NEVER).length} never`); console.log(fail ? fail + ' FAILED of ' + n : 'all ' + n + ' checks passed'); process.exit(fail ? 1 : 0);
