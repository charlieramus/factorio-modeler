/* Right-angle links that nobody has bent: square, off the machines, and never on top of a link that carries something else. */
import { readFileSync } from 'node:fs';
import { autobuild } from '../src/autobuild.js';
import { blank, ports } from '../src/doc.js';
import { size } from '../src/layout.js';
import { DEFAULTS, VERSION, upgrade } from '../src/prefs.js';
import { route } from '../src/route.js';
import { rng } from './random.js';
const load = m => JSON.parse(readFileSync(new URL('../src/data/' + m + '.json', import.meta.url), 'utf8')), DATA = { base: load('base'), sa: load('sa') };
let fail = 0, n = 0; const ok = (name, good, extra = '') => { n++; if (!good) { fail++; console.log('FAIL', name, String(extra).slice(0, 300)); } };
const inside = (s, b) => s.x1 < b.r - 1 && s.x2 > b.l + 1 && s.y1 < b.b - 1 && s.y2 > b.t + 1, sum = pts => pts.slice(1).reduce((t, p, i) => t + Math.abs(p[0] - pts[i][0]) + Math.abs(p[1] - pts[i][1]), 0);
/* Every way keeps to right angles, starts at its output and ends at its input, and has its label on it. */
function shape(name, links, found) {
  for (const l of links) { const { pts, at } = found.get(l.key); let bad = String(pts[0]) !== String(l.a) || String(pts[pts.length - 1]) !== String(l.b) ? 'ends' : '';
    pts.slice(1).forEach((p, i) => { const dx = p[0] - pts[i][0], dy = p[1] - pts[i][1]; if ((dx && dy) || (!dx && !dy)) bad = 'slanted or empty'; if (i && ((dx && pts[i][0] !== pts[i - 1][0]) || (dy && pts[i][1] !== pts[i - 1][1]))) bad = 'does not turn'; });
    if (pts.length > 1 && (pts[1][0] <= pts[0][0] || pts[pts.length - 1][0] <= pts[pts.length - 2][0])) bad = 'leaves or enters sideways'; if (!pts.slice(1).some((p, i) => Math.abs(sum([pts[i], at, p]) - sum([pts[i], p])) < 1e-6)) bad = 'label off the line'; ok(name + ' ' + l.key, !bad, bad + ' ' + JSON.stringify(pts)); }
}
/* Factories as auto-build places them. */
let wires = 0, under = 0, shared = 0, slowest = 0;
for (const mode of ['base', 'sa']) { const D = DATA[mode], d = blank(D, mode); for (const item of ['electronic-circuit', 'automation-science-pack', 'logistic-science-pack', 'military-science-pack', 'chemical-science-pack', 'production-science-pack', 'utility-science-pack', 'processing-unit', 'rocket-fuel', 'low-density-structure', 'electric-engine-unit', 'nuclear-reactor']) {
  const r = autobuild(D, d, { item, rate: 1 }); if (r.error) { ok('builds ' + item, false, r.error); continue; } const at = new Map(r.nodes.map(v => { const p = ports(D, v, d.settings); return [v.id, { v, p, s: size(p) }]; })), y = (o, side, i) => o.v.y + (o.p[side].indexOf(i) + 0.5) * o.s.body / o.p[side].length;
  const boxes = [...at].map(([id, o]) => ({ id, l: o.v.x, t: o.v.y, r: o.v.x + o.s.w, b: o.v.y + o.s.h })), links = r.links.filter(l => l.from !== l.to).map(l => { const a = at.get(l.from), b = at.get(l.to); return { key: l.id || `${l.from}>${l.to}:${l.item}`, from: l.from, to: l.to, out: l.from + l.item, in: l.to + l.item, a: [a.v.x + a.s.w, y(a, 'outs', l.item)], b: [b.v.x, y(b, 'ins', l.item)], wide: 112 }; });
  const t = performance.now(), found = route(links, boxes); slowest = Math.max(slowest, performance.now() - t); shape(mode + ' ' + item, links, found); wires += links.length; ok('the same every time ' + item, JSON.stringify([...route(links, boxes)]) === JSON.stringify([...found]));
  const all = links.flatMap(l => found.get(l.key).segs.map(s => ({ ...s, key: l.key }))); under += links.filter(l => found.get(l.key).segs.some(s => boxes.some(b => inside(s, b)))).length;
  for (const l of links) if (found.get(l.key).segs.some(s => all.some(o => o.out !== s.out && o.in !== s.in && (s.x1 === s.x2 ? o.x1 === o.x2 && o.x1 === s.x1 && Math.min(s.y2, o.y2) > Math.max(s.y1, o.y1) : o.y1 === o.y2 && o.y1 === s.y1 && Math.min(s.x2, o.x2) > Math.max(s.x1, o.x1))))) shared++; } }
ok('hardly any run under a machine', under <= wires * 0.01, `${under} of ${wires}`); ok('hardly any lie on another item', shared <= wires * 0.02, `${shared} of ${wires}`);
/* Machines anywhere, even on top of each other, and links going backwards. */
const { rnd } = rng(5); let loose = 0; for (let k = 0; k < 400; k++) { const boxes = Array.from({ length: 3 + Math.floor(rnd() * 12) }, (_, i) => { const l = Math.round(rnd() * 90) * 10, t = Math.round(rnd() * 60) * 10; return { id: 'n' + i, l, t, r: l + 140, b: t + 114 }; }), links = [];
  for (let i = 0; i < boxes.length; i++) { const a = boxes[i], b = boxes[Math.floor(rnd() * boxes.length)]; if (a !== b) links.push({ key: 'l' + i, from: a.id, to: b.id, out: a.id, in: b.id, a: [a.r, a.t + 34], b: [b.l, b.t + (rnd() < 0.5 ? 17 : 51)], wide: 112 }); } shape('loose ' + k, links, route(links, boxes)); loose += links.length;
  /* Dragging one machine draws its links alone, among the rest as they lie. */
  if (links.length > 1) { const all = route(links, boxes), one = links[0]; shape('one alone ' + k, [one], route([one], boxes, links.slice(1).map(l => all.get(l.key)))); } }

/* Preferences: the new defaults arrive once, and a choice made after that stays. */
const same = (name, a, b) => ok(name, JSON.stringify(a) === JSON.stringify(b), JSON.stringify(a)), pickOf = p => Object.fromEntries(Object.keys(DEFAULTS).map(k => [k, p[k]]));
same('someone new', pickOf(upgrade({})), DEFAULTS); const old = upgrade({ v: 2, theme: 'light', lines: 'curve', unit: 1, side: false, totals: false, open: 'abc', cost: 'raw', belt: { base: 2, sa: 1 }, hide: { fit: true } }); same('saved before', pickOf(old), DEFAULTS); same('and keeps the rest', [old.open, old.cost, old.belt, old.hide, 'totals' in old], ['abc', 'raw', { base: 2, sa: 1 }, { fit: true }, false]);
const chosen = { theme: 'light', lines: 'curve', unit: 1, side: false }; same('a choice stays', pickOf(upgrade({ v: VERSION, ...chosen })), chosen); ok('the page knows the version', readFileSync(new URL('../index.html', import.meta.url), 'utf8').includes(`p.v>=${VERSION}&&`));
console.log(`route: ${wires} auto-built links, ${under} under a machine, ${shared} on another item, slowest factory ${slowest.toFixed(0)} ms; ${loose} loose links`); console.log(fail ? fail + ' FAILED of ' + n : 'all ' + n + ' checks passed'); process.exit(fail ? 1 : 0);
