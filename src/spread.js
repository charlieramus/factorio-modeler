/* Plans one item over several planets: what each planet makes, and what is sent where. It decides only where things are made. How they are made
   on a planet is always the planner's solve(), once for each planet. No page code.

   The rules (docs/DECISIONS.md):
   - What a planet can make from its own ground it makes itself. Anything else that is solid is flown in finished, never as ore to work up there.
   - Of all sets of planets that can do the job the smallest is used, then the one that ships the least.
   - An item, and what was asked for too, is made on the planet that has to bring in the least for it, home first.
   - Fluids never travel. */
import { reach, solve, starters, usable } from './solver.js';
import { plan, planOptions } from './autobuild.js';

const SHIP = 100, ROUNDS = 80, sum = o => Object.values(o).reduce((a, b) => a + b, 0), list = l => l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}` : l[0];
const same = (a, b) => { const k = new Set([...Object.keys(a), ...Object.keys(b)]); return [...k].every(i => Math.abs((a[i] || 0) - (b[i] || 0)) <= 1e-9 * Math.max(1e-6, a[i] || 0, b[i] || 0)); };

/* What can be made where. `own` is what each planet makes from its own ground. */
function survey(D, s, item, given, last) {
  const all = Object.keys(D.planets), o = {}, cfgs = {}, own = {}, other = r => r.k === 'barrel' && r.o[0][0] !== item;   // barrels only when one is asked for
  for (const p of all) { o[p] = planOptions(D, { ...s, planet: p }, last); const runs = usable(D, o[p], true).filter(c => !other(c.r)).filter(c => !given.includes(c.r.o[0]?.[0]) || c.r.o.length > 1); own[p] = reach(runs.filter(c => c.r.k !== 'recycle'), new Set([...given, ...starters(D, p)]), true); reach(runs, own[p], true);
    /* Nothing is flown in to be shredded. */
    const shreds = c => (c.r.k === 'recycle' || c.r.id === 'scrap-recycling') && !c.r.i.every(([i]) => own[p].has(i)); cfgs[p] = runs.filter(c => !shreds(c)); o[p].avoid = Object.fromEntries([...runs.filter(shreds).map(c => c.r.id), ...D.recipes.filter(other).map(r => r.id)].map(id => [id, true])); }
  return { all, o, cfgs, own };
}
/* What each of these planets can make once they send each other everything solid. Returns planet -> items. */
function together(D, W, set) {
  const have = Object.fromEntries(set.map(p => [p, new Set(W.own[p])])), made = Object.fromEntries(set.map(p => [p, new Set(W.own[p])]));
  for (let ch = true; ch;) { ch = false; for (const p of set) { const was = have[p].size; for (const q of set) for (const i of made[q]) if (!D.items[i].f) have[p].add(i);
    reach(W.cfgs[p], have[p], true); for (const c of W.cfgs[p]) if (c.r.k !== 'recycle' && c.ins.every(([i]) => have[p].has(i) || c.net[i] > 0)) for (const [i, a] of c.outs) if (a > 0 && c.net[i] > 0) made[p].add(i); if (have[p].size !== was) ch = true; } }
  return made;
}
const subsets = l => Array.from({ length: 1 << l.length }, (_, k) => l.filter((_, b) => k >> b & 1)).sort((a, b) => a.length - b.length);

/* Why nothing makes an item: the first thing on the way down that no planet has. */
function blocked(D, W, made, item, seen = new Set()) {
  seen.add(item); const can = i => W.all.some(p => made[p].has(i)), rs = W.all.flatMap(p => W.cfgs[p]).filter(c => c.r.k !== 'recycle' && c.net[item] > 0); if (!rs.length) return { item, why: 'recipe' };
  for (const c of rs) for (const [i] of c.r.i) if (!can(i) && !seen.has(i)) return blocked(D, W, made, i, seen); return { item, why: D.items[item].f ? 'fluid' : 'loop' };
}

/* One plan on these planets, or null when it cannot be done. */
function spreadOver(D, W, { item, rate, home, given, at }, set, made) {
  const able = i => set.filter(p => made[p].has(i)), solid = [...new Set(set.flatMap(p => [...made[p]]))].filter(i => !D.items[i].f && !given.includes(i)), maker = { ...at }, trying = new Set(), forced = i => Object.hasOwn(at, i);
  /* What is flown to p, for a price that keeps it a last resort. `mine` is what p has been asked for. */
  const inputs = (p, mine = '') => { const out = {}; for (const i of solid) if (i !== mine && maker[i] !== p && (forced(i) || !W.own[p].has(i))) out[i] = SHIP; for (const i of given) out[i] = true; return out; };
  const run = (p, targets, mine) => { try { const P = solve(D, { ...W.o[p], inputs: inputs(p, mine), targets: Object.entries(targets).map(([id, rate]) => ({ id, rate })) }); return P.error || P.wide ? null : P; } catch (e) { return null; } };
  const flown = P => Object.entries(P.imports).filter(([i]) => !given.includes(i));
  const pickFor = i => { if (maker[i]) return maker[i]; const l = able(i).sort((a, b) => (b === home) - (a === home) || W.all.indexOf(a) - W.all.indexOf(b)), own = l.find(p => W.own[p].has(i)); if (own) return maker[i] = own;
    /* Who makes the things it takes is settled first, because a planet may make those itself. */
    let best = null, least = Infinity; trying.add(i); for (const p of l) { let P = run(p, { [i]: 1 }, i); for (let k = 0; P && k < 20; k++) { const open = flown(P).map(e => e[0]).filter(j => !maker[j] && !trying.has(j)); if (!open.length) break; if (open.map(j => pickFor(j)).includes(p)) P = run(p, { [i]: 1 }, i); }
      const n = P && !P.imports[i] ? flown(P).reduce((t, e) => t + e[1], 0) : Infinity; if (n < least * (1 - 1e-9)) { least = n; best = p; } } trying.delete(i); return maker[i] = best; };
  if (!pickFor(item)) return { stuck: item };
  let want = { [maker[item]]: { [item]: rate } }, plans = {}, asked = {}, nowhere = {};
  for (let k = 0; k < ROUNDS; k++) {
    const next = { [maker[item]]: { [item]: rate } }; nowhere = {};
    let again = false; for (const p of set) { if (!want[p]) { delete plans[p]; delete asked[p]; continue; } if (!asked[p] || !same(asked[p], want[p])) { const P = run(p, want[p]); if (!P) return { stuck: Object.keys(want[p])[0], on: p }; plans[p] = P; asked[p] = want[p]; }
      for (const [i, v] of flown(plans[p])) { const had = maker[i], q = pickFor(i); if (q && !had) { delete asked[q]; again = true; } if (!q || q === p) { (nowhere[p] ||= {})[i] = v; continue; } (next[q] ||= {})[i] = (next[q][i] || 0) + v; } }
    const done = !again && set.every(p => same(next[p] || {}, want[p] || {})); if (done) return settle(D, W, { item, rate, home, given }, set, plans, asked, maker, nowhere); want = next;
  }
  const last = Object.values(want).flatMap(w => Object.entries(w)).filter(([i]) => i !== item).sort((a, b) => b[1] - a[1])[0]; return { stuck: last ? last[0] : item, loop: true };
}
/* The answer: a part for each planet that does something, home first, with what it is sent and what it sends. */
function settle(D, W, { item, rate, home, given }, set, plans, asked, maker, nowhere) {
  const order = [home, ...W.all.filter(p => p !== home)].filter(p => plans[p] && plans[p].rows.length), sends = [], brought = {};
  for (const p of order) for (const [i, v] of Object.entries(plans[p].imports).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))) if (given.includes(i) || nowhere[p]?.[i]) (brought[i] ||= {})[p] = v; else sends.push({ item: i, from: maker[i], to: p, rate: v });
  return { item, rate, home, at: maker[item], sends, brought, parts: order.map(planet => ({ planet, plan: plans[planet], wants: asked[planet], out: sends.filter(v => v.from === planet), into: sends.filter(v => v.to === planet) })) };
}

/* The planets to bring an item from: those that make it from their own ground, or when there are none, those that can with parts flown in. */
export function makers(D, s, item, given = [], last = {}) { const W = survey(D, s, item, given, last), own = W.all.filter(p => W.own[p].has(item)); if (own.length) return own; const most = together(D, W, W.all); return W.all.filter(p => most[p].has(item)); }

/* ask: { item, rate per second, home: planet, given: item ids supplied from elsewhere, at: { item: planet } for what the user moved, last: remembered machines }.
   Returns { item, rate, home, at, parts: [{ planet, plan, wants, out, into }], sends: [{ item, from, to, rate }], brought: { item: { planet: rate } }, could: { item: planets } }, or { error, item }. */
export function spread(D, s, { item, rate, home = s.planet, given = [], at = {}, last = {} }) {
  const n = i => D.items[i].n, on = p => D.planets[p].n; if (given.includes(item)) return { item, error: plan(D, s, { item, rate, given }).error };
  const W = survey(D, s, item, given, last), most = together(D, W, W.all), could = i => W.all.filter(p => most[p].has(i));
  for (const [i, p] of Object.entries(at)) if (!most[p]?.has(i)) return { item: i, error: `${n(i)} cannot be made on ${on(p)}.` };
  if (!could(item).length) { const b = blocked(D, W, most, item), what = b.item === item ? '' : `${n(item)} cannot be made, because `, it = b.item === item ? n(b.item) : n(b.item).toLowerCase(); return { item: b.item, error: what + (b.why === 'recipe' ? `there is no recipe for ${it.toLowerCase()} on any planet.`.replace(/^t/, what ? 't' : 'T') : b.why === 'fluid' ? `${it} is a fluid that no planet can make where it is needed.` : `making ${it.toLowerCase()} takes ${it.toLowerCase()}, so it cannot be started.`) }; }
  /* The smallest set of planets that can make it, at home if any set can. */
  const must = [...new Set([home, ...Object.values(at)])], rest = W.all.filter(p => !must.includes(p)), ask = { item, rate, home, given, at }; let best = null, size = Infinity, stuck = null;
  for (const more of subsets(rest)) { if (more.length > size) break; const set = W.all.filter(p => must.includes(p) || more.includes(p)), made = together(D, W, set); if (!set.some(p => made[p].has(item))) continue; if (Object.entries(at).some(([i, p]) => !made[p].has(i))) continue;
    const S = spreadOver(D, W, ask, set, made); if (S.stuck) { stuck ||= S; continue; } size = more.length; S.shipped = S.sends.reduce((t, v) => t + v.rate, 0) + Object.values(S.brought).reduce((t, v) => t + sum(v), 0); if (!best || S.shipped < best.shipped * (1 - 1e-9)) best = S; }
  if (!best) { const i = stuck ? stuck.stuck : item; return { item: i, error: stuck?.loop ? `The planets need ${n(i).toLowerCase()} from each other in a circle that never settles. Mark it as supplied from elsewhere, or make it on another planet.` : `No plan could be worked out for ${n(i).toLowerCase()}${stuck?.on ? ' on ' + on(stuck.on) : ''}.` }; }
  best.could = Object.fromEntries([...new Set([item, ...best.sends.map(v => v.item), ...Object.keys(at)])].map(i => [i, could(i)])); return best;
}
