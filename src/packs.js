/* Fetches a mod pack's data. It is a file of its own, so a page that never opens a pack never loads it. In the offline page the address is the file itself. */
const AT = { aai: new URL('./data/aai.json', import.meta.url), kr2: new URL('./data/kr2.json', import.meta.url) };
export async function fetchPack(mode) { const r = await fetch(AT[mode]); if (!r.ok) throw new Error(`${mode}: ${r.status}`); const d = await r.json(); if (!d || !Array.isArray(d.recipes) || !d.items) throw new Error(mode + ': not a data file'); return d; }
