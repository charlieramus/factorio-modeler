/* A loadout is everything fitted to one node's machines: a module per slot, its beacons, and their qualities. This reads, stores and moves them.
   What a loadout does to a machine is worked out in configure(), in src/solver.js. No page code. */
import { nodeConfig, recipe } from './flow.js';
import { MOST_BEACONS, beaconFits, beaconKind, beaconOf, loadout, moduleFits, takesBeacons } from './solver.js';

const same = (a, b) => a === b || !!(a && b && a.id === b.id && a.q === b.q), alike = l => l.length > 0 && l.every(m => m && same(m, l[0])), tidy = m => m ? [m.id, m.q] : null;
/* Write a loadout onto a node the shortest way that says the same. */
export function store(n, load) {
  n.module = n.beacon = ''; n.beaconN = 0; delete n.mods; delete n.beacons; delete n.quality; const [g] = load.beacons;
  if (alike(load.mods) && load.mods[0].q === null) n.module = load.mods[0].id; else if (load.mods.some(Boolean)) n.mods = load.mods.map(tidy);
  if (load.beacons.length === 1 && !g.b && g.q === null && alike(g.mods) && g.mods[0].q === null) { n.beacon = g.mods[0].id; n.beaconN = g.n; } else if (g) n.beacons = load.beacons.map(({ n, q, mods, b }) => ({ n, q, mods: mods.map(tidy), ...(b ? { b } : {}) }));
  if (load.q !== null) n.quality = load.q; return n;
}
/* Fit a loadout to a machine and recipe it may not suit. Returns { load, dropped: [[module id or 'beacon', how many]], unfit }, where unfit means more was lost than spare copies.
   One module in every slot stays one module in every slot; anything else keeps its place, or moves to a free slot when its own is gone. */
export function refit(D, M, r, load) {
  const lost = new Map(); let unfit = false; const drop = (id, k = 1) => { unfit = true; lost.set(id, (lost.get(id) || 0) + k); }, mods = Array(M.m).fill(null), fits = m => moduleFits(D, M, r, m.id);
  if (alike(load.mods) && fits(load.mods[0])) { mods.fill(load.mods[0]); if (load.mods.length > M.m) { drop(load.mods[0].id, load.mods.length - M.m); unfit = false; } }
  else { const late = []; load.mods.forEach((m, k) => { if (!m) return; if (!fits(m)) drop(m.id); else if (k < M.m) mods[k] = m; else late.push(m); }); for (const m of late) { const k = mods.indexOf(null); if (k < 0) drop(m.id); else mods[k] = m; } }
  const ok = takesBeacons(M, r); if (!ok) load.beacons.forEach(g => drop('beacon', g.n)); return { load: { q: load.q, mods, beacons: ok ? load.beacons : [] }, dropped: [...lost], unfit };
}
/* The machine a node really runs in here, which its loadout is edited for. */
export const workedAs = (D, n, s) => { const c = nodeConfig(D, n, s); return c && c.mid ? D.machines[c.mid] : null; };
/* The machine that was chosen, even when this planet rules it out, so that looking at another planet loses nothing. */
const chosen = (D, n, s) => { const r = recipe(D, n.recipe), own = D.machines[n.machine], c = own && own.c.some(k => r.c.includes(k)) ? null : nodeConfig(D, n, s); return own && !c ? own : c && c.mid ? D.machines[c.mid] : null; };
/* What a node carries now, or null when it has no machine. */
export const loadOf = (D, n, s, M = workedAs(D, n, s)) => M && loadout(D, M, recipe(D, n.recipe), n);
export const emptyLoad = { q: null, mods: [], beacons: [] };
/* Give a node a loadout, leaving out what does not fit. Returns what was dropped, or null when it has no machine. */
export function fit(D, n, s, load) { const M = workedAs(D, n, s); if (!M) return null; const f = refit(D, M, recipe(D, n.recipe), load); store(n, f.load); return f.dropped; }
/* Change something else about a node, such as its machine or recipe, and keep what still fits. */
export function keepLoad(D, n, s, edit) { const load = loadOf(D, n, s) || emptyLoad; edit(n); return fit(D, n, s, load) || []; }

/* Read a loadout from an untrusted node onto a clean one: known modules and qualities, whole counts, and nothing the machine cannot take. */
export function readLoad(D, n, raw, s) {
  const level = q => D.quality.length > 1 && D.quality.some(v => v[1] === q) ? q : null, list = v => Array.isArray(v) ? v : [], slot = (v, fits) => Array.isArray(v) && typeof v[0] === 'string' && fits(v[0]) ? [v[0], level(v[1])] : null;
  const r = recipe(D, n.recipe), known = id => Object.hasOwn(D.modules, id); if (Array.isArray(raw.mods)) { n.mods = raw.mods.slice(0, 20).map(v => slot(v, known)); n.module = ''; }
  if (Array.isArray(raw.beacons)) { let left = MOST_BEACONS; n.beacons = []; n.beacon = ''; n.beaconN = 0; for (const v of raw.beacons.slice(0, MOST_BEACONS)) { const many = v && Number.isFinite(v.n) ? Math.min(left, Math.max(0, Math.round(v.n))) : 0; if (!many) continue; left -= many; const b = beaconKind(D, v.b); n.beacons.push({ n: many, q: level(v.q), mods: Array.from({ length: beaconOf(D, b).slots }, (_, k) => slot(list(v.mods)[k], id => beaconFits(D, id, b))), ...(b ? { b } : {}) }); } }
  const q = level(raw.quality); if (q !== null) n.quality = q; if (!n.mods && !n.beacons && q === null) return n;   // the short form is stored as it is: configure() leaves out what does not fit
  const load = loadOf(D, n, s, chosen(D, n, s)); if (load) return store(n, load); if (n.mods && !n.mods.some(Boolean)) delete n.mods; if (n.beacons && !n.beacons.length) delete n.beacons; return n;
}
