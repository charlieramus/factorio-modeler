/* A plan made from a build. Machines that match, down to their modules and the beacons that reach them, become one node with as many machines, and nodes are linked where the trace found that things get from one to the other. No page code. */
import { nodeConfig, settings } from './flow.js';
import { clean, ports } from './doc.js';
import { layout, size } from './layout.js';
import { beaconsOn, throughput } from './throughput.js';
import { kindKey, placedAs } from './compare.js';
import { plural } from './results.js';

const short = l => l.map(([id, at]) => [id, at || null]);
/* `set` is what the build's rates are worked out with. say: { building(name) }. Gives { doc, machines: how many it holds, lost: what could not come along, in words }. */
export function planFrom(D, L, DATA, seen, doc, mode, set, say) {
  const T = throughput(L, DATA, seen, doc, mode, set), c = T.carry, near = beaconsOn(D, seen), by = new Map(), at = new Map(), lost = new Map(), drop = (why, v) => { const k = why + ' ' + v.name; lost.has(k) ? lost.get(k).n++ : lost.set(k, { why, name: v.name, n: 1 }); };
  const std = settings(mode), s = { ...std }; for (const k of ['planet', 'mining', 'research', 'yield']) if (set?.[k] !== undefined) s[k] = set[k]; if (!Object.hasOwn(D.planets, s.planet)) s.planet = std.planet;
  const known = new Set(D.recipes.map(r => r.id)), wells = new Map(T.fluids.flatMap(f => f.cfg ? [...f.from].map(k => [k, f.cfg.r.id]) : []));
  seen.list.forEach((v, k) => {
    const M = T.machines.get(k); if (!v.b) return drop('mod', v); if (v.b.t === 'lab') return drop('lab', v); if (!Object.hasOwn(D.machines, v.name)) return;
    const id = M?.recipe?.id || v.recipe || D.machines[v.name].fr || T.digs.get(k)?.r.id || wells.get(k) || ''; if (!id) return drop(v.b.t === 'assembling-machine' ? 'none' : 'idle', v); if (!known.has(id)) return drop('game', v);
    const kind = placedAs(D, v, near), key = id + ' ' + kindKey(kind); if (!by.has(key)) by.set(key, { id: 'n' + (by.size + 1), recipe: id, kind, of: [], fuel: '' }); const g = by.get(key); g.of.push(k); g.fuel ||= M?.cfg?.fuel || T.digs.get(k)?.fuel || ''; at.set(k, g);
  });
  const groups = [...by.values()], nodes = groups.map(g => ({ id: g.id, recipe: g.recipe, machine: g.kind.name, limit: g.of.length, module: '', beacon: '', beaconN: 0, fuel: g.fuel || 'coal', ...(g.kind.q ? { quality: g.kind.q } : {}), mods: short(g.kind.mods), beacons: g.kind.beacons.map(b => ({ n: b.n, q: b.q || null, mods: short(b.mods) })), x: 0, y: 0, in: '' }));

  /* Follow what each node makes, along belts, through chests and from hand to hand, to the machines it ends up in. */
  const links = new Map(), join = (a, b, item) => links.set([a.id, b.id, item].join('|'), { from: a.id, to: b.id, item }), goes = (w, i) => w.only ? w.only.includes(i) : !w.not || !w.not.includes(i), starts = new Map();
  for (const [p, i, w] of c.begin) if (w.by >= 0 && T.digs.has(w.by) && at.has(w.by)) { const k = at.get(w.by).id; starts.has(k) ? starts.get(k).push(p) : starts.set(k, [p]); }
  for (const g of groups) { const n = nodes[groups.indexOf(g)], r = D.recipes.find(v => v.id === g.recipe), from = starts.get(g.id) || g.of.map(k => c.machines.get(k)?.out).filter(p => p >= 0); if (!from.length) continue;
    for (const [i] of r.o) { if (c.facts.wet(i)) continue; const been = new Set(from), todo = [...from]; while (todo.length) { const p = todo.pop(); if (c.part[p] === 'in' && at.has(c.who[p])) join(n, at.get(c.who[p]), i); for (const w of c.ways[p]) if (goes(w, i) && !been.has(w.to) && c.has[w.to].has(i)) { been.add(w.to); todo.push(w.to); } } } }
  for (const f of T.fluids) for (const a of new Set([...f.makes, ...f.from].map(k => at.get(k)).filter(Boolean))) for (const b of new Set(f.uses.map(k => at.get(k)).filter(Boolean))) join(a, b, f.i);

  const spots = layout(nodes.map(n => ({ id: n.id, ...size(ports(D, n, s)) })), [...links.values()]); for (const n of nodes) Object.assign(n, spots.get(n.id));
  const out = clean(D, mode, { nodes, links: [...links.values()], outposts: [], notes: [], settings: s }), many = e => `${e.n.toLocaleString('en-US')} ${e.n === 1 ? say.building(e.name) : plural(say.building(e.name))}`;
  /* A module or beacon that the game would not let in is left out by clean(). A machine this planet rules out stays, and the plan says so. */
  const WHY = { mod: 'not in the game’s own data', lab: 'a plan has no research', none: 'no recipe', idle: 'nothing they can use reaches them', game: 'their recipe is not in this game' }, said = [...lost.values()].map(e => `${many(e)}: ${e.n === 1 && e.why === 'idle' ? 'nothing it can use reaches it' : e.n === 1 && e.why === 'game' ? 'its recipe is not in this game' : WHY[e.why]}`);
  const loads = out.nodes.filter((n, k) => { const l = nodeConfig(D, n, s)?.load, g = groups[k]; return l && (l.mods.filter(Boolean).length < g.kind.mods.length || l.beacons.reduce((t, b) => t + b.n, 0) < g.kind.beacons.reduce((t, b) => t + b.n, 0)); }).length;
  if (loads) said.push(`Some modules or beacons on ${loads === 1 ? 'one node' : loads + ' nodes'}: they do not fit there`); if (doc.rates) said.push('The rates you typed for what comes in'); return { doc: out, machines: groups.reduce((t, g) => t + g.of.length, 0), lost: said };
}
