/* The planet badge at the top right of a plan in Space Age. It names the planet of the open level. Click it to go to another planet, add one, or change this one. */
import { D, app, building, doc, level } from './store.js';
import { placeAt } from './place.js';
import { addSection, enter, setPlanet } from './canvas.js';
import { openMenu } from './tabs.js';
import { face, planetName } from './planets.js';
import { $ } from './format.js';

const badge = $('#planet'), here = () => placeAt(doc(), level()), all = f => Object.keys(D().planets).map(f), sections = () => doc().outposts.filter(g => g.planet);
export function showPlanet() {
  badge.hidden = building() || app.mode !== 'sa'; if (badge.hidden) return; const { planet } = here(), n = planetName(planet);
  badge.replaceChildren(face(planet), n); badge.setAttribute('aria-label', `Planet: ${n}. Planets of this factory`); badge.title = 'The planet you are looking at. Click to go to another, add one, or change this one.';
}
const change = () => all(id => [planetName(id), () => setPlanet(id), face(id), id === here().planet]);
const add = () => openMenu(badge, [{ head: 'Add a planet' }, ...all(id => [planetName(id), () => addSection(id), face(id)])]);
/* A section named after its planet is not named twice. */
const called = g => g.name.startsWith(planetName(g.planet)) ? g.name : `${g.name}, ${planetName(g.planet)}`;
badge.addEventListener('click', () => {
  const own = doc().settings.planet, more = ['Add a planet…', add]; if (!sections().length) return openMenu(badge, [{ head: 'This factory is on' }, ...change(), { head: 'Make parts elsewhere' }, more]);
  openMenu(badge, [{ head: 'Go to' }, [`${planetName(own)}, main factory`, () => enter(''), face(own), !here().id], ...sections().map(g => [called(g), () => enter(g.id), face(g.planet), here().id === g.id]), { head: 'Change' }, more, ['Change this planet…', () => openMenu(badge, [{ head: here().id ? 'This section is on' : 'The main factory is on' }, ...change()])]]);
});
