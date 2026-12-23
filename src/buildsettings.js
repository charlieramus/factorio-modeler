/* Settings for a build: what its rates are worked out with, and what that leaves out. */
import { DATA, app, change, doc, seal } from './store.js';
import { SET, tune } from './builddoc.js';
import { linked } from './link.js';
import { planNameOf } from './beside.js';
import { $, field, h, number, select } from './format.js';
import { WUBE } from './words.js';

const dialog = $('#settings');
/* Said here, and nowhere else, so that it is easy to keep true. */
export const ASSUMED = ['The build runs with everything it needs for as long as it takes to settle.', 'A way in brings as much as its belt carries, unless you type a rate. A way out takes everything.', 'Fluids move without limit through joined pipes, and pumps never slow them.', 'Electricity never runs short, and boilers burn at full power.', 'Drills stand wholly on ore, and a pumpjack’s field is at 100% unless a linked plan says otherwise.', 'Labs take 60 seconds for one of each pack.', 'Inserter speeds are estimates. From chest to chest and from chest to belt they are within 5% of the measurements on the Factorio wiki. From a belt it depends on more.', 'Circuit wires, robots, spoiling and trains are left out.'];
export function openBuildSettings() {
  const D = DATA[app.mode], l = linked(), s = { ...SET, ...doc().set }, set = (k, tag) => v => { change(d => tune(d, k, v), tag); if (!tag) seal(); }, levels = (n, from, say) => Array.from({ length: n }, (_, k) => [String(k + from), say(k + from)]);
  dialog.replaceChildren(h('form', { method: 'dialog' }, h('h2', {}, 'Settings for this build'), h('p', { class: 'why' }, 'What its rates are worked out with.'),
    l && h('p', {}, `Its plan, “${planNameOf()}”, sets ${app.mode === 'sa' ? `the planet, ${D.planets[l.part.planet].n}, and ` : ''}the mining and recipe research.`),
    !l && app.mode === 'sa' && field('Planet', select('Planet', s.planet, Object.keys(D.planets).map(i => [i, D.planets[i].n]), set('planet'))),
    h('h3', {}, 'Research'), field('Inserter capacity', select('Inserter capacity bonus level', s.hand, levels(8, 0, k => k ? `Level ${k}` : 'None'), v => set('hand')(+v))), app.mode === 'sa' && field('Stacks on belts', select('Stacks on belts', s.pile, levels(4, 1, k => k > 1 ? `${k} high` : 'None'), v => set('pile')(+v))), !l && field('Mining productivity %', number('Mining productivity', s.mining, 1e5, set('mining', 'mining'))),
    h('h3', {}, 'How rates are worked out'), h('ul', { class: 'notyet' }, ASSUMED.map(t => h('li', {}, t))), h('p', { class: 'fine' }, `Building data: Factorio ${D.version}. ${WUBE}`), h('button', { class: 'main', value: 'ok' }, 'Done'))); dialog.showModal();
}
