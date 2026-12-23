/* The menu bar explains itself: one sentence for whatever is pointed at or focused, and the same for screen readers. */
import { $, h } from './format.js';
import { app } from './store.js';
import { isPack } from './games.js';
import { off, sentence } from './words.js';

const WAIT = 450, STILL = 300, bar = $('header'), tip = h('div', { id: 'tip', 'aria-hidden': 'true', hidden: true }), said = h('div', { hidden: true }); document.body.append(tip, said);
const idOf = b => b.dataset.v || b.id, all = [...bar.querySelectorAll('button')].map(b => { const t = h('span', { id: 'tip-' + idOf(b) }); said.append(t); b.setAttribute('aria-describedby', t.id); return [b, t]; });
let over = null, timer = 0, left = -Infinity;
function show(b) {
  over = b; tip.textContent = $('#tip-' + CSS.escape(idOf(b))).textContent; at(b);
}
function at(b) {
  tip.hidden = false; const r = b.getBoundingClientRect(), w = tip.offsetWidth, below = r.bottom + 6;
  tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px'; tip.style.top = (below + tip.offsetHeight + 8 > innerHeight ? Math.max(8, r.top - tip.offsetHeight - 6) : below) + 'px';
}
function hide() { clearTimeout(timer); if (!tip.hidden) left = performance.now(); tip.hidden = true; over = null; }
/* Wait a little for the first one. Going on to the next button shows its own at once. */
const soon = b => { const now = !tip.hidden || performance.now() - left < STILL; clearTimeout(timer); if (now) show(b); else timer = setTimeout(show, WAIT, b); };
bar.addEventListener('pointerover', e => { const b = e.target.closest('button'); if (b && b !== over && e.pointerType !== 'touch') soon(b); });
bar.addEventListener('pointerout', e => { const b = e.target.closest('button'); if (b && !b.contains(e.relatedTarget)) hide(); });
bar.addEventListener('focusin', e => { if (e.target.matches('button:focus-visible')) soon(e.target); }); bar.addEventListener('focusout', hide);
/* Using a button, or Escape, puts it away until the next time. */
bar.addEventListener('pointerdown', hide); bar.addEventListener('click', hide); addEventListener('keydown', e => { if (e.key === 'Escape') hide(); }, true); addEventListener('resize', hide); addEventListener('blur', hide);

/* In a mod pack every picture is a tile, so what the pointer would be told by a title, the keyboard is told too. */
addEventListener('focusin', e => { const t = isPack(app.mode) && !bar.contains(e.target) && e.target.matches(':focus-visible') && e.target.matches('#stage [title], #panel [title]') && e.target; if (!t) return; over = null; tip.textContent = t.title; at(t); });
addEventListener('focusout', e => { if (!bar.contains(e.target)) hide(); }); addEventListener('keydown', () => { if (!over && !tip.hidden) hide(); }, true); addEventListener('pointerdown', () => { if (!over && !tip.hidden) hide(); }, true);

/* now: what there is at the moment, as in words.js. A button that can do nothing stays reachable, so that it can say why. */
export function explain(now) { for (const [b, t] of all) { t.textContent = sentence(idOf(b), now); if (off(idOf(b), now)) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled'); } if (over) show(over); }
