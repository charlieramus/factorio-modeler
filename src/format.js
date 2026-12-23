import { app, seal } from './store.js';

export const $ = s => document.querySelector(s);
/* Build an element. Text is always set as text, never as HTML. */
export function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const k in props) { const v = props[k]; if (v === null || v === undefined || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'class') e.className = v; else if (k === 'value') e.value = v; else e.setAttribute(k, v === true ? '' : v); }
  e.append(...kids.flat(Infinity).filter(k => k !== null && k !== undefined && k !== false)); return e;
}
export const fmt = v => { const a = Math.abs(v); return !a ? '0' : a < 0.01 ? String(+v.toPrecision(2)) : a >= 1e4 ? Math.round(v).toLocaleString('en-US') : (+v.toFixed(a >= 1e3 ? 1 : 2)).toLocaleString('en-US'); };
export const rate = v => fmt(v * app.unit), per = () => app.unit === 60 ? '/min' : '/s';
export const power = k => k >= 1e6 ? fmt(k / 1e6) + ' GW' : k >= 1e3 ? fmt(k / 1e3) + ' MW' : fmt(k) + ' kW';
/* "2", "1.5", "1/2" or blank. Undefined means it cannot be read. */
export function parseLimit(t) {
  const s = t.trim().replace(',', '.'); if (!s) return null; const m = /^(\d*\.?\d+|\d+\.)(?:\s*\/\s*(\d*\.?\d+))?$/.exec(s); if (!m) return undefined;
  const v = +m[1] / (m[2] === undefined ? 1 : +m[2]); return Number.isFinite(v) && v <= 1e9 ? v : undefined;
}
export const field = (label, e) => h('label', { class: 'f' }, h('span', {}, label), e);
/* A number box. On leaving it, it shows what was really set. */
export const number = (label, value, max, onset, min = 0) => h('input', { type: 'number', min, max, step: 'any', value, 'aria-label': label, oninput: e => { const v = +e.target.value; if (e.target.value !== '' && Number.isFinite(v) && v >= 0) onset(Math.min(max, v)); }, onblur: e => { e.target.value = value; seal(); } });
export const select = (label, value, options, onchange) => { const e = h('select', { 'aria-label': label, onchange: () => onchange(e.value) }, options.map(([v, t]) => h('option', { value: v }, t))); e.value = String(value); return e; };
