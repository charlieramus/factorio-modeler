/* Auto-build: turns the planner's answer for one item into ordinary nodes, links and as few limits as reproduce it. No page code. */
import { avoidFor, machinesFor, offFor, defaults, solve } from './solver.js';
import { evaluate } from './flow.js';
import { freshId, ports, prune } from './doc.js';
import { layout, size } from './layout.js';
import { placeAt } from './place.js';

/* The machine a new node starts with: the one last chosen for this kind of recipe, else the best a player normally has on this planet. */
export const preferred = (D, s, r, last) => { const id = r.c.length ? last[s.mode + ' ' + r.c[0]] : null; return id && machinesFor(D, s, r).includes(id) ? id : null; };

/* How the planner is set up for a factory: its planet and research, and the machines last chosen. */
export function planOptions(D, s, last = {}) {
  const machine = {}; for (const r of D.recipes) { const id = preferred(D, s, r, last); if (id) machine[r.id] = id; }
  return { ...defaults(s.mode), ...s, off: offFor(D, s.mode, s.planet), avoid: avoidFor(D), machine, recycle: s.planet === 'fulgora' };
}

/* ask: { item, rate per second, given: item ids brought in from elsewhere, last: remembered machines }. Returns the planner's result, or { error }. */
export function plan(D, s, { item, rate, given = [], last = {} }) {
  const name = D.items[item].n, planet = D.planets[s.planet].n; if (given.includes(item)) return { error: `${name} is on the list of things supplied from elsewhere, so there is nothing to build.` };
  let P; try { P = solve(D, { ...planOptions(D, s, last), inputs: Object.fromEntries(given.map(i => [i, true])), targets: [{ id: item, rate }] }); } catch (e) { return { error: `No plan could be worked out for ${name.toLowerCase()}.` }; }
  if (P.error) return { error: P.error }; if (P.imports[item]) return { error: `${name} cannot be made on ${planet}.` };
  return P.rows.length ? P : { error: `There is no recipe for ${name.toLowerCase()} on ${planet}.` };
}
/* Another planet that can make what is asked for: the one that brings in the least, or null. fits(planet) can rule some out. */
export function elsewhere(D, s, ask, fits = () => true) {
  const brought = P => Object.values(P.imports), sum = l => l.reduce((a, b) => a + b, 0);
  const found = Object.keys(D.planets).filter(p => p !== s.planet && fits(p)).map(planet => ({ planet, P: plan(D, { ...s, planet }, ask) })).filter(v => !v.P.error);
  return found.sort((a, b) => sum(brought(a.P)) - sum(brought(b.P)) || brought(a.P).length - brought(b.P).length)[0]?.planet ?? null;
}
const free = n => n.limit === null && !n.aim, count = r => r.machines || r.crafts, near = (a, b) => Math.abs(a - b) <= 1e-6 * Math.max(1e-6, Math.abs(b));

/* The bodies of nodes, for layout(). */
export const boxesOf = (D, rows, s) => rows.map(({ n }) => ({ id: n.id, ...size(ports(D, n, s)) }));

/* Turns plans into nodes, links and limits on a copy of `doc`, all at 0, 0. parts: [{ plan, at: the outpost to put it in }]. sends: [{ item, from, to }] between parts, by number.
   `from` is the part that makes ask.item. The rest of ask is as for autobuild(). Returns { nodes, links, edges, rows: [{ r: from the plan, n: node, k: part }], added, limited, off, apart }. */
export function raise(D, doc, parts, sends, { item, rate, join = [], from = 0 }) {
  const d = { ...doc, nodes: doc.nodes.slice(), links: doc.links.slice() }, rows = parts.flatMap(({ plan, at }, k) => plan.rows.map(r => { const n = { id: freshId(d.nodes), recipe: r.id, machine: r.cfg.mid || '', module: '', beacon: '', beaconN: 0, fuel: r.cfg.fuel || 'coal', limit: null, x: 0, y: 0, in: at }; d.nodes.push(n); return { r, n, k }; }));
  const gives = (v, i) => v.r.outs.some(o => o[0] === i), takes = (v, i) => v.r.ins.some(o => o[0] === i), nets = (v, i) => gives(v, i) && (v.r.cfg.net[i] || 0) > 0;
  /* Something both made here and brought in from nowhere in the plan cannot be one link, so it is left for the user: red where used, green where made. */
  const flown = (k, i) => sends.some(v => v.to === k && v.item === i), split = parts.map(({ plan }, k) => Object.keys(plan.imports).filter(i => !flown(k, i) && rows.some(v => v.k === k && gives(v, i))));
  const edges = []; for (const a of rows) for (const i of new Set(a.r.outs.map(o => o[0]))) if (!split[a.k].includes(i)) for (const b of rows) if (b.k === a.k && takes(b, i)) edges.push({ from: a.n.id, to: b.n.id, item: i });
  for (const v of sends) for (const a of rows) if (a.k === v.from && nets(a, v.item)) for (const b of rows) if (b.k === v.to && takes(b, v.item)) edges.push({ from: a.n.id, to: b.n.id, item: v.item });
  const makers = rows.filter(v => v.k === from && nets(v, item)); d.links.push(...edges); for (const m of makers) for (const j of join) d.links.push({ from: m.n.id, to: j.id, item, toSlot: j.slot }); prune(D, d);
  /* Start from one limit, on the product, or none when what it feeds already sets the size. Pin whatever then differs from the plan, nearest the product first. */
  const mine = new Set(rows.map(v => v.n.id)), part = join.length ? d : { ...d, nodes: rows.map(v => v.n), links: d.links.filter(l => mine.has(l.from)) }, off = () => { const R = evaluate(D, part, d.settings); return rows.filter(({ r, n }) => { const v = R.nodes.get(n.id); return !near(n.machine ? v.machines : v.crafts, count(r)); }); };
  /* The product's limit is the rate that was asked for. A maker that also uses its product, or shares the job with another, gets its own part of the plan. */
  if (!join.length) makers.forEach(({ r, n }) => { const made = r.outs.reduce((s, [i, a]) => s + (i === item ? a : 0), 0); n.aim = item; n.rate = near(made, rate) ? rate : made; });
  let wrong = off(); while (wrong.length) { const next = wrong.find(v => free(v.n)); if (!next) break; next.n.limit = count(next.r); wrong = off(); }
  /* A loop that gives back exactly what it takes, such as chlorine through lithium in Krastorio 2, settles too low while anything around it has no limit yet. Then every machine gets its limit, unless that does not help either. */
  if (wrong.length) { const few = rows.map(v => v.n.limit); for (const { r, n } of rows) if (!n.aim) n.limit = count(r); const now = off(); if (now.length < wrong.length) wrong = now; else rows.forEach(({ n }, k) => { n.limit = few[k]; }); }
  return { nodes: d.nodes, links: d.links, edges, rows, added: [...mine], limited: rows.filter(v => !free(v.n)).length, off: wrong.length, apart: [...new Set(split.flat())].map(i => D.items[i].n) };
}
/* Adds a factory to a copy of `doc`. `at` is the outpost to put it in, whose planet it is built for, `join` the inputs to feed: [{ id, slot }], and `spot` its corner.
   Returns { error }, or what raise() does with the plan. `off` counts nodes that differ from the plan, `apart` names items to link by hand. */
export function autobuild(D, doc, ask) {
  const { s } = placeAt(doc, ask.at), P = plan(D, s, ask), { spot = { x: 0, y: 0 } } = ask; if (P.error) return P;
  const B = raise(D, doc, [{ plan: P, at: ask.at || '' }], [], ask), where = layout(boxesOf(D, B.rows, s), B.edges); for (const { n } of B.rows) { const p = where.get(n.id); n.x = spot.x + p.x; n.y = spot.y + p.y; } return { ...B, plan: P };
}
