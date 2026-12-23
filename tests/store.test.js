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
const first = T.doc(); ok('no change', !T.change(() => {})); ok('change', T.change(d => { d.blueprint.label = 'new'; d.blueprint.odd = { keep: null }; })); ok('old one untouched', first.blueprint.label === undefined); T.undo(); ok('undo', T.doc() === first && T.canRedo()); T.redo(); same('redo', T.doc().blueprint.label, 'new');
T.change(d => { d.blueprint.label = 'a'; }, 't'); T.change(d => { d.blueprint.label = 'ab'; }, 't'); T.seal(); T.undo(); same('typing is one step', T.doc().blueprint.label, 'new');
leave(); same('saved', [read('bbb').kind, read('bbb').doc.blueprint.label, read('bbb').doc.blueprint.odd], ['build', 'new', { keep: null }]);
T.setGame('base'); ok('the game switch is for plans', T.building() && T.app.mode === 'sa');

/* Copy, rename, delete and put back. */
T.duplicateTab('bbb'); const copy = T.current(); ok('copy', copy.kind === 'build' && copy.id !== 'bbb' && copy.doc.blueprint.label === 'new'); same('copy name', copy.name, 'Saved copy'); T.change(d => { d.blueprint.label = 'copy'; }); same('apart', T.allTabs()[1].doc.blueprint.label, 'new');
T.renameTab(copy.id, 'Other'); same('names', names(), ['Gears', 'Saved', 'Other']); T.moveTab(copy.id, 1); T.moveTab(copy.id, -1); same('moved left, and not past the end', names(), ['Gears', 'Other', 'Saved']); T.current().id === copy.id && T.moveTab(copy.id, 1); same('and back', names(), ['Gears', 'Saved', 'Other']); const back = T.deleteTab(copy.id); ok('gone', !localStorage.getItem(PRE + copy.id) && names().length === 2); back(); leave(); ok('back with its history', T.current() === copy && T.canUndo() && read(copy.id).kind === 'build');
for (const id of [copy.id, 'aaa']) T.deleteTab(id); const last = T.deleteTab('bbb'); ok('a plan stands in for the last tab', names().join() === 'Factory 1' && !T.building()); last(); same('and leaves again', names(), ['Saved']);

/* New tabs. */
const t = T.newTab({ kind: 'build', name: '', doc: { blueprint: {} } }); same('no name', [t.name, t.kind], ['Build', 'build']); same('a plan by default', [T.newTab().kind, T.building()], ['plan', false]);
T.setGame('base'); ok('an empty plan just switches', T.app.mode === 'base' && !T.building()); T.change(d => { d.nodes.push(structuredClone(node)); }); T.setGame('sa'); ok('never lands on a build', !T.building() && T.app.mode === 'sa');

/* Another window. */
const at = T.allTabs().find(v => v.id === 'bbb'), was = at.doc; leave(); const theirs = { ...read('bbb'), name: 'Theirs', doc: { blueprint: { label: 'theirs' } } }; localStorage.setItem(PRE + 'bbb', JSON.stringify(theirs)); other(PRE + 'bbb', '1'); same('their version', [at.name, at.doc.blueprint.label, at.past.at(-1) === was], ['Theirs', 'theirs', true]);
localStorage.setItem(PRE + 'ccc', JSON.stringify({ ...theirs, name: 'Fresh' })); other(PRE + 'ccc', '1'); ok('a new one appears', T.allTabs().find(v => v.id === 'ccc')?.kind === 'build'); localStorage.removeItem(PRE + 'ccc'); other(PRE + 'ccc', null); ok('and goes', !T.allTabs().some(v => v.id === 'ccc'));

/* A build too big to keep does not stop the others from being saved, says so once, and is saved when there is room. */
T.openTab('bbb'); T.change(d => { d.blueprint.big = 'x'.repeat(5000); }); ROOM = 4000; T.newTab({ name: 'Small' }); const small = T.current().id; same('says which', lost, ['Theirs']); same('the small one is safe', read(small).name, 'Small'); T.renameTab(small, 'Small 2'); leave(); same('says it once', lost.length, 1); same('still saving', read(small).name, 'Small 2'); ROOM = Infinity; leave(); same('saved when there is room', read('bbb').doc.blueprint.big.length, 5000);
console.log(`${n - fail} of ${n} store checks passed`); process.exit(fail ? 1 : 0);
