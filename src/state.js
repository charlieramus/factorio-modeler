/* What the user has chosen, kept in the browser between visits. */
import base from './data/base.json';
import sa from './data/sa.json';
import { defaults } from './solver.js';

const KEY = 'factorio-modeler', DATA = { base, sa };
let saved = {}; try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
export const ui = Object.assign({ mode: 'sa', unit: 60, view: 'table' }, saved.ui);
const plans = { base: { ...defaults('base'), ...(saved.base || {}) }, sa: { ...defaults('sa'), ...(saved.sa || {}) } };
export const D = () => DATA[ui.mode];
export const P = () => plans[ui.mode];
export const nm = i => (D().items[i] || { n: i }).n;
export const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ ui, ...plans })); } catch (e) {} };
