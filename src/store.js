/* The one place the user's factories live: named tabs, each with its own document, undo and redo, and autosave. A tab is a plan (doc.js) or a build (builddoc.js).
   Every factory has its own storage key, so a second window, such as one opened by a share link, cannot overwrite the others. */
import base from './data/base.json';
import sa from './data/sa.json';
import { NAME, clean, object, prune, trail } from './doc.js';
import { blank as emptyBuild, clean as cleanBuild } from './builddoc.js';
import { STYLES } from './paths.js';
import { DEFAULTS, VERSION, upgrade } from './prefs.js';
import { PACKS, isPack } from './games.js';
import { fetchPack } from './packs.js';

const PRE = 'factorio-canvas/', PREFS = 'factorio-canvas-2', OLD = 'factorio-canvas', KEEP = 200;   // OLD held one document per game; it is read once and left alone
/* The mod packs join these once load() has fetched them. */
export const DATA = { base, sa };
const num = (v, lo, hi, or) => typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : or;
const read = k => { try { return object(JSON.parse(localStorage.getItem(k))); } catch (e) { return {}; } };
/* The sidebar's sections in their usual order, and a saved order made whole again. */
export const SECTIONS = ['power', 'out', 'in', 'ship', 'raw', 'build', 'fit'];
const sections = l => { const had = (Array.isArray(l) ? l : []).filter((k, i, all) => SECTIONS.includes(k) && all.indexOf(k) === i); for (const [i, k] of SECTIONS.entries()) if (!had.includes(k)) had.splice(i ? had.indexOf(SECTIONS[i - 1]) + 1 : 0, 0, k); return had; };   // one that is new goes after the one it follows in the usual order
/* How far out each kind of tab can be zoomed. A build is drawn at 32 to a tile, so it needs more. */
export const OUT = { plan: 0.1, build: 0.02 };
const view = (v, kind) => { v = object(v); return { x: num(v.x, -1e7, 1e7, 0), y: num(v.y, -1e7, 1e7, 0), k: num(v.k, OUT[kind], 2.5, 1) }; };
const freshTab = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), b => b.toString(16).padStart(2, '0')).join('');

/* ---- loading ---- */
/* Whether a saved factory can be read now. A pack has to be fetched first, and a game this version does not know, or a build for one, needs a newer version. */
const ready = (mode, kind) => mode === 'base' || mode === 'sa' || (kind === 'plan' && isPack(mode) && Object.hasOwn(DATA, mode));
/* A saved tab that does not say its kind is a plan. One that cannot be read yet is held: it shows as an empty plan, cannot be edited, and is saved again exactly as it came. */
const make = (id, t) => { t = object(t); const mode = typeof t.mode === 'string' ? t.mode : 'sa', kind = t.kind === 'build' ? 'build' : 'plan'; if (!ready(mode, kind)) return { ...make(id, { name: t.name, mode: 'base', order: t.order }), mode, held: t }; return { id, kind, name: typeof t.name === 'string' && t.name.trim() ? t.name.slice(0, NAME) : 'Factory', mode, order: num(t.order, -1e9, 1e9, 0), at: String(t.at || ''), view: view(t.view, kind), doc: kind === 'build' ? t.doc ? cleanBuild(t.doc) : emptyBuild() : clean(DATA[mode], mode, t.doc), past: [], future: [], dirty: false, ...(kind === 'build' && typeof t.link?.to === 'string' ? { link: { to: t.link.to.slice(0, 40), at: String(t.link.at || '').slice(0, 12) } } : {}) }; };
const byOrder = (a, b) => a.order - b.order || (a.id < b.id ? -1 : 1);
let tabs = []; try { tabs = Object.keys(localStorage).filter(k => k.startsWith(PRE)).map(k => make(k.slice(PRE.length), read(k))).sort(byOrder); } catch (e) {}
const prefs = upgrade(localStorageHas(PREFS) ? read(PREFS) : read(OLD)); let opened = ''; try { opened = sessionStorage.getItem(PREFS) || ''; } catch (e) {}
function localStorageHas(k) { try { return localStorage.getItem(k) !== null; } catch (e) { return false; } }
if (!tabs.length && !localStorageHas(PREFS)) { const docs = object(prefs.docs); for (const [m, name] of [['base', 'Base game'], ['sa', 'Space Age']]) if (docs[m] && Array.isArray(docs[m].nodes) && docs[m].nodes.length) { const t = make(freshTab(), { name, mode: m, order: tabs.length, doc: docs[m], view: object(prefs.views)[m] }); t.dirty = true; tabs.push(t); if (m === prefs.mode) opened = t.id; } }
const blankTab = (mode, name, kind) => ({ ...make(freshTab(), { name, mode, kind, order: tabs.length ? Math.max(...tabs.map(t => t.order)) + 1 : 0 }) });
const newName = what => { for (let k = 1; ; k++) if (!tabs.some(t => t.name === what + ' ' + k)) return what + ' ' + k; };
/* A new tab is never for a game this version does not know. */
const plain = mode => mode === 'base' || isPack(mode) ? mode : 'sa';
if (!tabs.length) tabs.push(blankTab(prefs.mode === 'base' ? 'base' : 'sa', 'Plan 1'));
let tab = tabs.find(t => t.id === opened) || tabs.find(t => t.id === prefs.open) || tabs[0];

/* The quick bar of a build until the user fills it. */
const SLOTS = ['transport-belt', 'underground-belt', 'splitter', 'inserter', 'long-handed-inserter', 'assembling-machine-2', 'small-electric-pole', 'pipe', 'pipe-to-ground', 'iron-chest'];
export const app = { get mode() { return tab.mode; }, unit: prefs.unit === 1 ? 1 : 60, theme: prefs.theme === 'light' ? 'light' : 'dark', last: object(prefs.last), side: prefs.side !== false, scope: ['planet', 'here', 'picked'].includes(prefs.scope) ? prefs.scope : 'all', out: prefs.out === 'net' ? 'net' : 'all', shut: object(prefs.shut), parts: sections(prefs.parts), hide: object(prefs.hide), over: Object.fromEntries(['poles', 'beacons', 'pipes', 'marks', 'busy'].map(k => [k, k === 'marks' ? object(prefs.over)[k] !== false : object(prefs.over)[k] === true])), show: Object.fromEntries(['spare', 'sent', 'missing', 'brought', 'mined'].map(k => [k, object(prefs.show)[k] !== false])), raw: prefs.raw === 'deep' ? 'deep' : 'drawn', cost: prefs.cost === 'raw' ? 'raw' : 'direct', count: prefs.count === 'rate' ? 'rate' : 'machines', slots: Object.fromEntries(['base', 'sa'].map(m => [m, Array.from({ length: 10 }, (_, k) => { const l = object(prefs.slots)[m], v = Array.isArray(l) ? l[k] : SLOTS[k]; return typeof v === 'string' ? v.slice(0, 200) : ''; })])), lines: STYLES.some(s => s[0] === prefs.lines) ? prefs.lines : DEFAULTS.lines, belt: { base: num(object(prefs.belt).base, -1, base.belts.length - 1, 0), sa: num(object(prefs.belt).sa, -1, sa.belts.length - 1, 0), ...Object.fromEntries(PACKS.map(m => [m, num(object(prefs.belt)[m], -1, 20, 0)])) } };
/* What players call things. Only used for searching. */
const NICK = { 'automation-science-pack': 'red science', 'logistic-science-pack': 'green science', 'military-science-pack': 'black science', 'chemical-science-pack': 'blue science', 'production-science-pack': 'purple science', 'utility-science-pack': 'yellow science', 'space-science-pack': 'white science', 'electronic-circuit': 'green circuit', 'advanced-circuit': 'red circuit', 'processing-unit': 'blue circuit' };
export const names = i => [itemName(i).toLowerCase(), ...(NICK[i] ? [NICK[i]] : [])];
export const D = () => tab.held ? DATA.base : DATA[tab.mode], doc = () => tab.doc, seeView = () => tab.view, itemName = i => (D().items[i] || { n: i }).n;
/* Whether the open tab is a build. Then doc() is not a plan, and nothing that reads or changes plans may run. */
export const building = () => tab.kind === 'build';
export const canUndo = () => tab.past.length > 0, canRedo = () => tab.future.length > 0;
export const current = () => tab, allTabs = () => tabs;
/* The outpost being looked into, or '' for the whole factory. */
export const level = () => !building() && trail(tab.doc, tab.at).length ? tab.at : '';

/* ---- mod packs ---- */
const coming = new Map(), failed = new Set();
/* Fetch a pack unless it is here. Gives whether it is. */
export function load(mode) {
  if (!isPack(mode) || Object.hasOwn(DATA, mode)) return Promise.resolve(Object.hasOwn(DATA, mode)); failed.delete(mode);
  if (!coming.has(mode)) coming.set(mode, fetchPack(mode).then(d => { DATA[mode] = d; app.belt[mode] = Math.min(app.belt[mode], d.belts.length - 1); }).catch(e => { console.error(e); failed.add(mode); }).then(() => { coming.delete(mode); wake(); tell(); return Object.hasOwn(DATA, mode); })); return coming.get(mode);
}
/* Read the held tabs that can be read by now, and fetch what the open one waits for. */
function wake() { for (const t of tabs) if (t.held && ready(t.held.mode, t.held.kind === 'build' ? 'build' : 'plan')) { const { name, order } = t; Object.assign(t, make(t.id, t.held), { name, order }); delete t.held; } if (tab.held && isPack(tab.mode) && tab.held.kind !== 'build' && !failed.has(tab.mode)) load(tab.mode); }
/* Why the open tab cannot be used: 'wait', 'failed' or 'newer', or '' when it can. */
export const held = () => !tab.held ? '' : !isPack(tab.mode) || tab.held.kind === 'build' ? 'newer' : failed.has(tab.mode) ? 'failed' : 'wait';
export const retry = () => { load(tab.mode); tell(); };

/* ---- saving ---- */
const hears = []; export const listen = f => hears.push(f); const tell = () => hears.forEach(f => f());
let trouble = null; export const onTrouble = f => { trouble = f; };
/* One tab that does not fit must not keep the others from being saved. It is tried again each time. */
let timer = 0; function flush() {
  clearTimeout(timer); timer = 0; let lost = null;
  for (const t of tabs) if (t.dirty) { try { localStorage.setItem(PRE + t.id, JSON.stringify(t.held ? { ...t.held, name: t.name, order: t.order } : { ...(t.kind === 'build' ? { kind: t.kind } : {}), name: t.name, mode: t.mode, order: t.order, at: t.at, view: t.view, ...(t.link ? { link: t.link } : {}), doc: t.doc })); t.dirty = t.lost = false; } catch (e) { if (!t.lost) lost = t; t.lost = true; } }
  try { const { mode, ...rest } = app; localStorage.setItem(PREFS, JSON.stringify({ v: VERSION, open: tab.id, ...rest })); } catch (e) { lost ||= tab; } if (lost && trouble) trouble(lost);
  try { sessionStorage.setItem(PREFS, tab.id); } catch (e) {}
}
export const saveSoon = () => { tab.dirty = true; if (!timer) timer = setTimeout(flush, 250); };
/* For looking around, which must stay smooth: saved once it stops. */
export const saveLater = () => { tab.dirty = true; clearTimeout(timer); timer = setTimeout(flush, 500); };
addEventListener('pagehide', flush);
/* Another window changed something. Its version is newer than ours unless we have unsaved edits of our own. */
addEventListener('storage', e => {
  if (!e.key || !e.key.startsWith(PRE)) return; const id = e.key.slice(PRE.length), had = tabs.find(t => t.id === id);
  if (e.newValue === null) { if (had && had !== tab) { tabs = tabs.filter(t => t !== had); tell(); } return; } if (had && had.dirty) return;
  const now = make(id, read(e.key)); if (!had) tabs.push(now); else if (had.held || now.held || had.mode !== now.mode) { delete had.held; Object.assign(had, now); if (!now.link) delete had.link; } else { if (JSON.stringify(had.doc) !== JSON.stringify(now.doc)) { had.past.push(had.doc); had.future = []; had.doc = now.doc; } had.name = now.name; had.order = now.order; if (now.link) had.link = now.link; else delete had.link; } tabs.sort(byOrder); wake(); tell();
});

/* ---- editing ---- */
/* Every edit goes through here. Edits sharing a tag, such as each key typed into one field, become one undo step until seal(). */
const told = ({ blueprint, ...rest }) => rest;
let open = null; export const seal = () => { open = null; };
export function change(edit, tag = null) {
  if (tab.held) return false;
  /* A build can hold thousands of buildings, so its edits put new objects in place of old ones and share the rest with the undo history. */
  const b = building(), next = b ? { ...tab.doc } : structuredClone(tab.doc); edit(next); if (!b) prune(D(), next);
  if (b ? next.blueprint === tab.doc.blueprint && JSON.stringify(told(next)) === JSON.stringify(told(tab.doc)) : JSON.stringify(next) === JSON.stringify(tab.doc)) return false;
  if (!tag || tag !== open) { tab.past.push(tab.doc); if (tab.past.length > KEEP) tab.past.shift(); }
  open = tag; tab.future = []; tab.doc = next; saveSoon(); tell(); return true;
}
const step = (a, b) => { if (!tab[a].length) return; tab[b].push(tab.doc); tab.doc = tab[a].pop(); seal(); saveSoon(); tell(); };
export const undo = () => step('past', 'future'), redo = () => step('future', 'past');
/* Choices about the window, not the factory: not undoable. */
export function setApp(o) { seal(); Object.assign(app, o); saveSoon(); tell(); }
export function setLevel(id) { seal(); tab.at = id; saveSoon(); tell(); }

/* ---- tabs ---- */
const touch = () => { seal(); tabs.forEach((t, k) => { if (t.order !== k) { t.order = k; t.dirty = true; } }); saveSoon(); wake(); tell(); };
export function openTab(id) { const t = tabs.find(v => v.id === id); if (!t || t === tab) return; tab = t; touch(); }
export function newTab({ mode = tab.mode, kind = 'plan', name, doc, link } = {}) { const t = blankTab(plain(mode), (name || '').trim().slice(0, NAME) || newName(kind === 'build' ? 'Build' : 'Plan'), kind); if (doc) t.doc = doc; if (link) t.link = link; t.dirty = true; tabs.push(t); tab = t; touch(); flush(); return t; }
export function renameTab(id, name) { const t = tabs.find(v => v.id === id); name = name.trim().slice(0, NAME); if (!t || !name || t.name === name) return; t.name = name; t.dirty = true; touch(); }
/* Which part of which plan a build belongs to, as link.js has it, or null. A choice about the tab, so it is not undoable. */
export function setLink(id, link) { const t = tabs.find(v => v.id === id); if (!t || t.kind !== 'build') return; if (link) t.link = link; else delete t.link; t.dirty = true; touch(); }
export function duplicateTab(id) { const t = tabs.find(v => v.id === id), c = { ...make(freshTab(), { ...(t.held || t), order: t.order, name: (t.name.slice(0, NAME - 5) + ' copy') }), dirty: true }; tabs.splice(tabs.indexOf(t) + 1, 0, c); tab = c; touch(); }
/* One place to the left (-1) or right (1). A factory's planets are part of it, so they go along. */
export function moveTab(id, by) { const at = tabs.findIndex(v => v.id === id), to = at + by; if (at < 0 || to < 0 || to >= tabs.length) return; tabs.splice(to, 0, ...tabs.splice(at, 1)); touch(); }
/* Returns a function that puts it back, undo history and all. */
export function deleteTab(id) {
  const at = tabs.findIndex(v => v.id === id), t = tabs[at]; if (!t) return null; tabs.splice(at, 1); let stand = null; if (!tabs.length) tabs.push(stand = blankTab(plain(t.mode), 'Plan 1')); if (t === tab) tab = tabs[Math.min(at, tabs.length - 1)];
  try { localStorage.removeItem(PRE + id); } catch (e) {} touch();
  return () => { if (tabs.includes(t)) return; if (stand && tabs.includes(stand) && !stand.doc.nodes.length && !stand.past.length) { tabs = tabs.filter(v => v !== stand); try { localStorage.removeItem(PRE + stand.id); } catch (e) {} } t.dirty = true; tabs.splice(Math.min(at, tabs.length), 0, t); tab = t; touch(); };
}
/* Change game: an empty factory just switches, otherwise go to the last factory of that game or start one. */
export function setGame(mode) {
  if (mode === tab.mode || building()) return; const empty = held() !== 'newer' && !tab.held?.doc && !tab.doc.nodes.length && !tab.doc.notes.length && !tab.past.length;
  if (empty) { const { id, name, order } = tab; delete tab.held; Object.assign(tab, make(id, { name, mode, order })); return touch(); } const other = tabs.filter(t => t.mode === mode && t.kind === 'plan').pop(); if (other) openTab(other.id); else newTab({ mode });
}
