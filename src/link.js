/* The link from a build to a part of a plan. It is kept with the build's tab, as { to: the plan's tab, at: the part }, and not in either document, so it changes neither of them, and a file or a share link goes without it. */
import { DATA, allTabs, building, current } from './store.js';
import { partOf, setFrom } from './compare.js';

/* The plans that a build can be linked to: those for the same game. */
export const plansFor = (t = current()) => allTabs().filter(p => p.kind === 'plan' && p.mode === t.mode);
/* { t: the plan's tab, at, D, part }, or null when there is no link, or when what it led to is gone. It comes back when a deletion is undone. */
export function linked(t = current()) { if (t.kind !== 'build' || !t.link) return null; const p = plansFor(t).find(v => v.id === t.link.to), D = DATA[t.mode], part = p && partOf(D, p.doc, t.link.at); return part ? { t: p, at: t.link.at, D, part } : null; }
export const buildsOf = t => allTabs().filter(b => b.kind === 'build' && b.link?.to === t.id && linked(b));
/* What the open build's rates are worked out with. A linked build has the planet and the research of its plan, and its own inserters and stacks. */
export function setOf() { if (!building()) return undefined; const own = current().doc.set, l = linked(); return l ? { ...own, ...setFrom(l.part.s) } : own; }
