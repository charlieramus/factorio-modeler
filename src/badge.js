/* The planet badge at the top right of a plan in Space Age. Click it to change the planet. */
import { D, app, building, doc, level } from './store.js';
import { placeAt } from './place.js';
import { setPlanet } from './canvas.js';
import { openMenu } from './tabs.js';
import { disc } from './planets.js';
import { $ } from './format.js';

const badge = $('#planet');
export function showPlanet() {
  badge.hidden = building() || app.mode !== 'sa'; if (badge.hidden) return; const { planet } = placeAt(doc(), level()), { n } = D().planets[planet];
  badge.replaceChildren(disc(planet), n); badge.setAttribute('aria-label', `Planet: ${n}. Change it`); badge.title = 'The planet this factory is on. Click to change it.';
}
badge.addEventListener('click', () => openMenu(badge, Object.entries(D().planets).map(([id, p]) => [p.n, () => setPlanet(id), disc(id), id === placeAt(doc(), level()).planet])));
