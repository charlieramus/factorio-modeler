/* "Copy blueprint": the open build as a string for the game, with a name, a description and icons. */
import L from './data/layout-sa.json';
import { building, change, current, doc, renameTab } from './store.js';
import { toString } from './blueprint.js';
import { exportOf } from './buildgroup.js';
import { nameOf, problems, seen } from './buildside.js';
import { say } from './canvas.js';
import { plain } from './open.js';
import { NAME } from './doc.js';
import { $, field, h } from './format.js';
import { icon } from './icons.js';

const dialog = $('#export'), LONG = 500, count = (n, one, many = one + 's') => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`, shut = () => { if (dialog.open) dialog.close(); };
/* The game may show a name in colour. That stays as it was, unless the build has been renamed here. */
const labelOf = () => { const { label } = doc().blueprint, { name } = current(); return typeof label === 'string' && plain(label).slice(0, NAME).trim() === name ? label : name; };
/* What the checker has against it. The game takes it anyway. */
function faults() {
  const l = problems(), n = k => l.filter(p => p.level === k).length, [bad, look, quiet] = ['error', 'look', 'quiet'].map(n), parts = [bad && count(bad, 'error'), look && count(look, 'thing worth a look', 'things worth a look'), quiet && count(quiet, 'machine without a recipe', 'machines without a recipe')].filter(Boolean);
  return parts.length ? h('p', { class: bad ? 'warn' : 'why' }, `${bad ? '▲ ' : ''}It still has ${parts.length > 1 ? parts.slice(0, -1).join(', ') + ' and ' : ''}${parts.at(-1)}, listed under Problems. You can copy it all the same.`) : h('p', { class: 'why' }, 'No problems in what was checked.');
}
export function openExport() {
  if (!building()) return; if (!seen().list.length) return say('There is nothing here yet.'); const was = typeof doc().blueprint.description === 'string' ? doc().blueprint.description : '';
  const name = h('input', { type: 'text', class: 'wide', maxlength: NAME, autocomplete: 'off', 'aria-label': 'Name', value: current().name }), about = h('textarea', { rows: 3, maxlength: Math.max(LONG, was.length), 'aria-label': 'Description', placeholder: 'What it makes and what it needs' }); about.value = was;
  const pics = exportOf(L, doc(), '').icons, faces = pics.map(v => v?.signal?.name).filter(v => typeof v === 'string' && v).slice(0, 4), slot = h('div', { hidden: true });
  const copy = async e => {
    e.preventDefault(); if (name.value.trim()) renameTab(current().id, name.value); const text = about.value; if (text !== was && text !== doc().blueprint.description) change(d => { const { description, ...rest } = d.blueprint; d.blueprint = text.trim() ? { ...rest, description: text } : rest; });
    const out = await toString({ blueprint: exportOf(L, doc(), labelOf()) }), size = count(seen().list.length, 'building');
    try { await navigator.clipboard.writeText(out); } catch (x) { slot.hidden = false; slot.replaceChildren(h('p', { class: 'why' }, 'The browser did not allow the clipboard. Copy this instead.'), h('textarea', { readonly: true, rows: 4, 'aria-label': 'Blueprint string' }, out)); return slot.querySelector('textarea').select(); }
    shut(); say(`Copied “${current().name}”, ${size}. In the game, choose Import string and paste it.`);
  };
  dialog.replaceChildren(h('form', { method: 'dialog', onsubmit: copy }, h('h2', {}, 'Copy blueprint'), h('label', { class: 'tall' }, h('span', {}, 'Name'), name), h('label', { class: 'tall' }, h('span', {}, 'Description'), about), faces.length > 0 && field('Icons', h('span', { class: 'faces' }, faces.map(k => icon(k, nameOf(k))))), faults(), slot, h('div', { class: 'acts' }, h('button', { type: 'button', onclick: shut }, 'Close'), h('button', { type: 'submit', class: 'main' }, 'Copy'))));
  dialog.showModal(); name.focus(); name.select();
}
dialog.addEventListener('click', e => { if (e.target === dialog) shut(); });
