/* The first parts of the sidebar on a build: what it makes, what holds that back, what comes in and what power it uses. Also the view of how busy everything is. */
import { app, setApp } from './store.js';
import { cure, tell } from './results.js';
import { busyOf, itemSays, rates, say, want } from './rates.js';
import { choose, fitBuild, onPaint } from './buildview.js';
import { faceOf, nameOf, seen } from './buildside.js';
import { say as announce } from './canvas.js';
import { gem, icon } from './icons.js';
import { setOf } from './link.js';
import { SET } from './builddoc.js';
import { handOf } from './throughput.js';
import L from './data/layout-sa.json';
import { $, h, per, power, rate } from './format.js';

/* A part of the sidebar that folds, with its number in the heading and a button that copies it as text. Used for plans too. */
export function fold(key, title, { sum = '', unit = '', body, text, waits }, scope = '') {
  const open = !app.shut[key], name = title.toLowerCase();
  return h('section', { 'data-part': key }, h('h3', {}, h('button', { type: 'button', class: 'sum', 'aria-expanded': String(open), 'aria-label': title, onclick: () => setApp({ shut: { ...app.shut, [key]: open } }) }, h('span', {}, `${open ? '▾' : '▸'} ${title}${open && unit ? ' ' + unit : ''}`), h('b', {}, sum)), open && text && h('button', { type: 'button', class: 'copy', 'aria-label': 'Copy ' + name, title: 'Copy as text', disabled: !text.length || waits, onclick: () => copyLines(`${title}${unit ? ' ' + unit : ''}${scope}`, name, text) }, 'Copy')), open && body);
}
async function copyLines(top, name, lines) { try { await navigator.clipboard.writeText([top, ...lines.map(l => l.filter(v => v !== '' || l.length > 1).join('\t').trimEnd())].join('\n')); announce(`Copied ${name}.`); } catch (e) { announce('This browser did not allow copying.'); } }

const why = t => h('p', { class: 'why' }, t), n = v => v.toLocaleString('en-US'), picture = i => h('span', { class: 'pic' }, i === 'research' ? icon('lab', 'Lab') : icon(i, itemSays(i))), much = e => e.unsure ? '?' : rate(e.rate);
const row = (i, note, value, on, go) => { const name = itemSays(i), kids = [picture(i), h('span', {}, name, note && h('small', {}, note)), h('b', {}, value)]; return h('li', {}, go ? h('button', { type: 'button', class: 'line', 'aria-pressed': String(on), 'aria-label': `${name}, ${[note, value].filter(Boolean).join(', ')}, look into it`, onclick: go }, kids) : h('div', { class: 'line' }, kids)); };
/* What to say of a limit: which it is, going there, and how far fixing it would get. */
/* Whether an inserter would carry more with research that this build is not set to have. */
const learns = g => { const b = L.buildings[g.name], set = { ...SET, ...setOf() }; return g.kind === 'arm' && !!b && handOf(b, { ...set, hand: 7 }) > handOf(b, set); };
function limit(s, list, before, lead, extra) {
  const go = g => () => { before(); const l = g.of.map(k => list[k]).filter(Boolean); choose(l[0], l, g.trail.map(k => list[k]).filter(Boolean)); fitBuild(l.length ? l : undefined, 6); }, top = s.to === null ? '' : s.to === Infinity ? 'After that nothing else here limits it.' : `That allows up to ${rate(s.to)}${per()}${s.groups.length > 1 ? ', but only when all of these change' : ''}.`;
  return [h('h4', {}, lead), h('ul', {}, s.groups.map(g => h('li', {}, h('button', { type: 'button', class: 'line', 'aria-label': `${tell(g, say)}, show`, onclick: go(g) }, h('span', { class: 'pic' }, icon(faceOf(g.name), nameOf(g.name))), h('span', {}, tell(g, say) + '.', extra && h('small', {}, cure(g) + ' would help.')))))), extra && s.groups.some(learns) && [why(`So would inserter capacity research. This build is worked out with ${setOf()?.hand ? `level ${setOf().hand}` : 'none'}.`), h('button', { type: 'button', class: 'fix', onclick: () => $('#options').click() }, 'Set the research')], top && why(top)];
}
/* `before` runs before the view moves. */
export function makingSections(before) {
  if (!seen().list.length) return []; const { r, list, old, failed } = rates(); if (!r) return [h('section', {}, h('h3', {}, h('div', { class: 'sum' }, h('span', {}, 'Makes'), h('b', {}, failed ? '?' : 'Working it out…'))), failed && why('This build could not be worked out.'))];
  const top = r.makes.find(e => e.id === r.want), several = r.makes.length > 1, loose = r.asks > 0, name = r.want && itemSays(r.want), kw = r.use.reduce((s, e) => s + e.now, 0), burn = r.burn.reduce((s, e) => s + e.now, 0), most = r.use.reduce((s, e) => s + e.full, 0), unit = per();
  const nothing = loose ? 'Say what comes in first, under Needs from outside. Then it shows what that makes.' : 'Nothing leaves it yet. What it makes shows here once a belt or an inserter takes it out.';
  const l = [
    fold('b-makes', 'Makes', { unit, sum: top && app.shut['b-makes'] ? much(top) + unit : '', text: r.makes.map(e => [itemSays(e.id), much(e), e.pass ? 'Only passes through' : '']), body: [r.makes.length ? h('ul', {}, r.makes.slice(0, 30).map(e => row(e.id, e.unsure ? 'Does not settle' : e.pass ? 'Only passes through' : e.id === 'research' ? 'Of each pack, at 60 seconds' : '', much(e), several && e.id === r.want, several && (() => want(e.id))))) : why(nothing), r.unsure > 0 && why('A part of it does not settle, such as a ring of belts with several things on it. It gets no numbers.'), r.asks > 0 && r.idle.length > 0 && r.makes.length > 0 && why('Some machines may stand still until you say what comes in, under Needs from outside.'), r.guessed > 0 && r.makes.length > 0 && why('Some of what comes in is a guess.')] }),
    top && !top.unsure && fold('b-limit', 'What holds it back', { sum: '', body: r.thinking ? why('Working it out…') : !r.slow ? why(r.short ? 'This build is too large to find out.' : 'No single cause was found. The view of how busy things are shows what waits.') : [several && why(`Of ${name.toLowerCase()}. Choose another under Makes.`), limit(r.slow, list, before, 'Now', true), r.slow.next && limit(r.slow.next, list, before, 'Next', false)] }),
    r.takes.length > 0 && fold('b-takes', 'Takes in', { unit, sum: '', text: r.takes.map(e => [itemSays(e.id), much(e)]), body: h('ul', {}, r.takes.slice(0, 40).map(e => row(e.id, '', much(e)))) }),
    (r.use.length > 0 || r.burn.length > 0) && fold('b-power', 'Power', { sum: power(kw), text: [['', 'Average', 'Full steam'], ...r.use.map(e => [nameOf(e.id), power(e.now), power(e.full)]), ...r.burn.map(e => [nameOf(e.id), power(e.now * 1000), power(e.full * 1000)])], body: [r.use.length > 0 && [h('div', { class: 'heads' }, h('span'), h('b', {}, 'Average'), h('b', {}, 'Full steam')), h('div', { class: 'heads all' }, h('span', {}, 'Total'), h('b', {}, power(kw)), h('b', {}, power(most))), h('ul', {}, r.use.map(e => watt(e, 1)))], burn > 0 && [h('h4', {}, 'Burned as fuel, not electricity'), h('ul', {}, r.burn.map(e => watt(e, 1000)))], why('Inserters, pumps and lamps are not counted.')] })].filter(Boolean);
  if (old) for (const e of l) e.classList.add('waits'); return l;
}
const watt = (e, by) => h('li', {}, h('div', { class: 'line' }, h('span', { class: 'pic' }, icon(faceOf(e.id), nameOf(e.id)), gem(0)), h('span', {}, nameOf(e.id), h('small', {}, n(e.n))), h('b', {}, power(e.now * by)), h('b', {}, power(e.full * by))));

/* ---- how busy ---- */
/* Four steps, each with its own colour and its own pattern, so that neither is needed to tell them apart. */
const STEPS = [['idle', 'Stands still'], ['low', 'Under half'], ['high', 'Over half'], ['full', 'All it can']], stepOf = at => at < 0.005 ? 0 : at < 0.5 ? 1 : at < 0.98 ? 2 : 3;
export const busyKey = () => app.over.busy && h('ul', { class: 'steps', 'aria-label': 'How busy' }, STEPS.map(([k, t]) => h('li', {}, h('i', { class: 'step ' + k, 'aria-hidden': 'true' }), t)));
const cloths = new Map(); function cloth(c, k, ink) {
  const colour = ink('load-' + k), name = k + colour + ink('ground'); if (cloths.has(name)) return cloths.get(name); const e = document.createElement('canvas'), z = k === 'full' ? 6 : k === 'high' ? 7 : 12; e.width = e.height = z; const p = e.getContext('2d'); p.globalAlpha = 0.28; p.fillStyle = colour; p.fillRect(0, 0, z, z); p.globalAlpha = 0.6; p.strokeStyle = colour; p.lineWidth = 1.4; p.beginPath();
  for (const d of k === 'idle' ? [] : [-z, 0, z]) { p.moveTo(d - 1, z + 1); p.lineTo(d + z + 1, -1); if (k === 'full') { p.moveTo(d - 1, -1); p.lineTo(d + z + 1, z + 1); } } p.stroke(); if (k === 'idle') { p.fillStyle = colour; p.fillRect(5, 5, 2, 2); } const v = c.createPattern(e, 'repeat'); cloths.set(name, v); return v;
}
onPaint((c, v) => {
  if (!app.over.busy) return; const { r, list, old } = rates(); if (!r) return; const by = STEPS.map(() => []), now = old ? new Set(seen().list.map(o => o.e)) : null, odd = [];
  for (const [k, e] of r.busy) { const b = list[k]; if (!b || now && !now.has(b.e)) continue; const q = b.box; if (v.X(q[2]) < 0 || v.X(q[0]) > v.w || v.Y(q[3]) < 0 || v.Y(q[1]) > v.h) continue; (e.unsure ? odd : by[stepOf(e.at)]).push(q); }
  const rect = q => c.rect(v.X(q[0]) + 1, v.Y(q[1]) + 1, (q[2] - q[0]) * v.t - 2, (q[3] - q[1]) * v.t - 2); c.save(); if (old) c.globalAlpha = 0.4; by.forEach((l, k) => { if (!l.length) return; c.fillStyle = cloth(c, STEPS[k][0], v.ink); c.beginPath(); l.forEach(rect); c.fill(); if (v.t >= 9) { c.strokeStyle = v.ink('load-' + STEPS[k][0]); c.lineWidth = 1.5; c.stroke(); } });
  if (odd.length && v.t >= 9) { c.strokeStyle = v.ink('dim'); c.lineWidth = 1.5; c.setLineDash([3, 3]); c.beginPath(); odd.forEach(rect); c.stroke(); } c.restore();
});
/* For the panel: how busy the selected building is. */
export const busyRows = v => { const e = busyOf(v); return e ? [h('h3', {}, 'How busy'), h('p', { class: 'much' }, e.says.join(', ') + '.')] : []; };
