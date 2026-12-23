import { D, nm, ui } from '../state.js';
import { $, esc, rate, up } from '../format.js';

/* Left to right flow: raw materials on the left, your targets on the right. */
export function graph(R) {
  const nodes = R.rows.map(r => ({ id: r.id, t: r.name, s: r.machines ? up(r.machines) + ' × ' + D().machines[r.cfg.mid].n : '', ins: r.ins, outs: r.outs, d: r.depth + 1, c: '#383633' }));
  for (const i in R.imports) nodes.push({ id: 'in:' + i, t: nm(i), s: 'brought in, ' + rate(R.imports[i]), ins: [], outs: [[i, R.imports[i]]], d: 0, c: '#24384a' });
  for (const i in R.targets) nodes.push({ id: 'out:' + i, t: nm(i), s: rate(R.targets[i]) + (ui.unit === 60 ? ' per min' : ' per sec'), ins: [[i, R.targets[i]]], outs: [], d: 0, c: '#5a3d14' });
  const E = []; for (const a of nodes) for (const [i, v] of a.outs) for (const b of nodes) for (const [j, u] of b.ins) if (i === j && a !== b) E.push({ a, b, i, v: u * v / R.items[i].made });
  /* Longest path back from the targets, ignoring edges that close a loop, so material only flows right except in real loops. */
  const into = new Map(nodes.map(n => [n, []])), state = new Map(), order = []; E.forEach(e => into.get(e.b).push(e));
  const walk = n => { state.set(n, 1); for (const e of into.get(n)) { if (state.get(e.a) === 1) e.back = true; else if (!state.has(e.a)) walk(e.a); } state.set(n, 2); order.push(n); };
  nodes.filter(n => n.id.startsWith('out:')).forEach(walk); nodes.forEach(n => { if (!state.has(n)) walk(n); });
  nodes.forEach(n => n.d = n.id.startsWith('out:') ? 0 : 1); order.reverse().forEach(n => into.get(n).forEach(e => { if (!e.back) e.a.d = Math.max(e.a.d, n.d + 1); }));
  const W = 190, H = 42, GX = 90, GY = 16, L = []; nodes.forEach(n => (L[n.d] = L[n.d] || []).push(n)); for (let k = 0; k < L.length; k++) L[k] = L[k] || [];
  for (let s = 0; s < 6; s++) { L.forEach(l => l.forEach((n, k) => n.y = k - l.length / 2)); L.forEach(l => { l.forEach(n => { const q = E.filter(e => e.a === n || e.b === n).map(e => (e.a === n ? e.b : e.a).y); n.w = q.length ? q.reduce((x, y) => x + y, 0) / q.length : n.y; }); l.sort((a, b) => a.w - b.w); }); }
  const tall = Math.max(...L.map(l => l.length)), hh = tall * (H + GY) + 40, ww = L.length * (W + GX) - GX + 40;
  L.forEach((l, k) => l.forEach((n, j) => { n.x = 20 + (L.length - 1 - k) * (W + GX); n.y = hh / 2 + (j - l.length / 2) * (H + GY) + GY / 2; }));
  const big = Math.max(...E.map(e => e.v), 1e-9), cut = s => s.length > 27 ? s.slice(0, 26) + '…' : s;
  $('#graph').innerHTML = `<svg width="${ww}" height="${hh}" role="img" aria-label="Production flow">` + E.map(e => { const x1 = e.a.x + W, y1 = e.a.y + H / 2, x2 = e.b.x, y2 = e.b.y + H / 2, k = Math.max(40, Math.abs(x2 - x1) / 2); return `<path class="e" data-a="${esc(e.a.id)}" data-b="${esc(e.b.id)}" stroke-width="${(1 + 7 * Math.sqrt(e.v / big)).toFixed(1)}" d="M${x1} ${y1}C${x1 + k} ${y1} ${x2 - k} ${y2} ${x2} ${y2}"><title>${esc(nm(e.i))}: ${rate(e.v)}</title></path>`; }).join('') + nodes.map(n => `<g class="n" data-n="${esc(n.id)}"><title>${esc(n.t)}</title><rect x="${n.x}" y="${n.y}" width="${W}" height="${H}" rx="4" fill="${n.c}" stroke="#6a645c"/><text x="${n.x + 9}" y="${n.y + (n.s ? 17 : 26)}">${esc(cut(n.t))}</text><text class="s" x="${n.x + 9}" y="${n.y + 33}">${esc(cut(n.s))}</text></g>`).join('') + '</svg>'; $('#graph').scrollLeft = 1e6;
}

$('#graph').addEventListener('mouseover', e => { const g = e.target.closest('.n'), id = g && g.dataset.n; document.querySelectorAll('#graph .e').forEach(p => { const hot = id && (p.dataset.a === id || p.dataset.b === id); p.classList.toggle('hot', !!hot); p.classList.toggle('faint', !!id && !hot); }); });
