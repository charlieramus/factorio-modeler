/* The small panel for whatever is selected, and the Settings dialog. */
import { D, app, change, doc, itemName, level, saveSoon, seal, setApp } from './store.js';
import { COLOURS, NAME, deep } from './doc.js';
import { carried, isSplitter, recipe } from './flow.js';
import { addBend, countIn, dropBend, duplicate, enter, feed, groupPicked, limitText, nameOf, nodeBox, pathOf, picked, picturedBend, picturedLink, pointOut, remove, resetPath, results, roundAll, seen, setLimit, setStyle, splitHere, ungroupPicked } from './canvas.js';
import { $, fmt, h, parseLimit, per, power, rate, select } from './format.js';
import { icon } from './icons.js';
import { STYLES } from './paths.js';

const panel = $('#panel'), dialog = $('#settings');
const edit = (id, f, tag) => change(d => f(d.nodes.find(n => n.id === id)), tag);
const row = (label, ...v) => h('div', { class: 'kv' }, h('span', {}, label), h('span', {}, ...v)), field = (label, e) => h('label', { class: 'f' }, h('span', {}, label), e);
const items = (title, l, note) => l.length ? [h('h3', {}, title), h('ul', {}, l.map(([i, v, extra]) => h('li', {}, icon(i, itemName(i)), h('span', {}, itemName(i)), h('b', {}, rate(v)), extra && h('small', {}, extra))))] : [];
const number = (label, value, max, onset) => h('input', { type: 'number', min: 0, max, step: 'any', value, 'aria-label': label, oninput: e => { const v = +e.target.value; if (e.target.value !== '' && Number.isFinite(v) && v >= 0) onset(Math.min(max, v)); }, onblur: () => seal() });

/* Modules this machine and recipe can really use: the planner's configure() drops any other. */
const moduleFits = (M, r, m) => { const ok = k => !M.ae || M.ae.includes(k); return m.cat === 'productivity' ? !!r.p && ok('productivity') : Object.keys(m.e).every(k => m.e[k] < 0 || k === 'consumption' || k === 'pollution' || ok(k)); };
const modules = f => [['', 'None'], ...Object.keys(D().modules).filter(f).sort((a, b) => D().modules[a].cat.localeCompare(D().modules[b].cat) || a.localeCompare(b)).map(i => [i, D().modules[i].n])];
const button = (label, onclick) => h('button', { type: 'button', onclick }, label), actions = () => h('div', { class: 'acts' }, picked.size > 0 && button('Duplicate', duplicate), button('Delete', remove));

function one(n) {
  const R = results.nodes.get(n.id), r = recipe(D(), n.recipe), c = R.cfg, M = c && c.mid && D().machines[c.mid], shown = [h('h2', {}, r.n)];
  if (!c) return [...shown, h('p', { class: 'warn' }, 'No machine can make this with the planet in Settings.'), actions()];
  if (M) { shown.push(field('Machine', select('Machine', c.mid, c.all.map(i => [i, D().machines[i].n]), v => { app.last[app.mode + ' ' + r.c[0]] = v; saveSoon(); edit(n.id, x => { x.machine = v; }); seal(); })));
    if (M.m && r.k !== 'farm') { shown.push(field(`Modules (${M.m})`, select('Modules', c.mods, modules(i => moduleFits(M, r, D().modules[i])), v => { edit(n.id, x => { x.module = v; }); seal(); })));
      if (!M.nb) { shown.push(field('Beacons', select('Beacon module', n.beacon, modules(i => ['speed', 'efficiency'].includes(D().modules[i].cat)), v => { edit(n.id, x => { x.beacon = v; if (v && !x.beaconN) x.beaconN = 1; }); seal(); }))); if (n.beacon) shown.push(field('Count', number('Beacons per machine', n.beaconN, 30, v => edit(n.id, x => { x.beaconN = Math.round(v); }, 'beacons ' + n.id)))); } }
    if (M.fuel) shown.push(field('Fuel', select('Fuel', c.fuel, D().fuels.filter(f => f[2].some(x => M.fuel.includes(x))).map(f => [f[0], itemName(f[0])]), v => { edit(n.id, x => { x.fuel = v; }); seal(); }))); }
  const held = R.problem === 'needs-limit' ? 'Nothing here has a limit yet. Type one in the bottom of any connected machine.' : R.problem === 'unsettled' ? 'This loop does not settle. Set a limit in it or remove a link.' : R.why === 'input' ? `Held back by ${itemName(R.short).toLowerCase()}${n.aim && R.cap > 0 ? `: making ${rate(R.outs.find(p => p.item === n.aim).rate)} of ${limitText(n)}${per()}` : ''}.` : R.why === 'demand' ? 'Making only what its links can use.' : n.aim ? 'Making its target.' : 'Running at its limit.';
  shown.push(h('p', { class: R.problem ? 'warn' : 'why' }, held));
  if (M) shown.push(row('Machines', h('b', {}, String(+R.machines.toFixed(4))), R.machines > 0 ? ` (build ${Math.ceil(R.machines - 1e-6)})` : '')); shown.push(row('Crafts', rate(R.crafts) + per()));
  if (M) shown.push(row('Speed', '×' + fmt(c.speed))); if (c.prod) shown.push(row('Productivity', '+' + fmt(c.prod * 100) + '%')); if (R.kw) shown.push(row('Power', power(R.kw))); if (R.fuelMW) shown.push(row('Burns', power(R.fuelMW * 1000)));
  const red = R.ins.filter(p => p.missing > 0); return [...shown, ...items('Uses ' + per(), R.ins.map(p => [p.item, p.rate, p.missing > 0 && 'no link'])), ...red.map(p => h('div', { class: 'acts' }, button('Auto-build ' + itemName(p.item).toLowerCase(), () => feed({ id: n.id, side: 'in', key: p.item, item: p.item })))), ...items('Makes ' + per(), R.outs.map(p => [p.item, p.rate, p.spare > 0 && rate(p.spare) + ' spare'])),
    h('h3', {}, 'Limit'), field('Count', select('Count', n.aim || '', [['', M ? 'Machines' : 'Crafts ' + per()], ...R.outs.map(p => [p.item, itemName(p.item) + ' ' + per()])], v => countIn(new Set([n.id]), v))), field('At most', limit(n)),
    ...(M ? [h('label', { class: 'tick' }, h('input', { type: 'checkbox', 'aria-label': 'Round up', ...(n.up ? { checked: true } : {}), ...(R.machines > 0 || n.up ? {} : { disabled: true }), onchange: e => roundAll(e.target.checked, new Set([n.id])) }), 'Round up to whole machines')] : []), actions()];
}
/* The same number as the strip on the node. */
const limit = n => h('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder: 'No limit', value: limitText(n), 'aria-label': 'Limit', onblur: () => seal(), oninput: e => { const v = parseLimit(e.target.value); e.target.classList.toggle('bad', v === undefined); if (v !== undefined) setLimit(n.id, v); } });
function note(n) {
  return [h('h2', {}, n.area ? 'Area' : 'Note'), h('p', { class: 'why' }, 'Double-click to write. Drag the corner to resize.'), h('div', { class: 'swatches', role: 'group', 'aria-label': 'Colour' }, Array.from({ length: COLOURS }, (_, k) => h('button', { type: 'button', class: 'c' + k, 'aria-label': 'Colour ' + (k + 1), 'aria-pressed': String(k === n.colour), onclick: () => { change(d => { d.notes.find(t => t.id === n.id).colour = k; }); seal(); } }))), actions()];
}
/* Totals over some nodes: power, and lists of [id, amount], largest first. */
function tally(ids) {
  const t = { kw: 0, mw: 0, machines: {}, missing: {}, spare: {} }, put = (o, k, v) => { if (v > 1e-9) o[k] = (o[k] || 0) + v; };
  for (const id of ids) { const R = results.nodes.get(id); if (!R) continue; t.kw += R.kw; t.mw += R.fuelMW; if (R.cfg && R.cfg.mid) put(t.machines, R.cfg.mid, Math.ceil(R.machines - 1e-6)); R.ins.forEach(p => put(t.missing, p.item, p.missing)); R.outs.forEach(p => put(t.spare, p.item, p.spare)); }
  for (const k of ['machines', 'missing', 'spare']) t[k] = Object.entries(t[k]).sort((a, b) => b[1] - a[1]); return t;
}
const powers = t => [row('Power', power(t.kw)), t.mw > 0 && row('Burns', power(t.mw * 1000))], toBuild = t => t.machines.length ? [h('h3', {}, 'Machines to build'), h('ul', {}, t.machines.map(([i, v]) => h('li', {}, icon(i, D().machines[i].n), h('span', {}, D().machines[i].n), h('b', {}, fmt(v)))))] : [];
function many() { const t = tally(deep(doc(), picked)); return [h('h2', {}, picked.size + ' selected'), h('div', { class: 'acts' }, button('Group into an outpost', groupPicked)), t.machines.length > 0 && h('div', { class: 'acts' }, button('Round up', () => roundAll())), ...powers(t), ...toBuild(t), ...items('Missing ' + per(), t.missing), ...items('Spare ' + per(), t.spare), actions()]; }
function outpost(g) {
  const b = seen.boxes.get(g.id), t = tally(deep(doc(), [g.id])), cross = (l, word) => l.map(p => [p.item, p.rate + p.amount, p.amount > 0 && (p.rate > 0 ? rate(p.amount) + ' ' + word : p.linked ? word : 'no link')]);
  return [h('h2', {}, g.name), field('Name', h('input', { type: 'text', value: g.name, maxlength: NAME, 'aria-label': 'Outpost name', oninput: e => change(d => { d.outposts.find(x => x.id === g.id).name = e.target.value || 'Outpost'; }, 'name ' + g.id), onblur: () => seal() })),
    h('div', { class: 'acts' }, button('Open', () => enter(g.id)), button('Ungroup', ungroupPicked)), b.unsized > 0 && h('p', { class: 'warn' }, `${b.unsized} inside ${b.unsized > 1 ? 'have' : 'has'} no size yet.`), ...powers(t), ...items('Takes in ' + per(), cross(b.ins, 'missing')), ...items('Sends out ' + per(), cross(b.outs, 'spare')), ...toBuild(t), actions()];
}
function splitter(n) {
  const R = results.nodes.get(n.id), all = carried(n, doc().links), side = [['', 'None'], ['0', 'Top'], ['1', 'Bottom']], set = (k, f) => v => { change(d => f(d.nodes.find(x => x.id === n.id), v)); seal(); }, text = v => v === null ? '' : String(v), slot = v => v === '' ? null : +v;
  const known = [...new Set([...all, n.filter].filter(Boolean))];
  return [h('h2', {}, 'Splitter'), field('Input priority', select('Input priority', text(n.inFirst), side, set(0, (x, v) => { x.inFirst = slot(v); }))),
    field(n.filter ? 'Filter side' : 'Output priority', select('Output priority', text(n.filter ? n.outFirst || 0 : n.outFirst), n.filter ? side.slice(1) : side, set(0, (x, v) => { x.outFirst = slot(v); }))),
    field('Filter', select('Filter', n.filter, [['', 'None'], ...known.map(i => [i, itemName(i)])], set(0, (x, v) => { x.filter = v; if (v && x.outFirst === null) x.outFirst = 0; }))),
    h('p', { class: 'why' }, !all.length ? 'Link something in and it carries that.' : n.filter ? `Only ${itemName(n.filter).toLowerCase()} goes out at the ${n.outFirst ? 'bottom' : 'top'}. Everything else goes the other way.` : n.outFirst === null ? 'Shares equally between its outputs.' : `Fills the ${n.outFirst ? 'bottom' : 'top'} output first and passes on the rest.`),
    all.length > 1 && !n.filter && h('p', { class: 'warn' }, 'Two items on one splitter would mix in the game. Set a filter to sort them.'), R.problem === 'needs-limit' && h('p', { class: 'warn' }, 'Nothing here has a limit yet. Type one in the bottom of any connected machine.'),
    ...items('Passes ' + per(), R.outs.map(p => [p.item, p.rate, p.spare > 0 && rate(p.spare) + ' spare'])), actions()];
}
function link(l) {
  const fluid = D().items[l.item] && D().items[l.item].f, name = id => id ? nameOf(id) : 'Outside this outpost', bends = pathOf(l.key);
  return [h('h2', {}, itemName(l.item)), row('Rate', h('b', {}, rate(l.rate) + per())), l.first && row('Priority', 'First'), row('From', name(l.from)), row('To', name(l.to)), ...(fluid ? [] : D().belts.map(([n, s]) => row(n, fmt(l.rate / s)))), h('h3', {}, 'Path'), field('Style', select('Link style', l.style, [['', 'As in Settings'], ...STYLES], setStyle)), h('p', { class: 'why' }, bends ? `${bends} waypoint${bends > 1 ? 's' : ''}. Double-click one to add another.` : 'Drag the label to bend this link.'),
    h('div', { class: 'acts' }, button('Add waypoint', () => addBend()), bends > 0 && button('Reset path', resetPath)), picturedBend !== null && h('div', { class: 'acts' }, button('Remove this waypoint', () => dropBend())),
    l.from && l.to && h('div', { class: 'acts' }, button('Insert a splitter', () => splitHere())), h('div', { class: 'acts' }, button('Delete link', () => remove(true)))];
}
let held = '';
export function showPanel() {
  const d = doc(), l = picturedLink && seen.wires.get(picturedLink), n = picked.size === 1 && [...d.nodes, ...d.outposts, ...d.notes].find(x => picked.has(x.id)), who = l ? l.key : n ? n.id : picked.size ? 'many' : '';
  /* Redrawing must not steal the caret from a field being typed in, or the place of a list just used. */
  const f = who === held && panel.contains(document.activeElement) ? document.activeElement : null, label = f && f.getAttribute('aria-label'), text = f && f.tagName === 'INPUT' && f.type !== 'checkbox' ? f.value : null; held = who; showTotals();
  panel.hidden = !who; if (!who) return panel.replaceChildren(); panel.replaceChildren(...(l ? link(l) : !n ? many() : n.id[0] === 't' ? note(n) : n.id[0] === 'g' ? outpost(n) : isSplitter(n) ? splitter(n) : one(n)).filter(Boolean));
  const b = n && nodeBox(n.id); panel.classList.toggle('left', !!b && innerWidth > 640 && b.right + 50 > innerWidth - 316 && b.left > 330);
  if (label) { const e = [...panel.querySelectorAll('[aria-label]')].find(x => x.getAttribute('aria-label') === label); if (e) { if (text !== null) e.value = text; e.focus({ preventScroll: true }); } }
}

/* ---- totals ---- */
/* The whole factory, wherever you are in it. A row selects the machines behind it. */
const totals = $('#totals'), raw = r => ['mine', 'gather'].includes(r.k) || r.c[0] === 'pump';
function showTotals() {
  const d = doc(), R = results, open = app.totals, by = { machines: new Map(), raw: new Map(), missing: new Map(), spare: new Map() }, put = (m, k, v, id) => { if (!(v > 1e-9)) return; const e = m.get(k) || [0, []]; e[0] += v; if (!e[1].includes(id)) e[1].push(id); m.set(k, e); }; totals.hidden = !d.nodes.length; if (totals.hidden) return;
  for (const n of d.nodes) { const v = R.nodes.get(n.id); if (v.cfg && v.cfg.mid) put(by.machines, v.cfg.mid, Math.ceil(v.machines - 1e-6), n.id); if (!isSplitter(n) && raw(recipe(D(), n.recipe))) v.outs.forEach(p => put(by.raw, p.item, p.rate, n.id)); v.ins.forEach(p => put(by.missing, p.item, p.missing, n.id)); v.outs.forEach(p => put(by.spare, p.item, p.spare, n.id)); }
  const count = [...by.machines.values()].reduce((s, e) => s + e[0], 0), flat = m => [...m].sort((a, b) => b[1][0] - a[1][0]), part = (title, m, name, text) => m.size ? [h('h3', {}, title), h('ul', {}, flat(m).map(([i, [v, ids]]) => h('li', {}, h('button', { type: 'button', 'aria-label': `${name(i)}, ${text(v)}, show`, onclick: () => pointOut(ids) }, icon(i, name(i)), h('span', {}, name(i)), h('b', {}, text(v))))))] : [], label = document.activeElement && totals.contains(document.activeElement) && document.activeElement.getAttribute('aria-label'), top = totals.scrollTop;
  totals.replaceChildren(h('button', { type: 'button', class: 'sum', 'aria-expanded': String(open), 'aria-label': 'Totals', onclick: () => setApp({ totals: !open }) }, h('span', {}, open ? '▾ Totals' : '▸ Totals'), h('b', {}, `${fmt(count)} machine${count === 1 ? '' : 's'}, ${power(R.total.kw)}`)),
    ...(open ? [R.total.fuelMW > 0 && row('Burns', power(R.total.fuelMW * 1000)), ...part('Machines to build', by.machines, i => D().machines[i].n, fmt), ...part('Raw materials ' + per(), by.raw, itemName, rate), ...part('Missing ' + per(), by.missing, itemName, rate), ...part('Spare ' + per(), by.spare, itemName, rate), h('div', { class: 'acts' }, button('Round up all', () => roundAll(true, new Set(d.nodes.map(n => n.id)))), d.nodes.some(n => n.up) && button('Undo rounding', () => roundAll(false, new Set(d.nodes.map(n => n.id)))))].filter(Boolean) : []));
  totals.scrollTop = top; if (label) { const e = [...totals.querySelectorAll('button')].find(b => b.getAttribute('aria-label') === label); if (e) e.focus({ preventScroll: true }); }
}

/* How new machines count their limit, and a way to give the ones already there the same. */
function counting() {
  const said = h('p', { class: 'why', role: 'status' }), all = doc().nodes.map(n => n.id), to = (label, ids) => { const b = button(label, () => { const n = countIn(new Set(ids), app.count === 'rate' ? null : ''); said.textContent = n ? `Changed ${n} machine${n > 1 ? 's' : ''}. Undo puts ${n > 1 ? 'them' : 'it'} back.` : 'They already count that way.'; }); b.disabled = !ids.length; return b; };
  return [h('h3', {}, 'Limits'), field('New machines use', select('New machines use', app.count, [['machines', 'Machines'], ['rate', 'Items ' + per()]], v => { setApp({ count: v }); said.textContent = ''; })), h('p', { class: 'why' }, 'Apply this to machines you already have. Nothing changes size.'), h('div', { class: 'acts' }, to('Everything', all), to('This outpost', level() ? [...deep(doc(), [level()])] : []), to('Selection', [...deep(doc(), picked)])), said];
}
export function openSettings() {
  const s = doc().settings, d = D(), set = (k, tag) => v => { change(x => { x.settings[k] = v; }, tag); if (!tag) seal(); }, quality = d.quality.map(q => [q[1], q[0]]), pretty = t => t.replace(/-productivity$/, '').replace(/-/g, ' ').replace(/^./, c => c.toUpperCase());
  const q = (label, k) => field(label, select(label, s[k], quality, v => set(k)(+v)));
  dialog.replaceChildren(h('form', { method: 'dialog' }, h('h2', {}, 'Settings'),
    app.mode === 'sa' && [field('Planet', select('Planet', s.planet, Object.keys(d.planets).map(i => [i, d.planets[i].n]), set('planet'))), h('p', { class: 'why' }, 'The picker offers only what this planet allows.'), h('h3', {}, 'Quality of your gear'), q('Machines', 'machineQ'), q('Modules', 'moduleQ'), q('Beacons', 'beaconQ'), q('Beacon modules', 'beaconModQ')],
    ...counting(), h('h3', {}, 'Links'), field('Style', select('Link style', app.lines, STYLES, v => setApp({ lines: v }))), field('Count belts as', select('Belt', app.belt[app.mode], [['-1', 'Do not count'], ...d.belts.map(([n, v], k) => [String(k), `${n}, ${fmt(v)}/s`])], v => setApp({ belt: { ...app.belt, [app.mode]: +v } }))), h('h3', {}, 'Research and mining'), field('Mining productivity %', number('Mining productivity', s.mining, 1e5, set('mining', 'mining'))), field('Fluid field yield %', number('Fluid field yield', s.yield, 1e6, v => { if (v >= 1) set('yield', 'yield')(v); })),
    Object.keys(d.research).map(t => field(pretty(t) + ' level', number(pretty(t) + ' level', s.research[t] || 0, 1000, v => change(x => { if (v) x.settings.research[t] = v; else delete x.settings.research[t]; }, 'research ' + t)))),
    h('p', { class: 'fine' }, `Recipe data: Factorio ${d.version}. Unofficial fan project, not affiliated with or endorsed by Wube Software. Factorio item and machine art © Wube Software Ltd.`), h('button', { class: 'main', value: 'ok' }, 'Done'))); dialog.showModal();
}
dialog.addEventListener('close', seal); dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
