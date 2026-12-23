/* Which planet things are on. A Planet section is an outpost with a `planet`. Everything else is on the planet of whatever it sits in,
   and at the top that is settings.planet. Everything that needs a planet asks here. Quality and research are the same everywhere. No page code. */
const PLATFORM = 'space-platform';

/* The factory's settings with another planet. Kept, so that what is remembered per settings object stays remembered. */
const made = new WeakMap();
function onPlanet(s, planet) { if (s.planet === planet) return s; if (!made.has(s)) made.set(s, new Map()); const m = made.get(s); if (!m.has(planet)) m.set(planet, { ...s, planet }); return m.get(planet); }

/* Returns a function that tells of an outpost id, or '' for the top: { s: the settings there, planet, id: the section it belongs to or '', site }.
   Two sites that differ are linked only through space. Sections on one planet share its ground, but every space platform is a place of its own.
   d needs only settings and outposts. Ask for a new one after changing either. */
export function places(d) {
  const box = new Map((d.outposts || []).map(g => [g.id, g])), known = new Map();
  return (at = '') => { if (!known.has(at)) { let g = box.get(at); while (g && !g.planet) g = box.get(g.in); const planet = g ? g.planet : d.settings.planet, id = g ? g.id : ''; known.set(at, { s: onPlanet(d.settings, planet), planet, id, site: planet === PLATFORM ? planet + ' ' + id : planet }); } return known.get(at); };
}
export const placeAt = (d, at) => places(d)(at);
/* Put the section that `at` belongs to, or the factory itself, on a planet. */
export function settle(d, at, planet) { const { id } = placeAt(d, at); if (id) d.outposts.find(g => g.id === id).planet = planet; else d.settings.planet = planet; }
/* The same on a copy, for trying a planet out. */
export function settled(d, at, planet) { const c = { ...d, settings: { ...d.settings }, outposts: d.outposts.map(g => ({ ...g })) }; settle(c, at, planet); return c; }
/* The nodes that share a planet with this level because they are in the same section. */
export const neighbours = (d, at) => { const here = places(d), { id } = here(at); return d.nodes.filter(n => here(n.in).id === id); };

/* Why a recipe cannot run on a planet whatever the machine, or ''. */
export function ruledOut(D, r, planet) {
  const P = D.planets[planet], bad = (r.sc || []).find(([p, lo, hi]) => (lo != null && P.props[p] < lo) || (hi != null && P.props[p] > hi));
  if (bad) { const [p, lo, hi] = bad, name = p.replace(/-/g, ' '); return `This needs a ${name} of ${lo === hi ? lo : lo == null ? `${hi} or less` : hi == null ? `${lo} or more` : `${lo} to ${hi}`}, and ${P.n} has ${P.props[p]}.`; }
  return ['mine', 'gather'].includes(r.k) && !P.src.includes(r.id) ? `There is no ${D.items[r.o[0][0]].n.toLowerCase()} to be had like this on ${P.n}.` : '';
}
/* The planets these nodes are on, or all of them when ids is null: [{ planet, s, ids }]. */
export function shares(d, ids = null) { const here = places(d), out = new Map(); for (const n of d.nodes) { if (ids && !ids.has(n.id)) continue; const { planet, s } = here(n.in); if (!out.has(planet)) out.set(planet, { planet, s, ids: new Set() }); out.get(planet).ids.add(n.id); } return [...out.values()]; }

/* The nodes on the same planet as this level: { several, ids }. several: whether the factory uses more than one. */
export function onSite(d, at) { const here = places(d), { site } = here(at), all = new Set(['', ...d.outposts.filter(g => g.planet).map(g => g.id)].map(id => here(id).site)); return { several: all.size > 1, ids: new Set(d.nodes.filter(n => here(n.in).site === site).map(n => n.id)) }; }

/* Fluids do not fly. The ids of links that would carry one from one site to another. They stay, and bring nothing. */
export function grounded(D, d) {
  const cut = new Set(); if (!(d.outposts || []).some(g => g.planet)) return cut; const here = places(d), home = new Map(d.nodes.map(n => [n.id, here(n.in).site]));
  for (const l of d.links) if (D.items[l.item]?.f && home.get(l.from) !== home.get(l.to)) cut.add(l.id); return cut;
}
export const whyGrounded = (D, item) => `${D.items[item].n} is a fluid, so it cannot fly between planets${Object.hasOwn(D.items, item + '-barrel') ? '. Put it in barrels first.' : ', and it does not go in barrels. Make it where it is used.'}`;
