/* The small panel for whatever is selected, and the Settings dialog. */
import { busyRows } from './making.js';
import { D, app, building, change, doc, itemName, level, seal, setApp } from './store.js';
import { COLOURS, NAME, deep } from './doc.js';
import { carried, isSplitter, recipe } from './flow.js';
import { addBend, bring, countIn, farEnds, flying, follow, cutOff, dropBend, duplicate, enter, feed, groupPicked, limitText, nameOf, nodeBox, pathOf, picked, picturedBend, picturedLink, remove, resetPath, results, roundAll, seen, setLimit, setPlanet, setSection, setStyle, splitHere, stageBox, ungroupPicked } from './canvas.js';
import { $, field, fmt, h, number, parseLimit, per, power, rate, select } from './format.js';
import { icon } from './icons.js';
import { boxOf, chosenAll, followed, picked as chosenBuilding } from './buildview.js';
import { deeds } from './hand.js';
import { controls } from './buildfit.js';
import { fixButton } from './problems.js';
import { about, aboutMany, ready } from './buildside.js';
import { holds } from './carried.js';
import { effect, fitting } from './fitting.js';
import { STYLES } from './paths.js';
import { called, nameFor, toggleSide } from './side.js';
import { startBuild } from './beside.js';
import { flown, stats } from './stats.js';
import { WUBE } from './words.js';
import { isPack } from './games.js';
import { packNote } from './start.js';
import { placeAt, ruledOut, whyGrounded } from './place.js';

const panel = $('#panel'), dialog = $('#settings');
const edit = (id, f, tag) => change(d => f(d.nodes.find(n => n.id === id)), tag);
const row = (label, ...v) => h('div', { class: 'kv' }, h('span', {}, label), h('span', {}, ...v));
const items = (title, l, note) => l.length ? [h('h3', {}, title), h('ul', {}, l.map(([i, v, extra]) => h('li', {}, icon(i, itemName(i)), h('span', {}, itemName(i)), h('b', {}, rate(v)), extra && h('small', {}, extra))))] : [];
const button = (label, onclick) => h('button', { type: 'button', onclick }, label), actions = () => h('div', { class: 'acts' }, picked.size > 0 && button('Duplicate', duplicate), button('Delete', remove));

function one(n) {
  const R = results.nodes.get(n.id), r = recipe(D(), n.recipe), c = R.cfg, M = c && c.mid && D().machines[c.mid], shown = [h('h2', {}, r.n)];
  if (!c) return [...shown, h('p', { class: 'warn' }, `No machine can make this on ${D().planets[placeAt(doc(), n.in).planet].n}.`), actions()];
  const out = ruledOut(D(), r, placeAt(doc(), n.in).planet); if (out) shown.push(h('p', { class: 'warn' }, out + ' The numbers are what it would make if it could.'));
  if (M) { shown.push(...fitting([n]));
    if (M.fuel) shown.push(field('Fuel', select('Fuel', c.fuel, D().fuels.filter(f => f[2].some(x => M.fuel.includes(x))).map(f => [f[0], itemName(f[0])]), v => { edit(n.id, x => { x.fuel = v; }); seal(); }))); }
  const held = R.problem === 'needs-limit' ? 'Type a number under this machine, or any linked to it, to set how many.' : R.problem === 'unsettled' ? 'This loop does not settle. Set a limit in it or remove a link.' : R.why === 'input' ? `Held back by ${itemName(R.short).toLowerCase()}${n.aim && R.cap > 0 ? `: making ${rate(R.outs.find(p => p.item === n.aim).rate)} of ${limitText(n)}${per()}` : ''}.` : R.why === 'demand' ? 'Making only what its links can use.' : n.aim ? 'Making its target.' : 'Running at its limit.';
  shown.push(h('p', { class: R.problem ? 'warn' : 'why' }, held));
  if (M) shown.push(...effect(n, R), R.machines > 0 && row('To build', fmt(Math.ceil(R.machines - 1e-6)))); shown.push(row('Crafts', rate(R.crafts) + per()));
  if (R.kw) shown.push(row('Power in all', power(R.kw))); if (R.beacons.n) shown.push(row('of which beacons', `${fmt(R.beacons.n)}, ${power(R.beacons.kw)}`)); if (R.fuelMW) shown.push(row('Burns in all', power(R.fuelMW * 1000)));
  const red = R.ins.filter(p => p.missing > 0); return [...shown, ...items('Uses ' + per(), R.ins.map(p => [p.item, p.rate, p.missing > 0 && 'no link'])), ...red.map(p => h('div', { class: 'acts' }, button('Auto-build ' + itemName(p.item).toLowerCase(), () => feed({ id: n.id, side: 'in', key: p.item, item: p.item })), flying(p.item) && h('button', { type: 'button', 'aria-label': `Bring ${itemName(p.item).toLowerCase()} from another planet`, 'aria-haspopup': 'menu', onclick: e => bring({ id: n.id, side: 'in', key: p.item, item: p.item }, e.currentTarget) }, 'Bring it from…'))), ...items('Makes ' + per(), R.outs.map(p => [p.item, p.rate, p.spare > 0 && rate(p.spare) + ' spare'])),
    h('h3', {}, 'Limit'), field('Count', select('Count', n.aim || '', [['', M ? 'Machines' : 'Crafts ' + per()], ...R.outs.map(p => [p.item, itemName(p.item) + ' ' + per()])], v => countIn(new Set([n.id]), v))), field('At most', limit(n)),
    ...(M ? [h('label', { class: 'tick' }, h('input', { type: 'checkbox', 'aria-label': 'Round up', ...(n.up ? { checked: true } : {}), ...(R.machines > 0 || n.up ? {} : { disabled: true }), onchange: e => roundAll(e.target.checked, new Set([n.id])) }), 'Round up to whole machines')] : []), actions()];
}
/* The same number as the strip on the node. */
const limit = n => h('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder: 'No limit', value: limitText(n), 'aria-label': 'Limit', onblur: () => seal(), oninput: e => { const v = parseLimit(e.target.value); e.target.classList.toggle('bad', v === undefined); if (v !== undefined) setLimit(n.id, v); } });
function note(n) {
  return [h('h2', {}, n.area ? 'Area' : 'Note'), h('p', { class: 'why' }, n.area ? 'Double-click its title to name it. Drag the title to move it, and the corner to resize it.' : 'Double-click to write. Drag the corner to resize.'), h('div', { class: 'swatches', role: 'group', 'aria-label': 'Colour' }, Array.from({ length: COLOURS }, (_, k) => h('button', { type: 'button', class: 'c' + k, 'aria-label': 'Colour ' + (k + 1), 'aria-pressed': String(k === n.colour), onclick: () => { change(d => { d.notes.find(t => t.id === n.id).colour = k; }); seal(); } }))), actions()];
}
const tally = ids => stats(D(), doc(), results, ids), some = (t, key) => t.items.filter(e => e[key] > 0).map(e => [e.id, e[key]]).sort((a, b) => b[1] - a[1]);
const powers = t => [t.kw > 0 && row('Power', power(t.kw)), t.mw > 0 && row('Burns', power(t.mw * 1000))], toBuild = t => t.build.length ? [h('h3', {}, 'To build'), h('ul', {}, [...t.build, ...t.fit].map(e => h('li', {}, icon(e.id, nameFor(e.id)), h('span', {}, nameFor(e.id, e.at)), h('b', {}, fmt(e.n)))))] : [];
function many() { const t = tally(deep(doc(), picked)); return [h('h2', {}, picked.size + ' selected'), h('div', { class: 'acts' }, button('Group into an outpost', groupPicked)), ...fitting(doc().nodes.filter(n => deep(doc(), picked).has(n.id))), t.count > 0 && h('div', { class: 'acts' }, button('Round up', () => roundAll())), ...powers(t), ...toBuild(t), ...items('Missing ' + per(), some(t, 'missing')), ...items('Spare ' + per(), some(t, 'spare')), actions()]; }
function outpost(g) {
  const b = seen.boxes.get(g.id), own = deep(doc(), [g.id]), t = tally(own), { site } = placeAt(doc(), g.id), fly = flown(doc(), results, own);
  /* What is linked to another planet says which one. */
  const cross = (l, word, end, way) => l.map(p => { const far = fly.filter(e => e.id === p.item && e[end].site !== site).map(e => called(e[end])); return [p.item, p.rate + p.amount, [far.length > 0 && `${way} ${far.join(', ')}`, p.amount > 0 && (p.rate > 0 ? rate(p.amount) + ' ' + word : p.linked ? word : 'no link')].filter(Boolean).join(', ')]; });
  return [h('h2', {}, g.name), field('Name', h('input', { type: 'text', value: g.name, maxlength: NAME, 'aria-label': 'Outpost name', oninput: e => change(d => { d.outposts.find(x => x.id === g.id).name = e.target.value || 'Outpost'; }, 'name ' + g.id), onblur: () => seal() })),
    app.mode === 'sa' && field('Planet', select('Planet', g.planet || '', [['', `As outside, ${D().planets[placeAt(doc(), g.in).planet].n}`], ...Object.entries(D().planets).map(([id, p]) => [id, p.n])], v => setSection(g.id, v))),
    h('div', { class: 'acts' }, button('Open', () => enter(g.id)), button('Ungroup', ungroupPicked), !isPack(app.mode) && button('Start a build', () => { if (startBuild(g.id)) toggleSide(true); })), b.unsized > 0 && h('p', { class: 'warn' }, `${b.unsized} inside ${b.unsized > 1 ? 'have' : 'has'} no size yet.`), ...powers(t), ...items('Takes in ' + per(), cross(b.ins, 'missing', 'from', 'from')), ...items('Sends out ' + per(), cross(b.outs, 'spare', 'to', 'to')), ...toBuild(t), actions()];
}
function splitter(n) {
  const R = results.nodes.get(n.id), all = carried(n, doc().links), side = [['', 'None'], ['0', 'Top'], ['1', 'Bottom']], set = (k, f) => v => { change(d => f(d.nodes.find(x => x.id === n.id), v)); seal(); }, text = v => v === null ? '' : String(v), slot = v => v === '' ? null : +v;
  const known = [...new Set([...all, n.filter].filter(Boolean))];
  return [h('h2', {}, 'Splitter'), field('Input priority', select('Input priority', text(n.inFirst), side, set(0, (x, v) => { x.inFirst = slot(v); }))),
    field(n.filter ? 'Filter side' : 'Output priority', select('Output priority', text(n.filter ? n.outFirst || 0 : n.outFirst), n.filter ? side.slice(1) : side, set(0, (x, v) => { x.outFirst = slot(v); }))),
    field('Filter', select('Filter', n.filter, [['', 'None'], ...known.map(i => [i, itemName(i)])], set(0, (x, v) => { x.filter = v; if (v && x.outFirst === null) x.outFirst = 0; }))),
    h('p', { class: 'why' }, !all.length ? 'Link something in and it carries that.' : n.filter ? `Only ${itemName(n.filter).toLowerCase()} goes out at the ${n.outFirst ? 'bottom' : 'top'}. Everything else goes the other way.` : n.outFirst === null ? 'Shares equally between its outputs.' : `Fills the ${n.outFirst ? 'bottom' : 'top'} output first and passes on the rest.`),
    all.length > 1 && !n.filter && h('p', { class: 'warn' }, 'Two items on one splitter would mix in the game. Set a filter to sort them.'), R.problem === 'needs-limit' && h('p', { class: 'warn' }, 'Type a number under any machine linked to this, to set how many.'),
    ...items('Passes ' + per(), R.outs.map(p => [p.item, p.rate, p.spare > 0 && rate(p.spare) + ' spare'])), actions()];
}
function link(l) {
  const fluid = D().items[l.item] && D().items[l.item].f, far = farEnds(l), name = id => id ? nameOf(id) : l.dock ? far[0].name : 'Outside this outpost', bends = pathOf(l.key);
  return [h('h2', {}, itemName(l.item)), row('Rate', h('b', {}, rate(l.rate) + per())), cutOff(l) && h('p', { class: 'warn' }, whyGrounded(D(), l.item)), l.first && row('Priority', 'First'), row('From', name(l.from)), row('To', name(l.to)), far.length > 0 && h('div', { class: 'acts' }, far.map(e => button('Go to ' + e.name, () => follow(e.ids)))), ...(fluid ? [] : D().belts.map(([n, s]) => row(n, fmt(l.rate / s)))), h('h3', {}, 'Path'), field('Style', select('Link style', l.style, [['', 'As in Settings'], ...STYLES], setStyle)), h('p', { class: 'why' }, `${bends ? `${bends} waypoint${bends > 1 ? 's' : ''}. Drag a label to move it.` : 'Drag the label to bend this link.'} Double-click the line to add a waypoint there.`),
    h('div', { class: 'acts' }, button('Add waypoint', () => addBend()), bends > 0 && button('Reset path', resetPath)), picturedBend !== null && h('div', { class: 'acts' }, button('Remove this waypoint', () => dropBend())),
    l.from && l.to && h('div', { class: 'acts' }, button('Insert a splitter', () => splitHere())), h('div', { class: 'acts' }, button('Delete link', () => remove(true)))];
}
/* At the right of the canvas, or at its left when that would cover the machine, whose box this is. Never over the sidebar. On a phone it is a sheet at the bottom. */
function seat(b) {
  const s = stageBox(), left = !!b && innerWidth > 640 && b.right + 50 > s.right - 316 && b.left > s.left + 330, badge = $('#planet'), below = left || badge.hidden ? 0 : badge.offsetHeight + 8; panel.classList.toggle('left', left);
  panel.style.cssText = innerWidth > 640 ? `top:${s.top + 12 + below}px;max-height:${s.height - 24 - below}px;${left ? `left:${s.left + 12}px` : ''}` : '';
}
let held = '';
const aBuilding = v => { const c = controls([v]), [title, ...rest] = about(v, followed(), c.shows, fixButton); return [title, ...c.out, ...rest, ...busyRows(v), ...(ready() ? holds(v) : []), ...deeds()]; };
let seated = -1; export function showPanel() {
  if (building()) { held = ''; const v = chosenBuilding(), l = v ? [] : chosenAll(), on = panel.contains(document.activeElement) ? document.activeElement.getAttribute('aria-label') : null, top = panel.scrollTop, same = v && seated === v.i; seated = v ? v.i : -1; panel.hidden = !v && !l.length; panel.replaceChildren(...(v ? aBuilding(v) : l.length ? [...aboutMany(l), ...controls(l).out, ...deeds()] : [])); if (l.length) seat(null); if (v) seat(boxOf(v)); if (same) panel.scrollTop = top; if (on && !panel.hidden) [...panel.querySelectorAll('button, input, select')].find(e => e.getAttribute('aria-label')?.split(',')[0] === on.split(',')[0])?.focus({ preventScroll: true }); return; }
  const d = doc(), l = picturedLink && seen.wires.get(picturedLink), n = picked.size === 1 && [...d.nodes, ...d.outposts, ...d.notes].find(x => picked.has(x.id)), who = l ? l.key : n ? n.id : picked.size ? 'many' : '';
  /* Redrawing must not steal the caret from a field being typed in, or the place of a list just used. */
  const f = who === held && panel.contains(document.activeElement) ? document.activeElement : null, name = e => e.dataset.k || e.getAttribute('aria-label') || e.textContent, label = f && name(f), text = f && f.tagName === 'INPUT' && f.type !== 'checkbox' ? f.value : null; held = who;
  panel.hidden = !who; if (!who) return panel.replaceChildren(); panel.replaceChildren(...(l ? link(l) : !n ? many() : n.id[0] === 't' ? note(n) : n.id[0] === 'g' ? outpost(n) : isSplitter(n) ? splitter(n) : one(n)).filter(Boolean));
  seat(n && nodeBox(n.id));
  if (label) { const e = [...panel.querySelectorAll('button, input, select')].find(x => name(x) === label); if (e) { if (text !== null) e.value = text; e.focus({ preventScroll: true }); } }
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
    h('h3', {}, 'Links and belts'), field('Link style', select('Link style', app.lines, STYLES, v => setApp({ lines: v }))), h('p', { class: 'why' }, 'Changes how links are drawn, never a number.'), field('Belt tier', select('Belt tier', app.belt[app.mode], [['-1', 'Do not count'], ...d.belts.map(([n, v], k) => [String(k), `${n}, ${fmt(v)}/s`])], v => setApp({ belt: { ...app.belt, [app.mode]: +v } }))), h('p', { class: 'why' }, 'Changes how many belts each link says it needs.'),
    app.mode === 'sa' && [h('h3', {}, 'Planet'), field('Planet', select('Planet', s.planet, Object.keys(d.planets).map(i => [i, d.planets[i].n]), v => setPlanet(v, ''))), h('p', { class: 'why' }, doc().outposts.some(g => g.planet) ? 'Where the main factory is. The other planets keep their own, on the badge at the top right of the canvas.' : 'Also on the badge at the top right of the canvas.'), h('h3', {}, 'Quality of your gear'), q('Machines', 'machineQ'), q('Modules', 'moduleQ'), q('Beacons', 'beaconQ'), q('Beacon modules', 'beaconModQ')],
    ...counting(), h('h3', {}, 'Research and mining'), field('Mining productivity %', number('Mining productivity', s.mining, 1e5, set('mining', 'mining'))), d.recipes.some(r => r.c.includes('mine:basic-fluid')) && field('Fluid field yield %', number('Fluid field yield', s.yield, 1e6, v => { if (v >= 1) set('yield', 'yield')(v); })),
    Object.keys(d.research).map(t => field(pretty(t) + ' level', number(pretty(t) + ' level', s.research[t] || 0, 1000, v => change(x => { if (v) x.settings.research[t] = v; else delete x.settings.research[t]; }, 'research ' + t)))),
    isPack(app.mode) && packNote(d), h('p', { class: 'fine' }, isPack(app.mode) ? WUBE : `Recipe data: Factorio ${d.version}. ${WUBE}`), h('button', { class: 'main', value: 'ok' }, 'Done'))); dialog.showModal();
}
dialog.addEventListener('close', seal); dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
