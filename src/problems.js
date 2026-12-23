/* The Problems part of the sidebar on a build: what check() found, grouped by rule, and going to where it is. */
import { RULES, unchecked } from './check.js';
import L from './data/layout-sa.json';
import { fixes, planFix } from './fix.js';
import { make } from './hand.js';
import { say } from './canvas.js';
import { nameOf, problems, seen } from './buildside.js';
import { choose, fitBuild, flagged } from './buildview.js';
import { DATA, app, doc } from './store.js';
import { h } from './format.js';

const MOST = 40, SIGN = { error: '▲', look: '●' }, n = v => v.toLocaleString('en-US'), turned = new Map();
/* Which groups are open belongs to the visit, not the build. Errors start open. */
const isOpen = k => turned.has(k) ? turned.get(k) : k.startsWith('error');
const place = v => `${n(Math.round(v.x * 100) / 100)}, ${n(Math.round(v.y * 100) / 100)}`;
/* A button for a mistake with one certain answer. It is tried first, and nothing changes when it does not help. */
export const fixButton = p => fixes(p) && h('button', { type: 'button', class: 'fix', 'aria-label': `Turn round ${nameOf(p.turn.name).toLowerCase()} at ${place(p.turn)}`, onclick: () => { const plan = planFix(L, DATA, doc(), p, app.mode); if (plan && make(plan)) say('Turned round. Undo puts it back.'); else say('Turning it round does not settle this, so nothing changed.'); } }, 'Turn it round');
/* `before` runs before the view moves, so that a narrow window can put the sidebar away. */
export function problemSection(redraw, before) {
  const every = problems(), all = every.filter(p => p.level !== 'quiet'), quiet = every.length - all.length, groups = new Map(), errors = all.filter(p => p.level === 'error').length, left = unchecked(seen(), doc(), DATA), on = flagged();
  for (const p of all) { const k = p.level + ' ' + p.rule; groups.has(k) ? groups.get(k).push(p) : groups.set(k, [p]); }
  const go = p => { before(); choose(p.of[0], [...p.of, ...(p.hit || [])], p.trail); fitBuild([...p.of, ...(p.hit || []).slice(0, 3), ...(p.trail || [])], 6); }, same = p => { const l = [...p.of, ...(p.hit || [])]; return on.length === l.length && l.every((v, k) => v === on[k]); };
  const one = p => p.of.length ? h('li', {}, h('button', { type: 'button', class: 'line', 'aria-pressed': String(same(p)), 'aria-label': `${p.text}, at ${place(p.of[0])}, show`, title: `${p.text}, at ${place(p.of[0])}`, onclick: () => go(p) }, h('span', {}, p.text), h('small', {}, place(p.of[0]))), fixButton(p)) : h('li', {}, h('p', { class: 'why' }, p.text + '.'));
  const group = ([k, l]) => { const open = isOpen(k), [level, rule] = k.split(' '), [title, why] = RULES[rule]; return h('div', { class: 'fault ' + level }, h('button', { type: 'button', class: 'line', 'aria-expanded': String(open), 'aria-label': `${level === 'error' ? 'Error' : 'Worth a look'}: ${title}, ${l.length}`, onclick: () => { turned.set(k, !open); redraw(); } }, h('i', { 'aria-hidden': 'true' }, SIGN[level]), h('span', {}, title), h('b', {}, n(l.length))),
    open && h('p', { class: 'why' }, why), open && h('ul', {}, l.slice(0, MOST).map(one)), open && l.length > MOST && h('p', { class: 'why' }, `And ${n(l.length - MOST)} more, marked on the build.`)); };
  const part = (title, level) => { const l = [...groups].filter(([k]) => k.startsWith(level)); return l.length > 0 && [h('h4', {}, title), l.map(group)]; };
  return h('section', {}, h('h3', {}, h('div', { class: 'sum' }, h('span', {}, 'Problems'), h('b', {}, all.length ? n(all.length) : 'None'))), !errors && h('p', { class: 'why' }, seen().list.length ? 'No errors in what was checked.' : 'Nothing to check.'), part('Errors', 'error'), part('Worth a look', 'look'), quiet > 0 && h('p', { class: 'why' }, quiet > 1 ? `${n(quiet)} machines have no recipe yet.` : 'One machine has no recipe yet.'),
    left.length > 0 && [h('h4', {}, 'Not checked'), h('ul', { class: 'notyet' }, left.map(t => h('li', {}, t)))]);
}
