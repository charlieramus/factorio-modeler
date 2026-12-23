/* The one place the user's factory lives: a document per game, undo and redo, and autosave. */
import base from './data/base.json';
import sa from './data/sa.json';
import { nodeConfig, recipe, settings } from './flow.js';

const KEY = 'factorio-canvas', DATA = { base, sa }, KEEP = 200;   // the old planner's "factorio-modeler" key is left alone
export const GRID = 10;
const num = (v, lo, hi, or) => typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : or;
const list = v => Array.isArray(v) ? v : [], object = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
const pickKey = (o, k) => typeof k === 'string' && Object.hasOwn(o, k) ? k : '';

/* What a node takes and gives, in display order. Falls back to the bare recipe when no machine can run it here. */
export function ports(D, n, s, cfg = nodeConfig(D, n, s)) {
  const r = recipe(D, n.recipe), ids = l => [...new Set(l.map(x => x[0]))];
  return { ins: ids(cfg ? cfg.ins : r.i), outs: ids(cfg ? cfg.outs : r.o) };
}
/* Drop links that no longer fit, e.g. coal into a furnace that is now electric. */
function prune(D, doc) {
  const by = new Map(doc.nodes.map(n => [n.id, ports(D, n, doc.settings)])), seen = new Set();
  doc.links = doc.links.filter(l => { const a = by.get(l.from), b = by.get(l.to), key = l.from + '>' + l.to + ':' + l.item; if (!a || !b || seen.has(key) || !a.outs.includes(l.item) || !b.ins.includes(l.item)) return false; seen.add(key); l.id = key; return true; });
  return doc;
}
/* Build a sound document out of anything. Unknown recipes, bad numbers and dangling links are left out. */
export function clean(mode, raw) {
  const D = DATA[mode], d = object(raw), s = object(d.settings), std = settings(mode), top = D.quality[D.quality.length - 1][1], nodes = [], ids = new Set();
  for (const v of list(d.nodes)) { const n = object(v); if (typeof n.id !== 'string' || !/^n\d{1,9}$/.test(n.id) || ids.has(n.id) || typeof n.recipe !== 'string' || !recipe(D, n.recipe)) continue; ids.add(n.id);
    nodes.push({ id: n.id, recipe: n.recipe, machine: pickKey(D.machines, n.machine), module: pickKey(D.modules, n.module), beacon: pickKey(D.modules, n.beacon), beaconN: Math.round(num(n.beaconN, 0, 30, 0)), fuel: D.fuels.some(f => f[0] === n.fuel) ? n.fuel : 'coal', limit: num(n.limit, 0, 1e9, null), x: num(n.x, -1e6, 1e6, 0), y: num(n.y, -1e6, 1e6, 0) }); }
  const research = {}; for (const k in D.research) { const v = num(object(s.research)[k], 0, 1000, 0); if (v) research[k] = v; }
  return prune(D, { nodes, links: list(d.links).map(object).filter(l => ids.has(l.from) && ids.has(l.to) && typeof l.item === 'string').map(({ from, to, item }) => ({ from, to, item })),
    settings: { mode, planet: pickKey(D.planets, s.planet) || std.planet, moduleQ: num(s.moduleQ, 0, top, 0), machineQ: num(s.machineQ, 0, top, 0), beaconQ: num(s.beaconQ, 0, top, 0), beaconModQ: num(s.beaconModQ, 0, top, 0), mining: num(s.mining, 0, 1e5, 0), yield: num(s.yield, 1, 1e6, 100), research } });
}

let saved = {}; try { saved = object(JSON.parse(localStorage.getItem(KEY))); } catch (e) {}
const view = v => { v = object(v); return { x: num(v.x, -1e7, 1e7, 0), y: num(v.y, -1e7, 1e7, 0), k: num(v.k, 0.1, 2.5, 1) }; };
export const app = { mode: saved.mode === 'base' ? 'base' : 'sa', unit: saved.unit === 1 ? 1 : 60, theme: saved.theme === 'dark' ? 'dark' : 'light', last: object(saved.last), views: { base: view(object(saved.views).base), sa: view(object(saved.views).sa) } };
const docs = { base: clean('base', object(saved.docs).base), sa: clean('sa', object(saved.docs).sa) };
const past = { base: [], sa: [] }, future = { base: [], sa: [] };
export const D = () => DATA[app.mode], doc = () => docs[app.mode], seeView = () => app.views[app.mode], itemName = i => (D().items[i] || { n: i }).n;
export const canUndo = () => past[app.mode].length > 0, canRedo = () => future[app.mode].length > 0;

const hears = []; export const listen = f => hears.push(f); const tell = () => hears.forEach(f => f());
let timer = 0; export function flush() { clearTimeout(timer); timer = 0; try { localStorage.setItem(KEY, JSON.stringify({ v: 1, ...app, docs })); } catch (e) {} }
export const saveSoon = () => { if (!timer) timer = setTimeout(flush, 250); };
addEventListener('pagehide', flush);

/* Every edit goes through here. Edits sharing a tag, such as each key typed into one field, become one undo step until seal(). */
let open = null; export const seal = () => { open = null; };
export function change(edit, tag = null) {
  const m = app.mode, next = structuredClone(docs[m]); edit(next); prune(D(), next);
  if (JSON.stringify(next) === JSON.stringify(docs[m])) return;
  if (!tag || tag !== open) { past[m].push(docs[m]); if (past[m].length > KEEP) past[m].shift(); }
  open = tag; future[m] = []; docs[m] = next; saveSoon(); tell();
}
const step = (a, b) => { const m = app.mode; if (!a[m].length) return; b[m].push(docs[m]); docs[m] = a[m].pop(); seal(); saveSoon(); tell(); };
export const undo = () => step(past, future), redo = () => step(future, past);
/* Choices about the window, not the factory: not undoable. */
export function setApp(o) { seal(); Object.assign(app, o); saveSoon(); tell(); }
export const freshId = d => { let n = 0; for (const v of d.nodes) n = Math.max(n, +v.id.slice(1)); return 'n' + (n + 1); };
