/* The open level as a PNG, drawn from the same shapes as the canvas. */
import { D, itemName } from './store.js';
import { sceneParts } from './canvas.js';
import { CELL, COUNT } from './layout.js';
import { paintIcon, sheetReady } from './icons.js';

const MOST = 8000, EDGE = 70, FONT = 'Verdana,"DejaVu Sans",sans-serif';
export async function picture() {
  await sheetReady(); const { views, wires } = sceneParts(), vs = [...views.values()], css = getComputedStyle(document.documentElement), ink = k => css.getPropertyValue('--' + k).trim();
  const x0 = Math.min(...vs.map(v => v.x)) - EDGE, y0 = Math.min(...vs.map(v => v.y)) - EDGE, w = Math.max(...vs.map(v => v.x + v.s.w)) + EDGE - x0, h = Math.max(...vs.map(v => v.y + v.s.h)) + EDGE - y0, k = Math.min(2, MOST / w, MOST / h);
  const e = document.createElement('canvas'); e.width = Math.ceil(w * k); e.height = Math.ceil(h * k); const c = e.getContext('2d'); if (!c) return null;
  c.fillStyle = ink('ground'); c.fillRect(0, 0, e.width, e.height); c.scale(k, k); c.translate(-x0, -y0); c.textBaseline = 'middle';
  const name = i => (D().machines[i] || D().modules[i] || { n: itemName(i) }).n, text = (t, x, y, o = {}) => { c.font = `${o.weight || 700} ${o.size || 12}px ${FONT}`; c.textAlign = o.align || 'center'; c.fillStyle = ink(o.ink || 'ink'); c.fillText(t, x, y, o.max); };
  const lines = (t, x, y, max, high, weight) => { c.font = `${weight} 13px ${FONT}`; c.textAlign = 'left'; c.fillStyle = ink('ink'); let at = y; for (const para of t.split('\n')) { let line = ''; for (const word of para.split(' ')) { const next = line ? line + ' ' + word : word; if (line && c.measureText(next).width > max) { if (at < y + high) c.fillText(line, x, at); at += 18; line = word; } else line = next; } if (at < y + high) c.fillText(line, x, at); at += 18; } };
  for (const v of vs.filter(q => q.kind === 'note')) { const s = getComputedStyle(v.el); c.fillStyle = s.backgroundColor; c.fillRect(v.x, v.y, v.s.w, v.s.h); c.strokeStyle = s.borderTopColor; c.lineWidth = 1; c.strokeRect(v.x, v.y, v.s.w, v.s.h); lines(v.text.value, v.x + 8, v.y + 15, v.s.w - 16, v.s.h - 12, v.el.classList.contains('area') ? 700 : 400); }
  for (const { line, w: l } of wires.values()) { c.strokeStyle = ink(l.first ? 'first' : 'line'); c.lineWidth = l.first ? 4 : 2; c.setLineDash(l.from && l.to ? [] : [5, 4]); c.stroke(new Path2D(line.getAttribute('d'))); } c.setLineDash([]);
  for (const { at: [x, y], w: l, num, belt, first } of wires.values()) { c.font = `700 12px ${FONT}`; const a = c.measureText(num.textContent).width; c.font = `400 10px ${FONT}`; const b = belt.textContent ? c.measureText(belt.textContent).width + 4 : 0, f = l.first ? 22 : 0, wide = 26 + a + b + f; c.fillStyle = ink('ground'); c.fillRect(x - wide / 2, y - 10, wide, 20); paintIcon(c, l.item, itemName(l.item), x - wide / 2, y - 10, 20); text(num.textContent, x - wide / 2 + 23, y, { align: 'left', ink: l.first ? 'first' : 'ink' }); if (b) text(belt.textContent, x - wide / 2 + 27 + a, y, { align: 'left', size: 10, weight: 400, ink: belt.classList.contains('over') ? 'warn' : 'dim' }); if (f) text('1st', x + wide / 2 - 2, y, { align: 'right', size: 10, ink: 'first' }); }
  for (const v of vs.filter(q => q.kind !== 'note')) { const { x, y, s, p } = v, left = p.ins.length ? CELL : 0; c.fillStyle = ink('node'); c.fillRect(x, y, s.w, s.h);
    for (const [l, cx, side] of [[p.ins, x, 'miss'], [p.outs, x + s.w - CELL, 'spare']]) l.forEach((q, j) => { const hh = s.body / l.length, cy = y + j * hh; if (q.open) { c.fillStyle = ink(side); c.fillRect(cx, cy, CELL, hh); } if (q.item) { c.globalAlpha = q.open || q.linked ? 1 : 0.35; paintIcon(c, q.item, itemName(q.item), cx + 4, cy + hh / 2 - 14, 28); c.globalAlpha = 1; } });
    if (v.title) text(v.title.textContent, x + left + s.mid / 2, y + s.body / 2, { max: s.mid - 8 }); else paintIcon(c, v.face, name(v.face), x + left + s.mid / 2 - 28, y + s.body / 2 - 28, 56);
    if (v.mods) paintIcon(c, v.mods, name(v.mods), x + left + s.mid - 24, y + s.body - 22, 22); text(v.count.textContent, x + s.w / 2, y + s.body + COUNT / 2 - 1);
    if (v.input) { c.fillStyle = ink('strip'); c.fillRect(x, y + s.h - 24, s.w, 24); if (v.aim) paintIcon(c, v.aim, itemName(v.aim), x + 2, y + s.h - 22, 20); else text('×', x + 12, y + s.h - 12, { size: 13, weight: 400, ink: 'dim' }); text(v.unit.textContent, x + s.w - 3, y + s.h - 12, { align: 'right', size: 9, weight: 400, ink: 'dim' }); text(v.input.value || v.input.placeholder, x + s.w / 2, y + s.h - 12, v.input.value ? { weight: v.input.classList.contains('under') ? 400 : 700 } : { size: 10, weight: 400, ink: 'warn' }); }
    c.strokeStyle = ink('edge'); c.lineWidth = 2; c.strokeRect(x - 1, y - 1, s.w + 2, s.h + 2); if (v.kind === 'outpost') c.strokeRect(x - 5, y - 5, s.w + 10, s.h + 10);
    for (const [l, side] of [[p.ins, 'in'], [p.outs, 'out']]) l.forEach((q, j) => { const t = v.tags[side + q.key][1].textContent; if (t) text(t, side === 'in' ? x - 6 : x + s.w + 6, y + (j + 0.5) * s.body / l.length, { align: side === 'in' ? 'right' : 'left' }); }); }
  text('Made with Factorio Modeler, an unofficial fan project. Factorio art © Wube Software Ltd.', x0 + 12, y0 + h - 14, { align: 'left', size: 10, weight: 400, ink: 'dim' });
  return new Promise(done => e.toBlob(done, 'image/png'));
}
