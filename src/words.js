/* What the app says about itself. Edit the wording here. No page code. */

/* Charlie's note, on the start panel and under About in the "?" sheet. */
export const NOTE = 'Hi, this is a fan project I made for the many who love the complicated world of Factorio. It’s still growing, so if something breaks or you want something added, open an issue on GitHub.';
/* The two things there are. */
export const PLAN = 'A plan says how many machines you need and what flows between them.';
export const BUILD = 'A build is a blueprint, tile by tile. The app finds what is wrong with it and what holds it back.';
/* The first link is the main one. It also has a small permanent place beside the tabs. */
export const LINKS = [['charlieramus.com', 'https://charlieramus.com'], ['Code on GitHub', 'https://github.com/charlieramus/factorio-modeler']];
export const MORE = 'See more of my work at';
export const WUBE = 'Factorio item and machine art © Wube Software Ltd. Unofficial fan project, not affiliated with or endorsed by Wube.';

/* The menu bar, by button. now: { undo, redo, any, machines, dark, sa, build }, for what there is at the moment.
   Each gives [name, what it does, shortcut], or one sentence saying what it needs while it can do nothing. */
export const TIPS = {
  base: () => ['Base game', 'plan a factory without the Space Age expansion'],
  sa: () => ['Space Age', 'plan a factory with the expansion’s planets, machines and quality'],
  60: () => ['Per minute', 'show every rate as items a minute'],
  1: () => ['Per second', 'show every rate as items a second'],
  add: () => ['Add', 'pick a recipe and place a machine for it', 'N'],
  split: () => ['Splitter', 'share or combine links, or put one into the selected link', 'S'],
  auto: () => ['Auto-build', 'name an item and a rate, and get the whole factory', 'B'],
  note: () => ['Note', 'write something on the canvas', 'L'],
  area: () => ['Area', 'mark off a coloured part of the canvas, around the selection if there is one', 'A'],
  undo: now => now.undo ? ['Undo', 'take back the last change', 'Ctrl+Z'] : 'Nothing to undo yet.',
  redo: now => now.redo ? ['Redo', 'bring back what you last undid', 'Ctrl+Y'] : 'Nothing to redo until you undo something.',
  fit: now => now.any ? ['Fit', now.build ? 'show the whole build on screen' : 'show the whole factory on screen', 'F'] : `Nothing to fit yet, so place a ${now.build ? 'building' : 'recipe'} first.`,
  tidy: now => now.machines ? ['Tidy', 'line up the selection or everything, and clear the waypoints in between', 'T'] : 'Nothing to tidy yet, so place a recipe first.',
  file: () => ['File', 'start a plan or a build, open a blueprint, or share and save this one'],
  options: now => ['Settings', now.build ? 'choose the research and planet its rates are worked out with, and see what they leave out' : now.sa ? 'choose the belts, links, planet, quality and research' : 'choose the belts, links and research'],
  theme: now => now.dark ? ['Light', 'switch to the light theme'] : ['Dark', 'switch to the dark theme'],
  help: () => ['Shortcuts', 'see every key, what plans and builds are, and who made this', '?'],
};
export const off = (id, now) => typeof TIPS[id](now) === 'string';
export const sentence = (id, now) => { const t = TIPS[id](now); return typeof t === 'string' ? t : `${t[0]}: ${t[1]}.${t[2] ? ` (${t[2]})` : ''}`; };
