/* How the app looks to someone new. No page code. */
export const DEFAULTS = { theme: 'dark', lines: 'angle', unit: 60, side: true }, VERSION = 3;
/* Preferences saved before version 3 get these defaults once and keep everything else. From then on a choice stays as it is. index.html reads the theme too, before the page is drawn. */
export const upgrade = ({ totals, ...p }) => p.v >= VERSION ? { ...DEFAULTS, ...p } : { ...p, ...DEFAULTS };
