/* Factorio blueprint strings, read and written. A string is "0", then base64 of zlib-packed JSON; the game also takes the bare JSON. Strings are untrusted, so sizes and nesting are checked first. No page code.
   fromString() keeps the data exactly as it came, including parts we do not understand, and toString() writes that back. modern() makes a separate copy for looking at. */
import { object } from './doc.js';
import { BIG, through } from './share.js';

/* Real books are far bigger than our own files: a public one with 568 blueprints is 1.5 MB as text. */
const TEXT = 8e6, DATA = 64e6, DEEP = 100, CURRENT = 2 * 2 ** 48;
const BAD = 'This is not a blueprint string, or part of it is missing.', HUGE = 'This blueprint is too large to open.', NEW = 'This blueprint string is in a newer format than this app can read.', EMPTY = 'This book has no blueprints in it.';
const OTHER = { deconstruction_planner: 'This is a deconstruction planner, not a blueprint.', upgrade_planner: 'This is an upgrade planner, not a blueprint.' };
const list = v => Array.isArray(v) ? v : [], text = v => typeof v === 'string' ? v : '';
/* Whether nothing in it is nested so deep that reading it could fail. */
export const shallow = (v, left = DEEP) => !v || typeof v !== 'object' || left > 0 && Object.values(v).every(x => shallow(x, left - 1));

/* The version is four 16-bit numbers in one, with the major version on top. Null when there is none. */
export function versionOf(bp) { const v = object(bp).version; if (!Number.isFinite(v) || v < 0) return null; return [48, 32, 16].map(k => Math.floor(v / 2 ** k) % 65536); }

/* Every blueprint in a string, books inside books included. `path` is the position in each book on the way down, `books` their names. */
export function blueprints(data) {
  const out = [], walk = (d, path, books) => {
    d = object(d); const b = d.blueprint, book = d.blueprint_book;
    if (b && typeof b === 'object' && !Array.isArray(b)) out.push({ path, books, label: text(b.label), version: versionOf(b), count: list(b.entities).length, blueprint: b });
    else if (book && typeof book === 'object') list(book.blueprints).forEach((v, k) => walk(v, [...path, k], [...books, text(book.label)]));
  }; walk(data, [], []); return out;
}

/* Gives { data, found }, or { error } in words for the user. */
export async function fromString(str) {
  if (typeof str !== 'string') return { error: BAD }; if (str.length > TEXT) return { error: HUGE }; let json = str.trim(), data;
  try {
    if (json[0] !== '{') {
      const s = json.replace(/\s+/g, ''); if (!/^[0-9][A-Za-z0-9+/]+=*$/.test(s)) return { error: BAD }; if (s[0] !== '0') return { error: NEW };
      json = new TextDecoder('utf-8', { fatal: true }).decode(await through(Uint8Array.from(atob(s.slice(1)), c => c.charCodeAt(0)), new DecompressionStream('deflate'), DATA));
    }
    data = JSON.parse(json);
  } catch (e) { return { error: e && e.message === BIG ? HUGE : BAD }; }
  if (!data || typeof data !== 'object' || Array.isArray(data) || !shallow(data)) return { error: BAD };
  for (const k in OTHER) if (Object.hasOwn(data, k)) return { error: OTHER[k] };
  const found = blueprints(data); return found.length ? { data, found } : { error: data.blueprint_book && typeof data.blueprint_book === 'object' ? EMPTY : BAD };
}

export async function toString(data) { const bytes = await through(new TextEncoder().encode(JSON.stringify(data)), new CompressionStream('deflate'), Infinity); let s = ''; for (let k = 0; k < bytes.length; k += 8192) s += String.fromCharCode(...bytes.subarray(k, k + 8192)); return '0' + btoa(s); }

/* Names changed in 2.0, from the game's own base/migrations (tag 2.1.28). Only for blueprints older than 2.0: "stack-inserter" is a different building since then, so renaming it in a newer one would be wrong. */
const RENAMED = new Map([['stack-inserter', 'bulk-inserter'], ['filter-inserter', 'fast-inserter'], ['stack-filter-inserter', 'bulk-inserter'], ['empty-barrel', 'barrel'], ['fusion-reactor-equipment', 'fission-reactor-equipment'], ['used-up-uranium-fuel-cell', 'depleted-uranium-fuel-cell'],
  ...['passive-provider', 'active-provider', 'storage', 'buffer', 'requester'].map(k => ['logistic-chest-' + k, k + '-chest']), ...['', '-2', '-3'].map(k => ['effectivity-module' + k, 'efficiency-module' + k]),
  ...['water', 'crude-oil', 'petroleum-gas', 'light-oil', 'heavy-oil', 'lubricant', 'sulfuric-acid'].map(k => [`fill-${k}-barrel`, k + '-barrel'])]);
/* The old rails still exist beside the new ones, under these names. Only as buildings. */
const RAILS = new Map([['straight-rail', 'legacy-straight-rail'], ['curved-rail', 'legacy-curved-rail']]), NAMED = new Set(['name', 'recipe', 'filter']);

/* A copy in 2.x terms: new names, and directions in 16 steps instead of 8. `old` lists what is still stored the 1.1 way, so this copy is for reading and must not be exported. A blueprint without a version counts as current. */
export function modern(bp) {
  const v = versionOf(bp), out = structuredClone(bp); if (!v || v[0] >= 2) return { blueprint: out, updated: false, old: [] };
  const old = new Set(), name = s => RENAMED.get(s) ?? s;
  const walk = o => { if (Array.isArray(o)) return o.forEach(walk); for (const k in object(o)) if (NAMED.has(k) && typeof o[k] === 'string') o[k] = name(o[k]); else if (k !== 'tags' && o[k] && typeof o[k] === 'object') walk(o[k]); };
  for (const e of list(out.entities)) {
    if (!e || typeof e !== 'object') continue; const was = e.name; walk(e); if (RAILS.has(was)) e.name = RAILS.get(was);
    if (was === 'filter-inserter' || was === 'stack-filter-inserter') e.use_filters = true;
    if (Number.isInteger(e.direction)) e.direction = e.direction * 2 % 16;
    if (e.items && typeof e.items === 'object' && !Array.isArray(e.items)) { const sum = new Map(); for (const [k, n] of Object.entries(e.items)) sum.set(name(k), sum.has(name(k)) ? sum.get(name(k)) + n : n); e.items = Object.fromEntries(sum); old.add('items'); }
    for (const k of ['connections', 'neighbours']) if (e[k]) old.add(k); if (Array.isArray(e.request_filters)) old.add('request_filters'); if (e.control_behavior) old.add('control_behavior');
  }
  walk(out.icons); walk(out.schedules); out.version = CURRENT; return { blueprint: out, updated: true, old: [...old] };
}
