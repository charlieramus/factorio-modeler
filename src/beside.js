/* The plan beside a build: the part of the sidebar that says what is still to place and what differs, and making one of them from the other. */
import L from './data/layout-sa.json';
import { DATA, app, current, doc, level, newTab, openTab, setApp, setLink } from './store.js';
import { NAME } from './doc.js';
import { isPack } from './games.js';
import { beaconFor, beaconsLeft, brushFor, compare, counts, differs, partAt, partOf, partsOf } from './compare.js';
import { planFrom } from './planfrom.js';
import { buildsOf, linked, plansFor, setOf } from './link.js';
import { rates } from './rates.js';
import { enter, fit, say as announce } from './canvas.js';
import { choose, fitBuild } from './buildview.js';
import { faceOf, nameOf, problems, ready, recipeOf, seen } from './buildside.js';
import { hold } from './hand.js';
import { fold } from './making.js';
import { icon } from './icons.js';
import { $, field, h, per, rate, select } from './format.js';

const n = v => v.toLocaleString('en-US'), why = t => h('p', { class: 'why' }, t), low = s => s.toLowerCase(), D = () => DATA[app.mode], item = i => (D().items[i] || { n: i }).n, pic = (i, name) => h('span', { class: 'pic' }, icon(i, name));
const say = { building: k => low(nameOf(k)), module: k => low((D().modules[k] || DATA.sa.modules[k] || { n: k }).n), level: at => at ? low(D().quality.find(q => q[1] === at)?.[0] || '') : '' };
const calls = (t, at) => { const p = partsOf(DATA[t.mode], t.doc).find(p => p.at === at) || partOf(DATA[t.mode], t.doc, at); return p?.name ? `${t.name}, ${p.name}` : t.name; };

/* ---- making one from the other ---- */
const named = (name, more) => name.slice(0, NAME - more.length) + more;
/* An empty build for the part of the plan that is open, or for the outpost that is asked for. */
export function startBuild(at = level()) {
  const t = current(), d = DATA[t.mode], to = partAt(d, t.doc, at), part = partOf(d, t.doc, to), name = calls(t, to); if (!part.ids.size) return announce(part.name ? `There is nothing on ${part.name} to build yet.` : 'There is nothing here to build yet.');
  setApp({ shut: { ...app.shut, 'b-plan': false } }); newTab({ kind: 'build', mode: t.mode, name: named(name, ' build'), link: { to: t.id, at: to } }); fitBuild(); announce(part.several ? `This build is for ${part.name} only. The other planets need their own.` : `Linked to “${name}”. Press Place to take up a machine.`); return true;
}
/* The reverse. What is made here does not change the build; it is only linked, unless it already has a plan. */
export function startPlan() {
  const t = current(); if (!seen().list.length) return announce('There is nothing here yet.'); const p = planFrom(D(), L, DATA, seen(), doc(), t.mode, setOf(), say); if (!p.machines) return announce('No machine here has a recipe yet, so there is nothing to plan with.');
  const had = !!linked(t), made = newTab({ kind: 'plan', mode: t.mode, name: named(t.name, ' plan'), doc: p.doc }); if (!had) setLink(t.id, { to: made.id, at: '' }); fit(); announce(''); const box = $('#made');
  box.replaceChildren(h('form', { method: 'dialog' }, h('h2', {}, 'A plan from your build'), h('p', {}, `It has ${n(p.machines)} machine${p.machines === 1 ? '' : 's'} in ${n(p.doc.nodes.length)} node${p.doc.nodes.length === 1 ? '' : 's'}.${had ? '' : ' The build is linked to it.'}`), h('p', { class: 'why' }, 'A plan knows nothing of belts and inserters, so it can show more than the build really makes.'),
    p.lost.length > 0 && [h('h3', {}, 'Not carried over'), h('ul', { class: 'notyet' }, p.lost.map(l => h('li', {}, l + '.')))], h('button', { class: 'main' }, 'Done'))); box.showModal(); return true;
}

/* ---- the section ---- */
/* The recipes whose machines were taken up with Place, by tab. */
const asked = new Map(), asks = id => { const k = current().id, l = asked.get(k) || []; if (id && !l.includes(id)) asked.set(k, [...l, id]); return asked.get(k) || l; };
let kept = null; function side(l) {
  const { r, list } = rates(), s = seen(), had = kept, first = asks().join(); if (had && had.d === l.t.doc && had.at === l.at && had.s === s && had.r === r && had.first === first) return had.c;
  const told = new Map((r?.machines || []).map(m => [list[m.k]?.e, m])); kept = { d: l.t.doc, at: l.at, s, r, first, c: compare(l.D, l.t.doc, l.at, s, told, r?.makes || null, asks()) }; return kept.c;
}
const link = l => { const v = current().link, now = l ? `${l.t.id}|${partAt(l.D, l.t.doc, l.at)}` : ''; return field('Plan', select('Linked plan', now, [['', v && !l ? 'Gone' : 'None'], ...plansFor().flatMap(t => partsOf(DATA[t.mode], t.doc).map(p => [`${t.id}|${p.at}`, p.name ? `${t.name}, ${p.name}` : t.name]))], x => { const [to, at] = x.split('|'); setLink(current().id, to ? { to, at } : null); })); };
const take = (k, id, before) => { const b = brushFor(D(), L, k, id, seen().updated); if (id) asks(id); before(); hold(b.name, { more: b.more }); $('#site').focus({ preventScroll: true }); };
const button = (label, name, go) => h('button', { type: 'button', class: 'fix', 'aria-label': label, onclick: go }, name), done = r => r.placed >= r.need && !r.odd.length;
/* One recipe: what the plan needs and what is there, what differs, and the next one to place. */
function machine(r, before) {
  const R = recipeOf(r.recipe), next = r.left[0], beacon = beaconsLeft(r), ok = done(r), lines = [!(ok && r.placed === r.need) && counts(r, say), r.placed > r.need && `That is ${n(r.placed - r.need)} more than it needs`, ...r.odd.map(o => differs(o, say)), r.guess > 0 && `${r.guess === 1 ? 'One of them has' : `${n(r.guess)} of them have`} nothing to work on yet, so this is a guess`, r.got !== null && r.placed > 0 && `Makes ${rate(r.got)} of ${rate(r.want)}${per()}`].filter(Boolean);
  const kids = [pic(R.icon, R.made), h('span', {}, R.name, lines.map(t => h('small', {}, t + '.'))), h('b', { class: ok ? 'met' : '' }, `${ok && r.placed === r.need ? '✓ ' : ''}${n(r.placed)} / ${n(r.need)}`)];
  return h('li', {}, r.of.length ? h('button', { type: 'button', class: 'line', 'aria-label': `${R.name}, ${n(r.placed)} of ${n(r.need)} placed, show`, onclick: () => { before(); choose(r.of[0], r.of); fitBuild(r.of, 6); } }, kids) : h('div', { class: 'line' }, kids),
    (next || beacon) && h('div', { class: 'takes' }, next && button(`Place ${say.building(next.name)} for ${low(R.name)}`, `Place ${say.building(next.name)}`, () => take(next, r.recipe, before)), beacon && button(`Place beacon for ${low(R.name)}`, 'Place beacon', () => take(beaconFor(beacon), '', before))));
}
const row = (i, name, note, ...v) => h('li', {}, h('div', { class: 'line' }, pic(i, name), h('span', {}, name, note && h('small', {}, note)), v.map(x => h('b', {}, x))));
const planetOf = p => D().planets[p.planet].n;
const SLOW = new Set(['hungry', 'jammed', 'crowded']);
/* Whether the build makes what was planned: null while that is not known. */
function verdict(c) {
  if (c.goods.some(g => g.got === null)) return ''; const bad = c.goods.filter(g => !g.unsure && g.got < g.want * 0.995); if (c.goods.some(g => g.unsure)) return 'A part of this build does not settle, so it cannot be told whether it makes enough.';
  if (!c.goods.length) return ''; if (!bad.length) return 'This build makes what the plan asks for.' + (ready() && problems().some(p => SLOW.has(p.rule)) ? ' What comes in or goes out too slowly, under Problems, only matters if you want more.' : ''); if (c.placed < c.need) return ''; const wrong = ready() ? problems().filter(p => p.level === 'error').length : 0;
  return wrong ? `Every machine is there. Settle the ${wrong === 1 ? 'error' : `${n(wrong)} errors`} under Problems next.` : c.goods.every(g => !g.got) ? 'Every machine is there, but nothing comes out yet. Look under Problems and Needs from outside.' : 'Every machine is there, but it makes less than planned. What holds it back is below.';
}
/* `before` runs before the view moves or a machine goes in the hand. Gives { top: whether it goes first, e }. */
export function planSection(before) {
  const l = linked(), v = current().link, make = seen().list.length > 0 && h('div', { class: 'acts' }, h('button', { type: 'button', onclick: startPlan }, 'Make a plan from this'));
  if (!l) return { top: !!v, e: fold('b-plan', 'Plan', { body: [why(v ? 'The plan this build was linked to is gone. The build is as it was.' : 'Link a plan to see what is still to place, and whether this makes what you planned.'), link(l), make] }) };
  const c = side(l), order = [...c.rows].sort((a, b) => done(a) - done(b)), unit = per(), text = [['', 'Placed', 'Needed'], ...c.rows.map(r => [recipeOf(r.recipe).name, n(r.placed), n(r.need)]), ...c.goods.map(g => [`${item(g.id)}${unit}`, g.got === null ? '' : rate(g.got), rate(g.want)])];
  return { top: true, e: fold('b-plan', 'Plan', { sum: c.need ? `${n(c.placed)} of ${n(c.need)} placed` : '', text, body: [link(l), h('div', { class: 'acts' }, h('button', { type: 'button', onclick: () => { announce(''); openTab(l.t.id); enter(l.at); } }, 'Open the plan')), c.several && why(`Only what the plan has on ${c.name} counts here.`),
    c.goods.length > 0 && [h('div', { class: 'heads' }, h('span', {}, 'Makes ' + unit), h('b', {}, 'Build'), h('b', {}, 'Plan')), h('ul', {}, c.goods.map(g => row(g.id, item(g.id), '', g.got === null ? '…' : g.unsure ? '?' : rate(g.got), rate(g.want))))], verdict(c) && why(verdict(c)),
    c.unsized > 0 && why(`${c.unsized === 1 ? 'One node' : `${n(c.unsized)} nodes`} in this plan ${c.unsized === 1 ? 'has' : 'have'} no size, so ${c.unsized === 1 ? 'it is' : 'they are'} not counted.`), c.rows.length > 0 ? [h('h4', {}, 'Machines'), h('ul', {}, order.map(r => machine(r, before)))] : why('This part of the plan needs no machines yet.'),
    c.extra.length + c.loose.length > 0 && [h('h4', {}, 'Not in the plan'), h('ul', {}, c.extra.map(e => { const R = recipeOf(e.recipe); return row(R.icon, R.name, '', n(e.n)); }), c.loose.map(e => row(faceOf(e.name), nameOf(e.name), 'Does nothing yet', n(e.n))))],
    c.receives.length > 0 && [h('h4', {}, `${c.name} receives ${unit}`), h('ul', {}, c.receives.map(e => row(e.id, item(e.id), `From ${planetOf(e.from)}`, rate(e.rate))))], c.sends.length > 0 && [h('h4', {}, `${c.name} sends ${unit}`), h('ul', {}, c.sends.map(e => row(e.id, item(e.id), `To ${planetOf(e.to)}`, rate(e.rate))))]] }) };
}
/* On a plan: the button that starts a build, and the builds there are. */
export function buildsSection() {
  const t = current(), d = doc(); if (!d.nodes.length || isPack(t.mode)) return null; const part = partOf(D(), d, partAt(D(), d, level())), l = buildsOf(t);
  return h('section', { class: 'builds' }, h('div', { class: 'acts' }, h('button', { type: 'button', onclick: () => startBuild() }, part.name ? `Start a build for ${part.name}` : 'Start a build from this')), l.length > 0 && h('ul', {}, l.map(b => h('li', {}, h('button', { type: 'button', class: 'line', 'aria-label': `Open build ${b.name}`, onclick: () => { announce(''); openTab(b.id); } }, h('span', { class: 'pic', 'aria-hidden': 'true' }, '▦'), h('span', {}, b.name, partOf(D(), d, b.link.at).name && h('small', {}, partOf(D(), d, b.link.at).name)))))));
}
export const planNameOf = () => { const l = linked(); return l && calls(l.t, l.at); };
