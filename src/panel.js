/* The small panel for whatever is selected, and the Settings dialog. */
import { D, app, change, doc, itemName, saveSoon, seal } from './store.js';
import { recipe } from './flow.js';
import { duplicate, nodeBox, picked, picturedLink, remove, results } from './canvas.js';
import { $, fmt, h, per, power, rate, select } from './format.js';
import { icon } from './icons.js';

const panel = $('#panel'), dialog = $('#settings');
const edit = (id, f, tag) => change(d => f(d.nodes.find(n => n.id === id)), tag);
const row = (label, ...v) => h('div', { class: 'kv' }, h('span', {}, label), h('span', {}, ...v)), field = (label, e) => h('label', { class: 'f' }, h('span', {}, label), e);
const items = (title, l, note) => l.length ? [h('h3', {}, title), h('ul', {}, l.map(([i, v, extra]) => h('li', {}, icon(i, itemName(i)), h('span', {}, itemName(i)), h('b', {}, rate(v)), extra && h('small', {}, extra))))] : [];
const number = (label, value, max, onset) => h('input', { type: 'number', min: 0, max, step: 'any', value, 'aria-label': label, oninput: e => { const v = +e.target.value; if (e.target.value !== '' && Number.isFinite(v) && v >= 0) onset(Math.min(max, v)); }, onblur: () => seal() });

/* Modules this machine and recipe can really use: the planner's configure() drops any other. */
const moduleFits = (M, r, m) => { const ok = k => !M.ae || M.ae.includes(k); return m.cat === 'productivity' ? !!r.p && ok('productivity') : Object.keys(m.e).every(k => m.e[k] < 0 || k === 'consumption' || k === 'pollution' || ok(k)); };
const modules = f => [['', 'None'], ...Object.keys(D().modules).filter(f).sort((a, b) => D().modules[a].cat.localeCompare(D().modules[b].cat) || a.localeCompare(b)).map(i => [i, D().modules[i].n])];
const actions = () => h('div', { class: 'acts' }, picked.size > 0 && h('button', { type: 'button', onclick: duplicate }, 'Duplicate'), h('button', { type: 'button', onclick: remove }, 'Delete'));

function one(n) {
  const R = results.nodes.get(n.id), r = recipe(D(), n.recipe), c = R.cfg, M = c && c.mid && D().machines[c.mid], shown = [h('h2', {}, r.n)];
  if (!c) return [...shown, h('p', { class: 'warn' }, 'No machine can make this with the planet in Settings.'), actions()];
  if (M) { shown.push(field('Machine', select('Machine', c.mid, c.all.map(i => [i, D().machines[i].n]), v => { app.last[app.mode + ' ' + r.c[0]] = v; saveSoon(); edit(n.id, x => { x.machine = v; }); seal(); })));
    if (M.m && r.k !== 'farm') { shown.push(field(`Modules (${M.m})`, select('Modules', c.mods, modules(i => moduleFits(M, r, D().modules[i])), v => { edit(n.id, x => { x.module = v; }); seal(); })));
      if (!M.nb) { shown.push(field('Beacons', select('Beacon module', n.beacon, modules(i => ['speed', 'efficiency'].includes(D().modules[i].cat)), v => { edit(n.id, x => { x.beacon = v; if (v && !x.beaconN) x.beaconN = 1; }); seal(); }))); if (n.beacon) shown.push(field('Count', number('Beacons per machine', n.beaconN, 30, v => edit(n.id, x => { x.beaconN = Math.round(v); }, 'beacons ' + n.id)))); } }
    if (M.fuel) shown.push(field('Fuel', select('Fuel', c.fuel, D().fuels.filter(f => f[2].some(x => M.fuel.includes(x))).map(f => [f[0], itemName(f[0])]), v => { edit(n.id, x => { x.fuel = v; }); seal(); }))); }
  const held = R.problem === 'needs-limit' ? 'Nothing here has a limit yet. Type one in the bottom of any connected machine.' : R.problem === 'unsettled' ? 'This loop does not settle. Set a limit in it or remove a link.' : R.why === 'input' ? `Held back by ${itemName(R.short).toLowerCase()}.` : R.why === 'demand' ? 'Making only what its links can use.' : 'Running at its limit.';
  shown.push(h('p', { class: R.problem ? 'warn' : 'why' }, held));
  if (M) shown.push(row('Machines', h('b', {}, String(+R.machines.toFixed(4))), R.machines > 0 ? ` (build ${Math.ceil(R.machines - 1e-6)})` : '')); shown.push(row('Crafts', rate(R.crafts) + per()));
  if (M) shown.push(row('Speed', '×' + fmt(c.speed))); if (c.prod) shown.push(row('Productivity', '+' + fmt(c.prod * 100) + '%')); if (R.kw) shown.push(row('Power', power(R.kw))); if (R.fuelMW) shown.push(row('Burns', power(R.fuelMW * 1000)));
  return [...shown, ...items('Uses ' + per(), R.ins.map(p => [p.item, p.rate, p.missing > 0 && 'no link'])), ...items('Makes ' + per(), R.outs.map(p => [p.item, p.rate, p.spare > 0 && rate(p.spare) + ' spare'])), actions()];
}
function many() {
  let kw = 0, mw = 0; const machines = {}, miss = {}, spare = {}, put = (o, k, v) => { if (v > 1e-9) o[k] = (o[k] || 0) + v; }, flat = o => Object.entries(o).sort((a, b) => b[1] - a[1]);
  for (const id of picked) { const R = results.nodes.get(id); if (!R) continue; kw += R.kw; mw += R.fuelMW; if (R.cfg && R.cfg.mid) put(machines, R.cfg.mid, Math.ceil(R.machines - 1e-6)); R.ins.forEach(p => put(miss, p.item, p.missing)); R.outs.forEach(p => put(spare, p.item, p.spare)); }
  return [h('h2', {}, picked.size + ' selected'), row('Power', power(kw)), mw > 0 && row('Burns', power(mw * 1000)), Object.keys(machines).length > 0 && h('h3', {}, 'Machines to build'), h('ul', {}, flat(machines).map(([i, v]) => h('li', {}, icon(i, D().machines[i].n), h('span', {}, D().machines[i].n), h('b', {}, fmt(v))))), ...items('Missing ' + per(), flat(miss)), ...items('Spare ' + per(), flat(spare)), actions()];
}
function link(l) {
  const v = results.links.get(l.id) || 0, fluid = D().items[l.item] && D().items[l.item].f, name = id => recipe(D(), doc().nodes.find(n => n.id === id).recipe).n;
  return [h('h2', {}, itemName(l.item)), row('Rate', h('b', {}, rate(v) + per())), row('From', name(l.from)), row('To', name(l.to)), ...(fluid ? [] : D().belts.map(([n, s]) => row(n, fmt(v / s)))), actions()];
}
let held = '';
export function showPanel() {
  const d = doc(), l = picturedLink && d.links.find(x => x.id === picturedLink), n = picked.size === 1 && d.nodes.find(x => picked.has(x.id)), who = l ? l.id : n ? n.id : picked.size ? 'many' : '';
  /* Redrawing must not steal the caret from a field being typed in, or the place of a list just used. */
  const f = who === held && panel.contains(document.activeElement) ? document.activeElement : null, label = f && f.getAttribute('aria-label'), text = f && f.tagName === 'INPUT' ? f.value : null; held = who;
  panel.hidden = !who; if (!who) return panel.replaceChildren(); panel.replaceChildren(...(l ? link(l) : n ? one(n) : many()).filter(Boolean));
  const b = n && nodeBox(n.id); panel.classList.toggle('left', !!b && innerWidth > 640 && b.right + 50 > innerWidth - 316 && b.left > 330);
  if (label) { const e = [...panel.querySelectorAll('[aria-label]')].find(x => x.getAttribute('aria-label') === label); if (e) { if (text !== null) e.value = text; e.focus({ preventScroll: true }); } }
}

export function openSettings() {
  const s = doc().settings, d = D(), set = (k, tag) => v => { change(x => { x.settings[k] = v; }, tag); if (!tag) seal(); }, quality = d.quality.map(q => [q[1], q[0]]), pretty = t => t.replace(/-productivity$/, '').replace(/-/g, ' ').replace(/^./, c => c.toUpperCase());
  const q = (label, k) => field(label, select(label, s[k], quality, v => set(k)(+v)));
  dialog.replaceChildren(h('form', { method: 'dialog' }, h('h2', {}, 'Settings'),
    app.mode === 'sa' && [field('Planet', select('Planet', s.planet, Object.keys(d.planets).map(i => [i, d.planets[i].n]), set('planet'))), h('p', { class: 'why' }, 'The picker offers only what this planet allows.'), h('h3', {}, 'Quality of your gear'), q('Machines', 'machineQ'), q('Modules', 'moduleQ'), q('Beacons', 'beaconQ'), q('Beacon modules', 'beaconModQ')],
    h('h3', {}, 'Research and mining'), field('Mining productivity %', number('Mining productivity', s.mining, 1e5, set('mining', 'mining'))), field('Fluid field yield %', number('Fluid field yield', s.yield, 1e6, v => { if (v >= 1) set('yield', 'yield')(v); })),
    Object.keys(d.research).map(t => field(pretty(t) + ' level', number(pretty(t) + ' level', s.research[t] || 0, 1000, v => change(x => { if (v) x.settings.research[t] = v; else delete x.settings.research[t]; }, 'research ' + t)))),
    h('p', { class: 'fine' }, `Recipe data: Factorio ${d.version}. Unofficial fan project, not affiliated with or endorsed by Wube Software. Factorio item and machine art © Wube Software Ltd.`), h('button', { class: 'main', value: 'ok' }, 'Done'))); dialog.showModal();
}
dialog.addEventListener('close', seal); dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
