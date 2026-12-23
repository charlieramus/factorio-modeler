/* The games a plan can be for. The mod packs are data fetched when first used (packs.js), and only for plans: a build is for the base game or Space Age. No page code. */
export const GAMES = { base: { n: 'Base game', mark: '' }, sa: { n: 'Space Age', mark: 'SA' }, aai: { n: 'AAI Industry', mark: 'AAI' }, kr2: { n: 'Krastorio 2', mark: 'K2' } };
export const PACKS = ['aai', 'kr2'], isPack = mode => PACKS.includes(mode);
/* What a game is called. One this version does not know goes by what its factory says. */
export const gameName = mode => Object.hasOwn(GAMES, mode) ? GAMES[mode].n : String(mode).slice(0, 40);
export const gameMark = mode => Object.hasOwn(GAMES, mode) ? GAMES[mode].mark : '?';
