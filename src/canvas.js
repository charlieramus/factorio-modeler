/* The canvas: draws nodes and links, and turns pointer actions into edits. Nodes are DOM elements, links are SVG. */
import { D, OUT, app, building, change, current, doc, itemName, level, saveSoon, seal, seeView, setLevel, undo } from './store.js';
import { autobuild, elsewhere, preferred } from './autobuild.js';
import { buildOver, sectionName } from './across.js';
import { makers, spread } from './spread.js';
import { CELL, MID, layout, size } from './layout.js';
import { BENDS, COLOURS, GRID, NAME, countBy, deep, drop, freshId, grab, group, newSplitter, ports, roundUp, setBends, slots, snap, survey, things, trail, ungroup } from './doc.js';
import { beaconOf, configure, lockedFor } from './solver.js';
import { neighbours, ruledOut, placeAt, places, settle, settled, whyGrounded } from './place.js';
import { told as shifted } from './moves.js';
import { nearest, roomy, trace } from './paths.js';
import { fitted, wheelBy, zoomed } from './view.js';
import { route as wayRound } from './route.js';
import { evaluate, isSplitter, limitFor, mainItem, nodeConfig, recipe, settings } from './flow.js';
import { isPack } from './games.js';
import { $, fmt, h, parseLimit, per, power, rate } from './format.js';
import { supplied } from './build.js';
import { gem, icon } from './icons.js';
import { openMenu } from './tabs.js';
import { face as pictureOf, planetName } from './planets.js';
import { closePicker, openPicker, pickerOpen } from './picker.js';

const SVG = 'http://www.w3.org/2000/svg', SPLITTER = Symbol('splitter'), AUTO = Symbol('auto-build');
const stage = $('#stage'), work = $('#work'), world = $('#world'), lines = $('#lines'), draft = $('#draft'), band = $('#band');
const views = new Map(), wires = new Map();
export const picked = new Set(), lit = new Set(); export let picturedLink = null, picturedBend = null, results = null, seen = { boxes: new Map(), wires: new Map(), docks: { in: [], out: [] } };
const hears = []; export const onPick = f => hears.push(f); const told = () => hears.forEach(f => f());

/* ---- shape ---- */
/* A side is a list of cells, each with a key: the item, or for a splitter the slot number. */
const portAt = (v, side, key) => { const l = side === 'in' ? v.p.ins : v.p.outs, k = Math.max(0, l.findIndex(c => c.key === key)); return [v.x + (side === 'in' ? 0 : v.s.w), v.y + (k + 0.5) * v.s.body / Math.max(1, l.length)]; };

/* The spaceport of the open level: a list of what arrives at its left edge, and of what leaves at its right. It is only a view of the links that cross planets, so nothing about it is saved. */
const docks = new Map(), DOCK = { w: 236, head: 26, row: 40, off: 170 };
const dockAt = l => { const v = docks.get(l.dock.side); return [v.x + (l.dock.side === 'in' ? v.s.w : 0), v.y + DOCK.head + (v.rows.findIndex(r => r.key === l.dock.key) + 0.5) * DOCK.row]; };
const tips = l => [l.from ? portAt(views.get(l.from), 'out', l.fromKey) : l.dock && dockAt(l), l.to ? portAt(views.get(l.to), 'in', l.toKey) : l.dock && dockAt(l)];

/* ---- view ---- */
/* The sidebar lies over the left of the canvas, `inset` wide. A view is measured from its right edge, so opening it covers nothing. */
export let inset = 0; export function setInset(w) { if (w === inset) return; inset = w; document.documentElement.style.setProperty('--inset', w + 'px'); showView(); }
/* Measured on what holds both canvases, because the one for plans is hidden while a build is open. */
export const stageBox = () => { const b = work.getBoundingClientRect(); return new DOMRect(b.left + inset, b.top, b.width - inset, b.height); };
const showView = () => { const v = seeView(); world.style.transform = `translate(${v.x + inset}px,${v.y}px) scale(${v.k})`; stage.style.setProperty('--k', v.k); };
const moveView = o => { Object.assign(seeView(), o); showView(); saveSoon(); };
const toWorld = (cx, cy) => { const v = seeView(), b = stageBox(); return [(cx - b.left - v.x) / v.k, (cy - b.top - v.y) / v.k]; };
export function zoom(by, cx = stageBox().left + stageBox().width / 2, cy = stageBox().top + stageBox().height / 2) { const b = stageBox(); moveView(zoomed(seeView(), by, cx - b.left, cy - b.top, OUT.plan)); }
export function fit(ids) {
  const vs = [...views].filter(([id]) => !ids || ids.includes(id)).map(v => v[1]); if (!vs.length) return moveView({ x: 0, y: 0, k: 1 }); let a = 1 / 0, b = 1 / 0, c = -1 / 0, d = -1 / 0; for (const v of vs) { a = Math.min(a, v.x); b = Math.min(b, v.y); c = Math.max(c, v.x + v.s.w); d = Math.max(d, v.y + v.s.h); } if (!ids) for (const v of docks.values()) { a = Math.min(a, v.x); b = Math.min(b, v.y); c = Math.max(c, v.x + v.s.w); d = Math.max(d, v.y + v.s.h); } if (!ids) for (const w of wires.values()) for (const [x, y] of w.bends) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); }
  const wide = stageBox().width, W = wide - (picked.size && wide > 700 ? 316 : 0), H = stage.clientHeight - (picked.size && innerWidth <= 640 ? innerHeight * 0.42 + 8 : 0), box = [a, b, c, d]; moveView(fitted(box, W, H, OUT.plan));
}
function reveal(id) { const v = views.get(id), s = seeView(), wide = stageBox().width; if (!v) return; const l = v.x * s.k + s.x, t = v.y * s.k + s.y, r = l + v.s.w * s.k, b = t + v.s.h * s.k; const dx = l < 20 ? 20 - l : r > wide - 20 ? wide - 20 - r : 0, dy = t < 20 ? 20 - t : b > stage.clientHeight - 20 ? stage.clientHeight - 20 - b : 0; if (dx || dy) moveView({ x: s.x + dx, y: s.y + dy }); }

/* ---- drawing ---- */
export const sceneParts = () => ({ views, wires, docks });
const kindOf = id => id[0] === 't' ? 'note' : id[0] === 'g' ? 'outpost' : isSplitter(doc().nodes.find(n => n.id === id) || {}) ? 'splitter' : 'node';
export const nameOf = id => { const d = doc(); if (id[0] === 't') return d.notes.find(t => t.id === id).area ? 'Area' : 'Note'; if (id[0] === 'g') return d.outposts.find(g => g.id === id).name; const n = d.nodes.find(v => v.id === id); return isSplitter(n) ? 'Splitter' : recipe(D(), n.recipe).n; };
/* What a node shows of its loadout: each kind of module with its count, beacons, and the machine's quality. Null when there is nothing to show. */
function badges(cfg) {
  const l = cfg && cfg.load; if (!l) return null; const kinds = []; for (const m of l.mods) if (m) { const k = kinds.find(v => v.id === m.id && v.at === m.at); k ? k.n++ : kinds.push({ id: m.id, at: m.at, n: 1 }); }
  if (!kinds.length && !cfg.nbeacon && !l.at) return null; const q = at => at ? D().quality.find(v => v[1] === at)?.[0].toLowerCase() + ' ' : '';
  return { kinds: kinds.slice(0, kinds.length > 3 ? 2 : 3), more: kinds.length > 3 ? kinds.length - 2 : 0, beacons: cfg.nbeacon, at: l.at, said: [l.at && q(l.at) + 'machine', ...kinds.map(v => `${v.n} ${q(v.at)}${D().modules[v.id].n.toLowerCase()}`), ...(D().beacons ? l.beacons.map(g => `${g.n} ${(beaconOf(D(), g.b).n || 'Beacon').toLowerCase()}${g.n > 1 ? 's' : ''}`) : [cfg.nbeacon && `${cfg.nbeacon} beacon${cfg.nbeacon > 1 ? 's' : ''}`])].filter(Boolean).join(', ') };
}
const drawBadges = b => b && [b.at > 0 && h('span', { class: 'grade' }, gem(b.at)), b.beacons > 0 && h('span', { class: 'ring' }, icon('beacon', 'Beacon'), String(b.beacons)), (b.kinds.length > 0) && h('span', { class: 'fitted' }, b.kinds.map(k => h('span', {}, b.kinds.length < 3 && k.n > 1 && String(k.n), icon(k.id, D().modules[k.id].n), gem(k.at))), b.more > 0 && '+' + b.more)];
const machineFree = n => !recipe(D(), n.recipe).c.length;
/* What the strip shows: the limit or the target. A rounded target shows what its whole machines make. */
export const limitText = n => { const R = results.nodes.get(n.id), v = !n.aim ? n.limit : n.up && R.cfg ? R.cap / limitFor(R.cfg, n.aim, 1) : n.rate; return v === null ? '' : String(+(v * (n.aim || machineFree(n) ? app.unit : 1)).toPrecision(8)); };
/* Type a limit or a target. v is as shown, or null for none. */
export const setLimit = (id, v) => change(d => { const n = d.nodes.find(q => q.id === id), t = v === null ? null : v / (n.aim || machineFree(n) ? app.unit : 1); if (n.aim) n.rate = t; else n.limit = t; delete n.up; delete n.was; }, 'limit ' + id);
/* Count these nodes' limits in machines (aim '') or as a rate: of `aim`, or of each one's first output when aim is null. Returns how many changed. */
export function countIn(ids, aim) {
  let n = 0; change(d => { const here = places(d); for (const v of d.nodes) if (ids.has(v.id) && !isSplitter(v) && !(aim === null && v.aim)) { const was = v.aim; countBy(v, nodeConfig(D(), v, here(v.in).s), aim === null ? recipe(D(), v.recipe).o[0]?.[0] || '' : aim); if (v.aim !== was) n++; } }); seal(); return n;
}
/* Switch the selected machines between the two, following the first. */
export function flipCount(ids = picked.size ? deep(doc(), picked) : new Set()) { const first = doc().nodes.find(n => ids.has(n.id) && !isSplitter(n)); if (first) countIn(ids, first.aim ? '' : null); }
/* The cells of a thing: { key, item, linked, open, amount }. Open cells are the red and green ones. */
function cells(kind, n) {
  const d = doc(), R = results.nodes.get(n.id); if (kind === 'splitter') return slots(n, d.links, R);
  if (kind === 'outpost') { const b = seen.boxes.get(n.id), cell = p => ({ key: p.item, item: p.item, linked: p.linked, open: p.open.length > 0, amount: p.amount }); return { ins: b.ins.map(cell), outs: b.outs.map(cell) }; }
  const p = ports(D(), n, null, R.cfg), cell = (l, item, amount) => { const q = l.find(z => z.item === item); return { key: item, item, linked: !!q && q.linked, open: !q || !q.linked || amount(q) > 0, amount: q ? amount(q) : 0 }; };
  return { ins: p.ins.map(i => cell(R.ins, i, q => q.missing)), outs: p.outs.map(i => cell(R.outs, i, q => q.spare)) };
}
function limitBox(n, v) {
  return h('input', { class: 'limit', type: 'text', inputmode: 'decimal', autocomplete: 'off', tabindex: -1, 
    oninput: () => { const t = parseLimit(v.input.value); v.input.classList.toggle('bad', t === undefined); if (t !== undefined) setLimit(n.id, t); },
    onfocus: () => { seal(); v.input.select(); if (!picked.has(n.id) || picked.size > 1) pick([n.id]); }, onblur: () => { seal(); v.input.classList.remove('bad'); const now = doc().nodes.find(z => z.id === n.id); if (now) v.input.value = limitText(now); },
    onkeydown: e => { if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); v.el.focus({ preventScroll: true }); } if (!((e.ctrlKey || e.metaKey) && /^[zy]$/i.test(e.key))) e.stopPropagation(); } });
}
function build(kind, n, p, cfg) {
  const s = size(p, n.planet ? 'section' : kind), v = { kind, planet: n.planet || '', p, s, x: n.x, y: n.y, tags: {}, sig: '', input: null };
  const cell = (c, side, k, l) => { const tag = h('span', { class: 'amt' }), b = h('button', { class: 'port ' + side, 'data-side': side, 'data-key': c.key, tabindex: -1, type: 'button' }, c.item ? icon(c.item, itemName(c.item)) : h('span', { class: 'hole' }), tag); b.style.top = k * s.body / l.length + 'px'; b.style.height = s.body / l.length + 'px'; v.tags[side + c.key] = [b, tag]; return b; };
  v.count = h('div', { class: 'count' }); let mid;
  if (kind === 'outpost') { v.title = h('span', { class: 'name' }); mid = h('div', { class: 'mid' }, n.planet && pictureOf(n.planet), v.title, n.planet && (v.on = h('span', { class: 'on-planet' }))); }
  else { const item = kind === 'splitter' ? 'splitter' : cfg && cfg.mid ? cfg.mid : mainItem(recipe(D(), n.recipe)), face = icon(item, (D().machines[item] || { n: itemName(item) }).n); face.classList.add('face'); v.face = item; v.badges = badges(cfg); mid = h('div', { class: 'mid' }, face, drawBadges(v.badges)); }
  mid.style.cssText = `left:${p.ins.length ? CELL : 0}px;width:${s.mid}px;height:${s.body}px`; if (kind === 'node') { v.input = limitBox(n, v); v.how = h('button', { class: 'how', type: 'button', tabindex: -1, onclick: () => { if (!picked.has(n.id) || picked.size > 1) pick([n.id]); flipCount(new Set([n.id])); } }); v.unit = h('span', { class: 'unit' }); v.strip = h('div', { class: 'strip' }, v.how, v.input, v.unit); }
  v.el = h('div', { class: 'node ' + kind + (n.planet ? ' section ' + n.planet : ''), 'data-id': n.id, tabindex: 0, role: 'group' }, p.ins.map((c, k) => cell(c, 'in', k, p.ins)), mid, p.outs.map((c, k) => cell(c, 'out', k, p.outs)), v.count, v.strip);
  v.el.style.width = s.w + 'px'; v.el.style.height = s.h + 'px'; return v;
}
/* A note is a card with text. An area is a coloured rectangle that lets clicks through to the canvas, all but its title. */
function buildNote(n) {
  const v = { kind: 'note', area: n.area, p: { ins: [], outs: [] }, s: { w: n.w, h: n.h }, x: n.x, y: n.y, tags: {}, sig: '', input: null };
  v.text = h('textarea', { tabindex: -1, 'aria-label': n.area ? 'Area name' : 'Note text', placeholder: n.area ? 'Name this area' : 'Write a note', oninput: () => change(d => { d.notes.find(t => t.id === n.id).text = v.text.value; }, 'text ' + n.id), onblur: () => { seal(); v.el.classList.remove('writing'); }, onkeydown: e => { if (e.key === 'Escape' || (n.area && e.key === 'Enter')) { e.preventDefault(); v.el.focus({ preventScroll: true }); } if (!((e.ctrlKey || e.metaKey) && /^[zy]$/i.test(e.key))) e.stopPropagation(); } });
  v.text.maxLength = n.area ? 80 : 2000; v.el = h('div', { class: 'node note' + (n.area ? ' area' : ''), 'data-id': n.id, tabindex: 0, role: 'group' }, h('div', { class: 'grab' }, v.text), h('span', { class: 'grip', title: 'Drag to resize' })); return v;
}
function drawNote(n) {
  let v = views.get(n.id); const sig = 'note' + n.area; if (!v || v.sig !== sig) { const nv = buildNote(n); if (v) v.el.remove(); $('#notes').append(nv.el); nv.sig = sig; views.set(n.id, v = nv); }
  v.x = n.x; v.y = n.y; v.s = { w: n.w, h: n.h }; v.el.style.width = n.w + 'px'; v.el.style.height = n.h + 'px'; place(v); for (let c = 0; c < COLOURS; c++) v.el.classList.toggle('c' + c, c === n.colour); if (v.text.value !== n.text) v.text.value = n.text; v.el.setAttribute('aria-label', (n.area ? 'Area: ' : 'Note: ') + (n.text || 'empty'));
}
export const writeNote = id => { const v = views.get(id); if (v && v.text) { v.el.classList.add('writing'); v.text.focus({ preventScroll: true }); } };
export function addNote(area, cx, cy) {
  let id; const mine = [...picked].map(i => views.get(i)).filter(Boolean), [x, y] = toWorld(cx, cy); change(d => { const n = { id: freshId(d.notes, 't'), area, text: '', colour: area ? 1 : 0, w: area ? 400 : 220, h: area ? 260 : 90, x: snap(x), y: snap(y), in: level() }; id = n.id;
    if (area && mine.length) { n.x = snap(Math.min(...mine.map(v => v.x)) - 40); n.y = snap(Math.min(...mine.map(v => v.y)) - 60); n.w = snap(Math.max(...mine.map(v => v.x + v.s.w)) + 40 - n.x); n.h = snap(Math.max(...mine.map(v => v.y + v.s.h)) + 30 - n.y); } d.notes.push(n); }); seal(); pick([id]); reveal(id); writeNote(id);
}
const place = v => { v.el.style.transform = `translate(${v.x}px,${v.y}px)`; };
/* A wire to something outside the open outpost ends in the air beside its machine. Its labels sit on its waypoints, or in the middle when it has none. */
function route(w) {
  const a = views.get(w.w.from), b = views.get(w.w.to); if ((!a && !b) || unbent(w)) return;
  const shape = [w.w.style || app.lines, ...tips(w.w).map(p => p || undefined), w.bends, a === b ? a.y + a.s.h : undefined], same = JSON.stringify(shape); if (w.shape === same) return; w.shape = same;
  show(w, trace(...shape));
}
function show(w, shape) {
  const { d, mids } = shape; w.drawn = shape; w.line.setAttribute('d', d); w.hit.setAttribute('d', d); w.mids = mids; w.tags.forEach((t, k) => { t.at = w.bends[k] || mids[0]; t.el.style.transform = `translate(${t.at[0]}px,${t.at[1]}px) translate(-50%,-50%)`; });
}
/* Right-angle links without waypoints find their own way round the machines, so they are drawn together. While something is dragged, only `some` are. */
const unbent = w => (w.w.style || app.lines) === 'angle' && !w.bends.length && w.w.from !== w.w.to && (views.has(w.w.from) || (!w.w.from && w.w.dock)) && (views.has(w.w.to) || (!w.w.to && w.w.dock)), MANY = 30; let routed = '';
function routeUnbent(some = null) {
  const list = [...wires.values()].filter(unbent), boxes = [...views].filter(v => v[1].kind !== 'note').map(([id, v]) => ({ id, l: v.x, t: v.y, r: v.x + v.s.w, b: v.y + v.s.h })); for (const [side, v] of docks) boxes.push({ id: 'dock ' + side, l: v.x, t: v.y, r: v.x + v.s.w, b: v.y + v.s.h });
  const links = (some || list).map(({ w: l }) => ({ key: l.key, from: l.from || 'dock in', to: l.to || 'dock out', out: (l.from || l.dock.key) + '>' + l.fromKey, in: (l.to || l.dock.key) + '<' + l.toKey, a: tips(l)[0], b: tips(l)[1], wide: D().items[l.item].f ? 74 : 112 }));
  if (some) { routed = ''; if (links.length > MANY) return links.forEach(l => show(wires.get(l.key), trace('angle', l.a, l.b))); }
  else { const now = JSON.stringify([links, boxes]); if (now === routed) return; routed = now; }
  const moving = new Set(links.map(l => l.key)), found = wayRound(links, boxes, some ? list.filter(w => !moving.has(w.w.key) && w.way).map(w => w.way) : []);
  for (const [key, way] of found) { const w = wires.get(key); w.way = way; w.shape = ''; show(w, { d: 'M' + way.pts.join('L'), legs: [way.pts], mids: [way.at] }); }
}
/* Whether a wire stands for a link that would carry a fluid between planets. */
export const cutOff = l => l.ids.some(i => results.cut.has(i));
/* One label for each waypoint, or one in all. */
function labels(w) {
  const l = w.w, many = Math.max(1, w.bends.length), tier = D().belts[app.belt[app.mode]], belts = tier && l.rate > 0 && !D().items[l.item].f ? l.rate / tier[1] : 0, over = belts > 1 + 1e-6; while (w.tags.length > many) w.tags.pop().el.remove();
  while (w.tags.length < many) { const num = h('b'), belt = h('small'), el = h('div', { class: 'tag', 'data-link': l.key, 'data-k': w.tags.length }, icon(l.item, itemName(l.item)), num, belt); $('#tags').append(el); w.tags.push({ el, num, belt, at: null }); }
  w.tags.forEach((t, k) => { t.num.textContent = rate(l.rate); t.belt.textContent = belts ? `${fmt(belts)} belt${belts === 1 ? '' : 's'}` : ''; t.belt.classList.toggle('over', over); t.el.title = itemName(l.item) + (over ? `, more than one ${tier[0].toLowerCase()}` : '') + (w.bends.length ? '' : ' (drag to bend the link)'); t.el.classList.toggle('first', l.first); t.el.classList.toggle('cut', cutOff(l)); t.el.classList.toggle('on', l.key === picturedLink); t.el.classList.toggle('held', l.key === picturedLink && k === picturedBend && w.bends.length > 0); });
}
/* ---- waypoints ---- */
const pictured = () => picturedLink ? wires.get(picturedLink) : null, setPath = (w, list, tag = null) => change(d => setBends(d, w.w.ids, level(), list), tag);
/* Add a waypoint to the open link: where it passes nearest to `spot`, or, from the menu, where one more label has the most room. A link without any gets two,
   the first of them where its label is, so that the link can be shaped at once. */
export function addBend(spot = null) {
  const w = pictured(); if (!w) return; if (w.bends.length > BENDS - 2) return say('This link has as many waypoints as it can hold.');
  const none = !w.bends.length, had = none ? [w.tags[0].at.map(Math.round)] : w.bends, wide = Math.max(...w.tags.map(t => t.el.offsetWidth)) + 8, off = at => had.every(p => Math.abs(p[0] - at[0]) >= wide || Math.abs(p[1] - at[1]) >= 28);
  const bare = at => off(at) && ![...views.values()].some(v => v.kind !== 'note' && at[0] + wide / 2 > v.x && at[0] - wide / 2 < v.x + v.s.w && at[1] + 12 > v.y && at[1] - 12 < v.y + v.s.h);
  const q = spot ? nearest(w.drawn, spot) : roomy(w.drawn, had, bare) || roomy(w.drawn, had, off); let at, k;
  if (q) { at = q.at.map(Math.round); k = none ? +(q.far >= nearest(w.drawn, had[0]).far) : q.leg + (w.w.from ? 0 : 1); }   // a link from outside has no leg before its first waypoint
  else { const i = picturedBend ?? had.length - 1; at = had[i].slice(); while (!off(at)) at[1] += GRID * 2; k = i + 1; }   // too short for two labels, so beside it
  setPath(w, [...had.slice(0, k), at, ...had.slice(k)]); seal(); pick([], picturedLink, k);
}
export function dropBend(k = picturedBend) { const w = pictured(); if (!w || k === null) return; setPath(w, w.bends.filter((_, i) => i !== k)); seal(); pick([], picturedLink); }
export const resetPath = () => { const w = pictured(); if (!w) return; setPath(w, []); seal(); pick([], picturedLink); };
export const setStyle = style => { const w = pictured(); if (w) change(d => { for (const l of d.links) if (w.w.ids.includes(l.id)) { if (style) l.style = style; else delete l.style; } }); seal(); };
export const pathOf = key => { const w = wires.get(key); return w ? w.bends.length : 0; };
/* Wires whose visible ends are all among these: their waypoints move along. One to the spaceport has an end that stays. */
const inside = has => [...wires.values()].filter(w => !w.w.dock && (!w.w.from || has(w.w.from)) && (!w.w.to || has(w.w.to))), whole = has => inside(has).filter(w => w.bends.length);
/* While all of a link moves its shape stays the same, so the drawing is only pushed along. */
const shift = (w, x, y) => { w.g.style.transform = x || y ? `translate(${x}px,${y}px)` : ''; w.tags.forEach(t => { t.el.style.transform = `translate(${t.at[0] + x}px,${t.at[1] + y}px) translate(-50%,-50%)`; }); };
const slide = (d, list) => list.forEach(w => setBends(d, w.w.ids, level(), w.bends));

/* The two ends of the strip: what the limit counts, on a button that switches it, and the unit. */
function showUnit(n, v, free) {
  const what = n.aim || '', rated = !!what || free; if (v.aim !== what) { v.aim = what; v.how.replaceChildren(what ? icon(what, itemName(what)) : '×'); } v.unit.textContent = rated ? per() : '';
  const now = what ? `${itemName(what)} ${per()}` : free ? 'crafts ' + per() : 'machines', to = what ? free ? 'crafts' : 'machines' : 'a rate'; v.how.title = `Limit in ${now}. Click to use ${to} (M)`; v.how.setAttribute('aria-label', `Limit in ${now}, use ${to}`); v.input.setAttribute('aria-label', `Limit for ${nameOf(n.id)}, ${now}`);
}
const WHY = { 'needs-limit': 'needs a limit', unavailable: 'no machine here', unsettled: 'loop does not settle' };
let solved = null, solvedFor = null, shownTab = null, said = '', offer = null;
/* A line at the bottom. act: [label, function] adds a button; the line then stays until something else is said or edited. */
export const say = (t, act = null) => { said = t; offer = act; $('#msg').replaceChildren(t || (!building() && results && results.errors[0]) || '', ...(act ? [h('button', { type: 'button', onclick: () => { say(''); act[1](); } }, act[0])] : [])); $('#msg').classList.toggle('bad', !t); };
function crumbs(d, at) { const go = (id, name, here) => h('button', { type: 'button', 'aria-current': here && 'page', onclick: () => enter(id) }, name), path = trail(d, at); $('#crumbs').hidden = !path.length; $('#crumbs').replaceChildren(...(path.length ? [go('', 'Factory'), ...path.flatMap(g => [h('i', {}, '›'), go(g.id, g.name, g.id === at)])] : [])); }
export function draw() {
  const d = doc(), at = level(), moved = shownTab !== current(); if (solvedFor !== d) { solved = evaluate(D(), d, d.settings); solvedFor = d; if (!moved) { said = ''; offer = null; } } results = solved; if (moved) { shownTab = current(); picked.clear(); lit.clear(); picturedLink = null; } seen = survey(d, results, at);
  const { planet } = placeAt(d, at), here = things(d).filter(v => v.in === at), live = new Set(here.map(n => n.id)); crumbs(d, at);
  for (const [id, v] of views) if (!live.has(id)) { v.el.remove(); views.delete(id); } for (const id of picked) if (!live.has(id)) picked.delete(id);
  for (const n of here) {
    if (n.id[0] === 't') { drawNote(n); continue; } const kind = n.id[0] === 'g' ? 'outpost' : isSplitter(n) ? 'splitter' : 'node', R = results.nodes.get(n.id), cfg = R && R.cfg, p = cells(kind, n), sig = [app.mode, kind, n.planet, n.recipe, cfg && cfg.mid, JSON.stringify(badges(cfg)), ...p.ins.map(c => c.key + c.item), '>', ...p.outs.map(c => c.key + c.item)].join('|'); let v = views.get(n.id);
    if (!v || v.sig !== sig) { const nv = build(kind, n, p, cfg), had = v && v.el === document.activeElement; if (v) v.el.replaceWith(nv.el); else $('#nodes').append(nv.el); nv.sig = sig; views.set(n.id, v = nv); if (had) v.el.focus({ preventScroll: true }); }
    v.p = p; v.x = n.x; v.y = n.y; place(v); const name = nameOf(n.id), box = seen.boxes.get(n.id), free = kind === 'node' && machineFree(n), flag = box ? box.unsized ? box.unsized + ' without a size' : '' : R.problem && (kind === 'node' || n.id && R.ins.length) ? WHY[R.problem] : '', stray = kind === 'node' && (!R.cfg || !!ruledOut(D(), recipe(D(), n.recipe), planet)), shown = stray ? 'not here' : box ? power(box.kw) : kind === 'splitter' || free ? rate(R.crafts) : fmt(R.machines), under = kind === 'node' && R.cap !== null && !R.problem && (free ? R.crafts : R.machines) < R.cap * (1 - 1e-6), short = under && n.aim;
    v.count.classList.toggle('stray', stray); v.count.textContent = stray ? shown : short && !free ? `${shown} of ${fmt(R.cap)}` : shown; const has = [isPack(app.mode) && kind === 'node' && cfg && cfg.mid && D().machines[cfg.mid].n, v.badges && v.badges.said].filter(Boolean).join(', '); v.el.title = kind === 'outpost' ? name + ' (double-click to open)' : name + (has ? '\n' + has : ''); v.el.classList.toggle('flag', !!flag); if (v.title) v.title.textContent = name; if (v.on) { const on = planetName(n.planet); v.on.textContent = name.startsWith(on) ? '' : on; v.el.title = `${name}, on ${on} (double-click to open)`; }
    if (v.input) { v.input.placeholder = R.problem === 'needs-limit' ? 'how many?' : flag; v.input.classList.toggle('under', under); showUnit(n, v, free); if (document.activeElement !== v.input) v.input.value = limitText(n); }
    v.el.setAttribute('aria-label', `${name}, ${n.planet ? `on ${planetName(n.planet)}, ` : box ? 'outpost, ' : ''}${shown}${kind === 'node' && !free ? ' machines' : ''}${has ? ', ' + has : ''}${flag ? ', ' + flag : ''}${short ? `, held back from ${limitText(n)} ${itemName(n.aim).toLowerCase()} ${per()}` : ''}`);
    for (const [side, l] of [['in', p.ins], ['out', p.outs]]) for (const c of l) { const [b, tag] = v.tags[side + c.key], amount = c.open && c.amount > 0 ? rate(c.amount) : '', what = c.item ? itemName(c.item) : 'Nothing yet';
      b.classList.toggle('open', c.open); b.classList.toggle('faint', !c.open && !c.linked); tag.textContent = amount; b.title = what; b.setAttribute('aria-label', `${what}, ${side === 'in' ? 'input' : 'output'}${amount ? `, ${amount} ${side === 'in' ? 'missing' : 'spare'}` : ''}`);
      if (kind === 'splitter') b.classList.toggle('first', String(side === 'in' ? n.inFirst : n.filter ? n.outFirst || 0 : n.outFirst) === c.key); }
  }
  for (const [key, w] of wires) if (!seen.wires.has(key)) { w.g.remove(); w.tags.forEach(t => t.el.remove()); wires.delete(key); } if (picturedLink && !seen.wires.has(picturedLink)) picturedLink = null; if (!picturedLink || !(picturedBend < seen.wires.get(picturedLink).bends.length)) picturedBend = null;
  for (const [key, l] of seen.wires) { let w = wires.get(key);
    if (!w) { const g = document.createElementNS(SVG, 'g'), line = document.createElementNS(SVG, 'path'), hit = document.createElementNS(SVG, 'path'); line.setAttribute('class', 'line'); hit.setAttribute('class', 'hit'); g.dataset.link = key; g.append(line, hit); lines.append(g); wires.set(key, w = { g, line, hit, tags: [] }); }
    w.w = l; w.bends = l.bends; labels(w); w.g.classList.toggle('first', l.first); w.g.classList.toggle('stub', (!l.from || !l.to) && !l.dock); } drawDocks(); for (const w of wires.values()) route(w);
  routeUnbent();
  $('#empty').hidden = here.length > 0 || !!at; say(said, offer); showPicked(); showView();
}
/* Beside everything on this level, and level with its middle. */
function drawDocks() {
  const vs = [...views.values()], x0 = Math.min(...vs.map(v => v.x)), x1 = Math.max(...vs.map(v => v.x + v.s.w)), mid = (Math.min(...vs.map(v => v.y)) + Math.max(...vs.map(v => v.y + v.s.h))) / 2;
  for (const side of ['in', 'out']) { const rows = seen.docks[side]; let v = docks.get(side); if (!rows.length) { if (v) v.el.remove(); docks.delete(side); continue; } const s = { w: DOCK.w, h: DOCK.head + DOCK.row * rows.length }, title = side === 'in' ? 'Arrivals' : 'Departures';
    if (!v) { v = { side, title, el: h('section', { class: 'dock ' + side, 'aria-label': `Spaceport, ${title.toLowerCase()}` }), sig: '' }; docks.set(side, v); $('#nodes').append(v.el); }
    Object.assign(v, { rows, s, x: snap(side === 'in' ? x0 - DOCK.off - s.w : x1 + DOCK.off), y: snap(mid - s.h / 2) }); place(v); v.el.style.width = s.w + 'px'; v.el.style.height = s.h + 'px';
    const said = rows.map(r => ({ name: itemName(r.item), at: (side === 'in' ? 'from ' : 'to ') + placeCalled(r.place), rate: rate(r.rate) + per(), cut: r.ids.some(i => results.cut.has(i)) })), sig = JSON.stringify([app.mode, rows.map(r => [r.key, r.planet]), said]); v.said = said; if (v.sig === sig) continue; v.sig = sig; const had = v.el.contains(document.activeElement) && document.activeElement.dataset.key;
    v.el.replaceChildren(h('h3', {}, title, h('small', {}, 'Spaceport')), ...rows.map((r, k) => h('button', { type: 'button', 'data-key': r.key, class: r.planet + (said[k].cut ? ' cut' : ''), title: `${said[k].name} ${said[k].at}. Click to go there`, 'aria-label': `${said[k].name}, ${said[k].rate} ${said[k].at}, go there`, onclick: () => follow(docks.get(side).rows.find(q => q.key === r.key).far) }, icon(r.item, said[k].name), h('span', {}, said[k].name, h('small', {}, pictureOf(r.planet), said[k].at)), h('b', {}, said[k].rate))));
    if (had !== undefined && had !== false) [...v.el.querySelectorAll('button')].find(b => b.dataset.key === had)?.focus({ preventScroll: true }); }
}
/* What a place is called: a section by its name, the main factory by its planet. */
export const placeCalled = id => { const d = doc(); return id ? d.outposts.find(g => g.id === id).name : planetName(d.settings.planet); };
/* Go to these machines, wherever they are, and select them. */
export function follow(ids) {
  const at = id => doc().nodes.find(n => n.id === id)?.in, lvl = at(ids[0]); if (lvl === undefined) return; enter(lvl); const mine = ids.filter(i => at(i) === lvl); say(''); pick(mine); fit(mine); told(); focusNode(mine[0]);   // told again, so that the panel keeps out of the way of where they now are
}
/* For a link: the ends that lie in another planet's place, as [{ name, ids }]. */
export function farEnds(l) { const d = doc(), here = places(d), mine = here(level()).id, out = new Map(), of = new Map(d.nodes.map(n => [n.id, n.in])); for (const e of d.links) if (l.ids.includes(e.id)) for (const id of [e.from, e.to]) { const p = here(of.get(id)); if (p.id === mine) continue; if (!out.has(p.id)) out.set(p.id, { name: placeCalled(p.id), planet: p.planet, ids: [] }); if (!out.get(p.id).ids.includes(id)) out.get(p.id).ids.push(id); } return [...out.values()]; }
function showPicked() { const along = new Set(picked.size > 1 ? whole(i => picked.has(i)) : []); for (const [id, v] of views) { const on = picked.has(id); v.el.classList.toggle('on', on); v.el.classList.toggle('lit', lit.has(id)); const t = on && picked.size === 1 ? 0 : -1; if (v.input) v.input.tabIndex = v.how.tabIndex = t; for (const k in v.tags) v.tags[k][0].tabIndex = t; } for (const [id, w] of wires) { w.g.classList.toggle('on', id === picturedLink); w.tags.forEach((t, k) => { t.el.classList.toggle('on', id === picturedLink); t.el.classList.toggle('held', id === picturedLink && k === picturedBend); t.el.classList.toggle('along', along.has(w)); }); } }
export function pick(ids, link = null, bend = null) { picked.clear(); ids.forEach(i => picked.add(i)); picturedLink = link; picturedBend = bend; lit.clear(); showPicked(); told(); }
export const focusNode = id => { const v = views.get(id); if (v) v.el.focus({ preventScroll: true }); };
export const typeLimit = first => { const v = views.get([...picked][0]); if (!v || !v.input) return; v.input.focus({ preventScroll: true }); v.input.value = first; v.input.dispatchEvent(new Event('input')); };

/* ---- edits ---- */
/* Start with the machine last chosen for this kind of recipe, else the best one a player normally has on this planet. */
function newNode(d, r, x, y) {
  const { s } = placeAt(d, level()), o = { ...settings(app.mode), ...s, machine: {}, rowModule: {}, module: '', fallback: '', beacon: '', beaconN: 0, fuel: 'coal' }, best = off => configure(D(), { ...o, off }, r), wanted = preferred(D(), s, r, app.last);
  let c = best(app.mode === 'sa' ? lockedFor(s.planet) : {}) || best({}); if (wanted) c = configure(D(), { ...o, off: {}, machine: { [r.id]: wanted } }, r);
  const n = { id: freshId(d.nodes), recipe: r.id, machine: (c && c.mid) || '', module: '', beacon: '', beaconN: 0, fuel: 'coal', limit: null, ...(app.count === 'rate' && r.o.length ? { aim: r.o[0][0], rate: null } : {}), x: snap(x), y: snap(y), in: level() }; d.nodes.push(n); return n;
}
/* The real nodes behind one end of a link. For an outpost: those still open for this item, or else those it already crosses to. */
function ends({ id, side, key, item }) {
  const kind = kindOf(id); if (kind === 'node') return [{ id }]; if (kind === 'splitter') return [{ id, slot: +key }];
  const p = seen.boxes.get(id)[side === 'out' ? 'outs' : 'ins'].find(q => q.item === item); return p ? [...new Set(p.open.length ? p.open : p.via)].map(i => ({ id: i })) : [];
}
const linkUp = (d, outs, ins, item) => { for (const a of outs) for (const b of ins) if (!flies(a.id, b.id, item, d)) d.links.push({ from: a.id, to: b.id, item, fromSlot: a.slot, toSlot: b.slot }); };
/* Whether a link would carry a fluid from one site to another, which is refused. */
const flies = (a, b, item, d = doc()) => { if (!D().items[item].f) return false; const here = places(d), site = id => here(d.nodes.find(n => n.id === id).in).site; return site(a) !== site(b); };
/* The same for a fluid between these ends and this level. */
const farOff = (l, item) => !!item && D().items[item].f && l.every(e => { const d = doc(); return placeAt(d, d.nodes.find(n => n.id === e.id).in).site !== placeAt(d, level()).site; });
const FULL = 'A splitter takes two links on each side. Add another splitter to split further.';
function connect(from, to) { const item = from.item || to.item, [a, b] = from.side === 'out' ? [from, to] : [to, from], outs = ends({ ...a, item }), ins = ends({ ...b, item }), count = doc().links.length; if (outs.some(a => ins.length && ins.every(b => flies(a.id, b.id, item)))) return say(whyGrounded(D(), item)); change(d => linkUp(d, outs, ins, item)); seal(); if (doc().links.length === count && (kindOf(a.id) === 'splitter' || kindOf(b.id) === 'splitter')) say(FULL); }
/* Add a recipe or a splitter with its centre at a point, or joined to `from` = { id, item, side, key }, where side is that cell's own side. */
function add(r, x, y, from, planet) {
  if (planet && neighbours(doc(), level()).length && planet !== placeAt(doc(), level()).planet) return say(`${r.n} cannot be made on ${placeName()}.`, [`Switch to ${placeName(planet)}`, () => { setPlanet(planet); add(r, x, y, from); }]);
  const was = placeName(); let id; const mine = from && (from.side === 'out' ? 'in' : 'out'), far = from && ends(from); change(d => { if (planet) settle(d, level(), planet);
    const n = r === SPLITTER ? newSplitter(d, x, y, level()) : newNode(d, r, x, y), two = [0, 1].map(k => ({ key: String(k) })), q = r === SPLITTER ? null : ports(D(), n, placeAt(d, level()).s), p = q ? { ins: q.ins.map(key => ({ key })), outs: q.outs.map(key => ({ key })) } : { ins: two, outs: two }, s = size(p, q ? 'node' : 'splitter'); id = n.id;
    if (from) { const [px, py] = portAt({ x: 0, y: 0, p, s }, mine, q ? from.item : '0'), near = [{ id, slot: 0 }]; n.x = snap(x - px); n.y = snap(y - py); mine === 'in' ? linkUp(d, far, near, from.item) : linkUp(d, near, far, from.item); if (from.tidy) while (d.nodes.some(z => z !== n && z.in === n.in && Math.abs(z.x - n.x) < 150 && Math.abs(z.y - n.y) < s.h + 10)) n.y += GRID; }
    else { n.x = snap(x - s.w / 2); n.y = snap(y - s.h / 2); } }); seal(); pick([id]); reveal(id); focusNode(id); if (planet) say(moved(r.n, was));
}
/* An empty factory or section follows what is asked of it to another planet. One with machines in it is only ever switched by the user. */
const placeName = (planet = placeAt(doc(), level()).planet) => D().planets[planet].n, moved = (what, was, whole = false) => `Switched to ${placeName()}, ${whole ? `where nothing has to be brought in for ${what.toLowerCase()}` : `because ${what.toLowerCase()} cannot be made on ${was}`}.`;
/* An edit that can bring machines to another planet. It says what no longer runs or fits there. */
function across(edit, asked = 0) { const was = doc(); change(edit); seal(); return () => { const t = shifted(D(), was, doc(), asked); if (t) say(t); }; }
/* Put the section that a level belongs to, or the factory itself, on another planet. */
export const setPlanet = (planet, at = level()) => across(d => { const { id } = placeAt(d, at), g = d.outposts.find(v => v.id === id); if (g) renamed(g, g.planet, planet); settle(d, at, planet); })();
/* A section still called after its old planet is called after the new one. */
const renamed = (g, was, planet) => { const old = was ? planetName(was) : ''; if (old && new RegExp(`^${old}( \\d+)?$`).test(g.name)) g.name = planetName(planet) + g.name.slice(old.length); };
/* A new, empty section beside what is on the top level, and go there. */
export function addSection(planet) {
  let id; change(d => { const top = things(d).filter(v => !v.in), last = top.filter(v => v.planet).pop();
    const g = { id: freshId(d.outposts, 'g'), name: sectionName(D(), d, planet), planet, x: last ? last.x + 300 : top.length ? Math.min(...top.map(v => v.x)) : 0, y: last ? last.y : top.length ? Math.min(...top.map(v => v.y)) - 260 : 0, in: '' }; while (top.some(v => Math.abs(v.x - g.x) < 260 && Math.abs(v.y - g.y) < 200)) g.x += 300; id = g.id; d.outposts.push(g); }); seal();
  enter(id); say(`This is ${planetName(planet)}. Double-click to place a recipe, or press B to auto-build. What you make here can be linked to machines on other planets from the main factory.`);
}
/* Make an outpost a Planet section, or with '' an ordinary outpost again. */
export const setSection = (id, planet) => across(d => { const g = d.outposts.find(v => v.id === id); if (planet) { renamed(g, g.planet, planet); g.planet = planet; } else delete g.planet; })();
const BRING = Symbol('bring'), SPLIT = { value: SPLITTER, icon: 'splitter', label: 'Splitter, to share or combine links' };
export function addAt(cx, cy) { const [x, y] = toWorld(cx, cy); openPicker(cx, cy, null, (r, planet) => add(r, x, y, null, planet), [SPLIT]); }
function addFrom(from, cx, cy, wx, wy) {
  if (!from.item) return say('Link something into the splitter first, so it knows what it carries.');
  if (farOff(ends(from), from.item)) return say(whyGrounded(D(), from.item));
  if (kindOf(from.id) === 'splitter' && doc().links.filter(l => l[from.side === 'out' ? 'from' : 'to'] === from.id).length > 1) return say(FULL);
  const short = from.side === 'in' && lacking(from); openPicker(cx, cy, { item: from.item, side: from.side === 'out' ? 'in' : 'out' }, (r, planet) => r === AUTO ? feed(from) : r === BRING ? bring(from, views.get(from.id).tags['in' + from.key][0]) : add(r, wx, wy, from, planet), [short > 0 && { value: AUTO, icon: from.item, label: `Auto-build this, ${rate(short)}${per()}` }, short > 0 && flying(from.item) && { value: BRING, icon: from.item, label: 'Bring it from another planet…' }, SPLIT].filter(Boolean));
}

/* ---- auto-build and tidy ---- */
const lacking = ({ id, key }) => { const c = views.get(id).p.ins.find(q => q.key === key); return c && c.open ? c.amount : 0; };
const hits = (a, b) => a.x < b.x + b.w + 20 && b.x < a.x + a.w + 20 && a.y < b.y + b.h + 20 && b.y < a.y + a.h + 20;
const frames = list => list.map(v => ({ x: v.x, y: v.y, w: v.s.w, h: v.s.h }));
/* Put a finished auto-build on the canvas as one undo step, clear of what is there. */
function settleIn(r, dx, dy, s = placeAt(doc(), level()).s, first = '') {
  const old = frames([...views.values()]), mine = r.rows.map(({ n }) => ({ n, ...size(ports(D(), n, s)) })); for (const m of mine) { m.x = m.n.x + dx; m.y = m.n.y + dy; }
  const x0 = Math.min(...mine.map(m => m.x)), y0 = Math.min(...mine.map(m => m.y)), whole = { x: x0, y: y0, w: Math.max(...mine.map(m => m.x + m.w)) - x0, h: Math.max(...mine.map(m => m.y + m.h)) - y0 }; let down = 0; while (old.some(o => hits({ ...whole, y: whole.y + down }, o))) down += GRID * 4;
  for (const m of mine) { m.n.x = snap(m.x); m.n.y = snap(m.y + down); } change(d => { d.nodes = structuredClone(r.nodes); d.links = structuredClone(r.links); settle(d, level(), s.planet); }); seal(); pick(r.added); fit(r.added); stage.focus({ preventScroll: true });
  const loops = r.limited > 1 ? `${r.limited} of ${r.rows.length} machines have their own limit, because loops or by-products leave more than one way to run this.` : '', apart = r.apart.length ? `${r.apart.join(' and ')} is both made here and brought in, so link it yourself.` : ''; say([first && moved(first, s.was, s.whole), r.off ? 'Some counts differ from the plan. Check the red cells.' : '', apart, loops].filter(Boolean).join(' '));
}
/* Returns what is wrong, or nothing. ask.planet moves the factory or section there, in the same undo step. ask.whole: not because it must, but because all of it can be made there. */
export function autoBuild({ planet = placeAt(doc(), level()).planet, whole = false, ...ask }) { const d = settled(doc(), level(), planet), { s } = placeAt(d, level()), go = planet !== placeAt(doc(), level()).planet, was = placeName(), r = autobuild(D(), d, { ...ask, at: level() }); if (r.error) return r.error; const old = frames([...views.values()]); settleIn(r, old.length ? Math.min(...old.map(o => o.x)) : 0, old.length ? Math.max(...old.map(o => o.y + o.h)) + 60 : 0, { ...s, was, whole }, go ? itemName(ask.item) : ''); }
/* Build whatever a red input is short of, to its left, and link it. */
export function feed(from) {
  const amount = lacking(from), given = supplied().filter(i => i !== from.item); if (!(amount > 0)) return say('This input has no size yet. Set a limit first, so there is an amount to build for.');
  const { s, id } = placeAt(doc(), level()), ask = { item: from.item, rate: amount, given, last: app.last }; if (farOff(ends(from), from.item)) return say(whyGrounded(D(), from.item)); const r = autobuild(D(), doc(), { ...ask, at: level(), join: ends(from) });
  if (r.error && flying(from.item)) { const l = sources(from.item); if (l.length) return say(r.error, l.length === 1 ? [`Bring it from ${planetName(l[0])}`, () => bringFrom(from, l[0])] : ['Bring it from…', () => bring(from, $('#msg'))]); }
  if (r.error) { const fed = ends(from).map(e => doc().nodes.find(n => n.id === e.id)).filter(n => !isSplitter(n) && placeAt(doc(), n.in).id === id), to = elsewhere(D(), s, ask, planet => fed.every(n => nodeConfig(D(), n, { ...s, planet }))); return say(r.error, to && [`Switch to ${placeName(to)}`, () => { setPlanet(to); feed(from); }]); }
  const v = views.get(from.id), right = Math.max(...r.rows.map(({ n }) => n.x + size(ports(D(), n, s)).w)), tall = Math.max(...r.rows.map(({ n }) => n.y)); settleIn(r, v.x - 150 - right, v.y - tall / 2); fit([...r.added, from.id]);
}
/* ---- over several planets ---- */
export const flying = item => app.mode === 'sa' && !D().items[item].f;
const sources = item => makers(D(), doc().settings, item, supplied().filter(i => i !== item), app.last).filter(p => p !== placeAt(doc(), level()).planet);
const apply = B => { change(d => { for (const k of ['nodes', 'links', 'outposts', 'settings']) d[k] = structuredClone(B.doc[k]); }); seal(); };
const after = B => [B.off ? 'Some counts differ from the plan. Check the red cells.' : '', B.apart.length ? `${B.apart.join(' and ')} is both made and brought in, so link it yourself.` : '', B.crowded ? 'Some planets grew over each other. Press T to line them up.' : ''];
/* Build what spread() worked out, as one undo step. */
export function buildSpread(S) {
  const was = planetName(placeAt(doc(), level()).planet), B = buildOver(D(), doc(), S, { level: level() }), names = S.parts.map(p => planetName(p.planet)); apply(B); const now = planetName(placeAt(doc(), level()).planet); pick([]); fit(); stage.focus({ preventScroll: true });
  say([names.length > 1 ? `Built on ${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}. Each has a tab at the top.` : `Built on ${names[0]}, in ${B.seats[S.at] ? 'its own tab' : 'the main factory'}.`, now !== was ? `The main factory is now on ${now}.` : '', ...after(B)].filter(Boolean).join(' '));
}
/* A red input: name the planets that can make it, then build it there and link it. */
export function bring(from, anchor) {
  if (!(lacking(from) > 0)) return say('This input has no size yet. Set a limit first, so there is an amount to build for.'); const l = sources(from.item); if (!l.length) return say(`No other planet can make ${itemName(from.item).toLowerCase()}.`);
  openMenu(anchor, [{ head: `Bring ${itemName(from.item).toLowerCase()} from` }, ...l.map(p => [planetName(p), () => bringFrom(from, p), pictureOf(p)])]);
}
function bringFrom(from, planet) {
  const item = from.item, S = spread(D(), doc().settings, { item, rate: lacking(from), home: placeAt(doc(), level()).planet, at: { [item]: planet }, given: supplied().filter(i => i !== item), last: app.last }); if (S.error) return say(S.error);
  const B = buildOver(D(), doc(), S, { level: level(), join: ends(from) }), made = B.rows.filter(v => v.k === S.parts.findIndex(p => p.planet === S.at) && v.r.outs.some(o => o[0] === item)).map(v => v.n.id); apply(B); pick([from.id]); fit(); say([`${itemName(item)} now comes from ${planetName(planet)}.`, ...after(B)].filter(Boolean).join(' '), ['Go there', () => follow(made)]);
}
/* Lay out the selection, or everything on this level, around where it already is. */
export function tidy() {
  const ids = (picked.size > 1 ? [...picked] : [...views.keys()]).filter(i => i[0] !== 't'); if (!ids.length) return; const has = new Set(ids), box = ids.map(id => ({ id, w: views.get(id).s.w, h: views.get(id).s.h })), P = layout(box, [...seen.wires.values()].filter(w => has.has(w.from) && has.has(w.to)));
  const x = Math.min(...ids.map(i => views.get(i).x)), y = Math.min(...ids.map(i => views.get(i).y)); change(d => { movable(d).forEach(n => { const p = P.get(n.id); if (p) { n.x = x + p.x; n.y = y + p.y; } }); [...wires.values()].filter(w => w.bends.length && (!w.w.from || has.has(w.w.from)) && (!w.w.to || has.has(w.w.to))).forEach(w => setBends(d, w.w.ids, level(), [])); }); seal(); if (picked.size < 2) fit();
}
/* Put a splitter into the selected link, or drop a loose one at a point. */
export function splitHere(cx, cy) {
  const w = picturedLink && seen.wires.get(picturedLink); if (!w || !w.from || !w.to) { const [x, y] = toWorld(cx, cy); return add(SPLITTER, x, y); }
  const mine = doc().links.filter(l => w.ids.includes(l.id)); if (farOff(mine.flatMap(l => [{ id: l.from }, { id: l.to }]), w.item) || cutOff(w)) return say(whyGrounded(D(), w.item)); const outs = new Set(mine.map(l => l.from)), ins = new Set(mine.map(l => l.to)); if (outs.size > 2 || ins.size > 2) return say(FULL);
  const { mids, bends } = wires.get(w.key), half = bends.length >> 1, [x, y] = mids[half], look = list => ({ style: w.style, bends: { [level()]: list } }), before = look(bends.slice(0, half)), after = look(bends.slice(half)); let id;
  change(d => { const n = newSplitter(d, x - CELL - MID / 2, y - MID / 4, level()); id = n.id; d.links = d.links.filter(l => !w.ids.includes(l.id));
    const done = new Set(); for (const l of mine) { if (!done.has(l.from)) d.links.push({ from: l.from, to: id, item: l.item, fromSlot: l.fromSlot, ...before }); done.add(l.from); } const sent = new Set(); for (const l of mine) { if (!sent.has(l.to)) d.links.push({ from: id, to: l.to, item: l.item, toSlot: l.toSlot, ...after }); sent.add(l.to); } }); seal(); pick([id]); reveal(id); focusNode(id);
}
/* ---- outposts ---- */
const spots = new Map();   // where each level was last looked at, until the page closes
export function enter(id) { const key = i => current().id + i, was = level(); if (was === id) return; spots.set(key(was), { ...seeView() }); pick([]); setLevel(id); const old = spots.get(key(id)); if (old) moveView(old); else fit(); stage.focus({ preventScroll: true }); }
export const leave = () => { const path = trail(doc(), level()); if (path.length) enter(path.length > 1 ? path[path.length - 2].id : ''); };
export function groupPicked() { if (!picked.size) return; let id; change(d => { id = group(d, picked, level()); }); seal(); pick([id]); reveal(id); focusNode(id); }
export function ungroupPicked() { const boxes = [...picked].filter(i => i[0] === 'g'); if (!boxes.length) return; const out = [], tell = across(d => boxes.forEach(i => out.push(...ungroup(d, i)))); pick([...out, ...[...picked].filter(i => i[0] !== 'g')]); tell(); }

/* Links to what is gone go with it, in prune(). */
const without = (d, ids) => { for (const k of ['nodes', 'outposts', 'notes']) d[k] = d[k].filter(v => !ids.has(v.id)); };
/* Delete a Planet section and everything in it, from its tab. */
export function removeSection(id) {
  const g = doc().outposts.find(v => v.id === id), ids = deep(doc(), [id]), n = doc().nodes.filter(v => ids.has(v.id)).length; if (trail(doc(), level()).some(v => v.id === id)) enter(g.in);
  change(d => without(d, ids)); seal(); say(`Deleted “${g.name}”${n ? ` and the ${n === 1 ? 'machine' : n + ' machines'} in it` : ''}.`, ['Undo', undo]);
}
export const renameSection = (id, name) => { name = name.trim().slice(0, NAME); if (name) change(d => { d.outposts.find(g => g.id === id).name = name; }); seal(); };
/* The whole selection or link. While a waypoint is selected that goes first, unless `all`. */
export function remove(all) {
  if (all !== true && !picked.size && picturedBend !== null) return dropBend();
  const w = picturedLink && seen.wires.get(picturedLink), gone = new Set(w ? w.ids : []); if (!picked.size && !w) return; const ids = deep(doc(), picked);
  change(d => { d.links = d.links.filter(l => !gone.has(l.id)); without(d, ids); }); seal(); pick([]); stage.focus({ preventScroll: true });
}
let clip = null, mouse = null, pastes = 0;
const taken = () => ({ mode: app.mode, ...grab(doc(), picked) });
/* The names go on the system clipboard, so that a blueprint string copied earlier is not what gets pasted next. */
export const copy = () => { if (picked.size) { clip = taken(); pastes = 0; navigator.clipboard?.writeText([...picked].map(nameOf).join('\n')).catch(() => {}); } };
function put(set, dx, dy) { if (!set || !set.top.length || set.mode !== app.mode) return; let ids; const tell = across(d => { ids = drop(d, set, dx, dy, level()); }, set.links.length); pick(ids); focusNode(ids[0]); tell(); }
export const duplicate = () => put(taken(), 40, 40);
export function paste() { if (!clip) return; if (!mouse) { pastes++; return put(clip, 40 * pastes, 40 * pastes); } const [x, y] = toWorld(...mouse), top = things(clip).filter(v => clip.top.includes(v.id)); put(clip, x - Math.min(...top.map(n => n.x)), y - Math.min(...top.map(n => n.y))); }
const movable = things;
const by = (list, dx, dy) => list.map(([x, y]) => [x + dx, y + dy]);
/* Arrow keys: move the selected waypoint, or the selection with the waypoints inside it. */
export function nudge(dx, dy) {
  if (picturedBend !== null) { const w = pictured(); return setPath(w, w.bends.map((p, k) => k === picturedBend ? [p[0] + dx, p[1] + dy] : p), 'nudge'); } if (!picked.size) return;
  const along = whole(i => picked.has(i)).map(w => ({ w: w.w, bends: by(w.bends, dx, dy) })); change(d => { movable(d).forEach(n => { if (picked.has(n.id)) { n.x += dx; n.y += dy; } }); slide(d, along); }, 'nudge'); reveal([...picked][0]);
}

/* Round up some machines, or put them back. With nothing given: the selection, or everything. */
export function roundAll(on = true, ids = picked.size ? deep(doc(), picked) : new Set(doc().nodes.map(n => n.id))) { const R = results; change(d => roundUp(d, R, ids, on)); seal(); }
/* Point out some nodes, or the outposts they are in, until the next click on the canvas. The selection stays, because the sidebar may be counting it. */
export function light(ids) {
  const here = [...new Set(ids.map(seen.rep).filter(Boolean))]; lit.clear(); here.forEach(i => lit.add(i)); showPicked(); told(); if (!ids.length) return; if (!here.length) return say('Those are somewhere else.', ['Go there', () => follow(ids)]); const b = stageBox();
  if (here.some(i => { const r = views.get(i).el.getBoundingClientRect(); return r.right < b.left || r.left > b.right || r.bottom < b.top || r.top > b.bottom; })) fit();
}

/* ---- pointer ---- */
let act = null, boxed = false; export const busy = () => !!act;
/* Window rectangle of a node, so the panel can keep out of its way. stageBox is the part of the canvas in view. */
export const nodeBox = id => views.has(id) ? views.get(id).el.getBoundingClientRect() : null;
const portOf = t => { const b = t.closest && t.closest('.port'); if (!b) return null; const id = b.closest('.node').dataset.id, side = b.dataset.side, key = b.dataset.key; return { id, side, key, item: views.get(id).p[side + 's'].find(c => c.key === key).item }; };
/* The cell of a node that would take a link from `from`: the same item, or a free slot of a splitter. */
const takes = (v, id, from) => { const side = from.side === 'out' ? 'in' : 'out', c = v.p[side + 's'].filter(q => v.kind === 'splitter' ? !q.linked && (from.item || q.item) : q.item === from.item); return id === from.id && v.kind === 'splitter' ? [] : c; };
/* Where a dragged link would land: on a matching cell, or anywhere on a node that has one. */
function target(from, cx, cy) {
  const t = document.elementFromPoint(cx, cy), node = t && t.closest('.node'); if (!node) return null; const id = node.dataset.id, v = views.get(id), side = from.side === 'out' ? 'in' : 'out', p = portOf(t); if (p && p.id === from.id && p.side === from.side) return null;
  if (!from.item && p && p.side === side && p.item) return p; // an unused splitter takes on the item of the cell it is linked to
  const fit = takes(v, id, from), c = (p && p.side === side && fit.find(q => q.key === p.key)) || fit[0]; if (!c) return { blocked: v.kind === 'splitter' && id !== from.id ? FULL : !from.item ? 'Drop it on one of the icons, so the splitter knows what it carries.' : '' };
  return id !== from.id || (p && p.side === side) ? { id, side, key: c.key, item: from.item || c.item } : { blocked: '' };
}
/* Nothing is captured until something really moves. Captured at once, a click and a double click would go to the stage and not to what is under the pointer. */
stage.addEventListener('pointerdown', e => {
  boxed = false; if (act || e.button > 2 || e.target.closest(e.button === 2 ? '#empty, #crumbs' : '.strip, .dock, #empty, #crumbs')) return; const start = { cx: e.clientX, cy: e.clientY, id: e.pointerId, moved: false }, from = e.button === 0 && portOf(e.target), node = e.target.closest('.node'), wire = e.target.closest('[data-link]');
  if (e.target.closest('.writing')) return;
  if (e.target.closest('.grip') && e.button === 0) { const id = node.dataset.id; pick([id]); act = { ...start, kind: 'size', node: id, was: { ...views.get(id).s } }; }
  else if (from) act = { ...start, kind: 'link', from };
  else if (node && e.button === 0) { const id = node.dataset.id; if (e.shiftKey) { const s = new Set(picked); s.has(id) ? s.delete(id) : s.add(id); pick([...s]); } else if (!picked.has(id)) pick([id]); node.focus({ preventScroll: true }); act = { ...start, kind: 'move', node: id, shift: e.shiftKey, ids: [...picked], at: new Map([...picked].map(i => [i, [views.get(i).x, views.get(i).y]])) }; }
  else if (wire && e.button === 0) {
    const key = wire.dataset.link, w = wires.get(key), k = wire.dataset.k === undefined ? null : +wire.dataset.k; pick([], key, w.bends.length ? k : null); stage.focus({ preventScroll: true }); if (k !== null) act = { ...start, kind: 'bend', key, k, from: w.tags[k].at }; return e.preventDefault(); }
  else { const v = seeView(); act = e.button === 2 || (e.shiftKey && e.button === 0) ? { ...start, kind: 'box', had: e.shiftKey ? [...picked] : [] } : { ...start, kind: 'pan', x: v.x, y: v.y }; if (!e.target.matches('.limit')) stage.focus({ preventScroll: true }); }
  e.preventDefault();
});
/* On the window, because until the capture the pointer may leave the stage. */
addEventListener('pointermove', e => {
  if (stage.contains(e.target)) mouse = [e.clientX, e.clientY]; if (!act || e.pointerId !== act.id) return; const dx = e.clientX - act.cx, dy = e.clientY - act.cy, k = seeView().k; if (!act.moved && Math.hypot(dx, dy) < 4) return;
  if (!act.moved) { act.moved = true; stage.setPointerCapture(e.pointerId); stage.classList.add(act.kind); if (act.kind === 'move') { const has = i => act.at.has(i); act.along = whole(has).map(w => [w, w.bends]); act.carried = inside(has).filter(w => !w.bends.length); const slid = new Set(inside(has)), part = [...wires.values()].filter(w => (has(w.w.from) || has(w.w.to)) && !slid.has(w)); act.free = part.filter(unbent); act.wires = part.filter(w => !unbent(w)); } if (act.kind === 'link') for (const [id, v] of views) for (const c of takes(v, id, act.from)) v.tags[(act.from.side === 'out' ? 'in' : 'out') + c.key][0].classList.add('fits'); }
  if (act.kind === 'pan') moveView({ x: act.x + dx, y: act.y + dy });
  else if (act.kind === 'move') { for (const [i, [x, y]] of act.at) { const v = views.get(i); v.x = snap(x + dx / k); v.y = snap(y + dy / k); place(v); } const X = snap(dx / k), Y = snap(dy / k); act.along.forEach(([w, was]) => { w.bends = by(was, X, Y); shift(w, X, Y); }); act.carried.forEach(w => shift(w, X, Y)); act.wires.forEach(route); if (act.free.length) routeUnbent(act.free); }
  else if (act.kind === 'bend') { const w = wires.get(act.key), p = [Math.round(act.from[0]) + snap(dx / k), Math.round(act.from[1]) + snap(dy / k)]; w.bends = w.bends.length ? w.bends.map((q, j) => j === act.k ? p : q) : [p]; route(w); }
  else if (act.kind === 'size') { const v = views.get(act.node); v.s = { w: Math.max(60, snap(act.was.w + dx / k)), h: Math.max(30, snap(act.was.h + dy / k)) }; v.el.style.width = v.s.w + 'px'; v.el.style.height = v.s.h + 'px'; }
  else if (act.kind === 'link') { const v = views.get(act.from.id), p = portAt(v, act.from.side, act.from.key), [x, y] = toWorld(e.clientX, e.clientY); draft.setAttribute('d', (act.from.side === 'out' ? trace(app.lines, p, [x, y]) : trace(app.lines, [x, y], p)).d); }
  else { const b = stage.getBoundingClientRect(); band.hidden = false; band.style.cssText = `left:${Math.min(act.cx, e.clientX) - b.left}px;top:${Math.min(act.cy, e.clientY) - b.top}px;width:${Math.abs(dx)}px;height:${Math.abs(dy)}px`;
    const [x1, y1] = toWorld(Math.min(act.cx, e.clientX), Math.min(act.cy, e.clientY)), [x2, y2] = toWorld(Math.max(act.cx, e.clientX), Math.max(act.cy, e.clientY)); const hit = [...views].filter(([, v]) => v.area ? v.x >= x1 && v.y >= y1 && v.x + v.s.w <= x2 && v.y + v.s.h <= y2 : v.x < x2 && v.x + v.s.w > x1 && v.y < y2 && v.y + v.s.h > y1).map(([i]) => i); picked.clear(); [...act.had, ...hit].forEach(i => picked.add(i)); picturedLink = null; showPicked(); }
});
/* The smallest area around a point. Its inside lets the pointer through, so a plain click there selects it, unless that click clears a selection. */
const areaAt = (x, y) => [...views].filter(([, v]) => v.area && x > v.x && x < v.x + v.s.w && y > v.y && y < v.y + v.s.h).sort((a, b) => a[1].s.w * a[1].s.h - b[1].s.w * b[1].s.h)[0]?.[0];
function finish(e) {
  if (!act || e.pointerId !== act.id) return; const a = act; act = null; stage.classList.remove('pan', 'move', 'link', 'box', 'size', 'bend'); band.hidden = true; draft.setAttribute('d', ''); document.querySelectorAll('.fits').forEach(b => b.classList.remove('fits'));
  if (a.along) { a.along.forEach(([w]) => { shift(w, 0, 0); w.shape = ''; }); a.carried.forEach(w => { shift(w, 0, 0); w.shape = ''; }); routed = ''; } if (e.type === 'pointercancel') return draw();
  if (a.kind === 'move') { if (a.moved) { change(d => { movable(d).forEach(n => { if (a.at.has(n.id)) { const v = views.get(n.id); n.x = v.x; n.y = v.y; } }); slide(d, a.along.map(q => q[0])); }); seal(); routeUnbent(); } else if (!a.shift && a.ids.length > 1) pick([a.node]); }
  else if (a.kind === 'bend') { if (a.moved) { const w = wires.get(a.key); setPath(w, w.bends); seal(); pick([], a.key, a.k); } }
  else if (a.kind === 'size') { if (a.moved) { const v = views.get(a.node); change(d => { const n = d.notes.find(t => t.id === a.node); n.w = v.s.w; n.h = v.s.h; }); seal(); } }
  else if (a.kind === 'pan') { if (!a.moved) { const id = picked.size || picturedLink ? null : areaAt(...toWorld(e.clientX, e.clientY)); if (id) { pick([id]); focusNode(id); } else if (picked.size || picturedLink) pick([]); } } else if (a.kind === 'box') { boxed = a.moved && e.button === 2; told(); }
  else if (!a.moved) { /* a click on an icon: offer what fits, already placed beside this node */ const v = views.get(a.from.id), out = a.from.side === 'out', [px, py] = portAt(v, a.from.side, a.from.key); addFrom({ ...a.from, tidy: true }, e.clientX + 14, e.clientY - 20, px + (out ? 110 : -110), py); }
  else { const t = target(a.from, e.clientX, e.clientY); if (t && t.id) connect(a.from, t); else if (t) { if (t.blocked) say(t.blocked); } else addFrom(a.from, e.clientX, e.clientY, ...toWorld(e.clientX, e.clientY)); }
}
/* The right button draws a box, so its menu stays away, except on text that was clicked and not dragged from. */
addEventListener('contextmenu', e => { if (boxed || (stage.contains(e.target) && !e.target.closest('.limit, .writing textarea'))) e.preventDefault(); boxed = false; });
addEventListener('pointerup', finish); addEventListener('pointercancel', finish);
stage.addEventListener('dblclick', e => { if (e.target.closest('.tag')) return; const wire = e.target.closest('[data-link]'); if (wire) { pick([], wire.dataset.link); return addBend(toWorld(e.clientX, e.clientY)); } const box = e.target.closest('.node.outpost'); const note = e.target.closest('.node.note'); if (note) writeNote(note.dataset.id); else if (box && !e.target.closest('.port')) enter(box.dataset.id); else if (!e.target.closest('.node, .dock, #empty button, #empty a, #crumbs')) addAt(e.clientX, e.clientY); });
stage.addEventListener('wheel', e => { if (e.target.closest('#empty')) return; e.preventDefault(); if (pickerOpen()) closePicker(false); zoom(wheelBy(e), e.clientX, e.clientY); }, { passive: false });
stage.addEventListener('pointerleave', () => { if (!act) mouse = null; });
stage.addEventListener('click', e => { if (e.detail === 0) { const p = portOf(e.target); if (p) { const b = e.target.closest('.port').getBoundingClientRect(), [px, py] = portAt(views.get(p.id), p.side, p.key); addFrom({ ...p, tidy: true }, b.right, b.top, px + (p.side === 'out' ? 110 : -110), py); } } });   // keyboard press on an icon
stage.addEventListener('focusin', e => { const n = e.target.closest('.node'); if (n && !act && e.target.matches(':focus-visible')) { if (!picked.has(n.dataset.id)) pick([n.dataset.id]); reveal(n.dataset.id); } });
