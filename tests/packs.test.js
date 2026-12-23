/* Mod packs. First the converter: FactorioLab's own set for the base game goes through it and must come out as our base.json, which was made from the game.
   Then the packs: everything they name exists, every recipe can be run, and what was worked out by hand from the pack's own files comes out the same. */
import { readFileSync } from 'node:fs';
import { convert } from '../tools/build_packs.js';
import { evaluate, nodeConfig, recipe } from '../src/flow.js';
import { blank, clean } from '../src/doc.js';
import { stats } from '../src/stats.js';
import { solve, defaults } from '../src/solver.js';
import { plan } from '../src/autobuild.js';
import { fromFile, fromLink, pack, toFile, toLink } from '../src/share.js';
const read = f => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8')), base = read('../src/data/base.json'), DATA = { base, sa: read('../src/data/sa.json'), aai: read('../src/data/aai.json'), kr2: read('../src/data/kr2.json') }, PACKS = ['aai', 'kr2'];
let fail = 0, n = 0; const ok = (name, good, extra = '') => { n++; if (!good) { fail++; console.log('FAIL', name, extra); } }, near = (name, a, b, tol = 1e-9) => ok(name, Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a}, expected ${b}`), same = (name, a, b) => ok(name, JSON.stringify(a) === JSON.stringify(b), `\n  ${JSON.stringify(a)}\n  ${JSON.stringify(b)}`);

/* ---- the converter against base.json, field by field ---- */
/* Every difference there is, with its reason. A pair not on this list fails the test. */
const lost = r => r.k === 'barrel', DIFFERS = {
  item: [['gone', i => base.items[i].h || !base.recipes.some(r => [...r.i, ...r.o].some(v => v[0] === i)) || ['pistol', 'loader', 'fast-loader', 'express-loader'].includes(i), 'they leave out what cannot be made or used in a normal game']],
  recipe: [['gone', id => ['pistol', 'loader', 'fast-loader', 'express-loader'].includes(id), 'recipes nobody can unlock'],
    ['o', (id, a, b) => lost(recipe(base, id)) && a.every((v, k) => v[0] === b[k][0] && v[1] === b[k][1]), 'barrels never take productivity, and only we write down that nothing in them counts'],
    ['c', id => id === 'engine-unit', 'the game has a category of its own for it, made by the same machines']],
  machine: [['c', id => /^assembling-machine-/.test(id), 'the category of the engine unit'], ['nb', (id, a) => a === 1 && !base.machines[id].m, 'without module slots there is nothing for a beacon to do anyway'],
    ['ae', (id, a, b) => a.length === 5 && b === undefined, 'no list means everything is allowed'], ['dr', (id, a, b) => a === 3 && b === 0 && base.machines[id].mine, 'we give drills and pumpjacks the idle draw of a crafting machine, they give them none']] };
const flat = v => Array.isArray(v) ? v.every(x => Array.isArray(x)) || v.every(x => typeof x === 'string') ? v.map(flat).sort((a, b) => JSON.stringify(a) < JSON.stringify(b) ? -1 : 1) : v.map(flat) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).sort().map(([k, x]) => [k, flat(x)])) : typeof v === 'number' ? +v.toFixed(8) : v, text = v => JSON.stringify(flat(v)), byId = l => Object.fromEntries(l.map(r => [r.id, r]));
const lab = read('./lab-2.1.json'), made = convert(lab, base), seen = {}; let equal = 0;
for (const [what, ours, theirs] of [['item', base.items, made.items], ['recipe', byId(base.recipes), byId(made.recipes)], ['machine', base.machines, made.machines], ['module', base.modules, made.modules], ['planet', base.planets, made.planets]]) for (const id of new Set([...Object.keys(ours), ...Object.keys(theirs)])) {
  const a = ours[id], b = theirs[id], excuse = (f, ...v) => { const e = (DIFFERS[what] || []).find(e => e[0] === f && e[1](id, ...v)); if (e) (seen[`${what} ${f}: ${e[2]}`] ||= []).push(id); return e; };
  if (!b) { ok(`${what} ${id} is not in theirs`, excuse('gone')); continue; } ok(`${what} ${id} is not in ours`, a); if (!a) continue;
  for (const f of new Set([...Object.keys(a), ...Object.keys(b)])) if (text(a[f]) === text(b[f])) equal++; else ok(`${what} ${id} ${f}`, excuse(f, a[f] && flat(a[f]), b[f] && flat(b[f])), `ours ${text(a[f])}, theirs ${text(b[f])}`); }
for (const f of ['beacon', 'belts', 'fuels', 'quality', 'research']) ok('the same ' + f, text(base[f]) === text(made[f]), `ours ${text(base[f])}, theirs ${text(made[f])}`);
console.log(`base game: ${made.recipes.length} recipes, ${equal} fields the same as ours`); for (const k in seen) console.log(`  differs, ${seen[k].length} times. ${k}`);

/* ---- both packs hang together ---- */
for (const id of PACKS) { const D = DATA[id], ids = new Set(), kinds = {}, cats = new Set(Object.values(D.machines).flatMap(m => m.c)), item = i => Object.hasOwn(D.items, i);
  ok(id + ' says what it is', D.name && D.version && D.mods && D.from); ok(id + ' has names without markup', [...Object.values(D.items), ...D.recipes, ...Object.values(D.machines)].every(v => v.n && !/[\[\]_]/.test(v.n)));
  for (const r of D.recipes) { ok(`${id} ${r.id} once`, !ids.has(r.id)); ids.add(r.id); kinds[r.k] = (kinds[r.k] || 0) + 1;
    ok(`${id} ${r.id} names real things`, [...r.i, ...r.o].every(([i, a]) => item(i) && a > 0) && r.o.every(o => o[2] >= 0 && o[2] <= o[1] + 1e-12), JSON.stringify(r));
    ok(`${id} ${r.id} can be run`, r.c.length ? r.t > 0 && r.c.every(c => cats.has(c)) : ['gather', 'launch', 'burn'].includes(r.k), JSON.stringify(r)); ok(`${id} ${r.id} is disposal only when it makes nothing`, (r.k === 'void') === !r.o.length);
    ok(`${id} ${r.id} is worked out`, !r.c.length || nodeConfig(D, { recipe: r.id }, clean(D, id, null).settings)?.perMachine > 0); }
  for (const m in D.machines) { const M = D.machines[m]; ok(`${id} ${m} is a real machine`, item(m) && M.s > 0 && M.kw >= 0 && M.c.length && M.c.every(c => D.recipes.some(r => r.c.includes(c)))); if (M.fuel) ok(`${id} ${m} has something to burn`, D.fuels.some(f => f[2].some(c => M.fuel.includes(c)))); }
  ok(id + ' fuels', D.fuels.every(([i, mj]) => item(i) && mj > 0)); ok(id + ' fuel is coal by default', D.fuels.some(f => f[0] === 'coal')); ok(id + ' mines', D.planets.nauvis.src.every(s => ids.has(s)) && D.recipes.every(r => !['mine', 'gather'].includes(r.k) || D.planets.nauvis.src.includes(r.id)));
  const names = D.recipes.map(r => r.n); ok(id + ' has no two recipes with one name', new Set(names).size === names.length, names.filter((v, k) => names.indexOf(v) !== k));
  console.log(`${id} ${D.version}: ${Object.keys(D.items).length} items, ${D.recipes.length} recipes, ${Object.keys(D.machines).length} machines`, JSON.stringify(kinds)); }

/* ---- worked by hand from the files of Krastorio 2, tag v2.1.3 ---- */
const run = (mode, v, s = {}) => { const D = DATA[mode], d = clean(D, mode, { settings: s, nodes: [{ id: 'n1', limit: 1, ...v }], links: [] }), R = evaluate(D, d, d.settings), w = R.nodes.get('n1'); return { d, w, c: w.cfg, S: stats(D, d, R), get: (l, i) => w[l].find(p => p.item === i)?.rate }; }, P = 'productivity-module-3', F = 'speed-module-3';
/* Enriched iron, prototypes/recipes/chemistry.lua: 3 s, 9 iron ore, 25 water, 3 acid to 6 enriched iron and 25 dirty water, which productivity leaves alone.
   Advanced chemical plant, speed 8, 1750 kW, with 4 productivity 3: speed 8 x (1 - 4 x 0.15) = 3.2, productivity 40%, power 1750 x (1 + 4 x 0.8) + 1750 / 30. */
{ const r = run('kr2', { recipe: 'kr-enriched-iron', machine: 'kr-advanced-chemical-plant', module: P }); near('enriched iron', r.get('outs', 'kr-enriched-iron'), 3.2 / 3 * 6 * 1.4); near('its dirty water', r.get('outs', 'kr-dirty-water'), 3.2 / 3 * 25); near('its ore', r.get('ins', 'iron-ore'), 3.2 / 3 * 9); near('its acid', r.get('ins', 'sulfuric-acid'), 3.2); near('its power', r.w.kw, 1750 * 4.2 + 1750 / 30); }
/* Quartz, prototypes/recipes/fluid-filtration.lua: 2.1 s, 10 sand and 10 water to 6 quartz. A filtration plant has speed 1 and draws 500 kW. */
{ const r = run('kr2', { recipe: 'kr-quartz' }); ok('quartz comes from a filtration plant', r.c.mid === 'kr-filtration-plant'); near('quartz', r.get('outs', 'kr-quartz'), 6 / 2.1); near('its sand', r.get('ins', 'kr-sand'), 10 / 2.1); near('its power', r.w.kw, 500 + 500 / 30); }
/* Production tech card, prototypes/updates/base/recipes.lua: 20 s, 10 blank cards, 10 fast belts, 5 productivity modules, 5 uranium-238 to 5. A quantum computer has speed 3. */
{ const r = run('kr2', { recipe: 'production-science-pack', machine: 'kr-quantum-computer' }); near('tech cards', r.get('outs', 'production-science-pack'), 0.75); near('blank cards', r.get('ins', 'kr-blank-tech-card'), 1.5); near('modules', r.get('ins', 'productivity-module'), 0.75); }
/* Coal to matter, prototypes/updates/generate-matter-recipes.lua: 10 coal to 3.5 matter in 1 s. FactorioLab has 3. */
{ const r = run('kr2', { recipe: 'kr-coal-to-matter' }); near('matter from coal', r.get('outs', 'kr-matter'), 3.5); }
/* Rare metal ore, prototypes/resources/rare-metals.lua: 3 s and 25 chlorine for 10. Oil, prototypes/updates/finite-oil.lua: 20 a second from a pumpjack of speed 2, and a field that runs dry has no yield. */
{ const r = run('kr2', { recipe: 'mine:kr-rare-metal-ore', machine: 'electric-mining-drill' }); near('chlorine for rare metals', r.get('ins', 'kr-chlorine'), 2.5 * 0.5 / 3); near('oil', run('kr2', { recipe: 'mine:crude-oil' }, { yield: 50 }).get('outs', 'crude-oil'), 40); near('oil in AAI Industry thins out', run('aai', { recipe: 'mine:crude-oil' }, { yield: 50 }).get('outs', 'crude-oil'), 5); }
/* A boiler of 1.5 MW, prototypes/updates/base/entities.lua, and coal of 6 MJ. */
{ const r = run('kr2', { recipe: 'boil:steam' }); near('coal in a boiler', r.get('ins', 'coal'), 0.25); near('a cell in a reactor of 250 MW', run('kr2', { recipe: 'burn:uranium-fuel-cell' }).get('outs', 'depleted-uranium-fuel-cell'), 1 / 200); }
/* AAI Industry's own files are not public, so these only follow the numbers we were given. Processed fuel holds 10% more than went in, which the mod portal's change log says is the default. */
{ const r = run('aai', { recipe: 'processed-fuel' }); near('fuel in is 10% less than fuel out', r.get('outs', 'processed-fuel') * 10 / (r.get('ins', 'coal') * 4), 1.1, 1e-8); near('iron ore takes 1.2 s in AAI Industry', run('aai', { recipe: 'mine:iron-ore', machine: 'area-mining-drill' }).get('outs', 'iron-ore'), 1 / 1.2); near('glass in an industrial furnace', run('aai', { recipe: 'glass', machine: 'industrial-furnace' }).get('outs', 'glass'), 1); }

/* ---- two kinds of beacon ---- */
/* Both count only their own kind (beacon_counter = "same_type"). An advanced furnace, speed 12, 2000 kW, with 4 ordinary beacons (1.5) and 2 singularity beacons (2.25), all with 2 speed 3:
   12 x (1 + 4 x 2 x 0.5 x 1.5 x 0.5 + 2 x 2 x 0.5 x 2.25 x 0.7071). Power 2000 x (1 + the same sums at 0.7) + drain, and the beacons 4 x 480 + 2 x 750. */
const two = [[F, null], [F, null]], mix = { recipe: 'iron-plate', machine: 'kr-advanced-furnace', beacons: [{ n: 4, q: null, mods: two }, { n: 2, q: null, mods: two, b: 'kr-singularity-beacon' }] };
{ const r = run('kr2', mix), k = 4 * 2 * 1.5 * 0.5 + 2 * 2 * 2.25 * 0.7071; near('two kinds of beacon, speed', r.c.speed, 12 * (1 + 0.5 * k)); near('and power', r.c.kw, 2000 * (1 + 0.7 * k) + 2000 / 30); near('and their own power', r.w.beacons.kw, 4 * 480 + 2 * 750);
  same('each kind on its own line', r.S.use.filter(e => /beacon/.test(e.id)).map(e => [e.id, e.kw]), [['beacon', 1920], ['kr-singularity-beacon', 1500]]); same('and counted', r.S.fit.filter(e => /beacon/.test(e.id)).map(e => [e.id, e.n]), [['beacon', 4], ['kr-singularity-beacon', 2]]);
  same('which one is kept', r.d.nodes[0].beacons.map(g => g.b), [undefined, 'kr-singularity-beacon']); const one = run('kr2', { ...mix, beacons: [{ n: 3, q: null, mods: two, b: 'beacon' }] }).d.nodes[0]; same('the ordinary one needs no name', [one.beacon, one.beaconN, one.beacons], [F, 3, undefined]); ok('no such beacon elsewhere', !run('base', { ...mix, machine: 'electric-furnace' }).d.nodes[0].beacons?.some(g => 'b' in g));
  const f = { name: 'x', mode: 'kr2', doc: r.d }, back = await fromLink(DATA, await toLink(f)); ok('a pack needs format 7', pack(f).v === 7 && JSON.parse(toFile(f)).v === 7); same('by link', back.doc, r.d); same('by file', fromFile(DATA, toFile(f)).doc, r.d); }

/* ---- disposal ---- */
{ const D = DATA.kr2, r = D.recipes.filter(r => r.k === 'void'); ok('disposal is there', r.length > 400); const v = run('kr2', { recipe: 'kr-burn-water', machine: 'kr-flare-stack' }); near('a flare stack gets rid of water', v.get('ins', 'water'), 50); same('and makes nothing', v.w.outs, []);
  const P = solve(D, { ...defaults('kr2'), targets: [{ id: 'iron-plate', rate: 1 }] }); ok('the planner builds iron plates', P.rows.length > 1 && !P.error); ok('without disposal', P.rows.every(r => r.kind !== 'void')); }

/* ---- the ordinary way ---- */
/* The planner saves ore, so left alone it makes Krastorio 2's plates from matter. These are the choices a player would make, and the late list must not grow to hold anything ordinary. */
{ const made = (mode, item) => { const P = plan(DATA[mode], blank(DATA[mode], mode).settings, { item, rate: 1 }); return P.error ? [P.error] : P.rows.map(r => r.id).sort(); };
  same('iron plates', made('kr2', 'iron-plate'), ['iron-plate', 'mine:iron-ore']); same('water', made('kr2', 'water'), ['pump:water']); same('steel', made('kr2', 'steel-plate'), ['iron-plate', 'kr-coke', 'mine:coal', 'mine:iron-ore', 'pump:water', 'steel-plate', 'wood']);
  same('rare metals straight from ore', made('kr2', 'kr-rare-metals').filter(id => /rare-metal/.test(id)), ['kr-rare-metals', 'mine:kr-rare-metal-ore']); same('iron plates in AAI Industry', made('aai', 'iron-plate'), ['iron-plate', 'mine:iron-ore']);
  const { recipes, machines } = DATA.kr2.late; for (const id of ['kr-matter-to-iron-plate', 'kr-easy-imersium-beam', 'kr-rare-metals-from-enriched-rare-metals']) ok(id + ' is late', recipes.includes(id)); for (const id of ['iron-plate', 'wood', 'kr-rare-metals', 'kr-imersium-beam', 'advanced-oil-processing', 'kr-tritium']) ok(id + ' is not', !recipes.includes(id));
  ok('late machines', machines.includes('kr-matter-plant') && machines.includes('kr-advanced-furnace') && !machines.includes('electric-furnace')); ok('a late machine still does what no other can', made('kr2', 'kr-matter').includes('kr-wood-to-matter')); same('AAI Industry has no late machines', DATA.aai.late.machines, []); }
console.log(fail ? fail + ' FAILED of ' + n : 'all ' + n + ' checks passed'); process.exit(fail ? 1 : 0);
