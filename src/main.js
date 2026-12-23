import './style.css';
import { gameMark, gameName, isPack } from './games.js';
import { D, app, building, canRedo, canUndo, change, current, doc, held, level, listen, newTab, onTrouble, redo, retry, seal, setApp, setGame, undo } from './store.js';
import { GRID, clean, things } from './doc.js';
import { addAt, addNote, autoBuild, busy, copy, draw, duplicate, enter, fit, flipCount, focusNode, groupPicked, leave, nudge, onPick, paste, pick, picked, picturedBend, picturedLink, remove, roundAll, say, splitHere, stageBox, tidy, typeLimit, ungroupPicked, writeNote, zoom } from './canvas.js';
import { openBuild } from './build.js';
import { openSettings, showPanel } from './panel.js';
import { openBuildSettings } from './buildsettings.js';
import { copyLoad, pasteLoad } from './fitting.js';
import { seen, onSettled } from './buildside.js';
import { onRates } from './rates.js';
import { drawBuild, fitBuild, onChoose, zoomBuild } from './buildview.js';
import { handKey, pasteHere, showHand } from './hand.js';
import { showSide, sideOver, toggleSide } from './side.js';
import { pickerOpen } from './picker.js';
import { choosePack, menuOpen, newBuild, openFile, openMenu, readAddress, saveFile, savePicture, shareLink, showTabs } from './tabs.js';
import { showPlanet } from './badge.js';
import { looksLike, openBlueprint, openString } from './open.js';
import { openExport } from './export.js';
import { startBuild, startPlan } from './beside.js';
import { example } from './example.js';
import { openHelp, showStart } from './start.js';
import { explain } from './tips.js';
import { $, h } from './format.js';
import { HELD } from './words.js';

function bar() {
  document.documentElement.dataset.theme = app.theme; $('#theme').textContent = app.theme === 'dark' ? 'Light' : 'Dark'; document.title = current().name + ' · Factorio Modeler';
  for (const [id, v] of [['mode', app.mode], ['unit', app.unit]]) for (const b of $('#' + id).children) b.setAttribute('aria-pressed', b.dataset.v === String(v));
  const b = building(); document.documentElement.dataset.kind = b ? 'build' : 'plan'; document.documentElement.dataset.game = app.mode; explain({ undo: canUndo(), redo: canRedo(), any: b ? seen().list.length > 0 : things(doc()).length > 0, machines: !b && doc().nodes.length > 0, dark: app.theme === 'dark', sa: app.mode === 'sa', build: b, held: !!held() }); showStart(pack());
  const p = $('#packs'), on = isPack(app.mode); p.replaceChildren(h('span', { class: 'full' }, on ? gameName(app.mode) : 'Mod packs'), h('span', { class: 'brief', 'aria-hidden': 'true' }, on ? gameMark(app.mode) : 'Mods'), ' ▾'); p.setAttribute('aria-label', on ? gameName(app.mode) : 'Mod packs'); p.setAttribute('aria-pressed', String(on));
}
/* In place of the canvas while the open plan cannot be read: its mod pack is on its way, did not arrive, or is one this version does not know. */
let shown = ''; function showHeld() {
  const why = held(), now = why && why + ' ' + app.mode; $('#held').hidden = !why; if (now === shown) return; shown = now; if (!why) return $('#held').replaceChildren(); const [title, text, act] = HELD[why](gameName(app.mode));
  $('#held').replaceChildren(...[h('h2', { class: why === 'wait' && 'late' }, title), text && h('p', {}, text), act && h('button', { type: 'button', onclick: why === 'newer' ? () => location.reload() : retry }, act)].filter(Boolean));
}
const panes = () => { showSide(); showPanel(); }, all = () => { const b = building(); $('#stage').hidden = b || !!held(); showHeld(); $('#site').hidden = !b; if (b) drawBuild(); else draw(); showHand(); bar(); showTabs(); showPlanet(); panes(); }; listen(all); onPick(panes); onChoose(panes); onSettled(() => { panes(); drawBuild(); }); onRates(() => { if (building()) { panes(); drawBuild(); } }); addEventListener('resize', showPanel); onTrouble(t => say(t.kind === 'build' ? `Your browser has no room to save “${t.name}”, so it is lost when you close the page. Use File, then Save as a file.` : 'Your browser refused to save this, so it is lost when you close the page. Use File, then Save as a file.'));
const middle = () => { const b = stageBox(); return [b.left + b.width / 2 - 150, b.top + b.height / 3]; };
const clear = () => { pick([]); change(d => { d.nodes = []; d.links = []; d.outposts = []; d.notes = []; }); seal(); };
const KEYS = [['N or double-click', 'Add a recipe'], ['B', 'Auto-build'], ['S', 'Splitter, or put one into the selected link'], ['0 to 9', 'Type a limit for the selected machine'], ['M', 'Count the limit in machines or items'], ['Enter', 'Edit the limit, open an outpost, write in a note'], ['R, Shift+R', 'Round up the selection or everything, or undo it'], ['G, Shift+G', 'Group into an outpost, ungroup'], ['Esc', 'Clear the selection, then leave the outpost'], ['L, A', 'Add a note, add an area around the selection'], ['T', 'Tidy the selection or everything'], ['I', 'Open or close the stats'], ['F, +, −', 'Fit, zoom in, zoom out'], ['Right-drag, Shift+drag', 'Draw a box to select. Shift with the right button adds'], ['Ctrl+A', 'Select all'], ['Arrows, Shift+arrows', 'Move the selection'], ['Ctrl+C, X, V, D', 'Copy, cut, paste, duplicate'], ['Ctrl+V', 'Open a copied blueprint string in a new tab'], ['Shift+C, Shift+V', 'Copy a loadout, paste it onto the selection'], ['Drag a link’s label', 'Bend the link there'], ['Double-click a link', 'Add a waypoint there'], ['Delete', 'Delete the selection, link or waypoint'], ['Ctrl+Z, Ctrl+Y', 'Undo, redo'], ['?', 'This list']];
/* What works on a build. */
const BUILD_KEYS = [['E', 'Pick a building'], ['1 to 0', 'Take up what is in the quick bar'], ['Shift+1 to 0', 'Keep what you hold, or point at, in that slot'], ['Q', 'Take up what is under the cursor, or put away what you hold'], ['Click, Enter', 'Place what you hold, or select a building. Enter again picks its recipe'], ['Drag, Shift+arrows', 'Lay a line of what you hold, or select several'], ['Ctrl+click', 'Add to the selection, or take from it'], ['Drag a selection, M', 'Move it'], ['Ctrl+C, X, V', 'Copy, cut, paste. A blueprint string works too'], ['U, Shift+U', 'One tier up, or down'], ['Shift+right-click, Shift+C', 'Copy the settings of a building'], ['Shift+click, Shift+V', 'Paste them onto another'], ['R, Shift+R', 'Turn what you hold or point at, and turn it back'], ['H, V', 'Mirror left to right, or top to bottom'], ['Right-drag', 'Remove'], ['Delete, X', 'Remove what is selected'], ['Arrows, Ctrl+arrows', 'Move the keyboard’s cursor by 1 or 5 tiles'], ['W A S D, middle-drag, Space+drag', 'Move around'], ['Scroll, +, −', 'Zoom in, zoom out'], ['F', 'Fit'], ['Esc', 'Put away what you hold, then clear the selection'], ['I', 'Open or close the list of buildings and problems'], ['Ctrl+Z, Ctrl+Y', 'Undo, redo'], ['?', 'This list']];
/* The open mod pack's data, once it is here. */
const pack = () => isPack(app.mode) && !held() && D();
const openKeys = () => openHelp(building() ? BUILD_KEYS : KEYS, pack());
const newOnes = [['New plan', () => { newTab(); fit(); }], ['New build, base game', () => newBuild('base')], ['New build, Space Age', () => newBuild('sa')]];
const act = { undo, redo, tidy, fit: () => building() ? fitBuild() : fit(), auto: openBuild, auto2: openBuild, paste2: openBlueprint, build2: () => newBuild(isPack(app.mode) ? 'base' : app.mode), options: () => building() ? openBuildSettings() : openSettings(), options2: openSettings, help: openKeys, help2: openKeys, add: () => addAt(...middle()), split: () => { const [x, y] = middle(); splitHere(x + 150, y); }, note: () => addNote(false, ...middle()), area: () => addNote(true, ...middle()), theme: () => setApp({ theme: app.theme === 'dark' ? 'light' : 'dark' }),
  file: () => openMenu($('#file'), [...newOnes, ['Open a blueprint', openBlueprint], ['Open a file', openFile], ...(building() ? [{ head: 'This build' }, ['Copy blueprint', openExport], ['Make a plan from this', startPlan]] : [{ head: 'This plan' }, ...(isPack(app.mode) ? [] : [['Start a build from this', () => { if (startBuild()) toggleSide(true); }]])]), ['Copy share link', shareLink], ['Save as a file', saveFile], ['Save as a picture', savePicture], ...(building() ? [] : [['Clear this plan', clear]])]), example: () => { if (isPack(app.mode)) { const wrong = autoBuild({ item: 'electronic-circuit', rate: 1, given: [], last: {}, planet: doc().settings.planet }); if (wrong) say(wrong); return; } change(d => { const e = clean(D(), app.mode, example); d.nodes = e.nodes; d.links = e.links; }); seal(); fit(); } };
document.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !b.parentElement || b.getAttribute('aria-disabled') || (building() && b.closest('.plan'))) return; if (b.id === 'packs') choosePack(b); else if (b.parentElement.id === 'mode') setGame(b.dataset.v); else if (b.parentElement.id === 'unit') setApp({ unit: +b.dataset.v }); else if (act[b.id]) act[b.id](); });

document.addEventListener('keydown', e => {
  if (busy() || pickerOpen() || menuOpen() || document.querySelector('dialog[open]')) return; const k = e.key.toLowerCase(), cmd = e.ctrlKey || e.metaKey, t = e.target, limit = t.classList.contains('limit'), text = t.tagName === 'TEXTAREA', typing = t.matches('input:not([type=checkbox]), select, textarea') && !limit;
  if (cmd && (k === 'z' || k === 'y')) { e.preventDefault(); if (limit || text) { const id = t.closest('.node')?.dataset.id; if (!id) return; focusNode(id); } return k === 'y' || e.shiftKey ? redo() : undo(); }
  if (typing || limit) return; if (held()) { if (k === '?') { openKeys(); e.preventDefault(); } return; }
  const go = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k];
  if (building()) { if (e.altKey) return; if (k === 'escape' && sideOver()) toggleSide(false); else if (!handKey(e)) { if (cmd) return; if (k === 'f') fitBuild(); else if (k === '+' || k === '=') zoomBuild(1.2); else if (k === '-') zoomBuild(1 / 1.2); else if (k === 'i') toggleSide(); else if (k === '?') openKeys(); else return; } return e.preventDefault(); }
  if (cmd && k === 'a') pick(things(doc()).filter(n => n.in === level()).map(n => n.id)); else if (cmd && k === 'c') { if (!picked.size || String(getSelection())) return; copy(); } else if (cmd && k === 'x') { copy(); if (picked.size) remove(); } else if (cmd && k === 'd') duplicate();
  else if (cmd || e.altKey) return; else if (k === 'delete' || k === 'backspace') { if (!picked.size && !picturedLink) return; remove(); } else if (k === 'i') toggleSide(); else if (k === 'escape') { if (sideOver()) toggleSide(false); else if (picked.size || picturedLink) pick([]); else leave(); } else if (k === 'g') e.shiftKey ? ungroupPicked() : groupPicked(); else if (k === 's') act.split(); else if (k === 'b') openBuild(); else if (k === 'r') roundAll(!e.shiftKey); else if (k === 'm') flipCount(); else if (k === 'c' && e.shiftKey) copyLoad(); else if (k === 'v' && e.shiftKey) pasteLoad(); else if (k === 'l') act.note(); else if (k === 'a') act.area(); else if (k === '?') openKeys(); else if (k === 't') tidy(); else if (go && (picked.size || picturedBend !== null)) nudge(go[0] * GRID * (e.shiftKey ? 5 : 1), go[1] * GRID * (e.shiftKey ? 5 : 1));
  else if (/^[0-9.]$/.test(k) && picked.size === 1) typeLimit(k); else if (k === 'enter' && t.classList.contains('node')) { if (t.dataset.id[0] === 'g') enter(t.dataset.id); else if (t.dataset.id[0] === 't') writeNote(t.dataset.id); else if (t.querySelector('.limit')) t.querySelector('.limit').focus(); else return; } else if (k === 'n' || k === '/') act.add(); else if (k === 'f') fit(); else if (k === '+' || k === '=') zoom(1.2); else if (k === '-') zoom(1 / 1.2); else return;
  e.preventDefault();
});
/* A blueprint string opens wherever it is pasted, except into a text field, and in a build it goes in the hand. Anything else pastes what was copied. */
document.addEventListener('paste', e => {
  if (busy() || pickerOpen() || menuOpen() || document.querySelector('dialog[open]') || (e.target.closest && e.target.closest('input, select, textarea'))) return; const text = e.clipboardData ? e.clipboardData.getData('text/plain') : '';
  e.preventDefault(); if (building()) pasteHere(text, looksLike(text)); else if (looksLike(text)) openString(text); else if (!held()) paste();
});
all();
readAddress();
