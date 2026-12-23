/* A factory as a file or as a link. Both are read back as untrusted: sizes are checked first, then clean() rebuilds the document. No page code. */
import { clean, object } from './doc.js';
import { MOST as BUILDINGS, clean as cleanBuild } from './builddoc.js';
import { settings } from './flow.js';
import { STYLES } from './paths.js';
import { isPack } from './games.js';

const APP = 'factorio-modeler', VERSION = 7, MOST = 5000, LINK = 400000, FILE = 8e6, BUILD = 64e6;
const list = v => Array.isArray(v) ? v : [];
export const BIG = 'This factory is too large to open.';
const BAD = 'This is not a factory from this app, or part of it is missing.', NEW = 'This factory was made with a newer version of the app. Reload the page and try again.';

/* Version 2 added targets, link styles and waypoints, version 3 full loadouts, version 4 Planet sections. Version 5 is a build: its blueprint as it is, and what the user said comes in. Version 6 is one that also says how much comes in, or what its rates are worked out with. Version 7 is a factory for a mod pack, where each group of beacons says which beacon it is. A factory is written as the lowest version that can hold it, which older copies of the app can open. */
const full = n => !!(n.mods || n.beacons || n.quality !== undefined);
const written = (doc, mode) => doc.blueprint ? doc.rates || doc.set ? 6 : 5 : mode !== 'base' && mode !== 'sa' ? 7 : doc.outposts.some(g => g.planet) ? 4 : doc.nodes.some(full) ? 3 : doc.nodes.some(n => n.aim) || doc.links.some(l => l.style || l.bends) ? 2 : 1;
const isBuild = p => p.v === 5 || p.v === 6;
/* The short form: every name once, everything else by number, and trailing defaults dropped. */
export function pack({ name, mode, doc }) {
  if (doc.blueprint) return { v: written(doc, mode), m: mode, n: name, b: doc.blueprint, ...(doc.said ? { s: doc.said } : {}), ...(doc.rates ? { r: doc.rates } : {}), ...(doc.set ? { w: doc.set } : {}) };
  const names = [], at = new Map(), str = s => { if (!s) return -1; if (!at.has(s)) { at.set(s, names.length); names.push(s); } return at.get(s); }, trim = (l, std, keep = 1) => { while (l.length > keep && l[l.length - 1] === std[l.length - 1]) l.pop(); return l; };
  const box = new Map(doc.outposts.map((g, k) => [g.id, k])), mods = l => l.flatMap(m => m ? [str(m[0]), m[1] ?? -1] : [-1, -1]), num = new Map(doc.nodes.map((n, k) => [n.id, k])), spot = v => [v.x / 10, v.y / 10, box.has(v.in) ? box.get(v.in) : -1], std = settings(mode), s = {}; for (const k in std) if (k !== 'mode' && JSON.stringify(doc.settings[k]) !== JSON.stringify(std[k])) s[k] = doc.settings[k];
  return { v: written(doc, mode), m: mode, n: name, s, d: doc.nodes.map(n => n.kind === 'splitter' ? trim([-1, ...spot(n), n.inFirst, n.outFirst, str(n.filter)], [0, 0, 0, -1, null, null, -1]) : trim([str(n.recipe), ...spot(n), str(n.machine), n.limit, str(n.module), str(n.beacon), n.beaconN, n.fuel === 'coal' ? -1 : str(n.fuel), n.up ? 1 : 0, n.up ? n.was : null, str(n.aim), n.aim ? n.rate : null, full(n) ? [n.quality ?? -1, n.mods ? mods(n.mods) : 0, ...(n.beacons || []).map(g => [g.n, g.q ?? -1, ...(written(doc, mode) === 7 ? [str(g.b)] : []), ...mods(g.mods)])] : null], [0, 0, 0, -1, -1, null, -1, -1, 0, -1, 0, null, -1, null, null])),
    l: doc.links.map(l => trim([num.get(l.from), num.get(l.to), str(l.item), l.fromSlot ?? -1, l.toSlot ?? -1, STYLES.findIndex(s => s[0] === l.style), l.bends ? Object.keys(l.bends).map(at => [at ? box.get(at) : -1, ...l.bends[at].flat().map(v => v / 10)]) : null], [0, 0, 0, -1, -1, -1, null], 3)), o: doc.outposts.map(g => trim([g.name, ...spot(g), str(g.planet)], [0, 0, 0, -1, -1])), c: doc.notes.map(t => trim([t.area ? 1 : 0, ...spot(t), t.w / 10, t.h / 10, t.colour, t.text], [2, null, null, null, null, null, 0, ''])), t: names };
}
export function unpack(p) {
  p = object(p); const t = list(p.t), str = k => Number.isInteger(k) && typeof t[k] === 'string' ? t[k] : '', or = (v, d) => v === undefined ? d : v, spot = (x, y, g) => ({ x: x * 10, y: y * 10, in: Number.isInteger(g) && g >= 0 ? 'g' + (g + 1) : '' }), slot = v => v === 0 || v === 1 ? v : undefined;
  const mods = l => Array.from({ length: l.length >> 1 }, (_, k) => str(l[2 * k]) ? [str(l[2 * k]), l[2 * k + 1]] : null), load = v => Array.isArray(v) ? { quality: v[0], ...(Array.isArray(v[1]) ? { mods: mods(v[1]) } : {}), ...(v.length > 2 ? { beacons: v.slice(2).map(list).map(g => p.v === 7 ? { n: g[0], q: g[1], b: str(g[2]), mods: mods(g.slice(3)) } : { n: g[0], q: g[1], mods: mods(g.slice(2)) }) } : {}) } : {};
  return { settings: p.s, nodes: list(p.d).map(list).map((a, k) => a[0] === -1 ? { id: 'n' + (k + 1), kind: 'splitter', inFirst: or(a[4], null), outFirst: or(a[5], null), filter: str(a[6]), ...spot(a[1], a[2], a[3]) } : { id: 'n' + (k + 1), recipe: str(a[0]), machine: str(a[4]), limit: or(a[5], null), module: str(a[6]), beacon: str(a[7]), beaconN: or(a[8], 0), fuel: str(a[9]) || 'coal', up: a[10] === 1, was: or(a[11], null), aim: str(a[12]), rate: or(a[13], null), ...load(a[14]), ...spot(a[1], a[2], a[3]) }),
    links: list(p.l).map(list).map(a => ({ from: 'n' + (a[0] + 1), to: 'n' + (a[1] + 1), item: str(a[2]), fromSlot: slot(a[3]), toSlot: slot(a[4]), style: (STYLES[a[5]] || [])[0], bends: Object.fromEntries(list(a[6]).map(list).map(([g, ...v]) => [Number.isInteger(g) && g >= 0 ? 'g' + (g + 1) : '', Array.from({ length: v.length >> 1 }, (_, k) => [v[2 * k] * 10, v[2 * k + 1] * 10])])) })), outposts: list(p.o).map(list).map((a, k) => ({ id: 'g' + (k + 1), name: a[0], ...(str(a[4]) ? { planet: str(a[4]) } : {}), ...spot(a[1], a[2], a[3]) })),
    notes: list(p.c).map(list).map((a, k) => ({ id: 't' + (k + 1), area: a[0] === 1, w: a[4] * 10, h: a[5] * 10, colour: or(a[6], 0), text: or(a[7], ''), ...spot(a[1], a[2], a[3]) })) };
}

/* Reads a stream, giving up once it passes a size, so a tiny link cannot unfold into something huge. */
async function all(stream, most) { const got = [], r = stream.getReader(); let n = 0; for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > most) { r.cancel().catch(() => {}); throw new Error(BIG); } got.push(value); } const out = new Uint8Array(n); let at = 0; for (const g of got) { out.set(g, at); at += g.length; } return out; }
export const through = (bytes, t, most) => all(new Blob([bytes]).stream().pipeThrough(t), most);

/* Check the counts, rebuild, and say how much this version did not recognise. { needs } names a mod pack to fetch into DATA before asking again. */
function rebuild(DATA, name, mode, raw, v) {
  if (typeof mode !== 'string' || !Object.hasOwn(DATA, mode)) return isPack(mode) ? { needs: mode } : { error: v === 7 && mode && typeof mode === 'string' ? NEW : BAD }; const d = object(raw), had = list(d.nodes).length; if (!Array.isArray(d.nodes) || !Array.isArray(d.links)) return { error: BAD };
  if (had > MOST || d.links.length > MOST * 4 || list(d.outposts).length > MOST || list(d.notes).length > MOST) return { error: BIG };
  const doc = clean(DATA[mode], mode, d); if (had && !doc.nodes.length) return { error: BAD }; return { name: typeof name === 'string' ? name.slice(0, 60) : '', mode, doc, lost: had - doc.nodes.length };
}
function rebuildBuild(DATA, name, mode, raw) {
  const b = object(raw).blueprint; if ((mode !== 'base' && mode !== 'sa') || !b || typeof b !== 'object' || Array.isArray(b)) return { error: BAD }; if (list(b.entities).length > BUILDINGS) return { error: BIG };
  const doc = cleanBuild(raw); return doc.blueprint === b ? { kind: 'build', name: typeof name === 'string' ? name.slice(0, 60) : '', mode, doc, lost: 0 } : { error: BAD };
}
export async function toLink(f) { const bytes = await through(new TextEncoder().encode(JSON.stringify(pack(f))), new CompressionStream('deflate-raw'), Infinity); let s = ''; for (let k = 0; k < bytes.length; k += 8192) s += String.fromCharCode(...bytes.subarray(k, k + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
export async function fromLink(DATA, text) {
  if (typeof text !== 'string' || !/^[\w-]+$/.test(text)) return { error: BAD }; if (text.length > LINK) return { error: BIG }; let p;
  try { const bytes = Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)); p = object(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(await through(bytes, new DecompressionStream('deflate-raw'), FILE)))); } catch (e) { return { error: e && e.message === BIG ? BIG : BAD }; }
  return p.v > VERSION ? { error: NEW } : isBuild(p) ? rebuildBuild(DATA, p.n, p.m, { blueprint: p.b, said: p.s, rates: p.r, set: p.w }) : ![1, 2, 3, 4, 7].includes(p.v) ? { error: BAD } : rebuild(DATA, p.n, p.m, unpack(p), p.v);
}
/* A build is written without line breaks, since it can be many times larger than a factory. */
export const toFile = ({ name, mode, doc }) => JSON.stringify({ app: APP, v: written(doc, mode), name, mode, doc }, null, doc.blueprint ? 0 : 1);
export function fromFile(DATA, text) { if (typeof text !== 'string') return { error: BAD }; if (text.length > ([5, 6].some(v => text.startsWith(`{"app":"${APP}","v":${v},`)) ? BUILD : FILE)) return { error: BIG }; let p; try { p = object(JSON.parse(text)); } catch (e) { return { error: BAD }; } return p.app !== APP ? { error: BAD } : p.v > VERSION ? { error: NEW } : isBuild(p) ? rebuildBuild(DATA, p.name, p.mode, p.doc) : rebuild(DATA, p.name, p.mode, p.doc, p.v); }
