/* The one place the user's factory lives: a document per game, undo and redo, and autosave. */
import base from './data/base.json';
import sa from './data/sa.json';
import { clean, object, prune, trail } from './doc.js';

const KEY = 'factorio-canvas', DATA = { base, sa }, KEEP = 200;   // the old planner's "factorio-modeler" key is left alone
const num = (v, lo, hi, or) => typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : or;

let saved = {}; try { saved = object(JSON.parse(localStorage.getItem(KEY))); } catch (e) {}
const view = v => { v = object(v); return { x: num(v.x, -1e7, 1e7, 0), y: num(v.y, -1e7, 1e7, 0), k: num(v.k, 0.1, 2.5, 1) }; }, both = f => ({ base: f('base'), sa: f('sa') });
export const app = { mode: saved.mode === 'base' ? 'base' : 'sa', unit: saved.unit === 1 ? 1 : 60, theme: saved.theme === 'dark' ? 'dark' : 'light', last: object(saved.last), views: both(m => view(object(saved.views)[m])), at: both(m => String(object(saved.at)[m] || '')) };
const docs = both(m => clean(DATA[m], m, object(saved.docs)[m]));
const past = { base: [], sa: [] }, future = { base: [], sa: [] };
export const D = () => DATA[app.mode], doc = () => docs[app.mode], seeView = () => app.views[app.mode], itemName = i => (D().items[i] || { n: i }).n;
export const canUndo = () => past[app.mode].length > 0, canRedo = () => future[app.mode].length > 0;
/* The outpost being looked into, or '' for the whole factory. */
export const level = () => trail(doc(), app.at[app.mode]).length ? app.at[app.mode] : '';

const hears = []; export const listen = f => hears.push(f); const tell = () => hears.forEach(f => f());
let timer = 0; export function flush() { clearTimeout(timer); timer = 0; try { localStorage.setItem(KEY, JSON.stringify({ v: 1, ...app, docs })); } catch (e) {} }
export const saveSoon = () => { if (!timer) timer = setTimeout(flush, 250); };
addEventListener('pagehide', flush);

/* Every edit goes through here. Edits sharing a tag, such as each key typed into one field, become one undo step until seal(). */
let open = null; export const seal = () => { open = null; };
export function change(edit, tag = null) {
  const m = app.mode, next = structuredClone(docs[m]); edit(next); prune(D(), next);
  if (JSON.stringify(next) === JSON.stringify(docs[m])) return false;
  if (!tag || tag !== open) { past[m].push(docs[m]); if (past[m].length > KEEP) past[m].shift(); }
  open = tag; future[m] = []; docs[m] = next; saveSoon(); tell(); return true;
}
const step = (a, b) => { const m = app.mode; if (!a[m].length) return; b[m].push(docs[m]); docs[m] = a[m].pop(); seal(); saveSoon(); tell(); };
export const undo = () => step(past, future), redo = () => step(future, past);
/* Choices about the window, not the factory: not undoable. */
export function setApp(o) { seal(); Object.assign(app, o); saveSoon(); tell(); }
