/* The canvas: draws nodes and links, and turns pointer actions into edits. Nodes are DOM elements, links are SVG. */
import { GRID, D, app, change, doc, freshId, itemName, ports, saveSoon, seal, seeView } from './store.js';
import { configure, lockedFor } from './solver.js';
import { evaluate, recipe, settings } from './flow.js';
import { $, fmt, h, parseLimit, rate } from './format.js';
import { icon } from './icons.js';
import { closePicker, openPicker, pickerOpen } from './picker.js';

const SVG = 'http://www.w3.org/2000/svg', CELL = 36, MID = 68, ROW = 34, COUNT = 22, STRIP = 24;
const stage = $('#stage'), world = $('#world'), lines = $('#lines'), draft = $('#draft'), band = $('#band');
const views = new Map(), wires = new Map(), snap = v => Math.round(v / GRID) * GRID;
export const picked = new Set(); export let picturedLink = null, results = null;
const hears = []; export const onPick = f => hears.push(f); const told = () => hears.forEach(f => f());

/* ---- shape ---- */
const size = p => { const body = Math.max(MID, ROW * Math.max(p.ins.length, p.outs.length)); return { body, w: (p.ins.length ? CELL : 0) + MID + (p.outs.length ? CELL : 0), h: body + COUNT + STRIP }; };
const portAt = (v, side, item) => { const l = side === 'in' ? v.p.ins : v.p.outs, k = l.indexOf(item); return [v.x + (side === 'in' ? 0 : v.s.w), v.y + (k + 0.5) * v.s.body / l.length]; };
function curve(x1, y1, x2, y2, under) {
  if (under !== undefined) { const b = under + 34, m = (x1 + x2) / 2; return [`M${x1} ${y1}C${x1 + 60} ${y1} ${x1 + 60} ${b} ${m} ${b}S${x2 - 60} ${y2} ${x2} ${y2}`, m, b]; }
  const dx = x2 - x1, c = dx > 0 ? Math.max(30, dx / 2) : Math.min(160, 60 - dx / 3); return [`M${x1} ${y1}C${x1 + c} ${y1} ${x2 - c} ${y2} ${x2} ${y2}`, (x1 + x2) / 2, (y1 + y2) / 2];
}

/* ---- view ---- */
const showView = () => { const v = seeView(); world.style.transform = `translate(${v.x}px,${v.y}px) scale(${v.k})`; stage.style.setProperty('--k', v.k); stage.style.backgroundPosition = `${v.x}px ${v.y}px`; };
const moveView = o => { Object.assign(seeView(), o); showView(); saveSoon(); };
export const toWorld = (cx, cy) => { const v = seeView(), b = stage.getBoundingClientRect(); return [(cx - b.left - v.x) / v.k, (cy - b.top - v.y) / v.k]; };
export function zoom(by, cx = stage.clientWidth / 2, cy = stage.clientHeight / 2 + stage.getBoundingClientRect().top) { const v = seeView(), b = stage.getBoundingClientRect(), k = Math.min(2.5, Math.max(0.1, v.k * by)), px = cx - b.left, py = cy - b.top; moveView({ k, x: px - (px - v.x) * k / v.k, y: py - (py - v.y) * k / v.k }); }
export function fit() {
  if (!views.size) return moveView({ x: 0, y: 0, k: 1 }); let a = 1 / 0, b = 1 / 0, c = -1 / 0, d = -1 / 0; for (const v of views.values()) { a = Math.min(a, v.x); b = Math.min(b, v.y); c = Math.max(c, v.x + v.s.w); d = Math.max(d, v.y + v.s.h); }
  const W = stage.clientWidth, H = stage.clientHeight, m = Math.min(70, W * 0.1), k = Math.min(1.25, Math.max(0.1, Math.min((W - 2 * m) / (c - a), (H - 2 * m) / (d - b)))); moveView({ k, x: (W - (a + c) * k) / 2, y: (H - (b + d) * k) / 2 });
}
function reveal(id) { const v = views.get(id), s = seeView(); if (!v) return; const l = v.x * s.k + s.x, t = v.y * s.k + s.y, r = l + v.s.w * s.k, b = t + v.s.h * s.k; const dx = l < 20 ? 20 - l : r > stage.clientWidth - 20 ? stage.clientWidth - 20 - r : 0, dy = t < 20 ? 20 - t : b > stage.clientHeight - 20 ? stage.clientHeight - 20 - b : 0; if (dx || dy) moveView({ x: s.x + dx, y: s.y + dy }); }

/* ---- drawing ---- */
const machineFree = n => !recipe(D(), n.recipe).c.length;
const limitText = n => n.limit === null ? '' : String(+(n.limit * (machineFree(n) ? app.unit : 1)).toPrecision(8));
function build(n, p, cfg) {
  const r = recipe(D(), n.recipe), s = size(p), v = { p, s, x: n.x, y: n.y, tags: {}, sig: '' };
  const cell = (item, side, k, l) => { const tag = h('span', { class: 'amt' }), b = h('button', { class: 'port ' + side, 'data-side': side, 'data-item': item, tabindex: -1, type: 'button' }, icon(item, itemName(item)), tag); b.style.top = k * s.body / l.length + 'px'; b.style.height = s.body / l.length + 'px'; v.tags[side + item] = [b, tag]; return b; };
  v.input = h('input', { class: 'limit', type: 'text', inputmode: 'decimal', autocomplete: 'off', tabindex: -1, 'aria-label': `Limit for ${r.n}, ${machineFree(n) ? 'rate' : 'machines'}`,
    oninput: () => { const t = parseLimit(v.input.value); v.input.classList.toggle('bad', t === undefined); if (t !== undefined) change(d => { d.nodes.find(z => z.id === n.id).limit = t === null ? null : t / (machineFree(n) ? app.unit : 1); }, 'limit ' + n.id); },
    onfocus: () => { seal(); v.input.select(); if (!picked.has(n.id) || picked.size > 1) pick([n.id]); }, onblur: () => { seal(); v.input.classList.remove('bad'); const now = doc().nodes.find(z => z.id === n.id); if (now) v.input.value = limitText(now); },
    onkeydown: e => { if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); v.el.focus({ preventScroll: true }); } if (!((e.ctrlKey || e.metaKey) && /^[zy]$/i.test(e.key))) e.stopPropagation(); } });
  v.count = h('div', { class: 'count' }); const face = cfg && cfg.mid ? icon(cfg.mid, D().machines[cfg.mid].n) : icon(r.o[0][0], itemName(r.o[0][0])); face.classList.add('face');
  const mid = h('div', { class: 'mid' }, face, cfg && cfg.mods && icon(cfg.mods, D().modules[cfg.mods].n)); mid.style.cssText = `left:${p.ins.length ? CELL : 0}px;width:${MID}px;height:${s.body}px`;
  v.el = h('div', { class: 'node', 'data-id': n.id, tabindex: 0, role: 'group', title: r.n }, p.ins.map((i, k) => cell(i, 'in', k, p.ins)), mid, p.outs.map((i, k) => cell(i, 'out', k, p.outs)), v.count, v.input);
  v.el.style.width = s.w + 'px'; v.el.style.height = s.h + 'px'; return v;
}
const place = v => { v.el.style.transform = `translate(${v.x}px,${v.y}px)`; };
function route(w) { const a = views.get(w.l.from), b = views.get(w.l.to); if (!a || !b) return; const [path, x, y] = curve(...portAt(a, 'out', w.l.item), ...portAt(b, 'in', w.l.item), a === b ? a.y + a.s.h : undefined); w.line.setAttribute('d', path); w.hit.setAttribute('d', path); w.tag.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`; }

const WHY = { 'needs-limit': 'needs a limit', unavailable: 'no machine here', unsettled: 'loop does not settle' };
let solved = null, solvedFor = null;
export function draw() {
  const d = doc(), key = d; if (solvedFor !== key) { solved = evaluate(D(), d, d.settings); solvedFor = key; } results = solved;
  const live = new Set(d.nodes.map(n => n.id)); for (const [id, v] of views) if (!live.has(id)) { v.el.remove(); views.delete(id); } for (const id of picked) if (!live.has(id)) picked.delete(id);
  for (const n of d.nodes) {
    const R = results.nodes.get(n.id), p = ports(D(), n, d.settings, R.cfg), sig = [app.mode, n.recipe, R.cfg && R.cfg.mid, R.cfg && R.cfg.mods, p.ins, p.outs].join('|'); let v = views.get(n.id);
    if (!v || v.sig !== sig) { const nv = build(n, p, R.cfg), had = v && v.el === document.activeElement; if (v) v.el.replaceWith(nv.el); else $('#nodes').append(nv.el); nv.sig = sig; views.set(n.id, v = nv); if (had) v.el.focus({ preventScroll: true }); }
    v.x = n.x; v.y = n.y; place(v); const free = machineFree(n), shown = free ? rate(R.crafts) : fmt(R.machines), flag = R.problem ? WHY[R.problem] : '';
    v.count.textContent = shown; v.el.classList.toggle('flag', !!flag); v.input.placeholder = flag; if (document.activeElement !== v.input) v.input.value = limitText(n);
    v.el.setAttribute('aria-label', `${recipe(D(), n.recipe).n}, ${shown}${free ? '' : ' machines'}${flag ? ', ' + flag : ''}`);
    for (const [side, l] of [['in', R.ins], ['out', R.outs]]) for (const i of side === 'in' ? p.ins : p.outs) { const q = l.find(z => z.item === i), [b, tag] = v.tags[side + i], amount = q ? side === 'in' ? q.missing : q.spare : 0, open = q ? !q.linked || (side === 'out' && amount > 0) : true;
      b.classList.toggle('open', open); tag.textContent = open && amount > 0 ? rate(amount) : ''; b.setAttribute('aria-label', `${itemName(i)}, ${side === 'in' ? 'input' : 'output'}${open && amount > 0 ? `, ${rate(amount)} ${side === 'in' ? 'missing' : 'spare'}` : ''}`); b.title = itemName(i); }
  }
  const kept = new Set(d.links.map(l => l.id)); for (const [id, w] of wires) if (!kept.has(id)) { w.g.remove(); w.tag.remove(); wires.delete(id); } if (picturedLink && !kept.has(picturedLink)) picturedLink = null;
  for (const l of d.links) { let w = wires.get(l.id);
    if (!w) { const g = document.createElementNS(SVG, 'g'), line = document.createElementNS(SVG, 'path'), hit = document.createElementNS(SVG, 'path'); line.setAttribute('class', 'line'); hit.setAttribute('class', 'hit'); g.dataset.link = l.id; g.append(line, hit); lines.append(g); const num = h('b'); const tag = h('div', { class: 'tag', 'data-link': l.id, title: itemName(l.item) }, icon(l.item, itemName(l.item)), num); $('#tags').append(tag); wires.set(l.id, w = { g, line, hit, tag, num }); }
    w.l = l; w.num.textContent = rate(results.links.get(l.id) || 0); route(w); }
  $('#empty').hidden = d.nodes.length > 0; $('#msg').textContent = results.errors[0] || ''; showPicked(); showView();
}
function showPicked() { for (const [id, v] of views) { const on = picked.has(id); v.el.classList.toggle('on', on); const t = on && picked.size === 1 ? 0 : -1; v.input.tabIndex = t; for (const k in v.tags) v.tags[k][0].tabIndex = t; } for (const [id, w] of wires) { w.g.classList.toggle('on', id === picturedLink); w.tag.classList.toggle('on', id === picturedLink); } }
export function pick(ids, link = null) { picked.clear(); ids.forEach(i => picked.add(i)); picturedLink = link; showPicked(); told(); }
export const focusNode = id => { const v = views.get(id); if (v) v.el.focus({ preventScroll: true }); };
export const typeLimit = first => { const v = views.get([...picked][0]); if (!v) return; v.input.focus({ preventScroll: true }); v.input.value = first; v.input.dispatchEvent(new Event('input')); };

/* ---- edits ---- */
/* Start with the machine last chosen for this kind of recipe, else the best one a player normally has on this planet. */
function newNode(d, r, x, y) {
  const s = d.settings, o = { ...settings(app.mode), ...s, machine: {}, rowModule: {}, module: '', fallback: '', beacon: '', beaconN: 0, fuel: 'coal' }, best = off => configure(D(), { ...o, off }, r), wanted = r.c.length ? app.last[app.mode + ' ' + r.c[0]] : null;
  let c = best(app.mode === 'sa' ? lockedFor(s.planet) : {}) || best({}); if (wanted && c && c.all.includes(wanted)) c = configure(D(), { ...o, off: {}, machine: { [r.id]: wanted } }, r);
  const n = { id: freshId(d), recipe: r.id, machine: (c && c.mid) || '', module: '', beacon: '', beaconN: 0, fuel: 'coal', limit: null, x: snap(x), y: snap(y) }; d.nodes.push(n); return n;
}
const linkUp = (d, a, b, item) => d.links.push({ from: a, to: b, item });
/* Add a node with its centre at a point, or joined to `from` = { id, item, side }, where side is that port's own side. */
function add(r, x, y, from) {
  let id; change(d => { const n = newNode(d, r, x, y), p = ports(D(), n, d.settings), s = size(p); id = n.id;
    if (from) { const mine = from.side === 'out' ? 'in' : 'out', v = { x: 0, y: 0, p, s }, [px, py] = portAt(v, mine, from.item); n.x = snap(x - px); n.y = snap(y - py); from.side === 'out' ? linkUp(d, from.id, id, from.item) : linkUp(d, id, from.id, from.item); if (from.tidy) while (d.nodes.some(z => z !== n && Math.abs(z.x - n.x) < 150 && Math.abs(z.y - n.y) < s.h + 10)) n.y += GRID; }
    else { n.x = snap(x - s.w / 2); n.y = snap(y - s.h / 2); } }); seal(); pick([id]); reveal(id); focusNode(id);
}
export function addAt(cx, cy) { const [x, y] = toWorld(cx, cy); openPicker(cx, cy, null, r => add(r, x, y)); }
function addFrom(from, cx, cy, wx, wy) { openPicker(cx, cy, { item: from.item, side: from.side === 'out' ? 'in' : 'out' }, r => add(r, wx, wy, from)); }
export function remove() { const ids = new Set(picked), l = picturedLink; if (!ids.size && !l) return; change(d => { d.nodes = d.nodes.filter(n => !ids.has(n.id)); d.links = d.links.filter(z => z.id !== l && !ids.has(z.from) && !ids.has(z.to)); }); seal(); pick([]); stage.focus({ preventScroll: true }); }
let clip = null, mouse = null, pastes = 0;
const grab = () => { const d = doc(); return { mode: app.mode, nodes: d.nodes.filter(n => picked.has(n.id)), links: d.links.filter(l => picked.has(l.from) && picked.has(l.to)) }; };
export const copy = () => { if (picked.size) { clip = structuredClone(grab()); pastes = 0; } };
function drop(set, dx, dy) { if (!set || !set.nodes.length || set.mode !== app.mode) return; const ids = new Map(); change(d => { for (const n of set.nodes) { const id = freshId(d); ids.set(n.id, id); d.nodes.push({ ...n, id, x: snap(n.x + dx), y: snap(n.y + dy) }); } for (const l of set.links) linkUp(d, ids.get(l.from), ids.get(l.to), l.item); }); seal(); pick([...ids.values()]); focusNode([...ids.values()][0]); }
export const duplicate = () => drop(grab(), 40, 40);
export function paste() { if (!clip) return; if (!mouse) { pastes++; return drop(clip, 40 * pastes, 40 * pastes); } const [x, y] = toWorld(...mouse); drop(clip, x - Math.min(...clip.nodes.map(n => n.x)), y - Math.min(...clip.nodes.map(n => n.y))); }
export const nudge = (dx, dy) => { if (!picked.size) return; change(d => d.nodes.forEach(n => { if (picked.has(n.id)) { n.x += dx; n.y += dy; } }), 'nudge'); reveal([...picked][0]); };

/* ---- pointer ---- */
let act = null; export const busy = () => !!act;
/* Window rectangle of a node, so the panel can keep out of its way. */
export const nodeBox = id => views.has(id) ? views.get(id).el.getBoundingClientRect() : null;
const portOf = t => { const b = t.closest && t.closest('.port'); return b && { id: b.closest('.node').dataset.id, item: b.dataset.item, side: b.dataset.side }; };
/* Where a dragged link would land: on a matching port, or anywhere on a node that has one. */
function target(from, cx, cy) { const t = document.elementFromPoint(cx, cy), node = t && t.closest('.node'); if (!node) return null; const v = views.get(node.dataset.id), want = from.side === 'out' ? 'in' : 'out', p = portOf(t); if (p && p.id === from.id && p.side === from.side) return null; return v.tags[want + from.item] && (node.dataset.id !== from.id || (p && p.side === want)) ? { id: node.dataset.id, side: want, item: from.item } : { blocked: true }; }
stage.addEventListener('pointerdown', e => {
  if (act || e.button > 1 || e.target.closest('.limit, #empty')) return; const start = { cx: e.clientX, cy: e.clientY, id: e.pointerId, moved: false }, from = e.button === 0 && portOf(e.target), node = e.target.closest('.node'), wire = e.target.closest('[data-link]');
  if (from) act = { ...start, kind: 'link', from }; 
  else if (node && e.button === 0) { const id = node.dataset.id; if (e.shiftKey) { const s = new Set(picked); s.has(id) ? s.delete(id) : s.add(id); pick([...s]); } else if (!picked.has(id)) pick([id]); node.focus({ preventScroll: true }); act = { ...start, kind: 'move', node: id, shift: e.shiftKey, ids: [...picked], at: new Map([...picked].map(i => [i, [views.get(i).x, views.get(i).y]])) }; }
  else if (wire && e.button === 0) { pick([], wire.dataset.link); stage.focus({ preventScroll: true }); return e.preventDefault(); }
  else { const v = seeView(); act = e.shiftKey && e.button === 0 ? { ...start, kind: 'box', had: [...picked] } : { ...start, kind: 'pan', x: v.x, y: v.y }; stage.focus({ preventScroll: true }); }
  e.preventDefault(); stage.setPointerCapture(e.pointerId);
});
stage.addEventListener('pointermove', e => {
  mouse = [e.clientX, e.clientY]; if (!act || e.pointerId !== act.id) return; const dx = e.clientX - act.cx, dy = e.clientY - act.cy, k = seeView().k; if (!act.moved && Math.hypot(dx, dy) < 4) return;
  if (!act.moved) { act.moved = true; stage.classList.add(act.kind); if (act.kind === 'move') act.wires = [...wires.values()].filter(w => act.at.has(w.l.from) || act.at.has(w.l.to)); if (act.kind === 'link') for (const v of views.values()) { const b = v.tags[(act.from.side === 'out' ? 'in' : 'out') + act.from.item]; if (b) b[0].classList.add('fits'); } }
  if (act.kind === 'pan') moveView({ x: act.x + dx, y: act.y + dy });
  else if (act.kind === 'move') { for (const [i, [x, y]] of act.at) { const v = views.get(i); v.x = snap(x + dx / k); v.y = snap(y + dy / k); place(v); } act.wires.forEach(route); }
  else if (act.kind === 'link') { const v = views.get(act.from.id), p = portAt(v, act.from.side, act.from.item), [x, y] = toWorld(e.clientX, e.clientY); draft.setAttribute('d', act.from.side === 'out' ? curve(...p, x, y)[0] : curve(x, y, ...p)[0]); }
  else { const b = stage.getBoundingClientRect(); band.hidden = false; band.style.cssText = `left:${Math.min(act.cx, e.clientX) - b.left}px;top:${Math.min(act.cy, e.clientY) - b.top}px;width:${Math.abs(dx)}px;height:${Math.abs(dy)}px`;
    const [x1, y1] = toWorld(Math.min(act.cx, e.clientX), Math.min(act.cy, e.clientY)), [x2, y2] = toWorld(Math.max(act.cx, e.clientX), Math.max(act.cy, e.clientY)); const hit = [...views].filter(([, v]) => v.x < x2 && v.x + v.s.w > x1 && v.y < y2 && v.y + v.s.h > y1).map(([i]) => i); picked.clear(); [...act.had, ...hit].forEach(i => picked.add(i)); picturedLink = null; showPicked(); }
});
function finish(e) {
  if (!act || e.pointerId !== act.id) return; const a = act; act = null; stage.classList.remove('pan', 'move', 'link', 'box'); band.hidden = true; draft.setAttribute('d', ''); document.querySelectorAll('.fits').forEach(b => b.classList.remove('fits'));
  if (e.type === 'pointercancel') return draw();
  if (a.kind === 'move') { if (a.moved) { change(d => d.nodes.forEach(n => { if (a.at.has(n.id)) { const v = views.get(n.id); n.x = v.x; n.y = v.y; } })); seal(); } else if (!a.shift && a.ids.length > 1) pick([a.node]); }
  else if (a.kind === 'pan') { if (!a.moved && (picked.size || picturedLink)) pick([]); } else if (a.kind === 'box') told();
  else if (!a.moved) { /* a click on an icon: offer what fits, already placed beside this node */ const v = views.get(a.from.id), out = a.from.side === 'out', [px, py] = portAt(v, a.from.side, a.from.item); addFrom({ ...a.from, tidy: true }, e.clientX + 14, e.clientY - 20, px + (out ? 110 : -110), py); }
  else { const t = target(a.from, e.clientX, e.clientY); if (t && t.id) { const [s, g] = a.from.side === 'out' ? [a.from.id, t.id] : [t.id, a.from.id]; change(d => linkUp(d, s, g, a.from.item)); seal(); } else if (!t) addFrom(a.from, e.clientX, e.clientY, ...toWorld(e.clientX, e.clientY)); }
}
stage.addEventListener('pointerup', finish); stage.addEventListener('pointercancel', finish);
stage.addEventListener('dblclick', e => { if (!e.target.closest('.node, [data-link], #empty button')) addAt(e.clientX, e.clientY); });
stage.addEventListener('wheel', e => { e.preventDefault(); if (pickerOpen()) closePicker(false); zoom(Math.exp(-Math.max(-120, Math.min(120, e.deltaY * (e.deltaMode ? 30 : 1))) * 0.0016), e.clientX, e.clientY); }, { passive: false });
stage.addEventListener('pointerleave', () => { if (!act) mouse = null; });
stage.addEventListener('click', e => { if (e.detail === 0) { const p = portOf(e.target); if (p) { const b = e.target.closest('.port').getBoundingClientRect(), [px, py] = portAt(views.get(p.id), p.side, p.item); addFrom({ ...p, tidy: true }, b.right, b.top, px + (p.side === 'out' ? 110 : -110), py); } } });   // keyboard press on an icon
stage.addEventListener('focusin', e => { const n = e.target.closest('.node'); if (n && !act && e.target.matches(':focus-visible')) { if (!picked.has(n.dataset.id)) pick([n.dataset.id]); reveal(n.dataset.id); } });
