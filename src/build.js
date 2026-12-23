/* The Auto-build dialog: an item, a rate, and what comes from elsewhere. */
import { D, app, doc, itemName, level, names } from './store.js';
import { neighbours, placeAt } from './place.js';
import { elsewhere, plan } from './autobuild.js';
import { isSplitter, nodeConfig } from './flow.js';
import { autoBuild } from './canvas.js';
import { $, fmt, h, parseLimit, per, select, field } from './format.js';
import { icon } from './icons.js';

const dialog = $('#build'), chosen = { base: { item: '', given: [] }, sa: { item: '', given: [] } }; let amount = '60';
export const supplied = () => chosen[app.mode].given;

/* A text box that finds items by name. Arrows and Enter choose. */
function finder(label, placeholder, onpick) {
  const res = h('div', { class: 'found', role: 'listbox', 'aria-label': label, id: 'f-' + label.replace(/\W/g, '') }); let hits = [], at = 0;
  const mark = k => { at = (k + hits.length) % hits.length; [...res.children].forEach((r, j) => r.setAttribute('aria-selected', j === at)); };
  const fill = () => { const q = input.value.trim().toLowerCase(), all = D().items; hits = !q ? [] : Object.keys(all).filter(i => !all[i].h && i !== 'fluid-unknown' && names(i).some(n => n.includes(q))).sort((a, b) => (names(a).some(n => n.startsWith(q)) ? 0 : 1) - (names(b).some(n => n.startsWith(q)) ? 0 : 1) || all[a].n.length - all[b].n.length || all[a].n.localeCompare(all[b].n)).slice(0, 6);
    res.replaceChildren(...hits.map((i, k) => h('div', { class: 'row', role: 'option', onpointermove: () => mark(k), onclick: () => choose(k) }, icon(i, itemName(i)), h('span', { class: 'rn' }, itemName(i)))), ...(q && !hits.length ? [h('p', {}, 'No item has that name.')] : [])); if (hits.length) mark(0); };
  const choose = k => { const i = hits[k]; if (!i) return; hits = []; res.replaceChildren(); onpick(i, input); };
  const input = h('input', { type: 'text', autocomplete: 'off', spellcheck: 'false', role: 'combobox', 'aria-expanded': 'true', 'aria-controls': res.id, 'aria-label': label, placeholder, oninput: fill, onkeydown: e => { if (!hits.length) return; if (e.key === 'ArrowDown') mark(at + 1); else if (e.key === 'ArrowUp') mark(at - 1); else if (e.key === 'Enter') choose(at); else if (e.key === 'Escape') { hits = []; res.replaceChildren(); } else return; e.preventDefault(); e.stopPropagation(); } });
  return { input, res };
}
export function openBuild() {
  /* The planet is this dialog's own until the factory is built. Inside a Planet section it is the section's. An empty factory or section follows the item to a planet that can make it, unless the planet was chosen by hand for that item. */
  const { s, id } = placeAt(doc(), level()), planets = D().planets, near = neighbours(doc(), level()), empty = !near.length, whole = id ? 'This section' : doc().outposts.some(g => g.planet) ? 'The main factory' : 'The whole factory'; let home = s.planet, planet = home, byHand = false, tried = '', other = null;
  const move = to => { planet = to; if (where) where.value = to; }, turn = h('div', { class: 'acts' });
  const instead = a => { const key = [a.item, planet, ...a.given].join(); if (key !== tried) { tried = key; other = elsewhere(D(), { ...s, planet }, a); } return other; };
  const cannot = () => near.filter(n => !isSplitter(n) && nodeConfig(D(), n, s) && !nodeConfig(D(), n, { ...s, planet })).length;
  const where = app.mode === 'sa' && select('Planet', planet, Object.keys(planets).map(i => [i, planets[i].n]), v => { home = planet = v; byHand = true; check(); });
  const c = chosen[app.mode], note = h('p', { class: 'why', role: 'status' }), go = h('button', { class: 'main', type: 'submit' }, 'Build it'), chips = h('div', { class: 'chips' });
  const ask = () => { const v = parseLimit(speed.value); return c.item && v ? { item: c.item, rate: v / app.unit, given: c.given, last: app.last } : null; };
  const check = () => { const a = ask(); let P = a && plan(D(), { ...s, planet }, a), to = P && P.error ? instead(a) : null; turn.replaceChildren();
    if (to && empty && !byHand) { move(to); P = plan(D(), { ...s, planet }, a); } else if (to) turn.replaceChildren(h('button', { type: 'button', onclick: () => { move(to); check(); go.focus(); } }, 'Switch to ' + planets[to].n)); go.disabled = !P || !!P.error; note.className = P && P.error ? 'warn' : 'why'; if (!a) { note.textContent = c.item ? 'Type a rate, such as 60.' : 'Name an item to see what it takes.'; return; } if (P.error) { note.textContent = P.error; return; }
    const n = P.rows.reduce((s, r) => s + Math.ceil(r.machines - 1e-6), 0), from = Object.keys(P.imports).map(i => itemName(i).toLowerCase()); note.textContent = `${P.rows.length} step${P.rows.length > 1 ? "s" : ""}, ${fmt(n)} machine${n === 1 ? "" : "s"}. ${from.length ? 'Brought in: ' + from.join(', ') + '.' : 'Everything is made here.'}`;
    const lost = planet === s.planet ? 0 : cannot(); if (planet !== home) note.prepend(`${itemName(c.item)} cannot be made on ${planets[home].n}, so this is on ${planets[planet].n}. `); if (planet !== s.planet && !empty) note.append(` ${whole} moves to ${planets[planet].n}${lost ? `, where ${lost} of its machines cannot run` : ''}.`); };
  const list = () => { chips.replaceChildren(...c.given.map(i => h('button', { type: 'button', title: 'Build this too', 'aria-label': 'Remove ' + itemName(i), onclick: () => { c.given = c.given.filter(x => x !== i); list(); check(); } }, icon(i, itemName(i)), itemName(i), h('i', {}, '×')))); };
  const item = finder('Item', 'Processing unit', (i, e) => { c.item = i; e.value = itemName(i); move(home); byHand = false; check(); speed.focus(); speed.select(); }), given = finder('Supplied from elsewhere', 'Add an item', (i, e) => { if (!c.given.includes(i)) c.given.push(i); e.value = ''; list(); check(); });
  const speed = h('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', value: amount, 'aria-label': 'Rate', oninput: () => { amount = speed.value; check(); } });
  item.input.value = c.item ? itemName(c.item) : ''; item.input.addEventListener('input', () => { c.item = ''; check(); });
  dialog.replaceChildren(h('form', { method: 'dialog', onsubmit: e => { e.preventDefault(); const a = ask(); if (!a) return; const wrong = autoBuild({ ...a, planet }); if (wrong) { note.className = 'warn'; note.textContent = wrong; } else dialog.close(); } },
    h('h2', {}, 'Auto-build'), h('label', { class: 'f' }, h('span', {}, 'Item'), item.input), item.res, h('label', { class: 'f' }, h('span', {}, 'Rate ' + per()), speed), where && field('Planet', where), h('label', { class: 'f' }, h('span', {}, 'From elsewhere'), given.input), given.res, chips, note, turn,
    h('p', { class: 'fine' }, `Uses the research${app.mode === 'sa' ? ' and quality' : ''} in Settings, and the machines you last chose.`), h('div', { class: 'acts' }, h('button', { type: 'button', onclick: () => dialog.close() }, 'Cancel'), go)));
  list(); check(); dialog.showModal(); item.input.focus(); item.input.select();
}
dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
