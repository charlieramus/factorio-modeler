/* The row of factories, the menus, and everything that moves a factory in or out of the app. */
import { DATA, allTabs, building, current, deleteTab, doc, duplicateTab, level, moveTab, newTab, openTab, renameTab } from './store.js';
import { NAME } from './doc.js';
import { enter, fit, removeSection, renameSection, say } from './canvas.js';
import { placeAt } from './place.js';
import { face, planetName } from './planets.js';
import { fromFile, fromLink, toFile, toLink } from './share.js';
import { picture } from './picture.js';
import { openExport } from './export.js';
import { buildPicture, fitBuild } from './buildview.js';
import { seen } from './buildside.js';
import { $, h } from './format.js';
import { icon } from './icons.js';

/* ---- a small menu ---- */
const menu = $('#menu'); let owner = null;
export const menuOpen = () => !menu.hidden;
function closeMenu() { if (menu.hidden) return; menu.hidden = true; if (menu.contains(document.activeElement) && owner && owner.isConnected) owner.focus(); }
/* rows: [label, run, icon id or element, chosen], or { head, options: [[short, label, chosen, run]] } for a heading with a line of small choices under it. */
export function openMenu(button, rows) {
  if (!menu.hidden && owner === button) return closeMenu(); owner = button; const item = (run, kids, on, more = {}) => h('button', { type: 'button', role: on === undefined ? 'menuitem' : 'menuitemradio', 'aria-checked': on === undefined ? null : String(!!on), onclick: () => { closeMenu(); run(); }, ...more }, kids);
  menu.replaceChildren(...rows.flatMap(r => Array.isArray(r) ? [item(r[1], [r[2] && (r[2] instanceof Node ? r[2] : icon(r[2], r[0])), r[0]], r[3])] : [h('div', { class: 'head' }, r.head), r.options && h('div', { class: 'line' }, r.options.map(([short, label, on, run]) => item(run, short, on, { 'aria-label': label, title: label })))].filter(Boolean))); menu.hidden = false;
  const b = button.getBoundingClientRect(); menu.style.left = Math.max(8, Math.min(b.left, innerWidth - menu.offsetWidth - 8)) + 'px'; menu.style.top = Math.max(8, Math.min(b.bottom + 4, innerHeight - menu.offsetHeight - 8)) + 'px'; (menu.querySelector('[aria-checked=true]') || menu.querySelector('button')).focus();
}
menu.addEventListener('keydown', e => { const l = [...menu.querySelectorAll('button')], k = l.indexOf(document.activeElement); if (e.key === 'ArrowDown' || e.key === 'ArrowRight') l[(k + 1) % l.length].focus(); else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') l[(k + l.length - 1) % l.length].focus(); else if (e.key === 'Escape' || e.key === 'Tab') closeMenu(); else return; e.preventDefault(); e.stopPropagation(); });
addEventListener('pointerdown', e => { if (!menu.hidden && !menu.contains(e.target) && !(owner && owner.contains(e.target))) closeMenu(); }, true);

/* ---- tabs ---- */
/* naming: the tab whose name is being typed, a factory's id or that and a section's. */
const row = $('#tabs'); let naming = null;
function rename(key) { naming = key; showTabs(); const i = row.querySelector('input'); if (i) { i.focus(); i.select(); } }
/* A tab for building with real buildings on the ground, empty. */
export function newBuild(mode) { newTab({ kind: 'build', mode }); fitBuild(); $('#site').focus({ preventScroll: true }); }
export function remove(t) { const back = deleteTab(t.id); say(`Deleted “${t.name}”.`, back && ['Undo', back]); }
/* While factories for both games are open, the Space Age ones say so, because opening one switches the game. */
export function showTabs() { const both = new Set(allTabs().map(t => t.mode)).size > 1;
  if (naming && row.contains(document.activeElement) && row.querySelector('input') === document.activeElement) return;
  const field = (key, name, label, set) => { const done = keep => { if (naming !== key) return; naming = null; const v = i.value; i.blur(); if (keep) set(v); showTabs(); }, i = h('input', { type: 'text', value: name, maxlength: NAME, 'aria-label': label, onblur: () => done(true), onkeydown: e => { e.stopPropagation(); if (e.key === 'Enter') done(true); else if (e.key === 'Escape') done(false); } }); return i; };
  const dots = (label, rows) => h('button', { type: 'button', class: 'dots', 'aria-label': label, 'aria-haspopup': 'menu', onclick: e => openMenu(e.currentTarget, rows()) }, '⋯'), count = allTabs().length;
  row.replaceChildren(...allTabs().map((t, k) => { const on = t === current(), sections = t.kind === 'plan' && t.mode === 'sa' ? t.doc.outposts.filter(g => g.planet) : [], at = on && sections.length ? placeAt(doc(), level()).id : '', here = on && !at, own = sections.length > 0 && t.doc.settings.planet;
    const to = () => { if (t.id !== current().id) say(''); openTab(t.id); }, go = id => { to(); enter(id); }, menu = () => dots(t.kind === 'build' ? 'Build menu' : 'Plan menu', () => [['Rename', () => rename(t.id)], ['Duplicate', () => duplicateTab(t.id)], ...(k > 0 ? [['Move left', () => moveTab(t.id, -1)]] : []), ...(k < count - 1 ? [['Move right', () => moveTab(t.id, 1)]] : []), ['Delete', () => remove(t)]]);
    const kind = `${t.kind === 'build' ? 'build, ' : ''}${t.mode === 'sa' ? 'Space Age' : 'base game'}`, b = naming === t.id ? field(t.id, t.name, t.kind === 'build' ? 'Build name' : 'Plan name', v => renameTab(t.id, v)) : h('button', { type: 'button', 'aria-current': here && 'page', class: 'tab', title: own ? `${t.name}, main factory on ${planetName(own)} (${kind})` : `${t.name} (${kind})`, 'aria-label': own && `${t.name}, main factory on ${planetName(own)}`, onclick: () => own ? go('') : to(), ondblclick: () => rename(t.id) },
      own && face(own), t.kind === 'build' && h('i', { 'aria-label': 'Build: ' }, '▦'), h('span', {}, t.name), own && h('em', {}, planetName(own)), both && t.mode === 'sa' && h('small', { title: 'Space Age' }, 'SA')), main = on && naming !== t.id ? h('span', { class: here ? 'on' : 'mine' }, b, menu()) : b; if (!own) return main;
    /* A factory on several planets is one group: its own tab and one for each section, under a line in the planets' colours. */
    const planet = (id, e) => h('span', { class: 'part ' + id }, e); return h('span', { class: 'joined', role: 'group', 'aria-label': `${t.name}, a factory on several planets` }, planet(own, main), sections.map(g => { const key = t.id + ' ' + g.id, place = planetName(g.planet), same = g.name.startsWith(place), open = at === g.id; if (naming === key) return planet(g.planet, field(key, g.name, 'Section name', v => renameSection(g.id, v)));
      const s = h('button', { type: 'button', class: 'tab', 'aria-current': open && 'page', title: `${g.name}, on ${place}, part of ${t.name}`, 'aria-label': `${same ? g.name : `${g.name}, on ${place}`}, part of ${t.name}`, onclick: () => go(g.id), ondblclick: () => rename(key) }, face(g.planet), h('span', {}, g.name), !same && h('em', {}, place)); return planet(g.planet, open ? h('span', { class: 'on' }, s, dots('Section menu', () => [['Rename', () => rename(key)], ['Delete', () => removeSection(g.id)]])) : s); })); }), h('button', { type: 'button', class: 'tab', title: 'New plan or build', 'aria-label': 'New plan or build', 'aria-haspopup': 'menu', onclick: e => openMenu(e.currentTarget, [['New plan', () => { newTab(); fit(); }], ['New build, base game', () => newBuild('base')], ['New build, Space Age', () => newBuild('sa')]]) }, '+')); row.querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

/* ---- in and out ---- */
const save = (blob, name) => { const a = h('a', { href: URL.createObjectURL(blob), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000); };
const fileName = ext => (current().name.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'factory') + ext;
const some = () => (building() ? seen().list : doc().nodes).length > 0 || (say('There is nothing here yet.'), false);
export const saveFile = () => { if (some()) { save(new Blob([toFile(current())], { type: 'application/json' }), fileName('.json')); say('Saved to your downloads.'); } };
export async function savePicture() { if (!some()) return; const blob = await (building() ? buildPicture() : picture()); if (blob) { save(blob, fileName('.png')); say('Picture saved to your downloads.'); } else say('This browser could not make the picture.'); }
/* Browsers cut addresses at different lengths, the shortest at about 80,000 characters. */
const LONGEST = 64000;
function tooLong() { const box = $('#link'); box.replaceChildren(h('form', { method: 'dialog' }, h('h2', {}, 'Too large for a link'), h('p', { class: 'why' }, 'Some browsers would cut a link this long. Copy the blueprint string instead: it opens here and in the game. Or save a file.'), h('div', { class: 'acts' }, h('button', { type: 'button', onclick: () => { box.close(); saveFile(); } }, 'Save as a file'), h('button', { type: 'button', class: 'main', onclick: () => { box.close(); openExport(); } }, 'Copy blueprint')))); box.showModal(); }
export async function shareLink() {
  if (!some()) return; let url; try { url = location.href.split('#')[0] + '#f=' + await toLink(current()); } catch (e) { return say('This browser cannot make a link. Save a file instead.'); }
  if (building() && url.length > LONGEST) return tooLong();
  const size = url.length.toLocaleString('en-US'), more = location.protocol === 'file:' ? ' It only works on this computer, because this page is a file.' : url.length > 8000 ? ' Some chat apps cut links this long. A file is safer.' : '';
  try { await navigator.clipboard.writeText(url); say(`Link copied, ${size} characters.${more}`); } catch (e) { const box = $('#link'); box.replaceChildren(h('form', { method: 'dialog' }, h('h2', {}, 'Share link'), h('p', { class: 'why' }, `Copy this link, ${size} characters.${more}`), h('textarea', { readonly: true, rows: 4, 'aria-label': 'Share link' }, url), h('button', { class: 'main' }, 'Done'))); box.showModal(); box.querySelector('textarea').select(); }
}
function take(r) {
  if (r.error) return say(r.error); newTab({ kind: r.kind, mode: r.mode, name: r.name, doc: r.doc }); if (building()) fitBuild(); else fit();
  say(r.lost ? `Opened “${current().name}” without ${r.lost} machine${r.lost > 1 ? 's' : ''} this version does not know.` : `Opened “${current().name}” in a new tab.`);
}
export function openFile() { const i = h('input', { type: 'file', accept: '.json,application/json' }); i.addEventListener('change', async () => { const f = i.files[0]; if (!f) return; if (f.size > 64e6) return say('This factory is too large to open.'); let t; try { t = await f.text(); } catch (e) { return say('That file could not be read.'); } take(fromFile(DATA, t)); }); i.click(); }
/* A share link always becomes a new tab. The address is then cleared, so reloading does not open it again. */
export async function readAddress() { const m = /^#f=(.*)$/s.exec(location.hash); if (!m) return; history.replaceState(null, '', location.pathname + location.search); take(await fromLink(DATA, m[1])); }
addEventListener('hashchange', readAddress);
