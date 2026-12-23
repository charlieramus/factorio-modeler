/* Factorio production solver: picks recipes and rates with a linear program. No dependencies. */
/* Dual simplex for: minimise c.x  s.t. A x >= b, x >= 0, with every c >= 0 (so x = 0 is dual feasible and no phase 1 is needed). */
function solveLP(cols, costs, b) {
  const m = b.length, n = cols.length, w = n + m + 1;
  const T = []; const basis = new Int32Array(m);
  for (let i = 0; i < m; i++) { const r = new Float64Array(w); r[n + i] = 1; r[w - 1] = -b[i]; T.push(r); basis[i] = n + i; }
  cols.forEach((col, j) => { for (const [i, v] of col) T[i][j] -= v; });
  const z = new Float64Array(w); for (let j = 0; j < n; j++) z[j] = costs[j] * (1 + 1e-7 * ((j * 7919) % 101));
  for (let iter = 0; iter < 20000; iter++) {
    const bland = iter > 4000; let r = -1, worst = -1e-9;
    for (let i = 0; i < m; i++) { const v = T[i][w - 1]; if (v < worst) { r = i; if (bland) break; worst = v; } }
    if (r < 0) { const x = new Float64Array(n); for (let i = 0; i < m; i++) if (basis[i] < n) x[basis[i]] = Math.max(0, T[i][w - 1]); return x; }
    const R = T[r]; let c = -1, best = Infinity;
    for (let j = 0; j < w - 1; j++) if (R[j] < -1e-9) { const q = z[j] / -R[j]; if (q < best - 1e-12 || (!bland && q < best + 1e-12 && c >= 0 && R[j] < R[c])) { best = q; c = j; } }
    if (c < 0) return null;
    const p = R[c]; for (let j = 0; j < w; j++) R[j] /= p; R[c] = 1;
    for (let i = 0; i < m; i++) if (i !== r) { const f = T[i][c]; if (f !== 0) { const Q = T[i]; for (let j = 0; j < w; j++) if (R[j] !== 0) Q[j] -= f * R[j]; Q[c] = 0; } }
    const f = z[c]; if (f !== 0) { for (let j = 0; j < w; j++) if (R[j] !== 0) z[j] -= f * R[j]; z[c] = 0; }
    basis[r] = c;
  }
  throw new Error('Solver did not converge');
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const meets = (sc, props) => (sc || []).every(([p, lo, hi]) => (lo == null || props[p] >= lo) && (hi == null || props[p] <= hi));
/* Quality scales only a module's beneficial effects, truncated to whole percents as the game does. */
function moduleEffect(D, id, level) {
  const m = D.modules[id], out = {}; if (!m) return out;
  for (const k in m.e) { const good = k === 'consumption' || k === 'pollution' ? m.e[k] < 0 : m.e[k] > 0; const v = m.e[k];
    out[k] = good && level ? Math.trunc(v * (1 + 0.3 * level) * (k === 'quality' ? 1000 : 100) + (v > 0 ? 1e-6 : -1e-6)) / (k === 'quality' ? 1000 : 100) : v; }
  return out;
}

/* What the game lets into a slot. An effect that only makes things worse is never a reason to refuse. */
export const moduleFits = (D, M, r, id) => { const m = Object.hasOwn(D.modules, id) && D.modules[id], ok = k => !M.ae || M.ae.includes(k); if (!m || !M.m) return false; return m.cat === 'productivity' ? !!r.p && ok('productivity') : Object.keys(m.e).every(k => m.e[k] < 0 || k === 'consumption' || k === 'pollution' || ok(k)); };
/* A pack can have more than one beacon, as D.beacons. A group of beacons says which as "b", and says nothing when it is the ordinary one, D.beacon. */
export const beaconKind = (D, b) => D.beacons && typeof b === 'string' && b !== 'beacon' && Object.hasOwn(D.beacons, b) ? b : '';
export const beaconOf = (D, b) => beaconKind(D, b) ? D.beacons[b] : D.beacon;
export const beaconFits = (D, id, b) => Object.hasOwn(D.modules, id) && Object.keys(D.modules[id].e).every(k => D.modules[id].e[k] < 0 || beaconOf(D, b).ae.includes(k));
export const takesBeacons = (M, r) => !M.nb && !!M.m && r.k !== 'farm';
export const MOST_BEACONS = 30;
/* A node's loadout, slot by slot: { q, mods: [{ id, q } or null], beacons: [{ n, q, mods, b }] }, holding only what fits. A null q follows Settings.
   A node stores it the short way, as one module for every slot (`module`) and one kind of beacon (`beacon`, `beaconN`), or in full (`mods`, `beacons`, `quality`). */
export function loadout(D, M, r, n) {
  const slot = (v, fits) => v && fits(v[0]) ? { id: v[0], q: v[1] ?? null } : null, inM = id => moduleFits(D, M, r, id), inB = id => beaconFits(D, id); let left = MOST_BEACONS;
  const groups = !takesBeacons(M, r) ? [] : n.beacons || (n.beacon && n.beaconN > 0 && inB(n.beacon) ? [{ n: n.beaconN, q: null, mods: Array(D.beacon.slots).fill([n.beacon, null]) }] : []);
  return { q: n.quality ?? null, mods: Array.from({ length: M.m }, (_, k) => slot(n.mods ? n.mods[k] : n.module && [n.module, null], inM)),
    beacons: groups.map(g => { const many = Math.min(left, g.n); left -= many; const b = beaconKind(D, g.b); return { n: many, q: g.q ?? null, mods: Array.from({ length: beaconOf(D, b).slots }, (_, k) => slot(g.mods[k], id => beaconFits(D, id, b))), ...(b ? { b } : {}) }; }).filter(g => g.n > 0) };
}
/* Equal modules together, as [id, level, how many]. */
const tally = mods => { const m = new Map(); for (const v of mods) if (v) { const k = v.id + v.at; m.has(k) ? m.get(k)[2]++ : m.set(k, [v.id, v.at, 1]); } return [...m.values()]; };

/* Planet-specific machines start ticked only where a player normally first has them. Recipes that need one of these two on a space platform come so late that a player
   has brought it along, so there it is LAST: used when nothing else can make something, and otherwise left alone, because an early platform has neither. */
const LAST = 2, CARRIED = ['electromagnetic-plant', 'cryogenic-plant'];
const HOME = { foundry: 'vulcanus', 'big-mining-drill': 'vulcanus', 'electromagnetic-plant': 'fulgora', biochamber: 'gleba', 'cryogenic-plant': 'aquilo' };
function lockedFor(planet) { const off = {}; for (const m in HOME) if (planet !== 'aquilo' && HOME[m] !== planet) off[m] = planet === 'space-platform' && CARRIED.includes(m) ? LAST : 1; return off; }
/* What a new plan leaves out, or keeps for last: the machines of other planets, or in a mod pack whatever its data says comes late. */
const offFor = (D, mode, planet) => mode === 'sa' ? lockedFor(planet) : D.late ? Object.fromEntries(D.late.machines.map(m => [m, LAST])) : {}, avoidFor = D => D.late ? Object.fromEntries(D.late.recipes.map(r => [r, 1])) : {};
function defaults(mode) { return { mode, planet: 'nauvis', targets: [], off: mode === 'sa' ? lockedFor('nauvis') : {}, avoid: {}, inputs: {}, machine: {}, rowModule: {}, fuel: 'coal', module: '', moduleQ: 0, fallback: '', beacon: '', beaconN: 0, beaconQ: 0, beaconModQ: 0, machineQ: 0, mining: 0, research: {}, recycle: false, yield: 100 }; }

function machinesFor(D, o, r) {
  const props = D.planets[o.planet].props;
  return Object.keys(D.machines).filter(id => { const m = D.machines[id];
    return m.c.some(c => r.c.includes(c)) && (!m.fr || m.fr === r.id) && meets(m.sc, props) && !(r.i.some(i => D.items[i[0]].f) && id === 'burner-mining-drill'); })
    .sort((a, b) => { const A = D.machines[a], B = D.machines[b]; return B.s * (1 + (B.bp || 0)) - A.s * (1 + (A.bp || 0)) || (A.fuel ? 1 : 0) - (B.fuel ? 1 : 0); });
}
function pickMachine(D, o, r) {
  const all = machinesFor(D, o, r); if (!all.length) return null;
  if (o.machine[r.id] && all.includes(o.machine[r.id])) return o.machine[r.id];
  return all.find(id => !o.off[id]) || all.find(id => o.off[id] === LAST) || null;
}

/* Everything about one recipe in its chosen machine, per single craft. The machine's loadout is o.fit, a node, or else the plan's one module and one beacon.
   `load` is the loadout with the quality level each part really has (`at`), and `held` says which of the game's limits it runs into. */
function configure(D, o, r) {
  const inn = r.i.map(x => x.slice()), mid = r.c.length ? pickMachine(D, o, r) : null;
  if (r.c.length && !mid) return null;
  const cfg = { r, mid, speed: 0, prod: 0, kw: 0, fuelMW: 0, load: null, nbeacon: 0, held: {}, all: mid ? machinesFor(D, o, r) : [] };
  if (mid) {
    const M = D.machines[mid]; const ok = k => !M.ae || M.ae.includes(k);
    const chosen = o.rowModule[r.id] !== undefined ? o.rowModule[r.id] : o.module;
    const allowed = id => moduleFits(D, M, r, id), mod = allowed(chosen) ? chosen : (o.rowModule[r.id] === undefined && allowed(o.fallback) ? o.fallback : '');
    const load = cfg.load = loadout(D, M, r, o.fit || { module: mod, beacon: o.beacon, beaconN: o.beaconN }), mark = (v, std) => { if (v) v.at = v.q ?? std; }; mark(load, o.machineQ); load.mods.forEach(v => mark(v, o.moduleQ)); load.beacons.forEach(g => { mark(g, o.beaconQ); g.mods.forEach(v => mark(v, o.beaconModQ)); });
    let sp = 0, pr = (M.bp || 0), co = 0;
    for (const [id, at, many] of tally(load.mods)) { const e = moduleEffect(D, id, at); sp += (e.speed || 0) * many; pr += (e.productivity || 0) * many; co += (e.consumption || 0) * many; }
    cfg.nbeacon = load.beacons.reduce((s, g) => s + g.n, 0); const beside = {}; for (const g of load.beacons) beside[g.b || ''] = (beside[g.b || ''] || 0) + g.n;   // what each beacon gives shrinks with how many there are of the same beacon, whatever is in them
    for (const g of load.beacons) { const B = beaconOf(D, g.b); g.kw = B.kw * (1 - g.at / 6);   // per beacon: each quality level saves a sixth
      for (const [id, at, many] of tally(g.mods)) { const e = moduleEffect(D, id, at), k = g.n * many * (B.eff + B.effq * g.at) * B.profile[beside[g.b || ''] - 1]; if (ok('speed')) sp += (e.speed || 0) * k; if (ok('consumption')) co += (e.consumption || 0) * k; } }
    for (const t in o.research) for (const [id, ch] of D.research[t] || []) if (id === r.id) pr += ch * o.research[t];
    if (M.mine) pr += o.mining / 100;
    cfg.prod = M.mine ? Math.max(0, pr) : clamp(pr, 0, 3);
    if (!r.p && !M.mine) { let base = (M.bp || 0); for (const t in o.research) for (const [id, ch] of D.research[t] || []) if (id === r.id) base += ch * o.research[t]; cfg.prod = clamp(base, 0, 3); }
    if (r.k === 'recycle' || r.k === 'farm' || r.k === 'boil' || r.k === 'burn' || r.c[0] === 'pump') cfg.prod = 0;
    cfg.held = { speed: 1 + sp < 0.2 - 1e-9, power: 1 + co < 0.2 - 1e-9, prod: !M.mine && cfg.prod === 3 && pr > 3 + 1e-9 };
    cfg.speed = M.s * (M.m || M.mine || M.fuel || M.dr ? 1 + 0.3 * (r.k === 'farm' || M.mine || r.k === 'boil' ? 0 : load.at) : 1) * Math.max(0.2, 1 + sp);
    cfg.perMachine = cfg.speed / r.t;                              // crafts per second per machine
    const use = M.kw * Math.max(0.2, 1 + co);
    if (M.fuel) { cfg.fuelMW = use / 1000 / (M.fe || 1);
      const opts = D.fuels.filter(f => f[2].some(c => M.fuel.includes(c))); const f = opts.find(x => x[0] === o.fuel) || opts[0];
      if (f) { cfg.fuel = f[0]; const per = cfg.fuelMW / cfg.perMachine / f[1]; cfg.fuelPer = per; } }
    else cfg.kw = use + (M.dr || 0);
  }
  const net = {}; for (const [i, a] of inn) net[i] = (net[i] || 0) - a;
  if (cfg.fuel) net[cfg.fuel] = (net[cfg.fuel] || 0) - cfg.fuelPer;
  const y = r.k === 'mine' && r.c[0] === 'mine:basic-fluid' ? o.yield / 100 : 1;
  cfg.outs = r.o.map(([i, a, p]) => [i, (a + p * cfg.prod) * y]);
  for (const [i, a] of cfg.outs) net[i] = (net[i] || 0) + a;
  cfg.net = net; cfg.ins = inn.concat(cfg.fuel ? [[cfg.fuel, cfg.fuelPer]] : []); return cfg;
}

/* The recipes that can run under these options, each in its chosen machine. */
function usable(D, o, barrels = false) {
  const P = D.planets[o.planet], out = [];
  for (const r of D.recipes) {
    if (o.avoid[r.id] || !meets(r.sc, P.props)) continue;
    if ((r.k === 'mine' || r.k === 'gather') && !P.src.includes(r.id)) continue;
    if (r.k === 'recycle' && !o.recycle) continue;
    if (r.k === 'void') continue;   // it only destroys things
    if (r.k === 'barrel' && !barrels) continue;
    const c = configure(D, o, r); if (c) out.push(c);
  }
  return out;
}
/* Things that are there to begin with, because what makes them needs a first one. */
const starters = (D, planet) => D.items['yumako-seed'] && planet === 'gleba' ? ['yumako-seed', 'jellynut-seed', 'pentapod-egg'] : [];
/* Adds to `have` all that these recipes can make from it, with what their machines burn counted only if `fuel`. Loops that only need a starter (kovarex, eggs, seeds) count as makeable. */
function reach(cfgs, have, fuel = false) { for (let ch = true; ch;) { ch = false; for (const c of cfgs) { if (!(fuel ? c.ins : c.r.i).every(([i]) => have.has(i) || c.net[i] > 0)) continue; for (const [i, a] of c.outs) if (a > 0 && !have.has(i)) { have.add(i); ch = true; } } } return have; }

/* o.inputs: what is given, as item -> true, or a number for what one of it costs the plan. */
function solve(D, o) {
  const P = D.planets[o.planet], targets = o.targets.filter(t => D.items[t.id] && t.rate > 0);
  if (!targets.length) return { rows: [], items: {}, imports: {}, surplus: {}, power: 0, fuel: 0 };
  const wantBarrel = targets.some(t => /-barrel$/.test(t.id));
  let cfgs = usable(D, o, wantBarrel).filter(c => !(c.r.o.length === 1 && o.inputs[c.r.o[0][0]]));
  /* What can be made here from local resources? */
  const have = new Set([...Object.keys(o.inputs).filter(i => o.inputs[i]), ...starters(D, o.planet)]), imp = new Set(), close = () => reach(cfgs, have);
  close();
  /* Never import something just to shred it: recycling only applies to things made or mined here. */
  cfgs = cfgs.filter(c => !(c.r.k === 'recycle' || c.r.id === 'scrap-recycling') || c.r.i.every(([i]) => have.has(i)));
  const madeBy = {}; cfgs.forEach(c => c.outs.forEach(([i]) => (madeBy[i] = madeBy[i] || []).push(c)));
  const need = extra => { const seen = new Set(), q = targets.map(t => t.id); while (q.length) { const i = q.pop(); if (seen.has(i)) continue; seen.add(i); for (const c of madeBy[i] || []) if (!o.inputs[i]) for (const [j] of c.ins) q.push(j); } return seen; };
  const needed = need();
  for (const i of needed) if (!have.has(i) && !D.items[i].f && !(madeBy[i] || []).some(c => c.r.k !== 'recycle' && c.r.k !== 'spoil')) { imp.add(i); }
  imp.forEach(i => have.add(i)); close();
  /* What was asked for is brought in only when there is no recipe for it, or when its recipe needs a fluid that is not here. Its ingredients come first. */
  const asked = new Set(targets.map(t => t.id)), bring = i => { if (!have.has(i) && !D.items[i].f) { imp.add(i); have.add(i); close(); } };
  for (const i of needed) if (!asked.has(i)) bring(i); asked.forEach(bring);
  for (const c of cfgs) if (c.fuel && needed.has(c.fuel) && !have.has(c.fuel) && !D.items[c.fuel].f) { imp.add(c.fuel); have.add(c.fuel); }

  const attempt = wide => {
    const rowsI = [...needed], idx = {}; rowsI.forEach((i, k) => idx[i] = k);
    /* A recipe that only makes what is given has had none of its ingredients counted, so it must not run. */
    const use = cfgs.filter(c => c.outs.some(([i]) => needed.has(i) && c.net[i] > 0) && c.r.i.every(([i]) => have.has(i)) && c.ins.every(([i]) => needed.has(i)));
    const cols = [], costs = [], tag = [];
    for (const c of use) { const col = []; for (const i in c.net) if (idx[i] !== undefined && Math.abs(c.net[i]) > 1e-12) col.push([idx[i], c.net[i]]);
      let cost = 1e-5; if (c.perMachine) cost += 0.02 / c.perMachine;
      if (c.r.k === 'gather') cost += 1; if (c.r.k === 'spoil') cost += 0.01;
      if (c.r.k === 'mine') cost += c.r.c[0] === 'pump' ? 0.02 : D.items[c.outs[0][0]].f ? 1 : 1 * c.outs[0][1] / (1 + c.prod) ;
      cols.push(col); costs.push(cost); tag.push(c); }
    for (const i of rowsI) { const given = o.inputs[i];
      if (given || imp.has(i) || (wide && !D.items[i].f)) { cols.push([[idx[i], 1]]); costs.push(given ? given === true ? 1e-4 : given : imp.has(i) ? 100 : 1e4); tag.push(i); } }
    const b = new Float64Array(rowsI.length); let mx = 0; targets.forEach(t => { b[idx[t.id]] += t.rate; }); b.forEach(v => mx = Math.max(mx, v));
    /* Work in per-column scaled units so huge fluid recipes and tiny probabilities stay well conditioned. */
    const sc = cols.map(c => c.reduce((s, e) => Math.max(s, Math.abs(e[1])), 0) || 1);
    const x = solveLP(cols.map((c, j) => c.map(([i, v]) => [i, v / sc[j]])), costs.map((c, j) => c / sc[j]), b.map(v => v / mx));
    return x && { x: x.map((v, j) => v / sc[j] * mx), tag, idx, rowsI };
  };
  let S = attempt(false), wide = false; if (!S) { S = attempt(true); wide = true; }
  if (!S) return { error: 'No way to make this on ' + P.n + ' with the current settings. A fluid it needs is not available here, or a machine it needs is unticked.', rows: [], items: {}, imports: {}, surplus: {}, power: 0, fuel: 0 };

  const rows = [], imports = {}, items = {}; let power = 0, fuel = 0;
  const I = i => items[i] = items[i] || { made: 0, used: 0 };
  S.x.forEach((v, j) => { const c = S.tag[j]; if (v < 1e-9) return;
    if (typeof c === 'string') { imports[c] = v; I(c).made += v; return; }
    const n = c.perMachine ? v / c.perMachine : 0;
    const row = { id: c.r.id, name: c.r.n, kind: c.r.k, cfg: c, crafts: v, machines: n, ins: c.ins.map(([i, a]) => [i, a * v]), outs: c.outs.map(([i, a]) => [i, a * v]), kw: c.kw * n, fuelMW: c.fuelMW * n };
    power += row.kw; fuel += row.fuelMW; row.ins.forEach(([i, a]) => I(i).used += a); row.outs.forEach(([i, a]) => I(i).made += a); rows.push(row); });
  const surplus = {}; const tg = {}; targets.forEach(t => tg[t.id] = (tg[t.id] || 0) + t.rate);
  for (const i in items) { const s = items[i].made - items[i].used - (tg[i] || 0); if (s > 1e-6 * Math.max(1, items[i].made)) surplus[i] = s; }
  /* Depth from the targets, for ordering and the graph. */
  const depth = {}; let front = Object.keys(tg), seen = new Set(front), d = 0;
  while (front.length) { const nx = []; for (const i of front) for (const r of rows) if (depth[r.id] === undefined && r.outs.some(q => q[0] === i)) { depth[r.id] = d; for (const [k] of r.ins) if (!seen.has(k)) { seen.add(k); nx.push(k); } } front = nx; d++; }
  rows.forEach(r => r.depth = depth[r.id] === undefined ? d : depth[r.id]);
  rows.sort((a, b) => a.depth - b.depth || b.machines - a.machines);
  return { rows, items, imports, surplus, power, fuel, wide, targets: tg };
}
export { avoidFor, lockedFor, offFor, solve, usable, reach, starters, configure, defaults, moduleEffect, machinesFor };
