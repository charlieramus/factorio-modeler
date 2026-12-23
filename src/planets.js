/* How the planets look, in one place: the game's picture when tools/build_icons.py has fetched it, else a plain disc. Their colours are --p-<planet> in style.css,
   one set for each theme. A planet's name always stands beside its picture, because colour alone is never enough. */
import { DATA } from './store.js';
import { h } from './format.js';
import { drawn, icon, paintIcon } from './icons.js';

/* From Space Age's data, because the tabs of a Space Age factory also show while a base game one is open. */
export const planetName = planet => DATA.sa.planets[planet].n;
export function face(planet) { const id = 'planet:' + planet; if (!drawn(id)) return h('span', { class: 'disc ' + planet, 'aria-hidden': 'true' }); const e = icon(id, planetName(planet)); e.classList.add('world'); return e; }
/* The same on a drawing canvas. */
export function paintFace(c, planet, colour, x, y, size) {
  if (drawn('planet:' + planet)) return paintIcon(c, 'planet:' + planet, planetName(planet), x, y, size); const r = size / 2 - 1, g = c.createRadialGradient(x + size * 0.34, y + size * 0.32, 0, x + size / 2, y + size / 2, r);
  g.addColorStop(0, '#fff'); g.addColorStop(0.75, colour); c.save(); c.fillStyle = colour; c.beginPath(); c.arc(x + size / 2, y + size / 2, r, 0, 7); c.fill(); c.globalAlpha = 0.45; c.fillStyle = g; c.fill(); c.restore();
}
