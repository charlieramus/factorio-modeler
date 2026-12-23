/* The start panel on an empty canvas, and the "?" sheet, which has the same note. The wording is in words.js. */
import { $, h } from './format.js';
import { BUILD, LINKS, MORE, NOTE, PLAN, WUBE } from './words.js';

const link = ([t, href], ...kids) => h('a', { href, target: '_blank', rel: 'noopener' }, ...(kids.length ? kids : [t])), [site, ...others] = LINKS;
const about = () => [h('p', {}, NOTE), h('p', { class: 'links' }, h('span', { class: 'site' }, link(site, h('span', {}, MORE), h('b', {}, site[0] + ' ↗'))), others.map(l => link(l)))];
/* Always in view, at the end of the row of tabs. */
$('#tabs').after(h('span', { id: 'maker' }, link(site, site[0] + ' ↗')));
/* The buttons work by their id, in main.js. */
const button = (id, t) => h('button', { type: 'button', id }, t);
$('#empty').append(h('div', { class: 'start' }, h('h2', {}, 'Double-click to place a recipe'), h('p', { class: 'or' }, 'Or', button('auto2', 'Name an item'), button('example', 'Load an example')), h('p', {}, 'Name an item and a rate, and you get the whole factory.'),
  h('ul', {}, h('li', {}, 'Drag an icon to another machine to link them, or to empty space to pick a recipe.'), h('li', {}, 'Type a number under a machine to set how many, or click the × there to set items per minute.'),
    h('li', {}, h('b', { class: 'red' }, 'Red'), ' is missing, ', h('b', { class: 'green' }, 'green'), ' is spare.'), h('li', {}, 'Press ', h('kbd', {}, '?'), ' or ', button('help2', 'Shortcuts'), ' for every key. ', button('options2', 'Settings'), ' has belts, links and research.')),
  h('div', { class: 'bps' }, h('h3', {}, 'Or check a blueprint'), h('p', {}, 'Paste one from the game (Ctrl+V) to see what is wrong with it and what holds it back.'), h('p', { class: 'or' }, button('paste2', 'Open a blueprint'), button('build2', 'Build from nothing'))),
  h('div', { class: 'about' }, about(), h('p', { class: 'wube' }, WUBE))));

/* keys: [[keys, what they do]] */
export function openHelp(keys) {
  const top = h('h2', { tabindex: -1, autofocus: true }, 'Shortcuts'), box = $('#keys'); box.replaceChildren(h('form', { method: 'dialog' }, top, h('dl', {}, keys.map(([k, t]) => [h('dt', {}, k), h('dd', {}, t)])), h('h2', {}, 'Plans and builds'), h('p', {}, PLAN), h('p', {}, BUILD), h('p', {}, '“Start a build from this” in a plan links the two, and lists what is still to place.'), h('h2', {}, 'About'), about(), h('p', { class: 'fine' }, WUBE), h('button', { class: 'main' }, 'Done'))); box.showModal(); box.scrollTop = 0;
}
