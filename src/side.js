/* The stats sidebar: power, what comes out, what goes in, machines and what they cost, for everything, one outpost or the selection. */
import { D, app, doc, itemName, level, setApp } from './store.js';
import { deep } from './doc.js';
import { light, lit, picked, results, roundAll } from './canvas.js';
import { $, fmt, h, per, power, rate } from './format.js';
import { icon } from './icons.js';
import { stats } from './stats.js';

const side = $('#side'), opener = $('#stats'), narrow = matchMedia('(max-width:800px)'); let over = false, chosen = '';
export const nameFor = id => (D().machines[id] || { n: itemName(id) }).n;
/* On a narrow window it lies over the canvas, so there it starts closed and that is not remembered. */
export const sideOver = () => narrow.matches && over, sideOpen = () => narrow.matches ? over : app.side;
export function toggleSide(on = !sideOpen()) { if (narrow.matches) { over = on; setApp({}); } else setApp({ side: on }); if (on) side.querySelector('button').focus({ preventScroll: true }); else (opener.hidden ? $('#stage') : opener).focus({ preventScroll: true }); }
narrow.addEventListener('change', () => { over = false; setApp({}); }); opener.addEventListener('click', () => toggleSide(true));

/* The nodes a scope covers, or null for everything. */
const scoped = () => app.scope === 'picked' ? deep(doc(), picked) : app.scope === 'here' && level() ? deep(doc(), [level()]) : null;
const seg = (label, now, options, set) => h('div', { class: 'seg', role: 'group', 'aria-label': label }, options.map(([v, t, off]) => h('button', { type: 'button', 'aria-pressed': String(now === v), disabled: off, onclick: () => set(v) }, t)));
/* A row points out its nodes on the canvas. Clicking it again stops that. */
function line(part, e, nums, note) {
  const key = part + ' ' + e.id + (e.how || ''), name = nameFor(e.id), on = lit.size > 0 && chosen === key;
  return h('li', {}, h('button', { type: 'button', 'aria-pressed': String(on), 'aria-label': `${name}, ${[note, ...nums].filter(Boolean).join(', ')}, show`, onclick: () => { chosen = key; if (narrow.matches && !on) over = false; light(on ? [] : e.ids); } }, icon(e.id, name), h('span', {}, name, note && h('small', {}, note)), nums.map(n => h('b', {}, n))));
}
const heads = (...t) => h('div', { class: 'heads' }, h('span'), t.map(x => h('b', {}, x))), why = t => h('p', { class: 'why' }, t);
function section(key, title, sum, body) {
  const open = !app.shut[key]; return h('section', {}, h('h3', {}, h('button', { type: 'button', class: 'sum', 'aria-expanded': String(open), 'aria-label': title, onclick: () => setApp({ shut: { ...app.shut, [key]: open } }) }, h('span', {}, (open ? '▾ ' : '▸ ') + title), h('b', {}, sum))), open && body);
}
const HOW = { missing: 'Nothing supplies this', brought: 'Linked from outside', mined: 'Mined or pumped here' };

export function showSide() {
  const open = sideOpen(), d = doc(), R = results; side.hidden = !open; opener.hidden = open || !d.nodes.length; if (!opener.hidden) { const t = stats(D(), d, R); opener.replaceChildren(h('span', {}, '▸ Stats'), h('b', {}, `${fmt(t.count)} machine${t.count === 1 ? '' : 's'}, ${power(t.kw)}`)); } if (!open) return side.replaceChildren();
  const at = document.activeElement, label = at && side.contains(at) && at.getAttribute('aria-label') || (at && side.contains(at) && at.textContent), top = side.scrollTop, ids = scoped(), t = stats(D(), d, R, ids), scope = app.scope === 'here' && !level() ? 'all' : app.scope;
  const body = !t.nodes ? [why(scope === 'picked' ? 'Select some machines to see their numbers.' : 'Nothing here yet.')] : [
    t.unsized > 0 && h('p', { class: 'warn' }, `${t.unsized} here ${t.unsized > 1 ? 'have' : 'has'} no size yet and count${t.unsized > 1 ? '' : 's'} as nothing.`),
    section('power', 'Power', app.shut.power && power(t.kw), [t.use.length > 0 ? [heads('Average', 'Full steam'), h('div', { class: 'heads all' }, h('span', {}, 'Total'), h('b', {}, power(t.kw)), h('b', {}, power(t.fullKw))), h('ul', {}, t.use.map(e => line('power', e, [power(e.kw), power(e.fullKw)])))] : why('No electricity used.'),
      t.beacons > 0 && why('Each machine is counted with its own beacons. If machines share beacons in your factory, it needs fewer and less power.'),
      t.burn.length > 0 && [h('h4', {}, 'Burned as fuel, not electricity'), h('div', { class: 'heads all' }, h('span', {}, 'Total'), h('b', {}, power(t.mw * 1000)), h('b', {}, power(t.fullMw * 1000))), h('ul', {}, t.burn.map(e => line('burn', e, [power(e.mw * 1000), power(e.fullMw * 1000)])))], why('Full steam is every placed machine running flat out.')]),
    section('out', 'Output ' + per(), '', [seg('Output', app.out, [['all', 'All items'], ['net', 'Net']], v => setApp({ out: v })), app.out === 'all' ? t.made.length ? [heads('Made', 'Net'), h('ul', {}, t.made.map(e => line('made', e, [rate(e.made), rate(e.net)])))] : why('Nothing is made here.')
      : t.net.length ? h('ul', {}, t.net.map(e => line('net', e, [rate(e.net)], !e.sent ? 'Spare' : !e.spare ? 'Linked to outside' : `${rate(e.spare)} spare, ${rate(e.sent)} linked to outside`))) : why('Everything made here is used here.')]),
    section('in', 'Inputs ' + per(), '', t.inputs.length ? h('ul', {}, t.inputs.map(e => line('in', e, [rate(e.rate)], HOW[e.how]))) : why('Nothing comes in.')),
    section('build', 'Machines', fmt(t.count), [t.build.length ? h('ul', {}, t.build.map(e => line('build', e, [fmt(e.n)]))) : why('No machines yet.'), h('div', { class: 'acts' }, h('button', { type: 'button', onclick: () => roundAll(true, ids || new Set(d.nodes.map(n => n.id))) }, 'Round up'), d.nodes.some(n => n.up && (!ids || ids.has(n.id))) && h('button', { type: 'button', onclick: () => roundAll(false, ids || new Set(d.nodes.map(n => n.id))) }, 'Undo rounding'))]),
    section('cost', 'Cost to build', '', t.cost.length ? [h('ul', {}, t.cost.map(e => line('cost', e, [fmt(e.n)]))), why('To craft the machines, modules and beacons, one step deep.')] : why('Nothing to build.'))];
  side.replaceChildren(h('div', { class: 'top' }, h('h2', {}, 'Stats'), h('button', { type: 'button', 'aria-label': 'Close stats', title: 'Close (I)', onclick: () => toggleSide(false) }, '×')), seg('Count', scope, [['all', 'Everything'], ['here', 'This outpost', !level()], ['picked', 'Selection']], v => setApp({ scope: v })), ...body.filter(Boolean));
  side.scrollTop = top; if (label) { const e = [...side.querySelectorAll('button')].find(b => (b.getAttribute('aria-label') || b.textContent) === label); if (e) e.focus({ preventScroll: true }); }
}
