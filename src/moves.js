/* What an edit that moved machines to another planet did to them, in words. Nothing is deleted silently. No page code. */
import { isSplitter, nodeConfig, recipe } from './flow.js';
import { grounded, places, ruledOut } from './place.js';

const s = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
/* a, b: the document before and after. asked: how many links were put in, for a paste. Returns '' when there is nothing to tell. */
export function told(D, a, b, asked = 0) {
  const here = places(b), there = places(a), was = new Map(a.nodes.map(n => [n.id, n])), run = (n, at) => isSplitter(n) ? null : nodeConfig(D, n, at(n.in).s), stuck = [], swapped = [], said = [];
  for (const n of b.nodes) { if (isSplitter(n)) continue; const old = was.get(n.id), c = run(n, here), before = old && run(old, there), out = v => ruledOut(D, recipe(D, v.recipe), (v === n ? here : there)(v.in).planet); if (!c || out(n)) { if (!old || (before && !out(old))) stuck.push(n); } else if (before ? before.mid !== c.mid : n.machine && c.mid !== n.machine) swapped.push(n); }
  if (stuck.length) { const names = [...new Set(stuck.map(n => recipe(D, n.recipe).n))], on = new Set(stuck.map(n => here(n.in).planet)), more = names.length - 2; said.push(`${more > 0 ? `${names.slice(0, 2).join(', ')} and ${more} more` : names.join(' and ')} cannot run on ${on.size > 1 ? 'the planets they are on' : D.planets[[...on][0]].n} now. ${stuck.length > 1 ? 'They stay' : 'It stays'}, marked “not here”.`); }
  if (swapped.length) said.push(`${s(swapped.length, 'machine')} became another kind, because the one chosen cannot be placed there.`);
  const have = new Set(b.links.map(l => l.id)), alive = new Set(b.nodes.map(n => n.id)), gone = asked ? a.links.length + asked - b.links.length : a.links.filter(l => !have.has(l.id) && alive.has(l.from) && alive.has(l.to)).length;
  if (gone > 0) said.push(`${s(gone, 'link')} no longer fitted and ${gone > 1 ? 'were' : 'was'} removed. Undo brings ${gone > 1 ? 'them' : 'it'} back.`);
  const cut = grounded(D, b), had = grounded(D, a), fresh = [...cut].filter(i => !had.has(i)).length; if (fresh) said.push(`${s(fresh, 'link')} would carry a fluid between planets, so ${fresh > 1 ? 'they bring' : 'it brings'} nothing.`);
  return said.join(' ');
}
