/* How the planets look: a plain disc in the planet's colour, set by --planet in style.css. Its name always stands beside it. */
import { h } from './format.js';

export const disc = planet => h('span', { class: 'disc ' + planet, 'aria-hidden': 'true' });
