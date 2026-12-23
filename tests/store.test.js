/* Tabs of both kinds in the real store, with a stand-in for the browser's storage: saving, undo, copying, deleting, and a second window. */
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
/* The store reads its data as Vite allows, without saying it is JSON. */
registerHooks({ load: (url, context, next) => url.endsWith('.json') ? { format: 'json', shortCircuit: true, source: readFileSync(new URL(url)) } : next(url, context), resolve: (s, context, next) => next(s, s.endsWith('.json') ? { ...context, importAttributes: { type: 'json' } } : context) });
let fail = 0, n = 0; const ok = (name, good, extra = '') => { n++; if (!good) { fail++; console.log('FAIL', name, extra); } }, same = (name, a, b) => ok(name, JSON.stringify(a) === JSON.stringify(b), `\n  ${JSON.stringify(a)?.slice(0, 400)}\n  ${JSON.stringify(b)?.slice(0, 400)}`);

let ROOM = Infinity; const PRE = 'factorio-canvas/', hears = {};
function storage() { const o = {}, put = (k, f) => Object.defineProperty(o, k, { value: f, enumerable: false }); put('getItem', k => Object.hasOwn(o, k) ? o[k] : null); put('setItem', (k, v) => { if (String(v).length > ROOM) throw new Error('full'); o[k] = String(v); }); put('removeItem', k => { delete o[k]; }); return o; }
globalThis.localStorage = storage(); globalThis.sessionStorage = storage(); globalThis.addEventListener = (k, f) => { (hears[k] ||= []).push(f); }; const leave = () => hears.pagehide.forEach(f => f()), other = (key, newValue) => hears.storage.forEach(f => f({ key, newValue }));

/* Two plans saved before builds existed, written out as that version wrote them. */
const SET = { mode: 'base', planet: 'nauvis', moduleQ: 0, machineQ: 0, beaconQ: 0, beaconModQ: 0, mining: 0, yield: 100, research: {} };
const node = { id: 'n1', recipe: 'iron-gear-wheel', machine: '', module: '', beacon: '', beaconN: 0, fuel: 'coal', limit: 2, x: 10, y: 20, in: '' };
const old = JSON.stringify({ name: 'Gears', mode: 'base', order: 0, at: '', view: { x: 5, y: 6, k: 0.5 }, doc: { nodes: [node], outposts: [], notes: [], links: [], settings: SET } });
localStorage.setItem(PRE + 'aaa', old); localStorage.setItem(PRE + 'bbb', JSON.stringify({ kind: 'build', name: 'Saved', mode: 'sa', order: 1, at: '', view: { x: 1, y: 2, k: 0.03 }, doc: { blueprint: { entities: [{ name: 'lab', position: { x: 1.5, y: 1.5 } }], extra: [1] } } }));
localStorage.setItem('factorio-canvas-2', JSON.stringify({ v: 3, open: 'aaa' }));
const T = await import('../src/store.js'), lost = []; T.onTrouble(t => lost.push(t.name)); const names = () => T.allTabs().map(t => t.name), read = id => JSON.parse(localStorage.getItem(PRE + id));

same('kinds', T.allTabs().map(t => [t.id, t.kind]), [['aaa', 'plan'], ['bbb', 'build']]); ok('opens the plan', T.current().id === 'aaa' && !T.building());
T.saveSoon(); leave(); same('a plan is saved exactly as before', localStorage.getItem(PRE + 'aaa'), old);
T.openTab('bbb'); ok('is a build', T.building()); same('far out', T.seeView().k, 0.03); same('no outposts', T.level(), ''); same('kept', T.doc().blueprint.extra, [1]);

/* Editing: one undo step, both ways, and a plan's rules never touch it. */
/* An edit to a build puts new objects in place, because the undo history shares the rest. */
const label = (d, o) => { d.blueprint = { ...d.blueprint, ...o }; }, first = T.doc(); ok('no change', !T.change(() => {})); ok('change', T.change(d => label(d, { label: 'new', odd: { keep: null } }))); ok('old one untouched', first.blueprint.label === undefined); T.undo(); ok('undo', T.doc() === first && T.canRedo()); T.redo(); same('redo', T.doc().blueprint.label, 'new');
T.change(d => label(d, { label: 'a' }), 't'); T.change(d => label(d, { label: 'ab' }), 't'); T.seal(); T.undo(); same('typing is one step', T.doc().blueprint.label, 'new');
leave(); same('saved', [read('bbb').kind, read('bbb').doc.blueprint.label, read('bbb').doc.blueprint.odd], ['build', 'new', { keep: null }]);
T.setGame('base'); ok('the game switch is for plans', T.building() && T.app.mode === 'sa');

/* Copy, rename, delete and put back. */
T.duplicateTab('bbb'); const copy = T.current(); ok('copy', copy.kind === 'build' && copy.id !== 'bbb' && copy.doc.blueprint.label === 'new'); same('copy name', copy.name, 'Saved copy'); T.change(d => label(d, { label: 'copy' })); same('apart', T.allTabs()[1].doc.blueprint.label, 'new');
T.renameTab(copy.id, 'Other'); same('names', names(), ['Gears', 'Saved', 'Other']); T.moveTab(copy.id, 1); T.moveTab(copy.id, -1); same('moved left, and not past the end', names(), ['Gears', 'Other', 'Saved']); T.current().id === copy.id && T.moveTab(copy.id, 1); same('and back', names(), ['Gears', 'Saved', 'Other']); const back = T.deleteTab(copy.id); ok('gone', !localStorage.getItem(PRE + copy.id) && names().length === 2); back(); leave(); ok('back with its history', T.current() === copy && T.canUndo() && read(copy.id).kind === 'build');
for (const id of [copy.id, 'aaa']) T.deleteTab(id); const last = T.deleteTab('bbb'); ok('a plan stands in for the last tab', names().join() === 'Factory 1' && !T.building()); last(); same('and leaves again', names(), ['Saved']);

/* A build linked to a plan. Either can go, and the other stays as it was. */
{ const { linked, plansFor, buildsOf, setOf } = await import('../src/link.js'), at = T.current().id, p = T.newTab({ kind: 'plan', mode: 'sa', name: 'Linked plan' }); T.change(d => { d.nodes.push(structuredClone(node)); d.settings.planet = 'vulcanus'; d.settings.mining = 30; }); const was = JSON.stringify(p.doc), b = T.newTab({ kind: 'build', mode: 'sa', name: 'Linked build', link: { to: p.id, at: '' } }), print = JSON.stringify(b.doc); leave();
  same('saved with the build', [read(b.id).link, read(p.id).link], [{ to: p.id, at: '' }, undefined]); same('neither changes', [JSON.stringify(p.doc), JSON.stringify(b.doc), 'link' in b.doc], [was, print, false]); same('found both ways', [linked().t.name, buildsOf(p).map(t => t.name)], ['Linked plan', ['Linked build']]); same('works with its planet', [setOf().planet, setOf().mining], ['vulcanus', 30]); ok('only plans of this game', plansFor().every(t => t.kind === 'plan' && t.mode === 'sa'));
  T.duplicateTab(b.id); same('a copy is linked too', linked()?.t.name, 'Linked plan'); T.deleteTab(T.current().id); T.openTab(b.id); const back = T.deleteTab(p.id); T.openTab(b.id); same('plan gone', [linked(), setOf(), JSON.stringify(b.doc)], [null, undefined, print]); T.change(d => { d.blueprint = { ...d.blueprint, label: 'still works' }; }); back(); T.openTab(b.id); same('and back', linked()?.t.name, 'Linked plan');
  T.setLink(b.id, { to: p.id, at: 'g7' }); same('a part that is gone', linked(), null); T.setLink(b.id, null); leave(); same('unlinked', read(b.id).link, undefined); T.setLink(b.id, { to: p.id, at: '' }); T.deleteTab(b.id); same('build gone', [buildsOf(p).length, JSON.stringify(p.doc)], [0, was]); T.deleteTab(p.id); T.openTab(at); }

/* New tabs. */
const t = T.newTab({ kind: 'build', name: '', doc: { blueprint: {} } }); same('no name', [t.name, t.kind], ['Build 1', 'build']); same('a new build is empty', T.newTab({ kind: 'build' }).doc.blueprint.entities, []); same('a plan by default', [T.newTab().kind, T.building()], ['plan', false]);
T.setGame('base'); ok('an empty plan just switches', T.app.mode === 'base' && !T.building()); T.change(d => { d.nodes.push(structuredClone(node)); }); T.setGame('sa'); ok('never lands on a build', !T.building() && T.app.mode === 'sa');

/* Every kind of edit to a build is one step, and undo gives back the very same build. */
{ const E = await import('../src/buildedit.js'), L = JSON.parse(readFileSync(new URL('../src/data/layout-sa.json', import.meta.url), 'utf8')), it = (name, x, y, d = 0) => ({ name, x, y, d, out: false, mirror: false, more: {} }), here = T.current().id; T.newTab({ kind: 'build', name: 'Edits' }); const text = () => JSON.stringify(T.doc()), does = (name, plan) => { const before = T.doc(), was = text(); ok(name + ' changes it', T.change(d => E.commit(L, d, plan(before)))); T.seal(); const after = text(); T.undo(); ok('undo ' + name, T.doc() === before && text() === was); T.redo(); ok('redo ' + name, text() === after); };
  does('place', d => E.planPut(L, d, [it('assembling-machine-1', 1.5, 1.5), it('splitter', 6, 0.5), it('small-electric-pole', 3.5, 0.5), it('small-electric-pole', 3.5, 4.5)])); T.change(d => { d.blueprint = { ...d.blueprint, wires: [[3, 5, 4, 5]] }; }); T.seal();
  does('replace', d => E.planPut(L, d, [it('assembling-machine-2', 1.5, 1.5)])); does('turn', d => E.planTurn(L, d, 1, 1)); does('move', d => E.planMove(L, d, [0], i => ({ ...i, y: 9.5 }))); does('mirror', d => E.planMove(L, d, [1], i => E.mirrored(L, i, false))); does('remove', d => E.planRemove(L, d, [2])); same('its wire went', T.doc().blueprint.wires || [], []); T.undo(); same('and came back', T.doc().blueprint.wires, [[3, 5, 4, 5]]); T.deleteTab(T.current().id); T.openTab(here); }

/* Another window. */
const at = T.allTabs().find(v => v.id === 'bbb'), was = at.doc; leave(); const theirs = { ...read('bbb'), name: 'Theirs', doc: { blueprint: { label: 'theirs' } } }; localStorage.setItem(PRE + 'bbb', JSON.stringify(theirs)); other(PRE + 'bbb', '1'); same('their version', [at.name, at.doc.blueprint.label, at.past.at(-1) === was], ['Theirs', 'theirs', true]);
localStorage.setItem(PRE + 'ccc', JSON.stringify({ ...theirs, name: 'Fresh' })); other(PRE + 'ccc', '1'); ok('a new one appears', T.allTabs().find(v => v.id === 'ccc')?.kind === 'build'); localStorage.removeItem(PRE + 'ccc'); other(PRE + 'ccc', null); ok('and goes', !T.allTabs().some(v => v.id === 'ccc'));

/* A build too big to keep does not stop the others from being saved, says so once, and is saved when there is room. */
T.openTab('bbb'); T.change(d => label(d, { big: 'x'.repeat(5000) })); ROOM = 4000; T.newTab({ name: 'Small' }); const small = T.current().id; same('says which', lost, ['Theirs']); same('the small one is safe', read(small).name, 'Small'); T.renameTab(small, 'Small 2'); leave(); same('says it once', lost.length, 1); same('still saving', read(small).name, 'Small 2'); ROOM = Infinity; leave(); same('saved when there is room', read('bbb').doc.blueprint.big.length, 5000);
console.log(`${n - fail} of ${n} store checks passed`); process.exit(fail ? 1 : 0);
