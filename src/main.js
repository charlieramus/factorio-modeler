import './style.css';
import { D, app, canRedo, canUndo, change, doc, level, listen, redo, seal, setApp, undo } from './store.js';
import { GRID, clean } from './doc.js';
import { addAt, busy, copy, draw, duplicate, enter, fit, focusNode, groupPicked, leave, nudge, onPick, paste, pick, picked, picturedLink, remove, splitHere, typeLimit, tidy, ungroupPicked, zoom } from './canvas.js';
import { openBuild } from './build.js';
import { openSettings, showPanel } from './panel.js';
import { pickerOpen } from './picker.js';
import { example } from './example.js';
import { $ } from './format.js';

function bar() {
  document.documentElement.dataset.theme = app.theme; $('#undo').disabled = !canUndo(); $('#redo').disabled = !canRedo(); $('#clear').disabled = $('#fit').disabled = $('#tidy').disabled = !doc().nodes.length; $('#theme').textContent = app.theme === 'dark' ? 'Light' : 'Dark';
  for (const [id, v] of [['mode', app.mode], ['unit', app.unit]]) for (const b of $('#' + id).children) b.setAttribute('aria-pressed', b.dataset.v === String(v));
}
const all = () => { draw(); bar(); showPanel(); }; listen(all); onPick(showPanel);
const middle = () => { const b = $('#stage').getBoundingClientRect(); return [b.left + b.width / 2 - 150, b.top + b.height / 3]; };
const act = { undo, redo, tidy, fit: () => fit(), auto: openBuild, auto2: openBuild, options: openSettings, add: () => addAt(...middle()), split: () => { const [x, y] = middle(); splitHere(x + 150, y); }, theme: () => setApp({ theme: app.theme === 'dark' ? 'light' : 'dark' }),
  clear: () => { pick([]); change(d => { d.nodes = []; d.links = []; d.outposts = []; }); seal(); }, example: () => { change(d => { const e = clean(D(), app.mode, example); d.nodes = e.nodes; d.links = e.links; }); seal(); fit(); } };
document.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.parentElement.id === 'mode') { pick([]); setApp({ mode: b.dataset.v }); } else if (b.parentElement.id === 'unit') setApp({ unit: +b.dataset.v }); else if (act[b.id]) act[b.id](); });

document.addEventListener('keydown', e => {
  if (busy() || pickerOpen() || document.querySelector('dialog[open]')) return; const k = e.key.toLowerCase(), cmd = e.ctrlKey || e.metaKey, t = e.target, limit = t.classList.contains('limit'), typing = t.matches('input, select') && !limit;
  if (cmd && (k === 'z' || k === 'y')) { e.preventDefault(); if (limit) { const id = t.closest('.node').dataset.id; focusNode(id); } return k === 'y' || e.shiftKey ? redo() : undo(); }
  if (typing || limit) return;
  const go = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k];
  if (cmd && k === 'a') pick([...doc().outposts, ...doc().nodes].filter(n => n.in === level()).map(n => n.id)); else if (cmd && k === 'c') { if (!picked.size || String(getSelection())) return; copy(); } else if (cmd && k === 'x') { copy(); if (picked.size) remove(); } else if (cmd && k === 'v') paste(); else if (cmd && k === 'd') duplicate();
  else if (cmd || e.altKey) return; else if (k === 'delete' || k === 'backspace') { if (!picked.size && !picturedLink) return; remove(); } else if (k === 'escape') { if (picked.size || picturedLink) pick([]); else leave(); } else if (k === 'g') e.shiftKey ? ungroupPicked() : groupPicked(); else if (k === 's') act.split(); else if (k === 'b') openBuild(); else if (k === 't') tidy(); else if (go && picked.size) nudge(go[0] * GRID * (e.shiftKey ? 5 : 1), go[1] * GRID * (e.shiftKey ? 5 : 1));
  else if (/^[0-9.]$/.test(k) && picked.size === 1) typeLimit(k); else if (k === 'enter' && t.classList.contains('node')) { if (t.dataset.id[0] === 'g') enter(t.dataset.id); else if (t.querySelector('.limit')) t.querySelector('.limit').focus(); else return; } else if (k === 'n' || k === '/') act.add(); else if (k === 'f') fit(); else if (k === '+' || k === '=') zoom(1.2); else if (k === '-') zoom(1 / 1.2); else return;
  e.preventDefault();
});
all();
