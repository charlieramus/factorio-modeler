/* The stats sidebar, for everything, one outpost or the selection. On a build it shows buildside.js instead. Its sections can be hidden and put in any order. */
import { D, SECTIONS, app, building, doc, itemName, level, setApp, current } from './store.js';
import { deep } from './doc.js';
import { light, lit, placeCalled, picked, results, roundAll, say, setInset } from './canvas.js';
import { $, fmt, h, per, power, rate } from './format.js';
import { gem, icon } from './icons.js';
import { openExport } from './export.js';
import { buildSections, summary, ready } from './buildside.js';
import { problemSection } from './problems.js';
import { outsideSection } from './carried.js';
import { costOf, flown, stats } from './stats.js';
import { addUp, perPlanet, workOut } from './raw.js';
import { onSite, placeAt } from './place.js';
import { planetName } from './planets.js';

const side = $('#side'), opener = $('#stats'), narrow = matchMedia('(max-width:800px)'), opened = new Set(); let over = false, chosen = '', arranging = false;
const quality = at => { const q = at > 0 && D().quality.find(v => v[1] === at); return q ? q[0] + ' ' : ''; };
export const nameFor = (id, at = 0) => { const n = (D().machines[id] || { n: itemName(id) }).n, q = quality(at); return q ? q + n.toLowerCase() : n; };
/* On a narrow window it lies over the canvas, so there it starts closed and that is not remembered. */
export const sideOver = () => narrow.matches && over, sideOpen = () => narrow.matches ? over : app.side;
export function toggleSide(on = !sideOpen()) { if (narrow.matches) { over = on; setApp({}); } else setApp({ side: on }); if (on) side.querySelector('button').focus({ preventScroll: true }); else (opener.hidden ? $('#stage') : opener).focus({ preventScroll: true }); }
narrow.addEventListener('change', () => { over = false; setApp({}); }); opener.addEventListener('click', () => toggleSide(true));

/* ---- slow sums ---- */
/* Working back to raw items takes the planner, so it is done only for what is showing, and only once the edits stop. */
const WAIT = 350, known = new Map(), waiting = new Map(); let timer = 0;
function later(key, work) { if (known.has(key)) return known.get(key); waiting.set(key, work); return null; }
function catchUp() { const [first] = waiting; if (!first) return; waiting.delete(first[0]); if (known.size > 400) known.clear(); known.set(first[0], first[1]()); if (waiting.size) timer = setTimeout(catchUp); else showSide(); }
const setup = s => [app.mode, JSON.stringify(s), JSON.stringify(app.last)].join('|');
const back = (need, s) => { const last = { ...app.last }, data = D(); return later(setup(s) + JSON.stringify(Object.entries(need).map(([i, v]) => [i, +v.toPrecision(9)])), () => workOut(data, s, need, last)); };
/* What each planet gives for one of something, all in one. */
const lump = w => { const out = {}; for (const r of [...Object.values(w.raw), ...w.stuck.map(e => ({ [e.id]: e.n }))]) for (const i in r) out[i] = (out[i] || 0) + r[i]; return out; };
const busyLine = () => h('p', { class: 'why', role: 'status' }, 'Working it out…');

/* ---- pieces ---- */
/* What is being counted: { kind, ids, several }. ids are its nodes, or null for everything. A factory on several planets can be counted by the planet that is open.
   A section is an outpost too, but there its whole planet is meant. */
function scoped() {
  const d = doc(), at = level(), { several, ids } = onSite(d, at), own = !!at && !(several && d.outposts.find(g => g.id === at).planet), kind = app.scope === 'picked' ? 'picked' : app.scope === 'here' && own ? 'here' : several && at && app.scope === 'here' || several && app.scope === 'planet' ? 'planet' : 'all';
  return { kind, several, own, ids: kind === 'picked' ? deep(d, picked) : kind === 'here' ? deep(d, [at]) : kind === 'planet' ? ids : null };
}
/* A place as places() gives it. Planets go by their own names, and platforms, of which there can be several, by their section's. */
export const called = p => p.planet === 'space-platform' ? placeCalled(p.id) : planetName(p.planet);
const seg = (label, now, options, set) => h('div', { class: 'seg', role: 'group', 'aria-label': label }, options.map(([v, t, off]) => h('button', { type: 'button', 'aria-pressed': String(now === v), disabled: off, onclick: () => set(v) }, t)));
/* A row points out its nodes on the canvas. Clicking it again stops that. A row with no nodes behind it is only text. */
function line(part, e, nums, note) {
  const key = part + ' ' + e.id + (e.how || '') + (e.at || ''), name = nameFor(e.id, e.at), on = lit.size > 0 && chosen === key, kids = [h('span', { class: 'pic' }, icon(e.id, name), gem(e.at)), h('span', {}, name, note && h('small', {}, note)), nums.map(n => h('b', {}, n))];
  return e.ids && e.ids.length ? h('button', { type: 'button', class: 'line', 'aria-pressed': String(on), 'aria-label': `${name}, ${[note, ...nums].filter(Boolean).join(', ')}, show`, onclick: () => { chosen = key; if (narrow.matches && !on) over = false; light(on ? [] : e.ids); } }, kids) : h('div', { class: 'line' }, kids);
}
const rows = (part, l, nums, note = () => '') => h('ul', {}, l.map(e => h('li', {}, line(part, e, nums(e), note(e)))));
const heads = (...t) => h('div', { class: 'heads' }, h('span'), t.map(x => h('b', {}, x))), total = (...t) => h('div', { class: 'heads all' }, h('span', {}, 'Total'), t.map(x => h('b', {}, x))), why = t => h('p', { class: 'why' }, t);
const ticks = l => h('div', { class: 'ticks' }, l.map(([k, t]) => h('label', {}, h('input', { type: 'checkbox', 'aria-label': t, ...(app.show[k] ? { checked: true } : {}), onchange: e => setApp({ show: { ...app.show, [k]: e.target.checked } }) }), t)));
const HOW = { missing: 'Nothing supplies this', brought: 'Linked from outside', mined: 'Mined or pumped here' };
const amounts = o => Object.entries(o).map(([id, n]) => ({ id, n })).sort((a, b) => b.n - a.n || (a.id < b.id ? -1 : 1));

/* ---- sections ---- */
/* Each gives { sum, body, text }: a number for its heading, what it shows, and the same as lines of plain text to copy. */
const PARTS = {
  power: ['Power', t => ({ sum: app.shut.power && power(t.kw), text: [['', 'Average', 'Full steam'], ['Total', power(t.kw), power(t.fullKw)], ...t.use.map(e => [nameFor(e.id), power(e.kw), power(e.fullKw)]), ...(t.burn.length ? [['Burned as fuel', power(t.mw * 1000), power(t.fullMw * 1000)], ...t.burn.map(e => [nameFor(e.id), power(e.mw * 1000), power(e.fullMw * 1000)])] : [])],
    body: !t.use.length && !t.burn.length ? why('No power used.') : [t.use.length > 0 ? [heads('Average', 'Full steam'), total(power(t.kw), power(t.fullKw)), rows('power', t.use, e => [power(e.kw), power(e.fullKw)])] : why('No electricity used.'),
      t.beacons > 0 && why('Beacons are always on, so they use the same either way.'), t.burn.length > 0 && [h('h4', {}, 'Burned as fuel, not electricity'), total(power(t.mw * 1000), power(t.fullMw * 1000)), rows('burn', t.burn, e => [power(e.mw * 1000), power(e.fullMw * 1000)])], why('Full steam is every placed machine running flat out.')] })],
  out: ['Output', t => { const net = e => (app.show.spare ? e.spare : 0) + (app.show.sent ? e.sent : 0), by = new Map(t.net.map(e => [e.id, net(e)])), all = app.out === 'all', l = all ? t.made : t.net.filter(e => net(e) > 0).sort((a, b) => net(b) - net(a)), note = e => all ? '' : !app.show.sent || !e.sent ? 'Spare' : !app.show.spare || !e.spare ? 'Used elsewhere' : `${rate(e.spare)} spare, ${rate(e.sent)} used elsewhere`, nums = e => all ? [rate(e.made), rate(by.get(e.id) || 0)] : [rate(net(e))];
    return { unit: per(), text: [all ? ['', 'Made', 'Net'] : ['', 'Net'], ...l.map(e => [nameFor(e.id), ...nums(e), note(e)])], body: !t.made.length && !t.net.length ? why('Nothing is made here.') : [seg('Output', app.out, [['all', 'All items'], ['net', 'Net']], v => setApp({ out: v })), h('div', { class: 'also' }, 'Net counts', ticks([['spare', 'Spare'], ['sent', 'Used elsewhere']])),
      l.length ? [all && heads('Made', 'Net'), rows(all ? 'made' : 'net', l, nums, note)] : why(app.show.spare && app.show.sent ? 'Everything made here is used here.' : 'Nothing of what is ticked.')] }; }],
  in: ['Inputs', t => { const l = t.inputs.filter(e => app.show[e.how]); return { unit: per(), text: l.map(e => [nameFor(e.id), rate(e.rate), HOW[e.how]]), body: !t.inputs.length ? why('Nothing comes in.') : [ticks([['missing', 'Missing'], ['brought', 'From outside'], ['mined', 'Mined']]), l.length ? rows('in', l, e => [rate(e.rate)], e => HOW[e.how]) : why('Nothing of what is ticked.')] }; }],
  ship: ['Between planets', (t, now) => { const l = flown(doc(), results, now.ids), here = placeAt(doc(), level()).site, one = now.kind === 'planet', out = one ? l.filter(e => e.from.site === here) : [], come = one ? l.filter(e => e.to.site === here) : [], way = e => `${called(e.from)} to ${called(e.to)}`, sum = v => v.map(e => [nameFor(e.id), rate(e.rate), way(e)]), key = e => ({ ...e, how: e.from.site + e.to.site });
    return { unit: per(), text: sum(l), body: !l.length ? why(one ? 'Nothing is sent or received.' : 'Nothing flies between planets here.') : one ? [out.length > 0 && [h('h4', {}, 'Sends'), rows('ship', out.map(key), e => [rate(e.rate)], e => 'to ' + called(e.to))], come.length > 0 && [h('h4', {}, 'Receives'), rows('ship', come.map(key), e => [rate(e.rate)], e => 'from ' + called(e.from))]] : rows('ship', l.map(key), e => [rate(e.rate)], way) }; }],
  /* What is raw, and how to work back to it, depends on the planet, so each thing is worked back on the planet where it is made. */
  raw: ['Raw inputs', (t, now) => { const each = [...perPlanet(D(), doc(), results, now.ids, now.kind === 'planet')].map(([planet, e]) => ({ planet, ...e, w: app.raw === 'deep' && Object.keys(e.need).length > 0 ? back(e.need, e.s) : { raw: {}, stuck: [] } })), many = new Set(each.flatMap(e => Object.keys(e.need))).size, w = each.every(e => e.w), sum = new Map();
    const plus = (planet, id, n, ids = []) => { if (!sum.has(id)) sum.set(id, { id, n: 0, ids: new Set(), at: new Map() }); const e = sum.get(id); e.n += n; ids.forEach(i => e.ids.add(i)); e.at.set(planet, (e.at.get(planet) || 0) + n); }; for (const e of each) { for (const v of e.drawn) plus(e.planet, v.id, v.rate, v.ids); if (w) for (const p in e.w.raw) for (const i in e.w.raw[p]) plus(p, i, e.w.raw[p][i]); }
    const l = w ? [...sum.values()].map(({ at, ...e }) => ({ ...e, ids: [...e.ids], from: [...at].sort((a, b) => b[1] - a[1]) })).sort((a, b) => b.n - a.n || (a.id < b.id ? -1 : 1)) : [], stuck = w ? each.flatMap(e => e.w.stuck) : [], own = now.kind === 'planet' ? placeAt(doc(), level()).planet : now.several ? '' : doc().settings.planet, abroad = l.some(e => e.from.some(([p]) => p !== own)), from = e => !abroad ? '' : e.from.length === 1 ? planetName(e.from[0][0]) : e.from.map(([p, n]) => `${planetName(p)} ${rate(n)}`).join(', ');
    return { unit: per(), waits: !w, text: w && [...l.map(e => [nameFor(e.id), rate(e.n), from(e)]), ...stuck.map(e => [nameFor(e.id), rate(e.n), e.why])], body: [seg('Raw inputs', app.raw, [['drawn', 'As drawn'], ['deep', 'Down to raw']], v => setApp({ raw: v })), !w ? busyLine() : [l.length > 0 && rows('raw', l, e => [rate(e.n)], from), stuck.length > 0 && rows('stuck', stuck, e => [rate(e.n)], e => e.why), !l.length && !stuck.length && why('No raw items needed.')],
      now.kind === 'planet' && t.items.some(e => e.brought > 0) && why('What is flown in counts on the planet that sends it.'), app.raw === 'drawn' && many > 0 && why(`${many === 1 ? 'One input is' : many + ' inputs are'} not raw. Down to raw works ${many === 1 ? 'it' : 'them'} back too.`)] }; }],
  build: ['Machines and cost', (t, { ids }) => { const deepCost = app.cost === 'raw', s = doc().settings, place = D().planets[s.planet].n, extra = { id: 'fit', n: 1 }, lone = new Map([...new Set([...t.build, ...t.fit].map(e => e.id))].map(id => { const w = deepCost ? back({ [id]: 1 }, s) : null; return [id, deepCost ? w && lump(w) : costOf(D(), id)]; })), waits = [...lone.values()].includes(null), parts = id => lone.get(id);
    const stuck = deepCost && !waits ? [...new Set([...lone.keys()].flatMap(id => back({ [id]: 1 }, s).stuck.map(e => e.id)))] : [], all = waits ? [] : amounts(addUp([...t.build, ...t.fit], parts)), scope = ids || new Set(doc().nodes.map(n => n.id)), key = e => e.id + '@' + (e.at ?? ''), abroad = deepCost && !waits && [...lone.keys()].some(id => Object.keys(back({ [id]: 1 }, s).raw).some(p => p !== s.planet)), inside = e => e === extra ? addUp(t.fit, parts) : addUp([e], parts);
    const row = e => { const on = opened.has(key(e)), name = e === extra ? 'Modules and beacons' : nameFor(e.id, e.at); return h('li', {}, h('div', { class: 'pair' }, h('button', { type: 'button', class: 'open', 'aria-expanded': String(on), 'aria-label': 'What it takes to make: ' + name, onclick: () => { on ? opened.delete(key(e)) : opened.add(key(e)); showSide(); } }, on ? '▾' : '▸'), e === extra ? h('div', { class: 'line' }, h('span', {}, name), h('b', {}, fmt(t.fit.reduce((s, v) => s + v.n, 0)))) : line('build', e, [fmt(e.n)])),
      on && (waits ? busyLine() : h('ul', { class: 'inside' }, amounts(inside(e)).map(p => h('li', {}, line('part', p, [fmt(p.n)])))))); };
    const list = [...t.build, ...(t.fit.length ? [extra] : [])]; return { sum: fmt(t.count), waits, text: [...[...t.build, ...t.fit].map(e => [nameFor(e.id, e.at), fmt(e.n)]), [], [deepCost ? 'To build it all, in raw items' : 'To build it all, in parts'], ...all.map(e => [nameFor(e.id), fmt(e.n)])],
      body: !t.build.length ? why('No machines yet.') : [h('ul', {}, list.map(row)), h('div', { class: 'acts' }, h('button', { type: 'button', onclick: () => roundAll(true, scope) }, 'Round up'), doc().nodes.some(n => n.up && scope.has(n.id)) && h('button', { type: 'button', onclick: () => roundAll(false, scope) }, 'Undo rounding')),
        h('h4', {}, 'To build it all'), seg('Cost', app.cost, [['direct', 'Parts'], ['raw', 'Raw items']], v => setApp({ cost: v })), waits ? busyLine() : h('ul', {}, all.map(e => h('li', {}, line('cost', e, [fmt(e.n)])))),
        abroad && why(`Worked back on ${place}, and on other planets for what ${place} cannot make.`), stuck.length > 0 && why(`${stuck.map(i => itemName(i)).join(', ')}: cannot be worked back, so counted as ${stuck.length > 1 ? 'themselves' : 'itself'}.`), [...t.build, ...t.fit].some(e => e.at > 0) && why('Better quality needs parts of that quality. These amounts do not count the tries it takes to get them.')] }; }],
  fit: ['Modules and beacons', t => ({ sum: t.fit.length > 0 && fmt(t.fit.reduce((s, e) => s + e.n, 0)), text: t.fit.map(e => [nameFor(e.id, e.at), fmt(e.n)]), body: t.fit.length ? [rows('fit', t.fit, e => [fmt(e.n)]), t.beacons > 0 && why('Each machine is counted with its own beacons. If machines share beacons in your factory, it needs fewer, and less power and parts.')] : why('No modules or beacons fitted.') })],
};
const titleOf = k => PARTS[k][0];
async function copyPart(key, lines, scope) { const t = [`${titleOf(key)}${['out', 'in', 'raw'].includes(key) ? ' ' + per() : ''}${scope}`, ...lines.map(l => l.filter(v => v !== '' || l.length > 1).join('\t').trimEnd())].join('\n'); try { await navigator.clipboard.writeText(t); say(`Copied ${titleOf(key).toLowerCase()}.`); } catch (e) { say('This browser did not allow copying.'); } }
function section(key, t, now, scope) {
  const [title, make] = PARTS[key], open = !app.shut[key], p = open ? make(t, now) : null, sum = p ? p.sum : key === 'power' ? power(t.kw) : key === 'build' ? fmt(t.count) : '';
  return h('section', { 'data-part': key }, h('h3', {}, h('button', { type: 'button', class: 'sum', 'aria-expanded': String(open), 'aria-label': title, onclick: () => setApp({ shut: { ...app.shut, [key]: open } }) }, h('span', {}, `${open ? '▾' : '▸'} ${title}${p && p.unit ? ' ' + p.unit : ''}`), h('b', {}, sum)), open && h('button', { type: 'button', class: 'copy', 'aria-label': 'Copy ' + title.toLowerCase(), title: 'Copy as text', disabled: !p.text || !p.text.length || p.waits, onclick: () => copyPart(key, p.text, scope) }, 'Copy')), open && p.body);
}

/* ---- customizing ---- */
const move = (k, to) => { const l = app.parts.filter(v => v !== k); l.splice(Math.max(0, Math.min(l.length, to)), 0, k); setApp({ parts: l }); };
/* Drag a row by its handle, or use the arrow keys on it. The new order is kept when the row is let go. */
function handle(k) {
  const b = h('button', { type: 'button', class: 'grab-it', 'aria-label': `Move ${titleOf(k)}, use the up and down arrows`, title: 'Drag to move', onkeydown: e => { const by = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (!by) return; e.preventDefault(); e.stopPropagation(); move(k, app.parts.indexOf(k) + by); } }, '⠿');
  b.addEventListener('pointerdown', e => { if (e.button) return; const li = b.closest('li'), list = li.parentElement; b.setPointerCapture(e.pointerId); li.classList.add('held');
    const go = v => { const next = [...list.children].find(c => c !== li && v.clientY < c.getBoundingClientRect().top + c.offsetHeight / 2); if (next !== li.nextElementSibling) list.insertBefore(li, next || null); };
    const end = v => { b.removeEventListener('pointermove', go); b.removeEventListener('pointerup', end); b.removeEventListener('pointercancel', end); if (v.type === 'pointerup') move(k, [...list.children].indexOf(li)); else showSide(); }; b.addEventListener('pointermove', go); b.addEventListener('pointerup', end); b.addEventListener('pointercancel', end); });
  return b;
}
const usual = () => app.parts.join() === SECTIONS.join() && !SECTIONS.some(k => app.hide[k]);
const arrange = () => h('div', { class: 'arrange' }, h('ul', {}, app.parts.map(k => h('li', {}, h('label', {}, h('input', { type: 'checkbox', 'aria-label': 'Show ' + titleOf(k), ...(app.hide[k] ? {} : { checked: true }), onchange: e => setApp({ hide: { ...app.hide, [k]: !e.target.checked } }) }), titleOf(k)), handle(k)))), h('div', { class: 'acts' }, h('button', { type: 'button', disabled: usual(), onclick: () => setApp({ parts: [...SECTIONS], hide: {} }) }, 'Reset'), h('button', { type: 'button', onclick: () => { arranging = false; showSide(); } }, 'Done')));

/* Redraw without losing the place in the list or the focus. */
function put(...kids) {
  const name = e => e.getAttribute('aria-label') || e.textContent, at = document.activeElement, label = at && side.contains(at) && at !== side && name(at), top = side.firstChild ? side.firstChild.scrollTop : 0;
  side.replaceChildren(h('div', { class: 'roll' }, kids)); side.firstChild.scrollTop = top; if (label) { const e = [...side.querySelectorAll('button, input')].find(b => name(b) === label); if (e) e.focus({ preventScroll: true }); }
}
const aside = () => { if (narrow.matches) { over = false; setApp({}); } };
const closer = what => h('button', { type: 'button', 'aria-label': 'Close ' + what, title: 'Close (I)', onclick: () => toggleSide(false) }, '×');
/* The parts that come from checking. While that goes on, the ones from before stay in sight, dimmed and out of use, and say so. */
let found = null; function checked(before) {
  if (ready()) return (found = { tab: current(), l: [problemSection(showSide, before), outsideSection(before)] }).l; if (found?.tab !== current()) return [h('section', {}, h('h3', {}, h('div', { class: 'sum' }, h('span', {}, 'Problems'), h('b', {}, 'Checking…')))), null];
  for (const e of found.l) if (e && !e.inert) { e.inert = true; e.classList.add('stale'); e.querySelector('.sum b').textContent = 'Checking…'; } return found.l;
}
export function showSide() {
  clearTimeout(timer); waiting.clear();
  const open = sideOpen(), build = building(), d = doc(), R = results; side.hidden = !open; side.setAttribute('aria-label', build ? 'Build' : 'Stats'); setInset(open && !narrow.matches ? side.offsetLeft + side.offsetWidth : 0); opener.hidden = open || (!build && !d.nodes.length); opener.title = `Open the ${build ? 'build' : 'stats'} (I)`;
  if (!opener.hidden) { let l; if (build) l = summary(); else { const t = stats(D(), d, R); l = ['▸ Stats', `${fmt(t.count)} machine${t.count === 1 ? '' : 's'}, ${power(t.kw)}`]; } opener.replaceChildren(h('span', {}, l[0]), h('b', {}, l[1])); } if (!open) return side.replaceChildren();
  if (build) return put(h('div', { class: 'top' }, h('h2', {}, 'Build'), closer('the build')), h('div', { class: 'acts' }, h('button', { type: 'button', onclick: openExport }, 'Copy blueprint')), buildSections(...checked(aside)));
  const now = scoped(), scope = now.kind, t = stats(D(), d, R, now.ids), shown = app.parts.filter(k => !app.hide[k] && (k !== 'ship' || now.several)), here = scope === 'planet' || now.several ? called(placeAt(d, level())) : '';
  const body = !t.nodes ? [why(scope === 'picked' ? 'Select some machines to see their numbers.' : scope === 'planet' ? `Nothing on ${here} yet.` : 'Nothing here yet.')] : [t.unsized > 0 && h('p', { class: 'warn' }, `${t.unsized} here ${t.unsized > 1 ? 'have' : 'has'} no size yet and count${t.unsized > 1 ? '' : 's'} as nothing. Type a number under a machine to set how many.`),
    ...shown.map(k => section(k, t, now, { all: '', planet: ', ' + here, here: ', this outpost', picked: ', selection' }[scope])), !shown.length && why('Every section is hidden. Customize brings them back.')];
  put(h('div', { class: 'top' }, h('h2', {}, 'Stats'), h('button', { type: 'button', class: 'plain', 'aria-expanded': String(arranging), onclick: () => { arranging = !arranging; showSide(); } }, 'Customize'), closer('stats')), ...(arranging ? [arrange()] : []), seg('Count', scope, [['all', 'Everything'], now.several && ['planet', here], (!now.several || now.own) && ['here', 'This outpost', !now.own], ['picked', 'Selection']].filter(Boolean), v => setApp({ scope: v })), body);
  if (waiting.size) timer = setTimeout(catchUp, WAIT);
}
