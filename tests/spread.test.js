/* One item over several planets: every item from a Nauvis home has a plan or a reason, and every planet's books balance, worked out again from the bare recipes.
   Optional argument: which quarter of the items, 1 to 4. The first also checks the hand-worked plans, moves and refusals. */
import { readFileSync } from 'node:fs';
import { blank } from '../src/doc.js';
import { plan } from '../src/autobuild.js';
import { spread } from '../src/spread.js';
const D = JSON.parse(readFileSync(new URL('../src/data/sa.json', import.meta.url), 'utf8')), s = blank(D, 'sa').settings, planets = Object.keys(D.planets), by = new Map(D.recipes.map(r => [r.id, r])), part = +process.argv[2] || 0;
let fail = 0, n = 0; const ok = (name, good, extra = '') => { n++; if (!good) { fail++; console.log('FAIL', name, extra); } }, near = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol * Math.max(1e-3, Math.abs(a), Math.abs(b)), make = (item, o = {}) => spread(D, s, { item, rate: 1, ...o });
const NEVER = ['red-wire', 'green-wire', 'copper-wire', 'discharge-defense-remote', 'artillery-targeting-remote', 'fusion-plasma'];

/* On each planet: what is made and flown in covers what is used, flown out and asked for. */
function books(name, S) {
  for (const p of S.parts) { const bal = {}, add = (i, v) => { bal[i] = (bal[i] || 0) + v; }; let big = 1;
    for (const w of p.plan.rows) { const r = by.get(w.id), P = D.planets[p.planet].props; big = Math.max(big, w.crafts); ok(`${name}: ${w.id} can run on ${p.planet}`, (r.sc || []).every(([k, lo, hi]) => (lo == null || P[k] >= lo) && (hi == null || P[k] <= hi)) && (!['mine', 'gather'].includes(r.k) || D.planets[p.planet].src.includes(r.id)));
      for (const [i, a] of r.i) add(i, -a * w.crafts); for (const [i, a, q] of r.o) add(i, (a + q * w.cfg.prod) * w.crafts); if (w.cfg.fuel) add(w.cfg.fuel, -w.cfg.fuelMW * w.machines / D.fuels.find(f => f[0] === w.cfg.fuel)[1]); }
    for (const v of p.into) { add(v.item, v.rate); ok(`${name}: ${v.item} flies`, !D.items[v.item].f && v.from !== v.to); } for (const v of p.out) add(v.item, -v.rate); if (p.planet === S.at) add(S.item, -S.rate); for (const i in S.brought) add(i, S.brought[i][p.planet] || 0);
    const bad = Object.entries(bal).filter(e => e[1] < -1e-6 * big); ok(`${name} balances on ${p.planet}`, !bad.length, JSON.stringify(bad.slice(0, 3))); ok(`${name}: nothing is shredded that was flown in`, !p.plan.rows.some(w => w.kind === 'recycle' && w.ins.some(([i]) => p.into.some(v => v.item === i)))); }
  ok(`${name}: one place makes what is sent`, S.sends.every(v => S.parts.some(p => p.planet === v.from && p.plan.rows.some(w => w.outs.some(o => o[0] === v.item))))); ok(name + ' is made where it says', S.parts.some(p => p.planet === S.at && p.plan.rows.some(w => w.outs.some(o => o[0] === S.item))));
}
let made = 0, several = 0, slow = 0; Object.keys(D.items).filter(i => !D.items[i].h && i !== 'fluid-unknown').forEach((item, k) => { if (part && k % 4 !== part - 1) return;   // 1 to 4 share the items, 5 tries the other homes, 6 to 8 share the moves
  const t = performance.now(), S = make(item); slow = Math.max(slow, performance.now() - t);
  if (S.error) return ok(item + ' has a named reason', NEVER.includes(item) && S.error.toLowerCase().includes(D.items[item].n.toLowerCase()), S.error); made++; if (S.parts.length > 1) several++; ok(item + ' needs nothing from nowhere', !Object.keys(S.brought).length, JSON.stringify(S.brought)); ok(item + ' is not an exception', !NEVER.includes(item)); books(item, S);
  if (S.parts.length === 1 && S.at === 'nauvis') { const P = plan(D, s, { item, rate: 1 }), rows = P => P.rows.map(r => r.id + r.crafts.toFixed(9)).sort().join(); ok(item + ' on Nauvis alone is as before', !P.error && rows(P) === rows(S.parts[0].plan)); } });

if (part < 2 || part > 4) {
  /* Worked by hand, with no modules. The electromagnetic plant gives 50% extra: 1 quantum processor takes 1/1.5 of each part and 2/1.5 lithium plates;
     5 lithium from 1 holmium plate; the platform's science needs 1 quantum processor, 25 chunks and 10 eggs for 10 packs. */
  const sent = (S, item, from, to) => S.sends.find(v => v.item === item && v.from === from && v.to === to)?.rate ?? 0, on = S => S.parts.map(p => p.planet).join(), q = make('quantum-processor'), r = make('railgun'), p = make('promethium-science-pack');
  ok('quantum processor on Aquilo', q.at === 'aquilo' && on(q) === 'nauvis,vulcanus,fulgora,gleba,aquilo', on(q)); for (const [i, from] of [['processing-unit', 'nauvis'], ['tungsten-carbide', 'vulcanus'], ['superconductor', 'fulgora'], ['carbon-fiber', 'gleba']]) ok('quantum processor takes ' + i, near(sent(q, i, from, 'aquilo'), 2 / 3), sent(q, i, from, 'aquilo'));
  ok('promethium science on the platform', p.at === 'space-platform' && p.parts.length === 6); ok('its eggs', near(sent(p, 'biter-egg', 'nauvis', 'space-platform'), 1)); ok('its processors', near(sent(p, 'quantum-processor', 'aquilo', 'space-platform'), 0.1)); ok('bioflux for the spawners', sent(p, 'bioflux', 'gleba', 'nauvis') > 0); ok('a tenth of the processor plan', near(sent(p, 'superconductor', 'fulgora', 'aquilo'), 0.1 * 2 / 3));
  const R = by.get('railgun'), need = i => R.i.find(e => e[0] === i)?.[1] || 0; ok('railgun on Aquilo', r.at === 'aquilo' && r.parts.length === 5); ok('its superconductors', near(sent(r, 'superconductor', 'fulgora', 'aquilo'), need('superconductor') + need('quantum-processor') * 2 / 3), sent(r, 'superconductor', 'fulgora', 'aquilo')); ok('its tungsten', near(sent(r, 'tungsten-plate', 'vulcanus', 'aquilo'), need('tungsten-plate')));
  ok('one planet is enough for holmium plates', on(make('holmium-plate')) === 'fulgora'); ok('and for circuits', on(make('processing-unit')) === 'nauvis');
  /* The same answer each time, and in proportion to the rate. */
  const flat = S => JSON.stringify([S.at, S.sends, S.parts.map(p => [p.planet, p.plan.rows.map(r => [r.id, r.crafts])])]); ok('same again', flat(make('railgun')) === flat(r)); const twice = make('railgun', { rate: 2 }); ok('twice the rate, twice the goods', twice.sends.length === r.sends.length && twice.sends.every((v, k) => near(v.rate, 2 * r.sends[k].rate)));
  /* What the user moves or marks as supplied. */
  const m = make('quantum-processor', { at: { 'processing-unit': 'vulcanus' } }); ok('moved', !m.error && sent(m, 'processing-unit', 'vulcanus', 'aquilo') > 0 && on(m) === 'vulcanus,fulgora,gleba,aquilo', m.error || on(m)); books('moved', m); const g = make('quantum-processor', { given: ['superconductor', 'carbon-fiber'] }); ok('supplied', !g.error && near(g.brought.superconductor.aquilo, 2 / 3) && !g.parts.some(p => p.planet === 'gleba'), g.error || on(g)); books('supplied', g);
  let moves = 0; let turn = 0; for (const S of !part || part > 5 ? [p, r, make('foundation'), make('spidertron')] : []) for (const item in S.could) for (const to of S.could[item]) { if (part && turn++ % 3 !== part - 6) continue; const M = make(S.item, { at: { [item]: to } }); moves++; ok(`${S.item} with ${item} on ${to}`, !M.error || (M.item && M.error.length > 30), M.error); if (!M.error) { books(`${S.item} with ${item} on ${to}`, M); ok(`${item} is made on ${to}`, M.sends.filter(v => v.item === item).every(v => v.from === to)); } }
  ok('a move that cannot be', /cannot be made on Nauvis/.test(make('railgun', { at: { superconductor: 'nauvis' } }).error)); ok('asking for what is supplied', /supplied from elsewhere/.test(make('railgun', { given: ['railgun'] }).error));
  for (const home of !part || part === 5 ? planets : []) for (const item of ['promethium-science-pack', 'railgun', 'biolab', 'electronic-circuit', 'mech-armor']) { const S = make(item, { home }); ok(`${item} from ${home}`, !S.error, S.error); if (!S.error) books(`${item} from ${home}`, S); if (item === 'electronic-circuit' && home !== 'aquilo') ok('circuits stay at home on ' + home, on(S) === home, on(S)); }
  console.log(`worked by hand: 3, moves tried: ${moves}`);
}
console.log(`spread${part ? ' ' + part + '/8' : ''}: ${made} items planned, ${several} over several planets, slowest ${slow.toFixed(0)}ms`); console.log(fail ? fail + ' FAILED of ' + n : 'all ' + n + ' checks passed'); process.exit(fail ? 1 : 0);
