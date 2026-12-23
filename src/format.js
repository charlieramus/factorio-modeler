import { ui } from './state.js';

export const $ = s => document.querySelector(s);
export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const fmt = v => { const a = Math.abs(v); return a >= 1e4 ? Math.round(v).toLocaleString('en-US') : a >= 100 ? v.toFixed(0) : a >= 10 ? +v.toFixed(1) + '' : a >= 0.01 || !a ? +v.toFixed(2) + '' : v.toPrecision(2); };
export const rate = v => fmt(v * ui.unit), power = k => k >= 1e6 ? fmt(k / 1e6) + ' GW' : k >= 1e3 ? fmt(k / 1e3) + ' MW' : fmt(k) + ' kW', up = v => Math.ceil(v - 1e-6);
export const opt = (v, t, sel) => `<option value="${esc(v)}"${String(v) === String(sel) ? ' selected' : ''}>${esc(t)}</option>`;
