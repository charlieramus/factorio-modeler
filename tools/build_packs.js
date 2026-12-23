/* Turns FactorioLab's data for a mod pack into the compact JSON the app uses, in the shape of src/data/base.json.
   usage: node tools/build_packs.js <folder>, where the folder holds aai/data.json, kr2/data.json and 2.1/data.json as downloaded from
   https://raw.githubusercontent.com/factoriolab/factoriolab/COMMIT/public/data/<id>/data.json
   The numbers and names are FactorioLab's (MIT, see THIRD_PARTY.md). Its pictures are not used, and neither are its technologies.

   Theirs and ours say the same things differently. What convert() does about it:
   - They name the machines a recipe can use, we name a category. Every set of machines that turns up becomes one category.
   - Mining, pumping, boiling, burning and launching get our ids, such as "mine:iron-ore", so that the planner knows them.
   - Their "catalyst" is what productivity leaves out. We store what it does act on.
   - They keep steam of each temperature apart. We have one steam, so recipes that differ only in that become one.
   - A recipe that makes nothing is kept with the kind "void", and the planner stays off it. */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const COMMIT = '8975bb62485f292de50af39e84c5517ea3c1dbed';
/* What the packs are called, and which mod gives each its version. */
const PACKS = { aai: ['AAI Industry', 'aai-industry'], kr2: ['Krastorio 2', 'Krastorio2'] };
const EFFECTS = ['consumption', 'speed', 'productivity', 'pollution', 'quality'];
/* Things of theirs that have no place on a flow chart of goods: power, heat and research. */
const NOT_OURS = ['steam-engine', 'steam-turbine', 'heat-exchanger'];
/* Our names for the usual kinds of recipe, by a machine that only makes that kind. */
const KIND = { 'oil-refinery': 'oil-processing', 'chemical-plant': 'chemistry', centrifuge: 'centrifuging', 'electric-furnace': 'smelting', 'rocket-silo': 'rocket-building', 'nuclear-reactor': 'reactor', 'offshore-pump': 'pump', boiler: 'boil', 'electric-mining-drill': 'mine:basic-solid', pumpjack: 'mine:basic-fluid' };
/* Their script rounds the amount of a fluid made down to a whole number, which the game does not. These are the amounts in the pack's own
   prototypes/updates/generate-matter-recipes.lua (Krastorio 2, tag v2.1.3), as { recipe: [fluid, theirs, right] }. */
const ROUNDED = { kr2: { 'kr-coal-to-matter': ['kr-matter', 3, 3.5], 'kr-stone-to-matter': ['kr-matter', 3, 3.5], 'kr-kr-imersite-powder-to-matter': ['kr-matter', 3, 3.35], 'kr-kr-quartz-to-matter': ['kr-matter', 1, 1.84], 'kr-uranium-238-to-matter': ['kr-matter', 47, 47.1] } };
const num = v => +v.toFixed(9), lower = s => /^.[A-Z]/.test(s) ? s : s[0].toLowerCase() + s.slice(1), plain = s => s.replace(/\[\/?color[^\]]*\]/g, '').replace(/(\S)\(/g, '$1 ('), known = id => /^steam-\d+$/.test(id) ? 'steam' : id;

/* base: our base game, for what the packs share with it: the planet and the beacon's fixed numbers. */
export function convert(lab, base, { name = '', mod = 'base', fix = {} } = {}) {
  lab = structuredClone(lab); for (const id in fix) { const [i, was, right] = fix[id], r = lab.recipes.find(r => r.id === id); if (r?.out[i] !== was) throw new Error(id + ' has changed: look at ROUNDED again'); r.out[i] = right; }
  const items = {}, recipes = [], machines = {}, info = new Map(lab.items.map(i => [i.id, i])), tech = r => (r.flags || []).includes('technology'), n = id => items[id].n;
  for (const i of lab.items) { if (i.technology || i.category === 'technology' || i.id === 'heat' || i.id === 'power' || known(i.id) !== i.id) continue; items[i.id] = { n: i.id === 'steam' ? 'Steam' : plain(i.name), ...((i.types || []).includes('fluid') ? { f: 1 } : {}), ...(base.items[i.id]?.h ? { h: 1 } : {}) }; }
  /* Several of the pack's own things can share a name, such as its nine kinds of "Tree". The game's id then tells them apart. */
  const names = Map.groupBy(Object.keys(items), n); for (const l of names.values()) if (l.length > 1) for (const id of l) items[id].n += ` (${id})`;

  /* ---- categories: one for each set of machines ---- */
  const cats = new Map(), used = new Map();
  const cat = (r, want) => {
    const set = [...r.producers].sort(), key = set.join(), has = id => set.includes(id); if (!set.length) return []; if (want) { const had = cats.get(want) || new Set(); set.forEach(m => had.add(m)); cats.set(want, had); return [want]; }
    if (!used.has(key)) {
      const one = Object.keys(KIND).find(has), hand = has('assembling-machine-3') && (has('assembling-machine-1') ? ['crafting', 'advanced-crafting'] : ['crafting-with-fluid']);
      const c = [...(hand || (one ? [KIND[one]] : [])), ...r.producers, key].find(c => !cats.has(c)); used.set(key, c); cats.set(c, new Set(set));
    }
    return [used.get(key)];
  };
  const add = (id, name, c, t, i, o, k, p, x) => recipes.push({ id, n: name, c, t, i, o, k, ...(p ? { p: 1 } : {}), ...x });
  const pairs = o => Object.entries(o).map(([i, a]) => [known(i), num(a)]), seen = new Set(), planet = structuredClone(base.planets.nauvis); planet.src = [];

  /* The most general set of assembling machines takes the name "crafting", so it goes first. */
  const lists = [...lab.recipes].sort((a, b) => b.producers.length - a.producers.length); for (const r of lists) if (!tech(r) && r.producers.includes('assembling-machine-3')) cat(r);
  for (const r of lab.recipes) {
    if (tech(r) || r.producers.some(m => NOT_OURS.includes(m)) || Object.keys(r.out).includes('heat')) continue;
    const flag = f => (r.flags || []).includes(f), i = pairs(r.in), free = r.catalyst || {}, o = Object.entries(r.out).map(([id, a]) => [known(id), num(a), num(Math.max(0, a - (free[id] || 0)))]), first = o[0]?.[0], m = r.producers[0];
    if (flag('mining')) {
      /* A field that runs dry instead of thinning out has no yield to speak of, so it is not our "basic-fluid". */
      const c = !r.producers.includes('pumpjack') ? r.producers.includes('electric-mining-drill') ? 'mine:basic-solid' : 'mine:' + m : flag('infinite') ? 'mine:basic-fluid' : 'mine:finite-fluid', id = 'mine:' + first;
      planet.src.push(id); add(id, (items[first].f ? 'Pump ' : 'Mine ') + lower(n(first)), cat(r, c), r.time, i, o, 'mine', 1);
    } else if (m === 'offshore-pump') { planet.src.push('pump:' + first); add('pump:' + first, 'Pump ' + lower(n(first)), cat(r, 'pump'), r.time, i, o, 'mine'); }
    /* Their boilers count energy, so a recipe takes seconds times kilowatts. Ours is what one boiler does in a second. */
    else if (m === 'boiler') { const per = info.get('boiler').machine.speed / r.time; add('boil:steam', 'Boil steam', cat(r, 'boil'), 1, i.map(([k, a]) => [k, num(a * per)]), o.map(([k, a, p]) => [k, num(a * per), num(p * per)]), 'boil'); }
    else if (flag('burn')) continue;   // they have no amounts, so these come from the fuels, below
    else if (r.part) { const what = i.find(v => v[0] !== r.part)[0]; add('launch:' + what, 'Launch ' + lower(n(what)), [], 0, i, o, 'launch'); }
    else {
      const same = JSON.stringify([r.name, r.producers, i, o]); if (seen.has(same)) continue; seen.add(same);   // the same recipe with steam of another temperature
      const barrel = r.id.endsWith('-barrel') && r.id !== 'barrel', name = !barrel ? plain(r.name) : i.length === 1 ? 'Empty ' + lower(n(i[0][0])) : n(o[0][0]);
      add(r.id, name, cat(r), r.time, i, o, !o.length ? 'void' : barrel ? 'barrel' : 'craft', o.length && !(r.disallowedEffects || []).includes('productivity'));
    }
  }
  /* Fuel that leaves something behind. One cell lasts as long as its energy feeds the reactor. Whatever burns the others is not a machine with recipes, so those count as by hand. */
  for (const { id, fuel: f } of lab.items) if (f?.result) { const at = f.types.includes('nuclear') ? ['nuclear-reactor'] : []; add('burn:' + id, 'Burn ' + lower(n(id)) + (at.length ? ' in reactor' : ''), cat({ producers: at }), at.length ? num(f.value * 1000 / info.get(at[0]).machine.burner) : 0, [[id, 1]], [[f.result, 1, 1]], 'burn'); }
  /* What lies around on Nauvis and is picked up by hand. */
  for (const w of ['wood', 'raw-fish']) if (items[w]) { planet.src.push('gather:' + w); add('gather:' + w, 'Gather ' + lower(n(w)), [], 0, [], [[w, 1, 1]], 'gather'); }
  const twins = Map.groupBy(recipes, r => r.n); for (const l of twins.values()) if (l.length > 1) for (const r of l) if (!r.n.endsWith(`(${r.id})`)) r.n += ` (${r.id})`;

  /* ---- machines, only those with something to do here ---- */
  for (const i of lab.items) {
    const m = i.machine, c = [...cats].filter(([, set]) => set.has(i.id)).map(v => v[0]); if (!m || !c.length) continue;
    const off = m.disallowedEffects || [], own = i.id === 'boiler' ? 1 : m.speed, burns = m.burner !== undefined && i.id !== 'nuclear-reactor', idle = ['nuclear-reactor', 'offshore-pump'].includes(i.id);   // a reactor's fuel is its recipe
    machines[i.id] = { n: n(i.id), s: own, c, m: m.modules || 0, kw: idle ? 0 : num(m.burner ?? m.usage), ...(burns ? { fuel: m.fuelTypes, fe: 1 } : m.burner ? { fe: 1 } : { dr: num(m.drain || 0) }), ...(off.length ? { ae: EFFECTS.filter(e => !off.includes(e)) } : {}), ...(m.silo ? { fr: 'rocket-part' } : {}), ...(c.every(k => k.startsWith('mine:')) ? { mine: 1 } : {}) };
  }

  const last = name ? late(lab, recipes, machines) : null;
  const got = new Set(recipes.flatMap(r => r.o.map(o => o[0]))), used2 = new Set(recipes.flatMap(r => r.i.map(v => v[0]))); for (const i in items) if (!got.has(i) && !used2.has(i)) items[i].h = 1;   // nothing makes it and nothing takes it
  const beacons = Object.fromEntries(lab.items.filter(i => i.beacon).map(({ id, beacon: b }) => [id, { n: n(id), slots: b.modules, eff: b.effectivity, effq: id === 'beacon' ? base.beacon.effq : 0, profile: b.profile.slice(0, base.beacon.profile.length).map(v => +v.toFixed(4)), kw: b.usage, ae: EFFECTS.filter(e => !(b.disallowedEffects || []).includes(e)) }])), { n: _, ...ordinary } = beacons.beacon;
  return { version: lab.version[mod], ...(name ? { name, mods: lab.version, from: 'FactorioLab ' + COMMIT.slice(0, 8) } : {}), items, recipes, machines, planets: { nauvis: planet },
    fuels: lab.items.filter(i => i.fuel && items[i.id] && !items[i.id].f && got.has(i.id)).map(i => [i.id, i.fuel.value, i.fuel.types]),
    modules: Object.fromEntries(lab.items.filter(i => i.module).map(i => [i.id, { n: i.name, cat: i.id.replace(/-module.*/, ''), e: Object.fromEntries(EFFECTS.filter(e => i.module[e]).map(e => [e, i.module[e]])) }])),
    beacon: ordinary, ...(Object.keys(beacons).length > 1 ? { beacons } : {}),
    belts: lab.items.filter(i => i.belt && i.belt.itemTypes.includes('item')).map(i => [i.name, i.belt.speed]).sort((a, b) => a[1] - b[1]), quality: [['Normal', 0]], research: {}, ...(last ? { late: last } : {}) };
}

/* What Auto-build should not start with, judged by the pack's own technologies. A thing's rank is that of the latest science it needs, counting its machine and ingredients.
   Recipes, because they save ore and so look cheap to the planner: those whose every product can be had at least GAP ranks earlier, such as ore made from matter, or at all earlier if they need one of the late machines; crushing something back into what it was made of;
   and a detour, which first works up the ore that a plain recipe, no later, turns into the same thing.
   Machines: those that come after the first rocket. They are used only when nothing else can do the job. */
const SCIENCE = [['kr-basic-tech-card'], ['automation-science-pack'], ['logistic-science-pack', 'military-science-pack'], ['chemical-science-pack'], ['production-science-pack', 'utility-science-pack'], ['space-science-pack'], ['kr-matter-tech-card'], ['kr-advanced-tech-card'], ['kr-singularity-tech-card']], ROCKET = 4, GAP = 2;
function late(lab, recipes, machines) {
  const rank = new Map(SCIENCE.flatMap((l, k) => l.map(i => [i, k]))), tech = new Map(lab.items.filter(i => i.technology).map(i => [i.id, i.technology])), cost = new Map(lab.recipes.map(r => [r.id, r.in || {}])), known = new Map(), from = new Map();
  const when = id => { if (!known.has(id)) { known.set(id, 0); known.set(id, Math.max(0, ...Object.keys(cost.get(id) || {}).map(i => rank.get(i) ?? 0), ...(tech.get(id).prerequisites || []).map(when))); } return known.get(id); };
  for (const [id, t] of tech) for (const r of t.recipeUnlock || []) from.set(r, Math.min(from.get(r) ?? Infinity, when(id)));
  const machine = r => r.c.length ? Math.min(...Object.keys(machines).filter(m => machines[m].c.some(c => r.c.includes(c))).map(m => from.get(m) ?? 0)) : 0;
  const undoes = r => r.c.includes('kr-crusher') && r.i.length === 1 && recipes.some(q => q.o.some(([i]) => i === r.i[0][0]) && q.i.some(([i]) => r.o.some(o => o[0] === i)));
  /* Its products, without a container that only comes back, such as a matter stabilizer that went in charged. */
  const back = (r, id) => r.i.some(([x]) => recipes.some(q => q.o.length === 1 && q.o[0][0] === x && q.i.some(([i]) => i === id))), made = r => { const l = r.o.filter(([i]) => !back(r, i)); return l.length ? l : r.o; };
  const item = new Map(), at = r => Math.max(from.get(r.id) ?? 0, machine(r), ...r.i.filter(([i, a]) => !r.o.some(([o, b]) => o === i && b > a)).map(([i]) => item.get(i) ?? Infinity)), ways = recipes.filter(r => r.o.length && !undoes(r) && !['barrel', 'burn'].includes(r.k));
  for (let more = true; more;) { more = false; for (const r of ways) { const v = at(r); for (const [i] of r.o) if (v < (item.get(i) ?? Infinity)) { item.set(i, v); more = true; } } }
  const slow = Object.keys(machines).filter(m => (from.get(m) ?? 0) > ROCKET), solid = i => lab.items.find(v => v.id === i)?.stack > 0, gap = r => r.c.length && Object.keys(machines).every(m => !machines[m].c.some(c => r.c.includes(c)) || slow.includes(m)) ? 1 : GAP;
  const detour = r => r.o.length === 1 && r.i.length === 1 && solid(r.i[0][0]) && recipes.some(q => q !== r && q.o.length === 1 && q.o[0][0] === r.o[0][0] && q.i.length === 1 && at(q) <= at(r) && recipes.some(e => e.o[0]?.[0] === r.i[0][0] && e.i.length > 1 && e.i.some(([i]) => i === q.i[0][0])));
  return { recipes: recipes.filter(r => r.o.length && r.k !== 'barrel' && r.k !== 'burn' && (undoes(r) ? r.o.every(([i]) => item.has(i)) : detour(r) || made(r).every(([i]) => (item.get(i) ?? Infinity) + gap(r) <= at(r)))).map(r => r.id), machines: slow };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const read = f => JSON.parse(readFileSync(f, 'utf8')), data = new URL('../src/data/', import.meta.url), base = read(new URL('base.json', data));
  if (!process.argv[2]) { console.log('usage: node tools/build_packs.js <folder with aai/data.json, kr2/data.json and 2.1/data.json>'); process.exit(1); }
  /* The base game as they have it, without what we never use: tests/packs.test.js converts it too and compares it with ours. */
  const { version, items, recipes } = read(join(process.argv[2], '2.1', 'data.json')), slim = ({ icon, iconText, row, stack, rocketCapacity, ...v }) => v;
  writeFileSync(new URL('../tests/lab-2.1.json', import.meta.url), JSON.stringify({ from: 'FactorioLab ' + COMMIT.slice(0, 8) + ', MIT, see THIRD_PARTY.md', version, items: items.filter(i => !i.technology).map(slim), recipes: recipes.filter(v => !(v.flags || []).includes('technology')).map(slim) }));
  for (const id in PACKS) { const d = convert(read(join(process.argv[2], id, 'data.json')), base, { name: PACKS[id][0], mod: PACKS[id][1], fix: ROUNDED[id] }); writeFileSync(new URL(id + '.json', data), JSON.stringify(d));
    console.log(id, d.version, { items: Object.keys(d.items).length, recipes: d.recipes.length, machines: Object.keys(d.machines).length, kinds: Object.fromEntries(Map.groupBy(d.recipes, r => r.k).entries().map(([k, l]) => [k, l.length])) }); }
}
