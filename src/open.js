/* Opening Factorio blueprint strings: pasted anywhere, or typed into the dialog. A book lets the user pick one blueprint from it. */
import base from './data/layout-base.json';
import L from './data/layout-sa.json';
import { DATA, newTab } from './store.js';
import { fromString } from './blueprint.js';
import { MOST, clean, gameOf, see } from './builddoc.js';
import { say } from './canvas.js';
import { fitBuild } from './buildview.js';
import { $, h } from './format.js';

const dialog = $('#blueprint'), MANY = 12, SOME = 4;
/* The game lets names hold markup, such as [color=red]Trains[/color] or [item=lab]. Shown here as plain words. */
export const plain = t => t.replace(/\[\/?(color|font)(=[^\]]*)?\]/g, '').replace(/\[[a-z-]+=([^\]]*)\]/g, '$1').trim();
const count = (n, one) => `${n.toLocaleString('en-US')} ${one}${n === 1 ? '' : 's'}`;
/* Whether pasted text is worth trying as a blueprint: a digit and then a long run of base64, or its bare JSON. */
export const looksLike = t => /^\s*(\d[A-Za-z0-9+/\s]{30,}={0,2}\s*$|\{\s*"(blueprint|blueprint_book|deconstruction_planner|upgrade_planner)")/.test(t);

/* What was opened, and anything in it we do not know. */
function told(name, seen) {
  const odd = [...seen.unknown].sort((a, b) => b[1] - a[1]), n = odd.reduce((s, v) => s + v[1], 0), more = odd.length - SOME;
  return [`Opened “${name}”, ${count(seen.list.length, 'building')}.`, n > 0 && `${n.toLocaleString('en-US')} ${n > 1 ? 'are' : 'is'} not in the game’s own data: ${odd.slice(0, SOME).map(([k, v]) => `${k} (${v})`).join(', ')}${more > 0 ? ` and ${more} more kinds` : ''}. ${n > 1 ? 'They are' : 'It is'} kept as ${n > 1 ? 'they are' : 'it is'}.`].filter(Boolean).join(' ');
}
/* Gives what is wrong, or nothing once it is open. */
function start(found) {
  if (found.count > MOST) return 'This blueprint is too large to open.'; const doc = clean({ blueprint: found.blueprint }), seen = see(L, doc);
  const t = newTab({ kind: 'build', mode: gameOf(DATA, base, seen), name: plain(found.label), doc }); fitBuild(); say(told(t.name, seen));
}
const shut = () => { if (dialog.open) dialog.close(); };
function choose(found) {
  const list = h('div', { class: 'prints' }), wrong = h('p', { class: 'warn', role: 'status' }), name = f => plain(f.label) || 'No name';
  const fill = q => { const l = found.filter(f => [...f.books.map(plain), name(f)].join(' ').toLowerCase().includes(q)); list.replaceChildren(...l.map(f => h('button', { type: 'button', onclick: () => { const bad = start(f); if (bad) wrong.textContent = bad; else shut(); } }, h('span', {}, name(f), f.books.length > 1 && h('small', {}, f.books.slice(1).map(b => plain(b) || 'No name').join(' › '))), h('b', {}, count(f.count, 'building')))), ...(l.length ? [] : [h('p', { class: 'why' }, 'No blueprint has that name.')])); };
  dialog.replaceChildren(h('form', { method: 'dialog', onsubmit: e => e.preventDefault() }, h('h2', {}, plain(found[0].books[0]) || 'Blueprint book'), h('p', { class: 'why' }, `${count(found.length, 'blueprint')}. Pick one to open.`), found.length > MANY && h('input', { type: 'text', class: 'wide', autocomplete: 'off', placeholder: 'Find by name', 'aria-label': 'Find a blueprint', oninput: e => fill(e.target.value.trim().toLowerCase()) }), wrong, list, h('div', { class: 'acts' }, h('button', { type: 'button', onclick: shut }, 'Cancel'))));
  fill(''); if (!dialog.open) dialog.showModal(); (dialog.querySelector('input') || list.querySelector('button')).focus();
}
/* Gives what is wrong, or nothing once it is open or the user is choosing. */
async function read(text) { const r = await fromString(text); if (r.error) return r.error; if (r.found.length > 1) return choose(r.found); const bad = start(r.found[0]); if (!bad) shut(); return bad; }
export async function openString(text) { const bad = await read(text); if (bad) say(bad); }

export function openBlueprint() {
  const box = h('textarea', { rows: 6, spellcheck: 'false', autocomplete: 'off', placeholder: '0eNq…', 'aria-label': 'Blueprint string', oninput: () => { wrong.textContent = ''; } }), wrong = h('p', { class: 'warn', role: 'status' });
  dialog.replaceChildren(h('form', { method: 'dialog', onsubmit: async e => { e.preventDefault(); const text = box.value; if (!text.trim()) { wrong.textContent = 'Paste a blueprint string first.'; return; } const bad = await read(text); if (bad) wrong.textContent = bad; } },
    h('h2', {}, 'Open a blueprint'), h('p', { class: 'why' }, 'In the game, use Export to string on a blueprint or a book, then paste it here. It opens in a new tab and nothing is uploaded.'), box, wrong, h('div', { class: 'acts' }, h('button', { type: 'button', onclick: shut }, 'Cancel'), h('button', { type: 'submit', class: 'main' }, 'Open')))); dialog.showModal(); box.focus();
}
dialog.addEventListener('click', e => { if (e.target === dialog) shut(); });
