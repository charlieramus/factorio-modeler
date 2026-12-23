/* What the sidebar shows for a build: how many of each building there are, and what we do not know. */
import L from './data/layout-sa.json';
import { doc } from './store.js';
import { see, tally } from './builddoc.js';
import { h } from './format.js';
import { icon } from './icons.js';

export const seen = () => see(L, doc());
const n = v => v.toLocaleString('en-US');
const nameOf = k => Object.hasOwn(L.buildings, k) ? L.buildings[k].n : k, faceOf = k => Object.hasOwn(L.buildings, k) && L.buildings[k].i || k;
export const summary = () => { const c = seen().list.length; return ['▸ Build', `${n(c)} building${c === 1 ? '' : 's'}`]; };
const rows = l => h('ul', {}, l.map(([k, c]) => h('li', {}, h('div', { class: 'line' }, h('span', { class: 'pic' }, icon(faceOf(k), nameOf(k))), h('span', {}, nameOf(k)), h('b', {}, n(c))))));
const head = (t, v) => h('h3', {}, h('div', { class: 'sum' }, h('span', {}, t), h('b', {}, v)));
export function buildSections() {
  const s = seen(), all = tally(s), known = all.filter(([k]) => !s.unknown.has(k)), odd = all.filter(([k]) => s.unknown.has(k));
  return [s.version && h('p', { class: 'why' }, `Made in Factorio ${s.version.join('.')}.${s.updated ? ' Shown with today’s names.' : ''}`),
    odd.length > 0 && h('section', {}, head('Not known', n(odd.reduce((t, v) => t + v[1], 0))), h('p', { class: 'why' }, 'Not in the game’s own data, so probably from a mod. They are kept, and their size is a guess.'), rows(odd)),
    s.odd > 0 && h('p', { class: 'warn' }, `${n(s.odd)} ${s.odd > 1 ? 'entries' : 'entry'} in this blueprint cannot be read as a building. Kept, but not shown.`),
    h('section', {}, head('Buildings', n(s.list.length - odd.reduce((t, v) => t + v[1], 0))), known.length ? rows(known) : h('p', { class: 'why' }, 'Nothing here.'))].filter(Boolean);
}
