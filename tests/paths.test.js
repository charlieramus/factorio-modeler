/* Arguments: "shapes" or "factories" for one half, and a number for one quarter of the shapes with its own random links.
   Links: right angles, curves without kinks, and waypoints that follow what they belong to and never change a number. */
import { readFileSync } from 'node:fs';
import { evaluate } from '../src/flow.js';
import { blank, clean, deep, drop, grab, group, prune, setBends, survey, ungroup } from '../src/doc.js';
import { STYLES, trace } from '../src/paths.js';
import { rng, randomGraph } from './random.js';
const load = m => JSON.parse(readFileSync(new URL('../src/data/' + m + '.json', import.meta.url), 'utf8')), DATA = { base: load('base'), sa: load('sa') };
let fail = 0, n = 0; const ok = (name, good, extra = '') => { n++; if (!good) { fail++; console.log('FAIL', name, String(extra)); } }, same = (name, a, b) => ok(name, JSON.stringify(a) === JSON.stringify(b), `\n  ${JSON.stringify(a)?.slice(0, 300)}\n  ${JSON.stringify(b)?.slice(0, 300)}`);
const only = process.argv[2], part = +process.argv[3] || 0, { rnd, pick } = rng(11 + part), eq = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6;

/* Random ends and waypoints, close together often enough to land on top of and in line with each other. */
const spot = wide => [Math.round((rnd() - 0.5) * wide) * 10, Math.round((rnd() - 0.5) * wide) * 10]; let corners = 0;
if (only !== 'factories') for (let k = 0; k < (part ? 5000 : 20000); k++) { const wide = pick([4, 12, 100]), ends = pick(['both', 'both', 'both', 'from', 'to']), from = ends === 'to' ? null : spot(wide), to = ends === 'from' ? null : spot(wide), via = Array.from({ length: Math.floor(rnd() * 5) }, () => spot(wide)); if (from) from[1] += pick([0, 3.5]); if (to) to[1] += pick([0, 7.25]);
  const all = [from, ...via, to].filter(Boolean), extra = { toString: () => JSON.stringify({ from, via, to }) };
  for (const [style] of STYLES) { const { d, legs, mids } = trace(style, from, to, via); ok('clean path ' + style, !/NaN|undefined|Infinity/.test(d) && d.startsWith('M'), d); if (all.length < 2) continue;
    ok('passes every waypoint ' + style, legs.length === all.length - 1 && legs.every((l, i) => eq(l[0], all[i]) && eq(l[l.length - 1], all[i + 1])), extra); ok('one middle a leg ' + style, mids.length === legs.length); }
  if (all.length < 2) continue; const line = trace('angle', from, to, via).legs.flat(), dirs = []; let bad = '';
  for (let i = 1; i < line.length; i++) { const [a, b] = [line[i - 1], line[i]], dx = b[0] - a[0], dy = b[1] - a[1]; if (dx && dy) bad = 'slanted'; if (!dx && !dy) continue; const v = [Math.sign(dx), Math.sign(dy)], w = dirs[dirs.length - 1]; if (w && w[0] === -v[0] && w[1] === -v[1]) bad = 'doubles back'; dirs.push(v); corners++; }
  if (dirs.length && from && dirs[0][0] !== 1) bad = 'leaves the output sideways'; if (dirs.length && to && dirs[dirs.length - 1][0] !== 1) bad = 'enters the input sideways'; ok('right angles ' + k, !bad, bad + ' ' + extra);
  const c = trace('curve', from, to, via).legs; for (let i = 1; i < c.length; i++) { const p = c[i][0], a = c[i - 1][2], b = c[i][1], u = [p[0] - a[0], p[1] - a[1]], v = [b[0] - p[0], b[1] - p[1]], m = Math.hypot(...u) * Math.hypot(...v); if (m > 1e-9) ok('no kink ' + k, (u[0] * v[0] + u[1] * v[1]) / m > 1 - 1e-6, extra); } }
/* A machine linked to itself goes round below. */
for (const [style] of STYLES) { const t = trace(style, [140, 30], [0, 50], [], 120); ok('own loop passes below ' + style, t.mids.length === 1 && t.mids[0][1] > 120); }

/* Waypoints on random factories with nested outposts. */
const wires = (d, at) => [...survey(d, { links: new Map(), nodes: new Map() }, at).wires.values()], places = d => ['', ...d.outposts.map(g => g.id)]; let bent = 0, moved = 0, kept = 0, cleared = 0;
const numbers = (D, d) => { const R = evaluate(D, d, d.settings); return [[...R.nodes].map(([i, v]) => [i, v.crafts, v.machines, v.ins, v.outs]), [...R.links], R.total]; };
if (only !== 'shapes') for (let k = 0; k < 250; k++) { const mode = k % 2 ? 'sa' : 'base', D = DATA[mode], g = randomGraph(D, 4 + Math.floor(rnd() * 14), true, { rnd, pick }), d = clean(D, mode, { ...blank(D, mode), nodes: g.nodes.map((v, i) => ({ id: 'n' + (i + 1), recipe: v.recipe, limit: v.limit, x: Math.round(rnd() * 90) * 10, y: Math.round(rnd() * 90) * 10 })), links: g.links.map(l => ({ from: 'n' + (+l.from.slice(1) + 1), to: 'n' + (+l.to.slice(1) + 1), item: l.item })) });
  for (let j = 0; j < 2; j++) group(d, new Set(d.nodes.filter(v => v.in === '' && rnd() < 0.35).map(v => v.id)), ''); prune(D, d); const before = numbers(D, d);
  for (const at of places(d)) for (const w of wires(d, at)) if (rnd() < 0.6) { setBends(d, w.ids, at, Array.from({ length: 1 + Math.floor(rnd() * 2) }, () => spot(100))); bent++; } for (const l of d.links) if (rnd() < 0.3) l.style = pick(STYLES)[0];
  const had = JSON.stringify(d.links); prune(D, d); same('drawn waypoints all stay ' + k, d.links.map(l => l.bends), JSON.parse(had).map(l => l.bends)); same('no number changes ' + k, numbers(D, d), before); same('saved and read back ' + k, clean(D, mode, JSON.parse(JSON.stringify(d))), d);
  /* Grouping: links wholly inside take theirs along, single wires keep theirs, merged ones lose them, and nothing is kept for a level where it is not drawn. */
  const old = structuredClone(d), ids = new Set([...d.nodes, ...d.outposts].filter(v => v.in === '' && rnd() < 0.5).map(v => v.id)), id = group(d, ids, ''); if (!id) continue; const inside = deep(d, [id]); prune(D, d); const drawn = new Map(places(d).map(at => [at, new Set(wires(d, at).flatMap(w => w.ids))]));
  for (const [i, l] of d.links.entries()) { const was = old.links[i].bends || {}, now = l.bends || {}; ok('no stray waypoints ' + k, Object.keys(now).every(at => drawn.get(at).has(l.id)), JSON.stringify(now)); if (inside.has(l.from) && inside.has(l.to)) { same('inside ones move in ' + k, now[id], was['']); if (was['']) moved++; } }
  for (const w of wires(d, '')) { const l = d.links.filter(q => w.ids.includes(q.id)); same('one shape a wire ' + k, new Set(l.map(q => JSON.stringify(q.bends?.['']))).size, 1); if (w.ids.length === 1) { same('single wires keep theirs ' + k, l[0].bends?.[''], old.links.find(q => q.id === l[0].id).bends?.['']); if (l[0].bends?.['']) kept++; } else cleared++; }
  ungroup(d, id); prune(D, d); for (const [i, l] of d.links.entries()) if (inside.has(l.from) && inside.has(l.to)) same('and back out ' + k, l.bends?.[''], old.links[i].bends?.['']); same('still no number changes ' + k, numbers(D, d), before);
  /* Copies carry theirs along, moved as far as the machines. */
  const top = new Set([...d.nodes, ...d.outposts].filter(v => v.in === '').map(v => v.id)), count = d.links.length, set = grab(d, top); drop(d, set, 200, -50, ''); prune(D, d); same('copied links ' + k, d.links.slice(count).map(l => [l.style, l.bends?.['']]), set.links.map(l => [l.style, l.bends?.['']?.map(([x, y]) => [x + 200, y - 50])])); }
for (const junk of [5, 'x', [], [[1, 2]], { '': 5 }, { '': [null, 'x', [1], [NaN, 2], ['1', 2]] }, { g7: [[1, 2]] }, { __proto__: [[1, 2]] }]) { const d = clean(DATA.base, 'base', { nodes: [{ id: 'n1', recipe: 'iron-plate' }, { id: 'n2', recipe: 'pipe' }], links: [{ from: 'n1', to: 'n2', item: 'iron-plate', style: 'wavy', bends: junk }] }); same('bad waypoints dropped', d.links, [{ id: 'n1>n2:iron-plate', from: 'n1', to: 'n2', item: 'iron-plate' }]); }
if (only !== 'factories') console.log(`paths: ${part ? 5000 : 20000} random links, ${corners} square segments`); if (only !== 'shapes') console.log(`paths: ${bent} wires bent in 250 factories, ${moved} moved into an outpost, ${kept} kept, ${cleared} merged and cleared`); console.log(fail ? fail + ' FAILED of ' + n : 'all ' + n + ' checks passed'); process.exit(fail ? 1 : 0);
