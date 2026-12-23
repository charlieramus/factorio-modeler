/* The Auto-build dialog: an item, a rate, and what comes from elsewhere. */
import { D, app, doc, itemName, level, names } from './store.js';
import { neighbours, placeAt } from './place.js';
import { elsewhere, plan } from './autobuild.js';
import { isSplitter, nodeConfig } from './flow.js';
import { autoBuild, buildSpread, placeCalled } from './canvas.js';
import { seatOf } from './across.js';
import { spread } from './spread.js';
import { face, planetName } from './planets.js';
import { $, fmt, h, parseLimit, per, rate, select, field } from './format.js';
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
/* The plan over several planets, before anything is built: a block for each planet with what it makes for the others. move(item, planet) makes an item elsewhere, or with 'given' leaves it out. */
function shareOut(S, seat, move) {
  const machines = p => p.plan.rows.reduce((s, r) => s + Math.ceil(r.machines - 1e-6), 0), called = p => { const at = seat(p); return at === null ? 'new section' : at ? placeCalled(at) === planetName(p) ? 'its section' : `in “${placeCalled(at)}”` : 'main factory'; };
  return S.parts.map(p => { const sent = new Map(); for (const v of p.out) { const e = sent.get(v.item) || { rate: 0, to: [] }; e.rate += v.rate; e.to.push(planetName(v.to)); sent.set(v.item, e); } if (p.planet === S.at) { const e = sent.get(S.item) || { rate: 0, to: [] }; e.rate += S.rate; e.goal = true; sent.set(S.item, e); } const n = machines(p);
    return h('section', { class: p.planet }, h('h3', {}, face(p.planet), planetName(p.planet), h('small', {}, `${called(p.planet)}, ${fmt(n)} machine${n === 1 ? '' : 's'}`)),
      [...sent].map(([i, e]) => h('div', { class: 'goes' }, icon(i, itemName(i)), h('span', {}, `${itemName(i)}, ${rate(e.rate)}${per()}`, h('small', {}, [e.goal && 'What you asked for', e.to.length > 0 && 'to ' + e.to.join(' and ')].filter(Boolean).join(', '))),
        select(`Where ${itemName(i).toLowerCase()} is made`, p.planet, [...S.could[i].map(q => [q, planetName(q)]), ...(i === S.item ? [] : [['given', 'Supplied from elsewhere']])], v => move(i, v))))); });
}
const WAIT = 160;
export function openBuild() {
  /* The planet is this dialog's own until the factory is built. Inside a Planet section it is the section's. An empty factory or section follows the item to a planet that can make it, unless the planet was chosen by hand for that item. */
  const { s, id } = placeAt(doc(), level()), planets = D().planets, near = neighbours(doc(), level()), empty = !near.length, whole = id ? 'This section' : doc().outposts.some(g => g.planet) ? 'The main factory' : 'The whole factory'; let home = s.planet, planet = home, byHand = false, why = '', tried = '', other = null;
  const move = to => { planet = to; if (where) where.value = to; }, turn = h('div', { class: 'acts' });
  /* Items the user moved to a planet, and the plan over several planets while there is one. It takes a moment, so it waits until the typing stops. */
  let moved = {}, over = null, timer = 0; const split = h('div', { class: 'split' }), seat = p => empty && over && !over.parts.some(v => v.planet === planet) && p === over.at && seatOf(doc(), level(), p) === null ? '' : p === planet ? level() : seatOf(doc(), level(), p);
  const alone = (P, a) => P && !P.error && !Object.keys(moved).length && Object.keys(P.imports).every(i => a.given.includes(i)), wide = a => spread(D(), { ...s, planet }, { ...a, at: moved });
  const instead = a => { const key = [a.item, planet, ...a.given].join(); if (key !== tried) { tried = key; other = elsewhere(D(), { ...s, planet }, a); } return other; };
  const cannot = () => near.filter(n => !isSplitter(n) && nodeConfig(D(), n, s) && !nodeConfig(D(), n, { ...s, planet })).length;
  const where = app.mode === 'sa' && select('Planet', planet, Object.keys(planets).map(i => [i, planets[i].n]), v => { home = planet = v; byHand = true; check(); });
  const c = chosen[app.mode], note = h('p', { class: 'why', role: 'status' }), go = h('button', { class: 'main', type: 'submit' }, 'Build it'), chips = h('div', { class: 'chips' });
  const ask = () => { const v = parseLimit(speed.value); return c.item && v ? { item: c.item, rate: v / app.unit, given: c.given, last: app.last } : null; };
  const check = (now = false) => { clearTimeout(timer); over = null; const a = ask(); let P = a && plan(D(), { ...s, planet }, a), to = null, nowhere = ''; turn.replaceChildren();
    if (app.mode === 'sa' && a && !a.given.includes(a.item) && !alone(P, a)) {
      if (now !== true) { timer = setTimeout(() => check(true), WAIT); go.disabled = true; note.className = 'why'; note.textContent = 'Working out the planets…'; return; }
      const S = wide(a); if (S.error && P.error) nowhere = S.error; const one = !S.error && S.parts.length === 1 && S.parts[0].planet; if (S.error && Object.keys(moved).length) { split.replaceChildren(); go.disabled = true; note.className = 'warn'; note.textContent = S.error; turn.replaceChildren(h('button', { type: 'button', onclick: () => { moved = {}; check(true); } }, 'Undo the moves')); return; }
      /* All of it on one other planet: an empty factory just goes there. */
      if (one && one !== planet && empty && !byHand && !Object.keys(moved).length && seatOf(doc(), level(), one) === null) { const could = !P.error; move(one); P = plan(D(), { ...s, planet }, a); if (could) why = `On ${planets[one].n} nothing has to be brought in, so this is there. `; }
      else if (!S.error) { over = S; split.replaceChildren(...shareOut(S, seat, (i, v) => { if (v === 'given') { c.given.push(i); delete moved[i]; list(); } else moved = { ...moved, [i]: v }; check(true); }));
        go.disabled = false; note.className = 'why'; const left = Object.keys(S.brought).map(i => itemName(i).toLowerCase()); note.textContent = [S.parts.length > 1 ? `This takes ${S.parts.length} planets. Each becomes a tab, and goods fly between them.` : `This is made on ${planets[S.at].n}, in ${seat(S.at) === '' ? 'the main factory' : 'a section of its own'}.`, left.length ? `Brought in: ${left.join(', ')}.` : '', planet !== s.planet && !empty ? `${whole} moves to ${planets[planet].n}.` : ''].filter(Boolean).join(' ');
        if (one && P.error && !empty && !byHand && (to = instead(a))) turn.replaceChildren(h('button', { type: 'button', onclick: () => { move(to); byHand = true; check(true); go.focus(); } }, `Move ${id ? 'this section' : 'the main factory'} to ${planets[to].n} instead`)); return; }
    }
    split.replaceChildren(); if (P && P.error) to = instead(a);
    if (to && empty && !byHand) { move(to); P = plan(D(), { ...s, planet }, a); } else if (to) turn.replaceChildren(h('button', { type: 'button', onclick: () => { move(to); check(); go.focus(); } }, 'Switch to ' + planets[to].n)); go.disabled = !P || !!P.error; note.className = P && P.error ? 'warn' : 'why'; if (!a) { note.textContent = c.item ? 'Type a rate, such as 60.' : 'Name an item to see what it takes.'; return; } if (P.error) { note.textContent = nowhere || P.error; return; }
    const n = P.rows.reduce((s, r) => s + Math.ceil(r.machines - 1e-6), 0), from = Object.keys(P.imports).map(i => itemName(i).toLowerCase()); note.textContent = `${P.rows.length} step${P.rows.length > 1 ? "s" : ""}, ${fmt(n)} machine${n === 1 ? "" : "s"}. ${from.length ? 'Brought in: ' + from.join(', ') + '.' : 'Everything is made here.'}`;
    const lost = planet === s.planet ? 0 : cannot(); if (planet !== home) note.prepend(why || `${itemName(c.item)} cannot be made on ${planets[home].n}, so this is on ${planets[planet].n}. `); if (planet !== s.planet && !empty) note.append(` ${whole} moves to ${planets[planet].n}${lost ? `, where ${lost} of its machines cannot run` : ''}.`); };
  const list = () => { chips.replaceChildren(...c.given.map(i => h('button', { type: 'button', title: 'Build this too', 'aria-label': 'Remove ' + itemName(i), onclick: () => { c.given = c.given.filter(x => x !== i); list(); check(); } }, icon(i, itemName(i)), itemName(i), h('i', {}, '×')))); };
  const item = finder('Item', 'Processing unit', (i, e) => { c.item = i; e.value = itemName(i); move(home); byHand = false; why = ''; moved = {}; check(); speed.focus(); speed.select(); }), given = finder('Supplied from elsewhere', 'Add an item', (i, e) => { if (!c.given.includes(i)) c.given.push(i); e.value = ''; list(); check(); });
  const speed = h('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', value: amount, 'aria-label': 'Rate', oninput: () => { amount = speed.value; check(); } });
  item.input.value = c.item ? itemName(c.item) : ''; item.input.addEventListener('input', () => { c.item = ''; moved = {}; check(); });
  dialog.replaceChildren(h('form', { method: 'dialog', onsubmit: e => { e.preventDefault(); const a = ask(); if (!a) return; if (over) { buildSpread(over); dialog.close(); return; } const wrong = autoBuild({ ...a, planet, whole: !!why && planet !== home }); if (wrong) { note.className = 'warn'; note.textContent = wrong; } else dialog.close(); } },
    h('h2', {}, 'Auto-build'), h('label', { class: 'f' }, h('span', {}, 'Item'), item.input), item.res, h('label', { class: 'f' }, h('span', {}, 'Rate ' + per()), speed), where && field('Planet', where), h('label', { class: 'f' }, h('span', {}, 'From elsewhere'), given.input), given.res, chips, split, note, turn,
    h('p', { class: 'fine' }, `Uses the research${app.mode === 'sa' ? ' and quality' : ''} in Settings, and the machines you last chose.`), h('div', { class: 'acts' }, h('button', { type: 'button', onclick: () => dialog.close() }, 'Cancel'), go)));
  list(); check(); dialog.onclose = () => clearTimeout(timer); dialog.showModal(); item.input.focus(); item.input.select();
}
dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
