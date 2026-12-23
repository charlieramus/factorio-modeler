/* Draws the open build on one canvas, and handles looking around it. Nothing here changes a build: that is hand.js. */
import { DATA, OUT, app, building, current, doc, saveLater, seeView } from './store.js';
import { bounds, groundOf } from './builddoc.js';
import { poleReach } from './check.js';
import { faceOf, lineOf, nameOf, problems, recipeOf, seen, ready } from './buildside.js';
import { inset, say, stageBox } from './canvas.js';
import { paintIcon, sheetReady } from './icons.js';
import { $, h } from './format.js';
import { rail, turn } from './tiles.js';
import { endsOf } from './trace.js';
import { fitted, wheelBy, zoomed } from './view.js';

export const TILE = 32;
const site = $('#site'), ground = $('#ground');
const PEN = ground.getContext('2d');

/* ---- what things look like ---- */
/* What a building does decides its colour. The colours are in style.css, as --b-<kind>. */
export const KIND = {}; for (const [k, l] of Object.entries({ belt: 'transport-belt underground-belt splitter lane-splitter loader linked-belt', hand: 'inserter', make: 'assembling-machine furnace lab rocket-silo agricultural-tower beacon', dig: 'mining-drill offshore-pump asteroid-collector', pipe: 'pipe pipe-to-ground infinity-pipe pump valve storage-tank', power: 'electric-pole power-switch generator burner-generator solar-panel accumulator boiler reactor heat-pipe heat-interface fusion-generator fusion-reactor lightning-attractor electric-energy-interface',
  store: 'container logistic-container infinity-container linked-container proxy-container cargo-landing-pad cargo-bay space-platform-hub roboport', wire: 'arithmetic-combinator decider-combinator selector-combinator constant-combinator display-panel programmable-speaker lamp', war: 'ammo-turret electric-turret fluid-turret artillery-turret wall gate land-mine radar' })) for (const t of l.split(' ')) KIND[t] = k;
const kindOf = v => !v.b ? 'odd' : KIND[v.b.t] || (/rail|train|wagon|locomotive/.test(v.b.t) ? 'rail' : 'other');
/* What lies on the ground is drawn first, then buildings, then what reaches over them. */
const LAYER = { rail: 0, belt: 1, pipe: 1, hand: 3 }, layer = v => v.b && v.b.t === 'electric-pole' ? 4 : LAYER[kindOf(v)] ?? 2;
const TIER = s => s >= 60 ? 'tier4' : s >= 45 ? 'tier3' : s >= 30 ? 'tier2' : 'tier1';
let inks = null, inkOf = ''; function ink(k) { const now = document.documentElement.dataset.theme; if (inkOf !== now) { inkOf = now; inks = {}; } return inks[k] ??= getComputedStyle(document.documentElement).getPropertyValue('--' + k).trim(); }
/* Icons are kept at a few sizes, because cutting them from the sheet, or writing text tiles, is too slow to do thousands of times a frame. */
const stamps = new Map(); sheetReady().then(() => { stamps.clear(); ask(); });
function stamp(id, name, px) { const s = px > 64 ? 128 : px > 32 ? 64 : px > 16 ? 32 : 16, key = id + s; let e = stamps.get(key); if (!e) { e = document.createElement('canvas'); e.width = e.height = s; const c = e.getContext('2d'); c.imageSmoothingQuality = 'high'; c.textBaseline = 'middle'; paintIcon(c, id, name, 0, 0, s); stamps.set(key, e); } return e; }

/* Everything about a build that drawing needs and that does not change with the view. */
const plans = new WeakMap();
function plan(s) { let p = plans.get(s); if (!p) plans.set(s, p = s.list.map(v => ({ v, kind: kindOf(v), at: layer(v), way: v.b && /rail/.test(v.b.t) ? rail(v.name, v.d) : null, face: v.recipe ? recipeOf(v.recipe).icon : '' })).sort((a, b) => a.at - b.at)); return p; }

/* ---- drawing ---- */
/* Draw a build on `c`, whose units are tiles moved by `x`, `y` and scaled so that a tile is `t` wide. */
function paint(c, s, { x, y, t, w, h: high, dpr = 1, lines = true, marks = null, bare = false }) {
  const X = v => x + v * t, Y = v => y + v * t, l = -x / t, u = -y / t, r = (w - x) / t, b = (high - y) / t, some = plan(s).filter(({ v }) => v.box[2] > l - 1 && v.box[0] < r + 1 && v.box[3] > u - 1 && v.box[1] < b + 1);
  if (!bare) { c.fillStyle = ink('ground'); c.fillRect(0, 0, w, high); } c.lineCap = 'butt'; c.lineJoin = 'miter'; c.imageSmoothingQuality = 'medium';
  if (lines && t >= 7) { c.strokeStyle = ink('grid'); c.lineWidth = 1; c.beginPath(); for (let k = Math.ceil(l); k <= r; k++) { const p = Math.round(X(k)) + 0.5; c.moveTo(p, 0); c.lineTo(p, high); } for (let k = Math.ceil(u); k <= b; k++) { const p = Math.round(Y(k)) + 0.5; c.moveTo(0, p); c.lineTo(w, p); } c.stroke(); }
  const gap = t >= 9 ? Math.max(0.5, t * 0.03) : 0, near = t >= 7, face = (id, name, cx, cy, size) => c.drawImage(stamp(id, name, size * dpr), cx - size / 2, cy - size / 2, size, size);
  /* Rails are lines from end to end. The rest are blocks. */
  const ways = some.filter(p => p.way); for (const [width, k] of [[1.3, 'b-rail'], [0.86, 'ground'], [0.62, 'b-rail'], [0.3, 'ground']]) if (ways.length && (t >= 5 || width === 1.3)) { c.strokeStyle = ink(k); c.lineWidth = width * t; c.beginPath(); for (const { v, way: [p, q, z] } of ways) { c.moveTo(X(v.x + p[0]), Y(v.y + p[1])); c.quadraticCurveTo(X(v.x + q[0]), Y(v.y + q[1]), X(v.x + z[0]), Y(v.y + z[1])); } c.stroke(); }
  for (const { v, kind, way, at } of some) { if (way || at === 3) continue; const q = v.box, a = X(q[0]) + gap, d = Y(q[1]) + gap, ww = (q[2] - q[0]) * t - 2 * gap, hh = (q[3] - q[1]) * t - 2 * gap; c.fillStyle = ink('b-' + kind); c.fillRect(a, d, ww, hh); if (kind === 'odd' && near) { c.strokeStyle = ink('ink'); c.lineWidth = 1; c.setLineDash([3, 3]); c.strokeRect(a + 0.5, d + 0.5, ww - 1, hh - 1); c.setLineDash([]); } }
  if (near) {
    /* An arrow for each belt, in the colour of its speed. A splitter has one on each half, and an underground one side closed: the one it goes under. */
    const arrows = {}, bars = {}; for (const { v, kind } of some) if (kind === 'belt') { const k = TIER(v.b.s), l = v.b.t === 'splitter' ? [-0.5, 0.5] : [0]; for (const o of l) (arrows[k] ||= []).push([v, o]); if (v.b.t === 'underground-belt') (bars[k] ||= []).push([v, v.out ? 1 : -1]); }
    const line = (v, pts) => pts.forEach((p, k) => { const [px, py] = turn(p, v.d); c[k ? 'lineTo' : 'moveTo'](X(v.x + px), Y(v.y + py)); });
    c.lineWidth = Math.max(1, t * 0.13); for (const k in arrows) { c.strokeStyle = ink(k); c.beginPath(); for (const [v, o] of arrows[k]) line(v, [[o - 0.24, 0.12], [o, -0.14], [o + 0.24, 0.12]]); c.stroke(); }
    for (const k in bars) { c.strokeStyle = ink(k); c.lineWidth = t * 0.2; c.beginPath(); for (const [v, s] of bars[k]) line(v, [[-0.42, 0.36 * s], [0.42, 0.36 * s]]); c.stroke(); }
    c.strokeStyle = ink('ground'); c.lineWidth = Math.max(1, t * 0.06); c.beginPath(); for (const { v, kind } of some) if (kind === 'belt' && v.b.t === 'splitter') line(v, [[0, -0.45], [0, 0.45]]); c.stroke();
    c.strokeStyle = ink('ink'); c.lineWidth = t * 0.16; c.beginPath(); for (const { v } of some) if (v.b && v.b.t === 'pipe-to-ground') { line(v, [[-0.3, 0.3], [0.3, 0.3]]); line(v, [[0, 0.3], [0, -0.45]]); } c.stroke();
  }
  /* Faces: what a machine makes with the machine itself small in the corner, or else its own icon. */
  for (const { v, kind, way, face: made } of some) {
    if (way || kind === 'belt' || kind === 'hand' || kind === 'rail' && !v.b.t.match(/signal|stop|support/) || v.b && v.b.t === 'pipe-to-ground') continue; const wide = Math.min(v.box[2] - v.box[0], v.box[3] - v.box[1]) * t, cx = X((v.box[0] + v.box[2]) / 2), cy = Y((v.box[1] + v.box[3]) / 2); if (wide < 13) continue;
    if (!made) { face(faceOf(v.name), nameOf(v.name), cx, cy, Math.min(wide * 0.8, 96)); } else { face(made, recipeOf(v.recipe).made, cx, cy, wide * 0.52); if (wide >= 40) face(faceOf(v.name), nameOf(v.name), X(v.box[0]) + wide * 0.17, Y(v.box[1]) + wide * 0.17, wide * 0.28); }
    if (wide >= 52 && v.items.length) { const l = v.items.filter(m => Object.hasOwn(DATA.sa.modules, m.name)).flatMap(m => Array.from({ length: Math.min(m.n, 8) }, () => m)).slice(0, 5), z = Math.min(wide * 0.2, 26); l.forEach((m, k) => face(m.name, DATA.sa.modules[m.name].n, cx + (k - (l.length - 1) / 2) * z, Y(v.box[3]) - z * 0.65, z)); }
  }
  /* A drill's way out, then inserters: a round hand where they pick up, and an arrow where they drop. */
  const tip = (v, p, o, size) => { const [px, py] = turn(p, v.d), [qx, qy] = turn(o, v.d), a = Math.atan2(py - qy, px - qx), z = size * t; c.moveTo(X(v.x + px), Y(v.y + py)); for (const s of [2.5, -2.5]) c.lineTo(X(v.x + px) + Math.cos(a + s) * z, Y(v.y + py) + Math.sin(a + s) * z); c.closePath(); };
  if (near) { c.fillStyle = ink('ink'); c.beginPath(); for (const { v, at } of some) if (at !== 3 && v.b && v.b.drop) { const [dx, dy] = v.b.drop; tip(v, [dx, dy], [dx * 0.5, dy > 0 ? dy - 1 : dy + 1], 0.4); } c.fill(); }
  const hands = some.filter(p => p.at === 3); if (hands.length && t >= 4) {
    c.strokeStyle = ink('b-hand'); c.lineWidth = Math.max(1, t * 0.14); c.beginPath(); for (const { v } of hands) { const p = turn(v.b.pick, v.d), q = turn(v.b.drop, v.d); c.moveTo(X(v.x + p[0]), Y(v.y + p[1])); c.lineTo(X(v.x + q[0] * 0.8), Y(v.y + q[1] * 0.8)); } c.stroke();
    c.fillStyle = ink('b-hand'); c.beginPath(); for (const { v } of hands) { const [px, py] = turn(v.b.pick, v.d); c.moveTo(X(v.x + px) + t * 0.17, Y(v.y + py)); c.arc(X(v.x + px), Y(v.y + py), t * 0.17, 0, 7); tip(v, v.b.drop, v.b.pick, 0.42); c.rect(X(v.x) - t * 0.24, Y(v.y) - t * 0.24, t * 0.48, t * 0.48); } c.fill();
    if (t >= 26) for (const { v } of hands) face(faceOf(v.name), nameOf(v.name), X(v.x), Y(v.y), t * 0.62);
  } else for (const { v } of hands) { c.fillStyle = ink('b-hand'); c.fillRect(X(v.box[0]), Y(v.box[1]), t, t); }
  if (bare) return; const area = (list, k) => { c.fillStyle = c.strokeStyle = ink(k); c.lineWidth = 1.5; for (const [p, q, z, o] of list) { c.globalAlpha = 0.13; c.fillRect(X(p), Y(q), (z - p) * t, (o - q) * t); c.globalAlpha = 0.8; c.strokeRect(X(p), Y(q), (z - p) * t, (o - q) * t); } c.globalAlpha = 1; };
  if (app.over.poles) area(s.list.filter(v => v.b && v.b.t === 'electric-pole').map(v => { const a = poleReach(DATA, v).area; return [v.x - a, v.y - a, v.x + a, v.y + a]; }), 'b-power');
  if (app.over.beacons) area(s.list.filter(v => v.b && v.b.t === 'beacon').map(v => { const a = v.b.area; return [v.box[0] - a, v.box[1] - a, v.box[2] + a, v.box[3] + a]; }), 'sel');
  if (app.over.pipes && t >= 5) { c.fillStyle = ink('first'); c.strokeStyle = ink('ground'); c.lineWidth = 1; c.beginPath(); for (const { v } of some) for (const e of pipeEnds(v)) { const [dx, dy] = turn([0, -1], e.d), cx = e.x + dx * 0.5, cy = e.y + dy * 0.5, s = e.f === 'in' ? -1 : 1, z = 0.24; if (e.f === 'both') { c.rect(X(cx) - z * 0.7 * t, Y(cy) - z * 0.7 * t, z * 1.4 * t, z * 1.4 * t); continue; } c.moveTo(X(cx + dx * z * s), Y(cy + dy * z * s)); c.lineTo(X(cx - dx * z * s + dy * z), Y(cy - dy * z * s + dx * z)); c.lineTo(X(cx - dx * z * s - dy * z), Y(cy - dy * z * s - dx * z)); c.closePath(); } c.fill(); c.stroke(); }
  if (marks) marks(c, X, Y, t);
}
/* Where a building joins pipes, on the ground, as { x, y, d, f }: only the ends its recipe uses where the others go away. */
export function pipeEnds(v) {
  if (!v.b || !v.b.pipes) return []; const uses = v.b.po ? recipeOf(v.recipe).fluids : null;
  return endsOf(v).filter(e => !e.u && (!uses || uses[v.b.pipes[e.slot].k])).map(e => ({ x: e.x + 0.5, y: e.y + 0.5, d: e.d, f: e.f }));
}

/* ---- the open build ---- */
/* A few buildings that are not in the build, such as the one in the hand, drawn like the others but fainter. */
export function ghost(c, list, view) { c.save(); c.globalAlpha = 0.72; paint(c, { list }, { ...view, bare: true }); c.restore(); }
/* f(c, view) draws over the build. view: { x, y, t, w, h, dpr, X, Y, ink }, with X and Y from tiles to the screen. */
const over = []; export const onPaint = f => over.push(f);
/* chosen: the one the panel is about. many: several selected together, and then none is chosen. group: what is outlined with the chosen one because a problem is about them all. */
let chosen = null, many = [], group = [], line = [], asked = false; const hears = []; export const onChoose = f => hears.push(f);
/* Buildings are remembered by their place in the blueprint, because saying what comes in makes a new reading of the build. */
/* An edit can shift those places, and then the building's number tells which one it was. */
const byPlace = new WeakMap(), hold = v => ({ i: v.i, no: v.e.entity_number }), find = ({ i, no }) => { const s = seen(); let m = byPlace.get(s); if (!m) byPlace.set(s, m = { i: new Map(s.list.map(v => [v.i, v])), no: null }); const v = m.i.get(i); if (v && v.e.entity_number === no) return v; m.no ||= new Map(s.list.map(v => [v.e.entity_number, v])); return no !== undefined && m.no.get(no) || null; };
/* The selected building, or null. */
export const picked = () => chosen && building() && chosen.tab === current() ? find(chosen) : null;
/* Select a building. `all` are the ones outlined with it, such as the others in a problem, and `route` the way something was followed, shown instead of what the building is joined to. */
export function choose(v, all = v ? [v] : [], route = []) { line = route.map(hold); chosen = v ? { tab: current(), ...hold(v) } : null; group = all.map(hold); many = []; ask(); hears.forEach(f => f()); }
/* Select several. One is chosen like any other. */
export function chooseMany(l) { if (l.length < 2) return choose(l[0] || null); chosen = null; group = []; line = []; many = l.map(hold); many.tab = current(); ask(); hears.forEach(f => f()); }
/* Everything selected, which is what the keys and buttons work on. */
let had = null; export function chosenAll() { const s = seen(); if (had && had.s === s && had.many === many && had.chosen === chosen) return had.l; const v = picked(), l = v ? [v] : many.tab === current() ? many.map(find).filter(Boolean) : []; had = { s, many, chosen, l }; return l; }
/* How many buildings the followed way has, when a problem shows one. */
export const followed = () => picked() ? line.length : 0;
export const flagged = () => picked() ? group.map(find).filter(Boolean) : [];
/* What to mark: each building with a problem once, by the worst it has. */
const worst = new WeakMap(); let last = null; function marked() {
  /* While a check is going on, the marks of the one before stay faint on what is still there. */
  if (!ready()) { const m = new Map(); if (last?.tab === current()) for (const v of seen().list) { const k = last.by.get(v.e); if (k) m.set(v, k); } m.old = true; return m; } const l = problems(); let m = worst.get(l); if (!m) { m = new Map(); for (const p of l) for (const v of p.of) if (m.get(v) !== 'error') m.set(v, p.level); worst.set(l, m); } if (last?.m !== m) last = { m, tab: current(), by: new Map([...m].map(([v, k]) => [v.e, k])) }; return m; }
/* An error has a solid outline and a triangle with "!", something worth a look a dashed one and a disc with "?", so that neither the colour nor the sign is needed to tell them apart. */
function signs(c, X, Y, t, w, high) {
  const s = Math.max(7, Math.min(18, t * 0.62)), by = { quiet: [], look: [], error: [] }, all = marked(); if (all.old) c.globalAlpha = 0.35; for (const [v, k] of all) if (X(v.box[2]) > -s && X(v.box[0]) < w + s && Y(v.box[3]) > -s && Y(v.box[1]) < high + s) by[k].push(v);
  c.font = `700 ${s * 0.72}px Verdana,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
  /* Something not finished yet only gets a small ring. */
  if (s >= 9 && by.quiet.length) { c.strokeStyle = ink('dim'); c.lineWidth = 2; c.beginPath(); for (const v of by.quiet) { const x = X(v.box[2]) - s * 0.5, y = Y(v.box[1]) + s * 0.5; c.moveTo(x + s * 0.22, y); c.arc(x, y, s * 0.22, 0, 7); } c.stroke(); } delete by.quiet;
  for (const k in by) { const l = by[k]; if (!l.length) continue; c.fillStyle = c.strokeStyle = ink(k === 'error' ? 'warn' : 'first'); c.lineWidth = 2; if (t >= 7) { c.setLineDash(k === 'look' ? [4, 3] : []); c.beginPath(); for (const v of l) c.rect(X(v.box[0]) + 1, Y(v.box[1]) + 1, (v.box[2] - v.box[0]) * t - 2, (v.box[3] - v.box[1]) * t - 2); c.stroke(); c.setLineDash([]); }
    const at = l.map(v => [X(v.box[2]) - s * 0.2, Y(v.box[1]) + s * 0.2]); c.beginPath(); for (const [x, y] of at) if (k === 'look') { c.moveTo(x + s / 2, y); c.arc(x, y, s / 2, 0, 7); } else { c.moveTo(x, y - s * 0.62); c.lineTo(x + s * 0.68, y + s * 0.5); c.lineTo(x - s * 0.68, y + s * 0.5); c.closePath(); }
    c.strokeStyle = ink('ground'); c.stroke(); c.fill(); if (s >= 11) { c.fillStyle = ink('ground'); for (const [x, y] of at) c.fillText(k === 'look' ? '?' : '!', x, y + s * (k === 'look' ? 0.04 : 0.08)); } } c.globalAlpha = 1;
}
/* The belts before a selected one have a dashed outline and nothing inside; those after it are filled in with a solid outline. A belt in both is in a loop, and gets both. Everything a pipe is joined to is filled in. */
function trail(c, X, Y, t, w, high, v) {
  const l = line.length ? { up: [], down: line.map(find).filter(Boolean) } : ready() ? lineOf(v) : null; if (!l) return; const near = l => l.filter(({ box: b }) => X(b[2]) > 0 && X(b[0]) < w && Y(b[3]) > 0 && Y(b[1]) < high), rect = ({ box: b }, d) => c.rect(X(b[0]) + d, Y(b[1]) + d, (b[2] - b[0]) * t - 2 * d, (b[3] - b[1]) * t - 2 * d);
  c.strokeStyle = c.fillStyle = ink('sel'); c.lineWidth = Math.max(1, Math.min(2, t * 0.1)); c.beginPath(); for (const v of near(l.down)) rect(v, c.lineWidth / 2); c.globalAlpha = 0.4; c.fill(); c.globalAlpha = 1; c.stroke();
  c.strokeStyle = ink('first'); c.beginPath(); for (const v of near(l.up)) rect(v, c.lineWidth * 1.5); if (t >= 7) c.setLineDash([Math.max(2, t * 0.18), Math.max(2, t * 0.14)]); c.stroke(); c.setLineDash([]);
}
export function ask() { if (!asked && building()) { asked = true; requestAnimationFrame(show); } }
function show() {
  asked = false; if (!building()) return; const w = site.clientWidth, high = site.clientHeight, dpr = devicePixelRatio || 1, v = seeView(); if (!w || !high) return;
  if (ground.width !== Math.round(w * dpr) || ground.height !== Math.round(high * dpr)) { ground.width = Math.round(w * dpr); ground.height = Math.round(high * dpr); }
  PEN.setTransform(dpr, 0, 0, dpr, 0, 0); const p = picked(), at = { x: v.x + inset, y: v.y, t: TILE * v.k, w, h: high, dpr }; paint(PEN, seen(), { ...at, marks: (c, X, Y, t) => { if (many.length) for (const [k, wide] of [['ground', 4], ['sel', 2]]) { c.strokeStyle = ink(k); c.lineWidth = wide; c.beginPath(); for (const { box: [a, b, z, o] } of chosenAll()) if (X(z) > 0 && X(a) < w && Y(o) > 0 && Y(b) < high) c.rect(X(a) + 1, Y(b) + 1, (z - a) * t - 2, (o - b) * t - 2); c.stroke(); } if (p) trail(c, X, Y, t, w, high, p); if (p) for (const { box: [a, b, z, o] } of flagged()) for (const [k, wide] of [['ground', 6], ['sel', 3]]) { c.strokeStyle = ink(k); c.lineWidth = wide; c.strokeRect(X(a) - 2, Y(b) - 2, (z - a) * t + 4, (o - b) * t + 4); } if (app.over.marks) signs(c, X, Y, t, w, high); } }); for (const f of over) f(PEN, { ...at, X: n => at.x + n * at.t, Y: n => at.y + n * at.t, ink });
}
let shown = null; export function drawBuild() { if (shown !== current()) { shown = current(); chosen = null; group = []; many = []; line = []; } ask(); }
export const look = o => { Object.assign(seeView(), o); ask(); saveLater(); };
export function zoomBuild(by, cx, cy) { const b = stageBox(); look(zoomed(seeView(), by, cx === undefined ? b.width / 2 : cx - b.left, cy === undefined ? b.height / 2 : cy - b.top, OUT.build)); }
export const panBuild = (dx, dy) => { const v = seeView(); look({ x: v.x + dx, y: v.y + dy }); };
/* Show these buildings, or all of them, with some tiles to spare around them. */
export function fitBuild(list = seen().list, spare = 0) { const b = stageBox(); if (!list.length) return look({ x: b.width / 2, y: b.height / 2, k: 1 }); const wide = b.width - (picked() && b.width > 700 ? 316 : 0); look(fitted(bounds(list).map((v, k) => (v + (k < 2 ? -spare : spare)) * TILE), wide, b.height - (picked() && innerWidth <= 640 ? innerHeight * 0.42 + 8 : 0), OUT.build)); }
/* Where a building is on screen, so the panel can keep out of its way. */
export const boxOf = v => { const s = seeView(), b = stageBox(), t = TILE * s.k; return new DOMRect(b.left + s.x + v.box[0] * t, b.top + s.y + v.box[1] * t, (v.box[2] - v.box[0]) * t, (v.box[3] - v.box[1]) * t); };

/* The point on the ground under a place in the window, in tiles. */
export function spotAt(cx, cy) { const v = seeView(), b = stageBox(), t = TILE * v.k; return [(cx - b.left - v.x) / t, (cy - b.top - v.y) / t]; }
/* The building there, the one drawn last if there are several. */
export function under([x, y]) { let best = null; for (const v of groundOf(seen()).get(Math.floor(x) + ',' + Math.floor(y)) || []) { const q = v.box; if (x >= q[0] && x < q[2] && y >= q[1] && y < q[3] && (!best || layer(v) >= layer(best))) best = v; } return best; }
site.addEventListener('wheel', e => { e.preventDefault(); zoomBuild(wheelBy(e), e.clientX, e.clientY); }, { passive: false });
new ResizeObserver(ask).observe(site); matchMedia('(resolution: 1dppx)').addEventListener('change', ask);

/* ---- the picture ---- */
/* The whole build as a drawing for a PNG, at a size browsers can make. */
export async function buildPicture() {
  await sheetReady(); const s = seen(), [a, b, c, d] = bounds(s.list), EDGE = 2, FOOT = 34, MOST = 8000, t = Math.max(1, Math.min(TILE, MOST / (c - a + 2 * EDGE), (MOST - FOOT) / (d - b + 2 * EDGE))), w = Math.max(560, Math.ceil((c - a + 2 * EDGE) * t)), high = Math.ceil((d - b + 2 * EDGE) * t);
  const e = document.createElement('canvas'); e.width = w; e.height = high + FOOT; const p = e.getContext('2d'); if (!p) return null; paint(p, s, { x: (EDGE - a) * t + (w - (c - a + 2 * EDGE) * t) / 2, y: (EDGE - b) * t, t, w, h: high + FOOT });
  p.fillStyle = ink('ground'); p.fillRect(0, high, w, FOOT); p.fillStyle = ink('dim'); p.font = '400 10px Verdana,"DejaVu Sans",sans-serif'; p.textAlign = 'left'; p.textBaseline = 'middle'; p.fillText('Made with Factorio Modeler, an unofficial fan project. Factorio art © Wube Software Ltd.', 12, high + FOOT / 2); return new Promise(done => e.toBlob(done, 'image/png'));
}
