/* The part of the panel that fits machines out: machine, module slots, beacons and quality, for one machine or for what several share, and what it all does. */
import { D, app, building, change, doc, itemName, level, saveSoon, seal } from './store.js';
import { deep } from './doc.js';
import { isSplitter, mainItem, nodeConfig, recipe } from './flow.js';
import { placeAt, places } from './place.js';
import { emptyLoad, fit, keepLoad, loadOf, refit, store, workedAs } from './loadout.js';
import { MOST_BEACONS, beaconFits, beaconOf, moduleFits, takesBeacons } from './solver.js';
import { picked, results, say } from './canvas.js';
import { openMenu } from './tabs.js';
import { field, fmt, h, number, per, power, rate, select } from './format.js';
import { gem, icon } from './icons.js';

export const MIXED = Symbol('mixed'); const cfgOf = n => results.nodes.get(n.id).cfg, machine = id => D().machines[id], s = (k, one, many = one + 's') => `${k} ${k === 1 ? one : many}`;
export const fitted = nodes => nodes.filter(n => !isSplitter(n) && cfgOf(n) && cfgOf(n).mid);
/* The settings where a node stands. */
const settingsOf = n => placeAt(doc(), n.in).s;
/* What they all have, or MIXED. */
export const shared = (list, f) => { const v = list.map(f), t = JSON.stringify(v[0]); return v.every(x => JSON.stringify(x) === t) ? v[0] : MIXED; };
const plain = m => m && { id: m.id, q: m.q }, plainGroups = l => l.map(g => ({ n: g.n, q: g.q, mods: g.mods.map(plain), ...(g.b ? { b: g.b } : {}) }));
const lost = l => l.map(([id, k]) => id === 'beacon' ? s(k, 'beacon') : `${k} × ${D().modules[id].n.toLowerCase()}`).join(', ');
const levels = () => D().quality.length > 1 ? D().quality : [], std = k => { const at = doc().settings[k], q = D().quality.find(v => v[1] === at); return `As in Settings (${q ? q[0].toLowerCase() : at})`; };

/* Change the loadout of some machines as one undo step. f(load, machine, recipe) edits it, or returns false when this machine cannot take that. */
function alter(list, f, tag = null) {
  const ids = new Set(list.map(n => n.id)); let no = 0; change(d => { const here = places(d); for (const n of d.nodes) if (ids.has(n.id)) { const { s } = here(n.in), load = loadOf(D(), n, s), M = workedAs(D(), n, s); if (!load || f(load, M, recipe(D(), n.recipe)) === false) no++; else fit(D(), n, s, load); } }, tag); if (!tag) seal(); if (no) say(`${s(no, 'machine')} cannot take that, so ${no === 1 ? 'it stays' : 'they stay'} as before.`);
}

/* ---- slots ---- */
export const order = ids => ids.sort((a, b) => D().modules[a].cat.localeCompare(D().modules[b].cat) || a.localeCompare(b));
/* What a slot can hold. set(f) changes it, where f turns the old module into the new one. In a plan, quality can also be as in Settings; a build has no such thing. */
function slotMenu(button, ids, now, set) {
  const full = now && now !== MIXED; openMenu(button, [...(now ? [['Empty', () => set(() => null)]] : []), ...ids.map(id => [D().modules[id].n, () => set(m => ({ id, q: m ? m.q : null })), id, full && now.id === id]),
    ...(now && levels().length ? [{ head: 'Quality', options: [...(building() ? [] : [['Settings', 'Quality as in Settings', full && now.q === null, () => set(m => m && { ...m, q: null })]]), ...levels().map(([name, q]) => [name[0], name, full && now.q === q, () => set(m => m && { ...m, q })])] }] : [])]);
}
export function moduleSlot(label, now, ids, set, text) {
  const m = now === MIXED ? null : now, name = now === MIXED ? 'mixed' : m ? (gemName(m) + D().modules[m.id].n.toLowerCase()) : 'empty';
  return h('button', { type: 'button', class: 'slot', 'data-k': label, 'aria-label': `${label}, ${name}`, title: name[0].toUpperCase() + name.slice(1), 'aria-haspopup': 'menu', onclick: e => slotMenu(e.currentTarget, ids, now, set), onkeydown: e => { if (e.key !== 'Delete' && e.key !== 'Backspace') return; e.preventDefault(); e.stopPropagation(); if (now) set(() => null); }, ...(text ? { class: 'fill' } : {}) }, text || (m ? [icon(m.id, D().modules[m.id].n), gem(m.at)] : now === MIXED ? 'Mix' : h('span', { class: 'hole' })));
}
const gemName = m => { const q = m.at > 0 && D().quality.find(v => v[1] === m.at); return q ? q[0].toLowerCase() + ' ' : ''; };

function moduleRow(list) {
  const able = list.filter(n => machine(cfgOf(n).mid).m && recipe(D(), n.recipe).k !== 'farm'); if (!able.length) return [];
  const ids = order(Object.keys(D().modules).filter(id => able.some(n => moduleFits(D(), machine(cfgOf(n).mid), recipe(D(), n.recipe), id)))), most = Math.max(...able.map(n => cfgOf(n).load.mods.length));
  const set = (k, f) => alter(able, (load, M, r) => { for (let j = k ?? 0; j < load.mods.length && (k === null || j === k); j++) { const m = f(load.mods[j]); if (m && !moduleFits(D(), M, r, m.id)) return false; load.mods[j] = m; } });
  const at = k => shared(able.filter(n => cfgOf(n).load.mods.length > k), n => cfgOf(n).load.mods[k]), all = shared(Array.from({ length: most }, (_, k) => at(k)), v => v);
  return [h('h3', {}, 'Modules'), h('div', { class: 'slots' }, Array.from({ length: most }, (_, k) => moduleSlot('Module slot ' + (k + 1), at(k), ids, f => set(k, f))), moduleSlot('Fill all', all, ids, f => set(null, f), 'Fill all'))];
}

function qualityPick(label, key, now, set) { return select(label, now === MIXED ? 'mixed' : String(now ?? ''), [...(now === MIXED ? [['mixed', 'Mixed']] : []), ['', std(key)], ...levels().map(([n, q]) => [String(q), n])], v => { if (v !== 'mixed') set(v === '' ? null : +v); }); }

function beaconRows(list) {
  const able = list.filter(n => takesBeacons(machine(cfgOf(n).mid), recipe(D(), n.recipe))); if (!able.length) return [];
  const now = shared(able, n => plainGroups(cfgOf(n).load.beacons)), ids = b => order(Object.keys(D().modules).filter(id => beaconFits(D(), id, b))), add = () => alter(able, load => { const last = load.beacons[load.beacons.length - 1]; if (load.beacons.reduce((t, g) => t + g.n, 0) >= MOST_BEACONS) return false; load.beacons.push({ n: 1, q: last ? last.q : null, mods: last ? last.mods.map(plain) : Array.from({ length: D().beacon.slots }, () => ({ id: ids('').find(i => i === 'speed-module') || ids('')[0], q: null })), ...(last && last.b ? { b: last.b } : {}) }); });
  const clear = h('button', { type: 'button', onclick: () => alter(able, load => { load.beacons = []; }) }, 'Remove all beacons'), head = h('h3', {}, 'Beacons for each machine'); if (now === MIXED) return [head, h('p', { class: 'why' }, 'These machines have different beacons.'), h('div', { class: 'acts' }, clear)];
  const groups = cfgOf(able[0]).load.beacons, total = groups.reduce((t, g) => t + g.n, 0), edit = (i, f, tag) => alter(able, load => { f(load.beacons[i]); }, tag);
  return [head, ...groups.flatMap((g, i) => { const nth = groups.length > 1 ? ` in group ${i + 1}` : ''; const row = h('div', { class: 'group' }, number('Beacons' + nth, g.n, MOST_BEACONS - total + g.n, v => edit(i, x => { x.n = Math.max(1, Math.round(v)); }, 'beacons ' + i), 1), h('span', { class: 'by' }, '×'), g.mods.map((m, k) => moduleSlot(`Beacon slot ${k + 1}${nth}`, m, ids(g.b), f => edit(i, x => { x.mods[k] = f(x.mods[k]); }))),
      levels().length > 0 && qualityPick('Beacon quality' + nth, 'beaconQ', g.q, v => edit(i, x => { x.q = v; })), h('button', { type: 'button', class: 'gone', 'aria-label': 'Remove beacons' + nth, title: 'Remove', onclick: () => alter(able, load => { load.beacons.splice(i, 1); }) }, '×'));
      /* Only a pack has more than one beacon. Another one may have more slots, or take other modules. */
      return D().beacons ? [field('Beacon' + nth, select('Kind of beacon' + nth, g.b || 'beacon', Object.entries(D().beacons).map(([id, B]) => [id, B.n]), v => edit(i, x => { const b = v === 'beacon' ? '' : v, all = x.mods.filter(Boolean); if (b) x.b = b; else delete x.b; x.mods = Array.from({ length: beaconOf(D(), b).slots }, (_, k) => { const m = x.mods[k] || all[0]; return m && beaconFits(D(), m.id, b) ? { ...m } : null; }); }))), row] : row; }),
    h('div', { class: 'acts' }, h('button', { type: 'button', disabled: total >= MOST_BEACONS, onclick: add }, groups.length ? 'Add another kind' : 'Add beacons'))];
}

/* ---- copy, paste and apply ---- */
let kept = null;
/* Give a loadout to some nodes as one undo step, and say how that went. */
function give(ids, load) {
  let did = 0, none = 0, part = 0, had = 0; const want = load.q !== null || load.mods.some(Boolean) || load.beacons.length > 0;
  change(d => { const here = places(d); for (const n of d.nodes) { if (!ids.has(n.id) || isSplitter(n)) continue; const M = workedAs(D(), n, here(n.in).s); if (!M) { none++; continue; } const f = refit(D(), M, recipe(D(), n.recipe), load), got = f.load.mods.some(Boolean) || f.load.beacons.length > 0 || (load.q !== null && !load.mods.some(Boolean) && !load.beacons.length); if (want && !got) { none++; continue; }
    const was = JSON.stringify(n); store(n, f.load); if (JSON.stringify(n) === was) { had++; continue; } did++; if (f.unfit) part++; } }); seal();
  say([did ? `Changed ${s(did, 'machine')}${part ? `, ${part === did ? (did === 1 ? 'without' : 'all without') : part + ' without'} the parts that do not fit` : ''}.` : 'Nothing changed.', none ? `${none} cannot take it.` : '', had ? `${had} already had it.` : ''].filter(Boolean).join(' '));
}
const source = () => fitted(doc().nodes.filter(n => picked.has(n.id))).sort((a, b) => [...picked].indexOf(a.id) - [...picked].indexOf(b.id))[0] || fitted(doc().nodes.filter(n => deep(doc(), picked).has(n.id)))[0];
export function copyLoad() { const n = source(); if (!n) return; kept = structuredClone(loadOf(D(), n, settingsOf(n)) || emptyLoad); say(`Copied the loadout of ${recipe(D(), n.recipe).n.toLowerCase()}. Shift+V pastes it onto the selection.`); }
export function pasteLoad() { if (!kept) return say('Copy a loadout first, with Shift+C.'); if (picked.size) give(deep(doc(), picked), kept); }
function applyMenu(button) {
  const n = source(), mid = cfgOf(n).mid, load = loadOf(D(), n, settingsOf(n)), like = ids => fitted(doc().nodes.filter(v => v.id !== n.id && ids.has(v.id) && cfgOf(v).mid === mid)).map(v => v.id), all = new Set(doc().nodes.map(v => v.id));
  const to = [['Selection', deep(doc(), picked)], ...(level() ? [['This outpost', deep(doc(), [level()])]] : []), ['Everywhere', all]].map(([label, ids]) => [label, like(ids)]).filter(([, ids]) => ids.length);
  const others = fitted(doc().nodes).filter(v => v.id !== n.id).map(v => v.id); if (!others.length) return say('There is no other machine to apply it to.');
  openMenu(button, [...(to.length ? [{ head: `Every ${machine(mid).n.toLowerCase()}` }, ...to.map(([label, ids]) => [`${label} (${ids.length})`, () => give(new Set(ids), load)])] : []), { head: 'Any machine' }, ['Wherever it fits', () => give(new Set(others), load)]]);
}

/* ---- what it does ---- */
const strip = n => ({ ...n, module: '', beacon: '', beaconN: 0, mods: undefined, beacons: undefined, quality: undefined });
export function effect(n, R) {
  const c = R.cfg, bare = nodeConfig(D(), strip(n), settingsOf(n)), load = c.load, some = load.q !== null || load.mods.some(Boolean) || load.beacons.length > 0, gone = !recipe(D(), n.recipe).o.length, item = n.aim || mainItem(recipe(D(), n.recipe)), makes = q => (gone ? q.ins : q.outs).reduce((t, [i, a]) => t + (i === item ? a : 0), 0) * q.perMachine, need = v => String(+v.toFixed(4)), each = q => power(q.kw || q.fuelMW * 1000), around = load.beacons.reduce((t, g) => t + g.n * g.kw, 0);
  const row = (label, f, always = true) => (always || f(c) !== f(bare)) && h('tr', {}, h('th', { scope: 'row' }, label), h('td', {}, f(c)), some && h('td', {}, f(bare)));
  const said = [c.held.speed && 'This is the lowest speed the game allows, 20%. More modules that slow it down cost no more speed.', c.held.power && 'This is the lowest power the game allows, 20%. More efficiency modules change nothing.', c.held.prod && 'This is the most productivity the game allows, +300%.'].filter(Boolean);
  return [h('table', { class: 'effect' }, some && h('thead', {}, h('tr', {}, h('td'), h('th', { scope: 'col' }, 'Now'), h('th', { scope: 'col' }, 'Nothing fitted'))), h('tbody', {}, row('Machines needed', q => need(R.crafts / q.perMachine)), row('Speed', q => '×' + fmt(q.speed)), row('Productivity', q => '+' + fmt(q.prod * 100) + '%', c.prod > 0), each(c) !== '0 kW' && row(c.kw ? 'Power each' : 'Burns each', each), around > 0 && h('tr', {}, h('th', { scope: 'row' }, 'Beacons each'), h('td', {}, power(around)), h('td', {}, '0 kW')), row(`${itemName(item)} each ${per()}`, q => rate(makes(q))))), ...said.map(t => h('p', { class: 'why' }, t))];
}

/* Everything that can be fitted to these machines. */
export function fitting(nodes) {
  const list = fitted(nodes); if (!list.length) return []; const mid = shared(list, n => cfgOf(n).mid), both = cfgOf(list[0]).all.filter(id => list.every(n => cfgOf(n).all.includes(id))), ids = new Set(list.map(n => n.id)), q = shared(list, n => cfgOf(n).load.q);
  const swap = v => { if (v === 'mixed') return; const gone = new Map(); for (const n of list) app.last[app.mode + ' ' + recipe(D(), n.recipe).c[0]] = v; saveSoon(); change(d => { const here = places(d); for (const n of d.nodes) if (ids.has(n.id)) for (const [id, k] of keepLoad(D(), n, here(n.in).s, x => { x.machine = v; })) gone.set(id, (gone.get(id) || 0) + k); }); seal(); if (gone.size) say(`Took out ${lost([...gone])}, which did not fit.`); };
  const slots = moduleRow(list), beacons = beaconRows(list);
  return [both.length > 0 && field('Machine', select('Machine', mid === MIXED ? 'mixed' : mid, [...(mid === MIXED ? [['mixed', 'Mixed']] : []), ...both.map(i => [i, machine(i).n])], swap)), levels().length > 0 && field('Machine quality', qualityPick('Machine quality', 'machineQ', q, v => alter(list, load => { load.q = v; }))), ...slots, ...beacons,
    (slots.length > 0 || levels().length > 0) && h('div', { class: 'acts three' }, h('button', { type: 'button', title: 'Shift+C', onclick: copyLoad }, 'Copy loadout'), h('button', { type: 'button', title: 'Shift+V', disabled: !kept, onclick: pasteLoad }, 'Paste loadout'), h('button', { type: 'button', 'aria-haspopup': 'menu', onclick: e => applyMenu(e.currentTarget) }, 'Apply to'))].filter(Boolean);
}
