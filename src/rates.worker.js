/* Works out what a build makes, away from the page, because a large one can take seconds. The game data comes once, with the first question. */
import { see } from './builddoc.js';
import { results } from './results.js';
let L, DATA; onmessage = ({ data: q }) => { if (q.L) ({ L, DATA } = q); let r = null; try { r = results(L, DATA, see(L, q.doc), q.doc, q.mode, q.set, q.want, r => postMessage({ id: q.id, r })); } catch (e) { console.error(e); } postMessage({ id: q.id, r }); };
