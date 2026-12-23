/* Building sizes and reaches: complete, sensible, and equal to the wiki for a dozen buildings. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fromString, modern } from '../src/blueprint.js';
import { rail, size, tiles, turn } from '../src/tiles.js';
const load = f => JSON.parse(readFileSync(new URL('../src/data/' + f + '.json', import.meta.url), 'utf8')); let fail = 0, n = 0;
const ok = (name, good, extra = '') => { n++; if (!good) { fail++; console.log('FAIL', name, extra); } }, same = (name, a, b) => ok(name, JSON.stringify(a) === JSON.stringify(b), `${JSON.stringify(a)} is not ${JSON.stringify(b)}`);
const L = { base: load('layout-base'), sa: load('layout-sa') }, B = L.sa.buildings;
for (const mode of ['base', 'sa']) {
  const D = load(mode), A = L[mode].buildings; same(mode + ' version', L[mode].version, D.version);
  for (const m in D.machines) { ok(`${mode} has ${m}`, !!A[m]); if (A[m]) { same(m + ' slots', A[m].m || 0, D.machines[m].m); same(m + ' name', A[m].n, D.machines[m].n); } }
  for (const [k, b] of Object.entries(A)) {
    ok(k + ' shape', b.w >= 1 && b.h >= 1 && Number.isInteger(b.w) && Number.isInteger(b.h) && [0, 1, 4, 8, 16].includes(b.d) && Array.isArray(L[mode].masks[b.c])); ok(k + ' item', !!D.items[b.i || k], b.i || k);
    /* A pipe end is on one of the building's own tiles and points out of it. */
    if (b.t !== 'pipe-to-ground') for (const c of (b.pipes || []).flatMap(p => p.c)) { const [x, y] = c.at, [dx, dy] = turn([0, -1], c.d), inside = (x, y) => Math.abs(x) < b.w / 2 && Math.abs(y) < b.h / 2; ok(k + ' pipe end', inside(x, y) && (c.u || k === 'offshore-pump' || !inside(x + dx, y + dy)), JSON.stringify(c)); }
  }
}
/* From wiki.factorio.com on 2026-12-23: sizes, reach, and areas as the whole square they cover. */
for (const [k, w, h, more = {}] of [['oil-refinery', 5, 5], ['steam-engine', 3, 5], ['boiler', 3, 2], ['chemical-plant', 3, 3], ['splitter', 2, 1, { s: 15 }], ['fast-underground-belt', 1, 1, { s: 30 }], ['substation', 2, 2, { wire: 18, area: 9 }], ['medium-electric-pole', 1, 1, { wire: 9, area: 3.5 }], ['big-electric-pole', 2, 2, { wire: 32, area: 2 }], ['beacon', 3, 3, { area: 3 }], ['electric-mining-drill', 3, 3, { area: 2.49 }], ['long-handed-inserter', 1, 1, { pick: [0, -2], drop: [0, 2.2] }]]) { same(k + ' size', [B[k].w, B[k].h], [w, h]); for (const q in more) same(`${k} ${q}`, B[k][q], more[q]); }
same('refinery pipes', B['oil-refinery'].pipes.map(p => [p.k, ...p.c[0].at, p.c[0].d]), [['in', -1, 2, 8], ['in', 1, 2, 8], ['out', -2, -2, 0], ['out', 0, -2, 0], ['out', 2, -2, 0]]);
same('turned engine', [size(B['steam-engine'], 0), size(B['steam-engine'], 4)], [[3, 5], [5, 3]]); same('turned tiles', tiles(B.splitter, { position: { x: 0.5, y: 1 }, direction: 4 }), [[0, 0], [0, 1]]); same('turned inserter', [4, 8, 12].map(d => turn(B.inserter.pick, d)), [[1, 0], [-0, 1], [-1, -0]]);

/* Two of each 1.1 rail, end to end: a straight one, a curve, a slanted pair. */
const ends = (k, x, y, d) => [0, 2].map(i => [rail(k, d)[i][0] + x, rail(k, d)[i][1] + y].join()); ok('rails meet', ends('legacy-curved-rail', 1, 5, 0).includes('2,9') && ends('legacy-straight-rail', 2, 10, 0).includes('2,9') && ends('legacy-curved-rail', 1, 5, 0).includes('-1,2') && ends('legacy-straight-rail', -1, 1, 6).includes('-1,2')); ok('unknown rails are not guessed', rail('curved-rail-a', 0) === null);
for (const d of [0, 2, 4, 6, 8, 10, 12, 14]) { const [p, , q] = rail('legacy-curved-rail', d); ok('curve ' + d, Math.hypot(...p) === Math.hypot(1, 4) && Math.hypot(...q) === Math.hypot(2, 3)); }

/* Real blueprints: every building stands where its size allows and faces a way it can. */
const dir = process.argv[2] || new URL('./blueprints/', import.meta.url); let seen = 0, odd = 0;
if (existsSync(dir)) for (const f of readdirSync(dir).filter(f => f.endsWith('.txt'))) for (const v of (await fromString(readFileSync(process.argv[2] ? dir + '/' + f : new URL(f, dir), 'utf8'))).found || []) for (const e of modern(v.blueprint).blueprint.entities || []) {
  const b = B[e.name]; if (!b) { odd++; continue; } seen++; const d = e.direction || 0; if (b.d) ok(`${e.name} faces ${d}`, d % (16 / b.d) === 0);
  if (b.d && !/rail|train-stop/.test(b.t)) { const [w, h] = size(b, d); ok(`${e.name} at ${JSON.stringify(e.position)}`, Number.isInteger(e.position.x - w / 2) && Number.isInteger(e.position.y - h / 2)); }
}
console.log(`${n - fail} of ${n} layout checks passed; ${seen} real buildings, ${odd} modded`); process.exit(fail ? 1 : 0);
