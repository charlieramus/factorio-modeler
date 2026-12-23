/* The start panel on an empty canvas, and the "?" sheet, which has the same note. The wording is in words.js. */
import { $, h } from './format.js';
import { LINKS, NOTE, WUBE } from './words.js';

const about = () => [h('p', {}, NOTE), h('p', { class: 'links' }, LINKS.map(([t, href]) => h('a', { href, target: '_blank', rel: 'noopener' }, t)))];
/* The buttons work by their id, in main.js. */
const button = (id, t) => h('button', { type: 'button', id }, t);
$('#empty').append(h('div', { class: 'start' }, h('h2', {}, 'Double-click to place a recipe'), h('p', { class: 'or' }, 'Or', button('auto2', 'Name an item'), button('example', 'Load an example')),
  h('ul', {}, h('li', {}, 'Drag an icon to another machine to link them, or to empty space to pick a recipe.'), h('li', {}, 'Type a number under a machine to set how many, or click the × there to set items per minute.'),
    h('li', {}, h('b', { class: 'red' }, 'Red'), ' is missing, ', h('b', { class: 'green' }, 'green'), ' is spare.'), h('li', {}, 'Auto-build makes a whole factory from an item and a rate.'), h('li', {}, button('options2', 'Settings'), ' has more: belt tier, link style, and planet and quality in Space Age.')),
  h('div', { class: 'about' }, about(), h('p', { class: 'wube' }, WUBE))));

/* keys: [[keys, what they do]] */
export function openHelp(keys) {
  const top = h('h2', { tabindex: -1, autofocus: true }, 'Shortcuts'), box = $('#keys'); box.replaceChildren(h('form', { method: 'dialog' }, top, h('dl', {}, keys.map(([k, t]) => [h('dt', {}, k), h('dd', {}, t)])), h('h2', {}, 'About'), about(), h('p', { class: 'fine' }, WUBE), h('button', { class: 'main' }, 'Done'))); box.showModal(); box.scrollTop = 0;
}
