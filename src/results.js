/* What a build makes, what it takes, and what holds it back, from its rates. Runs beside the page, in rates.worker.js, so everything it gives is plain data. No page code.
   What holds it back is found by trying: each limit that is reached is lifted, and the one that brings the most is it. So the rate it promises is what the same sums give without that limit. */
import { throughput } from './throughput.js';

const FULL = 0.998, GAIN = 1.005, WORTH = 1.05, BEYOND = 300, EFFORT = 4e6, sum = (l, f) => { let s = 0; for (const v of l) s += f(v); return s; }, KIND = ['arms', 'belts', 'ways', 'machines'];
const freeOf = groups => Object.fromEntries(KIND.map(k => [k, new Set(groups.filter(g => g.free === k).flatMap(g => g.lift))]));

/* Items a second in and out: { made, taken, products }. Something is made here when a machine or a drill of the build gives it. `unsure` when the part it comes from did not settle. */
function flows(T) {
  const made = new Map(), out = new Map(), into = new Map(), add = (m, i, n, unsure = false) => { const e = m.get(i) || { n: 0, unsure: false }; e.n += n; e.unsure ||= unsure; m.set(i, e); };
  for (const M of T.machines.values()) { for (const [i, n] of M.outs) add(made, i, n, M.unsure); if (M.recipe?.id === 'research') add(made, 'research', M.crafts, M.unsure); else if (M.recipe) for (const [i] of M.recipe.o) if (!made.has(i)) add(made, i, 0, M.unsure); }
  for (const A of T.arms.values()) if (A.drill) for (const [i, n] of A.items) add(made, i, n, A.unsure);
  for (const e of T.exits) for (const [i, n] of e.items) add(out, i, n, e.unsure); for (const f of T.fluids) { if (f.from.size) add(made, f.i, f.made || 0, f.unsure); if (f.spare > 1e-9) add(out, f.i, f.spare, f.unsure); if (f.given) add(into, f.i, f.used, f.unsure); }
  if (made.has('research')) add(out, 'research', made.get('research').n, made.get('research').unsure);
  for (const e of [...T.ways, ...T.chests, ...[...T.arms.values()].filter(a => a.src && !a.drill)]) for (const [i, n] of e.items) add(into, i, n, e.unsure);
  return { made, out, into };
}
const machinesOf = (T, i, of) => of.some(k => { const r = T.machines.get(k)?.recipe; return r && (r.id === 'research' ? i === 'research' : r.o.some(o => o[0] === i)); });
const outOf = (T, i) => { const { out } = flows(T), e = out.get(i); return e && !e.unsure ? e.n : 0; };

/* How many steps of making it takes, in the machines of this build. The product is what takes the most, and then what most is made of. */
function depths(T) {
  const by = new Map(); for (const M of T.machines.values()) if (M.recipe) for (const i of M.recipe.id === 'research' ? ['research'] : M.recipe.o.map(o => o[0])) { if (!by.has(i)) by.set(i, new Set()); for (const [j] of M.recipe.i) by.get(i).add(j); }
  const known = new Map(), of = (i, on = new Set()) => { if (known.has(i)) return known.get(i); if (!by.has(i) || on.has(i)) return 0; on.add(i); let d = 0; for (const j of by.get(i)) d = Math.max(d, of(j, on)); on.delete(i); known.set(i, d + 1); return d + 1; }; return of;
}

/* Every limit that is reached, those that are alike as one: { free, lift, rule, kind, name, of, ... }. */
function reached(T, list, had) {
  const by = new Map(), join = (key, make, k, rate, need) => { if (!by.has(key)) by.set(key, { ...make(), of: [], lift: [], rate: 0, need: 0 }); const g = by.get(key); g.of.push(k); g.lift.push(k); g.rate += rate; g.need += need; }, held = (kind, k) => had[kind].has(k), { t, who, part } = T.carry, N = t.own.length;
  const what = p => p < N ? 'belt' : part[p] === 'in' || part[p] === 'out' ? list[who[p]].name + ' ' + (T.machines.get(who[p])?.recipe?.id || '') : part[p], machineAt = p => p >= N && (part[p] === 'in' || part[p] === 'out') ? who[p] : -1;
  for (const [k, A] of T.arms) { if (A.unsure || A.rate <= 1e-9) continue; const v = list[k];
    if (A.drill) { if (!held('machines', k) && A.wants.some(([, n], x) => A.could[x][1] > 1e-9 && n > A.could[x][1] * GAIN)) join('drill ' + v.name + A.items.map(e => e[0]), () => ({ free: 'machines', kind: 'drill', rule: 'hungry', name: v.name, items: A.items.map(e => e[0]) }), k, A.rate, 0); continue; }
    if (held('arms', k) || A.rate < A.most * FULL) continue; const need = sum(A.wants.keys(), x => Math.min(A.wants[x][1], A.could[x][1])); const tight = need < A.rate * GAIN, to = machineAt(A.to), from = A.from.length ? machineAt(A.from[0]) : -1;
    join(['arm', tight, v.name, v.q, what(A.to), A.from.length ? what(A.from[0]) : 'outside', A.items.map(e => e[0]).sort()].join('|'), () => ({ free: 'arms', kind: 'arm', rule: to >= 0 ? 'hungry' : from >= 0 ? 'jammed' : 'hungry', name: v.name, items: A.items.map(e => e[0]), end: to >= 0 ? 'to' : from >= 0 ? 'from' : '', other: to >= 0 ? list[to].name : from >= 0 ? list[from].name : '', tight }), k, A.rate, need); }
  for (const [k, M] of T.machines) { if (M.unsure || !M.cfg || M.load < FULL || held('machines', k)) continue; const v = list[k], out = [...M.outs].sort((a, b) => b[1] - a[1])[0]; join(['machine', v.name, v.q, M.recipe.id, M.most.toFixed(6)].join('|'), () => ({ free: 'machines', kind: 'machine', rule: 'hungry', name: v.name, recipe: M.recipe.id, items: out ? [out[0]] : [] }), k, out ? out[1] : M.crafts, 0); }
  for (const f of T.fluids) if (f.from.size && !f.unsure && f.used >= f.made * FULL && ![...f.from].some(k => held('machines', k))) for (const k of f.from) join('well ' + f.i, () => ({ free: 'machines', kind: 'drill', rule: 'hungry', name: list[k].name, items: [f.i] }), k, f.made / f.from.size, 0);
  /* A full lane, as long as it goes on being full. What is let in by a typed rate is a limit of its own. */
  const full = new Set(); for (const [p, l] of T.lanes) if (!l.unsure && l.busy >= FULL && !held('belts', t.own[p])) full.add(p);
  const seen = new Set(); for (const p of full) { if (seen.has(p)) continue; const run = [], todo = [p]; seen.add(p); while (todo.length) { const q = todo.pop(); run.push(q); for (const r of [...t.out[q].map(o => o.to), ...t.into[q]]) if (full.has(r) && !seen.has(r)) { seen.add(r); todo.push(r); } }
    const first = run.find(q => !t.into[q].some(r => run.includes(r))) ?? run[0], l = T.lanes.get(first), v = list[t.own[first]], items = l.items.map(e => e[0]), key = ['belt', v.b.s, items].join('|'); if (!by.has(key)) by.set(key, { free: 'belts', kind: 'belt', rule: 'crowded', name: v.name, items, of: [], lift: [], rate: 0, need: 0, count: 0, trail: [] }); const g = by.get(key); g.count++; g.rate += l.rate; g.of.push(t.own[first]); /* A faster belt has to be faster all the way on. */ const on = new Set(run), go = [...run]; while (go.length) for (const { to } of t.out[go.pop()]) if (!on.has(to) && list[t.own[to]].b.s <= v.b.s) { on.add(to); go.push(to); }
    for (const q of on) { g.lift.push(t.own[q]); g.trail.push(t.own[q]); } }
  for (const w of T.ways) { if (!w.typed || w.unsure || had.ways.has(w.s.key)) continue; const n = sum(w.items, e => e[1]); if (n < w.most * FULL) continue; const items = w.items.map(e => e[0]), key = 'way ' + items; if (!by.has(key)) by.set(key, { free: 'ways', kind: 'way', rule: 'hungry', name: list[t.own[w.p]].name, items, of: [], lift: [], rate: 0, need: 0 }); const g = by.get(key); if (!g.of.includes(t.own[w.p])) g.of.push(t.own[w.p]); g.lift.push(w.s.key); g.rate += n; }
  for (const g of by.values()) { g.of = [...new Set(g.of)]; g.trail = [...new Set(g.trail || [])]; g.lift = [...new Set(g.lift)]; } return [...by.values()];
}

/* `slow` is what holds the product back: { from, to, groups, next }. More than one group means that only changing all of them helps. `to` is the rate once they are no limit, null when that does not settle, and Infinity when nothing else here is one. `next` is what comes after.
   doc.set may be replaced by `set`, for a build that belongs to a plan. `want` is the product to look into, or '' for the main one. Rates are per second. */
export function results(L, DATA, seen, doc, mode, set = doc.set, want = '', first = null) {
  let effort = 0; const list = seen.list, D = DATA[mode === 'base' ? 'base' : 'sa'], run = had => { const T = throughput(L, DATA, seen, doc, mode, set, freeOf(had)); effort += T.visits; return T; }, T = run([]), { made, out, into } = flows(T), deep = depths(T), machinesFor = i => sum(T.machines.values(), M => M.recipe && (M.recipe.id === 'research' ? i === 'research' : M.recipe.o.some(o => o[0] === i)) ? 1 : 0);
  const makes = [...out].map(([i, e]) => ({ id: i, rate: e.n, unsure: e.unsure, pass: !made.has(i), deep: deep(i), of: [...T.exits.filter(x => x.items.some(o => o[0] === i)).map(x => x.k)] })).sort((a, b) => a.pass - b.pass || b.deep - a.deep || machinesFor(b.id) - machinesFor(a.id) || b.rate - a.rate || (a.id < b.id ? -1 : 1));
  const idle = [...made].filter(([i, e]) => !out.has(i) && !e.unsure && deep(i) > 0).map(([i]) => i), top = makes.find(e => e.id === want) || makes[0] || null, takes = [...into].filter(([, e]) => e.n > 1e-9 || e.unsure).map(([i, e]) => ({ id: i, rate: Math.max(0, e.n), unsure: e.unsure })).sort((a, b) => b.rate - a.rate || (a.id < b.id ? -1 : 1));
  const faults = new Map(), best_ = new Map(); let short = false;
  /* The groups that hold one product back once those in `had` are lifted: { groups, from, to }. */
  const holds = (T, had, id, all) => {
    const from = outOf(T, id), left = reached(T, list, freeOf(had)); let best = null; if (!left.length) return null; const before = new Map([...flows(T).out].map(([i, e]) => [i, e.unsure ? NaN : e.n]));
    /* One that is no slower than what comes before or after it only counts together with that. */
    for (const g of left) { if (g.tight) continue; if (effort > EFFORT) { short = true; break; } const T2 = run([...had, g]), after = flows(T2).out, now = after.get(id), to = now && !now.unsure ? now.n : 0; if (all) for (const [i, e] of after) { const was = before.get(i) ?? 0; if (made.has(i) && !e.unsure && e.n > Math.max(was * WORTH, 1e-6) && !(best_.get(i)?.n >= e.n * 0.9995)) best_.set(i, { g, n: e.n }); } if (to > from * GAIN + 1e-9 && (!best || to > best.to * 1.0005)) best = { groups: [g], from, to, T: T2 }; }
    if (best || short) return best; const own = [...T.machines].every(([k, M]) => !machinesOf(T, id, [k]) || M.load >= FULL) ? left.find(g => g.kind === 'machine' && machinesOf(T, id, g.of)) : undefined; if (left.length < 2) return own ? { groups: [own], from, to: null } : null;
    /* Nothing helps alone. Then lift them all, and put back whatever does not matter. The machines that make the product come in only when it takes them too: then the build is in balance, and nothing in it is wrong. */
    let on = left.filter(g => g !== own), T2 = run([...had, ...on]), to = outOf(T2, id); const fair = !(to > from * GAIN + 1e-9); if (fair) { if (!own) return null; on = [...left]; T2 = run([...had, ...on]); to = outOf(T2, id); } if (!(to > from * GAIN + 1e-9)) return own ? { groups: [own], from, to: null } : null; for (const g of on.slice()) { if (effort > EFFORT) { short = true; break; } const less = on.filter(o => o !== g); if (!less.length) break; const T3 = run([...had, ...less]); if (outOf(T3, id) >= to * 0.995) { on = less; T2 = T3; } }
    if (all && !fair) on.forEach(g => faults.set(g, 0)); return { groups: on, from, to: outOf(T2, id), T: T2 };
  };
  /* Power, as the planner counts it. A beacon always runs. */
  const use = new Map(), burn = new Map(), power = (m, id, now, full) => { if (!(full > 0)) return; const e = m.get(id) || { id, now: 0, full: 0, n: 0 }; e.now += now; e.full += full; e.n++; m.set(id, e); }; for (const [k, M] of T.machines) if (M.cfg) { power(use, list[k].name, M.cfg.kw * (M.load || 0), M.cfg.kw); power(burn, list[k].name, M.cfg.fuelMW * (M.load || 0), M.cfg.fuelMW); }
  for (const [k, cfg] of T.digs) { const A = T.arms.get(k), now = A.most ? Math.min(1, A.rate / A.most) : 0; power(use, list[k].name, cfg.kw * now, cfg.kw); power(burn, list[k].name, cfg.fuelMW * now, cfg.fuelMW); } for (const f of T.fluids) if (f.cfg) for (const k of f.from) { const now = f.made ? Math.min(1, f.used / f.made + (f.open ? 1 : 0)) : 0; power(use, list[k].name, f.cfg.kw * now, f.cfg.kw); }
  for (const v of list) if (v.b?.t === 'beacon') { const at = D.quality.find(q => q[0].toLowerCase() === v.q)?.[1] || 0, kw = D.beacon.kw * (1 - at / 6); power(use, v.name, kw, kw); }
  const sorted = m => [...m.values()].sort((a, b) => b.full - a.full || (a.id < b.id ? -1 : 1));
  /* How busy each building is, 0 to 1. */
  const busy = new Map(), { t } = T.carry; for (const [k, M] of T.machines) if (M.cfg) busy.set(k, { at: Math.min(1, M.load), rate: M.outs[0]?.[1] ?? M.crafts, item: M.outs[0]?.[0] || '', why: M.why, short: M.short, unsure: M.unsure }); for (const [k, A] of T.arms) if (A.most > 0 && !busy.has(k)) busy.set(k, { at: Math.min(1, A.rate / A.most), rate: A.rate, most: A.most, items: A.items, drill: A.drill, unsure: A.unsure });
  for (const [p, l] of T.lanes) { const k = t.own[p], e = busy.get(k) || { at: 0, rate: 0, most: list[k].b.s, belt: true, items: [], lanes: [0, 0], unsure: false }, lane = t.lane[p]; if (!e.belt) continue; e.at = Math.max(e.at, l.busy); e.lanes[lane] = Math.max(e.lanes[lane], l.rate); e.items.push(...l.items.map(i => i[0]).filter(i => !e.items.includes(i))); e.unsure ||= l.unsure; e.rate = e.lanes[0] + e.lanes[1]; busy.set(k, e); }
  const machines = [...T.machines].filter(([, M]) => M.recipe || M.why === 'planet').map(([k, M]) => ({ k, recipe: M.recipe?.id || '', says: M.says, load: M.load || 0, crafts: M.crafts || 0, outs: M.outs, unsure: M.unsure })), digs = [...T.digs].map(([k, cfg]) => { const A = T.arms.get(k); return { k, recipe: cfg.r.id, says: '', load: A.most ? Math.min(1, A.rate / A.most) : 0, crafts: 0, outs: A.items, unsure: A.unsure }; }).concat(T.fluids.flatMap(f => f.cfg ? [...f.from].filter(k => !T.machines.has(k)).map(k => { const now = f.made ? Math.min(1, f.used / f.made + (f.open ? 1 : 0)) : 0; return { k, recipe: f.cfg.r.id, says: '', load: now, crafts: 0, outs: [[f.i, now * f.cfg.perMachine * f.cfg.outs[0][1]]], unsure: f.unsure }; }) : [])), plain = g => ({ kind: g.kind, rule: g.rule, name: g.name, recipe: g.recipe || '', items: g.items, end: g.end || '', other: g.other || '', of: g.of, trail: g.trail, count: g.count || g.of.length, rate: g.rate, need: g.need });
  const all = { makes, takes, idle, want: top?.id || '', use: sorted(use), burn: sorted(burn), busy, machines: [...machines, ...digs], unsure: T.unsure, settled: T.settled, odd: T.odd.slice(0, 40), asks: T.asks.length, guessed: T.guessed.size, set: { planet: T.set.planet, hand: T.set.hand, pile: T.set.pile, mining: T.set.mining } };
  /* All of that is known at once. What holds it back can take a while. */
  if (first && T.visits > 2000) first({ ...all, slow: null, faults: [], short: false, thinking: true });
  let slow = null; if (top && !top.unsure) { const a = holds(T, [], top.id, true); if (a) { const past = v => v !== null && v > Math.max(a.from, 1e-3) * BEYOND ? Infinity : v, b = a.to === null || past(a.to) === Infinity ? null : holds(a.T, a.groups, top.id, false); slow = { id: top.id, from: a.from, to: past(a.to), groups: a.groups, next: b ? { groups: b.groups, to: past(b.to) } : null }; } }
  for (const { g } of best_.values()) faults.set(g, 0);
  return { ...all, slow: slow && { ...slow, groups: slow.groups.map(plain), next: slow.next && { ...slow.next, groups: slow.next.groups.map(plain) } }, faults: [...faults.keys()].filter(g => g.kind !== 'machine' || g.recipe !== 'research' && !g.items.some(i => out.has(i))).map(plain), short, thinking: false };
}

/* ---- in words ---- */
const more = n => n > 1;
/* One group in a sentence. say: { building(name), item(id), many(id), num(perSecond), per: 'a minute' }. */
export function tell(g, say) {
  const n = g.count, many = more(n), items = g.items.length > 3 ? 'things' : g.items.map(i => say.many(i)).join(' and '), of = v => `${say.num(v)} ${items} ${say.per}`, them = many ? `These ${n} ` : 'This ', name = many ? plural(say.building(g.name)) : say.building(g.name), all = many ? ' together' : '';
  if (g.kind === 'arm') { const need = g.need > 1e6 || g.need < g.rate * GAIN ? '' : say.num(g.need), who = g.other && (many ? plural(say.building(g.other)) : say.building(g.other)); return `${them}${name} ${many ? 'move' : 'moves'} ${of(g.rate)}${all}${g.end === 'to' && need ? `, the ${who} ${many ? 'need' : 'needs'} ${need}` : g.end === 'from' && need ? `, the ${who} could make ${need}` : need ? ', and more could be used' : ', and more could be used'}`; }
  if (g.kind === 'machine') return `${them}${name} ${many ? 'run' : 'runs'} all the time${g.items.length ? `, making ${of(g.rate)}${all}` : ''}`;
  if (g.kind === 'drill') return `${them}${name} ${many ? 'give' : 'gives'} ${of(g.rate)}${all}, and more could be used`;
  if (g.kind === 'way') return `You said only ${of(g.rate)} come in here`;
  return many ? `These ${n} belt lanes are full: ${of(g.rate)} together` : `This belt lane is full: ${of(g.rate)}`;
}
/* What to do about it, in a few words. */
export const cure = g => g.kind === 'arm' ? 'A faster inserter, or another one beside it' : g.kind === 'machine' ? 'More of them, or faster ones' : g.kind === 'drill' ? 'More of them' : g.kind === 'way' ? 'More coming in' : 'A faster belt, or a second one';
const MASS = /(ore|coal|stone|wood|gas|oil|water|steam|acid|fuel|ice|concrete|lubricant|spoilage|jelly|mash|sulfur|carbon|steel|cable|solution|electrolyte|plasma|lava|holmium|fluoroketone.*|ammonia|fluorine|molten.*|bacteria|nutrients|scrap|research|waste|explosives|plating|flux)$/i;
export const several = s => MASS.test(s) ? s : plural(s);
export const plural = s => /(machine|module) \d$/i.test(s) ? s.replace(/(machine|module)(?= \d$)/i, m => m + 's') : / (\d)$/.test(s) ? s : /(s|x|ch|sh)$/.test(s) ? s + 'es' : /[^aeiou]y$/.test(s) ? s.slice(0, -1) + 'ies' : s + 's';
