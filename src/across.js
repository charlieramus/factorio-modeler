/* Puts a plan over several planets, from spread(), into a factory: sections, machines and links in one go. No page code. */
import { boxesOf, raise } from './autobuild.js';
import { evaluate } from './flow.js';
import { freshId, survey, things } from './doc.js';
import { layout, size } from './layout.js';
import { placeAt, places, settle } from './place.js';

const GAP = 60;
/* A name for a new section: its planet's, with a number when that is taken. */
export function sectionName(D, d, planet) { const base = D.planets[planet].n, used = d.outposts.map(g => g.name); let name = base; for (let k = 2; used.includes(name); k++) name = `${base} ${k}`; return name; }
/* Where a planet already is in this factory, as an outpost id: the open level, else the main factory (''), else the first section on it. Null when it is nowhere. */
export const seatOf = (d, level, planet) => placeAt(d, level).planet === planet ? level : d.settings.planet === planet ? '' : d.outposts.find(g => g.planet === planet)?.id ?? null;

/* S: from spread(), whose home is the planet of `level`, or the one it moves to. join: the inputs the product feeds, or none. An empty level that has no part in the plan
   goes to where the product is made. Returns { doc, rows, fresh: ids of new sections, seats: { planet: outpost id }, crowded: whether old sections now overlap, limited, off, apart }. */
export function buildOver(D, doc, S, { level = '', join = [] } = {}) {
  const d = structuredClone(doc), here = places(d), empty = !d.nodes.some(n => here(n.in).id === here(level).id), had = new Set(things(d).map(v => v.id)), has = p => S.parts.some(v => v.planet === p);
  if (placeAt(d, level).planet !== S.home && !join.length) settle(d, level, S.home); if (empty && !join.length && !has(S.home) && seatOf(d, level, S.at) === null) settle(d, level, S.at);
  const seats = {}, fresh = []; for (const { planet } of S.parts) { let at = seatOf(d, level, planet); if (at === null) { at = freshId(d.outposts, 'g'); d.outposts.push({ id: at, name: sectionName(D, d, planet), planet, x: 0, y: 0, in: '' }); fresh.push(at); } seats[planet] = at; }
  const nth = p => S.parts.findIndex(v => v.planet === p), B = raise(D, d, S.parts.map(p => ({ plan: p.plan, at: seats[p.planet] })), S.sends.map(v => ({ item: v.item, from: nth(v.from), to: nth(v.to) })), { item: S.item, rate: S.rate, join, from: nth(S.at) });
  d.nodes = B.nodes; d.links = B.links; const R = evaluate(D, d, d.settings), at = places(d), top = survey(d, R, '');
  /* Each level is laid out by itself, below what was there, or to its left when it feeds it. On the top level the new sections stand among the machines, in the order things flow. */
  for (const lvl of new Set([...Object.values(seats), ''])) {
    const rows = B.rows.filter(v => v.n.in === lvl), boxes = boxesOf(D, rows, at(lvl).s), seen = lvl ? survey(d, R, lvl) : top, room = g => size(seen.boxes.get(g.id), g.planet ? 'section' : 'outpost'); if (!lvl) for (const id of fresh) boxes.push({ id, ...room({ id, planet: true }) }); if (!boxes.length) continue;
    const old = things(d).filter(v => v.in === lvl && had.has(v.id)).map(v => { const h = v.id[0] === 'g' ? room(v).h : v.id[0] === 't' ? v.h : 150; return { x: v.x, y: v.y, end: v.y + h }; }), x = old.length ? Math.min(...old.map(o => o.x)) : 0, feeds = join.length > 0 && old.length > 0; let y = old.length ? Math.max(...old.map(o => o.end)) + GAP : 0;
    const wires = B.links.flatMap(l => { const from = seen.rep(l.from), to = seen.rep(l.to); return from && to && from !== to ? [{ from, to }] : []; }), spots = layout(boxes, wires), wide = Math.max(...boxes.map(b => spots.get(b.id).x + b.w)); if (feeds) y = Math.min(...old.map(o => o.y)); const left = feeds ? x - wide - 160 : x; for (const v of things(d)) { const p = !had.has(v.id) && v.in === lvl && spots.get(v.id); if (p) { v.x = Math.round((left + p.x) / 10) * 10; v.y = Math.round((y + p.y) / 10) * 10; } } }
  /* Sections that were there keep their place, so one that got more goods can now reach over what is under it. */
  const frames = things(d).filter(v => !v.in && had.has(v.id) && v.id[0] === 'g').map(v => ({ x: v.x, y: v.y, ...size(top.boxes.get(v.id), v.planet ? 'section' : 'outpost') })), crowded = frames.some((a, k) => frames.some((b, j) => j > k && a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h));
  return { doc: d, rows: B.rows, fresh, seats, crowded, limited: B.limited, off: B.off, apart: B.apart };
}
