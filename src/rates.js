/* The rates of the open build, for the sidebar, the panel, the problems and the view of how busy things are. They are worked out in the background: until then there are the ones from before, or none. */
import L from './data/layout-sa.json';
import { DATA, app, building, current, doc } from './store.js';
import { see } from './builddoc.js';
import { results, several, tell } from './results.js';
import { per, rate } from './format.js';
import { setOf } from './link.js';
import Worker_ from './rates.worker.js?worker&inline';

const known = new WeakMap(), before = new Map(), hears = [], wants = new Map(), PATIENCE = 600; let worker = null, asked = null, next = null, id = 0, here = false;
export const onRates = f => hears.push(f);
/* The product being looked into, for each tab. */
export const wanted = () => wants.get(current().id) || '', want = i => { wants.set(current().id, i); hears.forEach(f => f()); };
const keyOf = () => JSON.stringify([app.mode, wanted(), setOf()]);
const answer = (q, r) => { if (r?.thinking) { q.some = r; before.set(q.tab, { r, doc: q.doc }); return hears.forEach(f => f()); } if (!known.has(q.doc)) known.set(q.doc, new Map()); known.get(q.doc).set(q.key, r || { failed: true }); if (r) before.set(q.tab, { r, doc: q.doc }); asked = null; if (next) { const n = next; next = null; send(n); } hears.forEach(f => f()); };
/* A browser that has no background work does it here, after the page is drawn. */
const byHand = q => setTimeout(() => { let r = null; try { r = results(L, DATA, see(L, q.doc), q.doc, q.mode, q.set, q.want); } catch (e) { console.error(e); } if (asked === q) answer(q, r); }, 30);
function start() { const w = worker = new Worker_(); w.onmessage = ({ data }) => { if (asked?.id === data.id) answer(asked, data.r); }; w.onerror = e => { e.preventDefault?.(); if (worker !== w) return; w.terminate(); worker = null; here = true; if (asked) byHand(asked); }; return { L, DATA: { base: DATA.base, sa: DATA.sa } }; }
function send(q) { asked = q; q.id = ++id; q.at = performance.now(); if (here) return byHand(q); try { const data = worker ? {} : start(); worker.postMessage({ ...data, id: q.id, doc: q.doc, mode: q.mode, set: q.set, want: q.want }); } catch (e) { worker = null; here = true; byHand(q); } }
/* { r, list, old }: list is what the numbers of buildings in r stand for. `old` says that they are from before the last change. */
export function rates() {
  if (!building()) return { r: null, list: [], old: false }; const d = doc(), key = keyOf(), r = known.get(d)?.get(key); if (r) return { r: r.failed ? null : r, failed: r.failed, list: see(L, d).list, old: false };
  const q = { doc: d, key, mode: app.mode, set: setOf(), want: wanted(), tab: current().id }, like = o => o && o.doc === d && o.key === key; if (!like(asked) && !like(next)) { if (!asked) send(q); else if (!here && performance.now() - asked.at > PATIENCE) { worker?.terminate(); worker = null; next = null; send(q); } else next = q; }
  if (asked?.some && like(asked)) return { r: asked.some, list: see(L, d).list, old: false };
  const had = before.get(current().id); return { r: had?.r || null, list: had ? see(L, had.doc).list : [], old: true };
}

/* ---- words ---- */
const item = i => i === 'research' ? 'Research' : (DATA[app.mode].items[i] || DATA.sa.items[i] || { n: i }).n;
export const say = { building: k => (Object.hasOwn(L.buildings, k) ? L.buildings[k].n : k).toLowerCase(), many: i => several(item(i).toLowerCase()), num: v => rate(v), get per() { return app.unit === 60 ? 'a minute' : 'a second'; } }, itemSays = item;
/* What holds the build back, as problems like those of check.js. While new ones are being worked out, those from before stay, as long as their buildings do. */
let kept = null; export function slowed() {
  const { r, list, old } = rates(); if (!r) return []; const now = old ? see(L, doc()).list : list; if (kept && kept.r === r && kept.now === now && kept.unit === app.unit) return kept.l;
  const by = old ? new Map(now.map(v => [v.e, v])) : null, find = k => old ? by.get(list[k]?.e) : list[k], l = r.faults.map(g => ({ rule: g.rule, level: 'look', text: tell(g, say), of: g.of.map(find), trail: g.trail.length ? g.trail.map(find) : undefined })).filter(p => p.of.every(Boolean) && (!p.trail || p.trail.every(Boolean))); kept = { r, now, unit: app.unit, l }; return l;
}
/* How busy a building is, in numbers: { at, says }, or null. */
export function busyOf(v) {
  const { r, list, old } = rates(); if (!r || old) return null; const k = list.indexOf(v), e = r.busy.get(k); if (!e) return null; if (e.unsure) return { at: null, says: ['Its rate does not settle'] }; const pct = `${Math.round(e.at * 100)}%`, of = n => rate(n) + per();
  if (e.belt) return { at: e.at, says: [`${pct} full`, `${of(e.rate)} of ${of(e.most)}`] }; if (e.most !== undefined) return { at: e.at, says: [e.drill ? `${pct} busy` : `${pct} busy`, `${of(e.rate)} of ${of(e.most)}`] };
  return { at: e.at, says: [`${pct} busy`, e.item && `${of(e.rate)}`, e.why === 'input' && e.short && `waits for ${item(e.short).toLowerCase()}`, e.why === 'output' && e.short && `cannot get rid of ${say.many(e.short)}`].filter(Boolean) };
}
