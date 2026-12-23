# NOW

The canvas rebuild is **finished** (V1 and V2). It does what Satisfactory Modeler's store page shows, in a browser, plus auto-build and share links. V3 (rate targets, movable links, stats sidebar) is planned and not started.

## Works
- Draw a factory by hand for either game: recipes, links, limits, splitters with priority and filters, and outposts inside outposts.
- Auto-build a whole factory from an item and a rate, or only what a red input is missing.
- Round up, limits from a wanted rate, belts per link, totals, notes, coloured areas.
- Several named factories in tabs, saved in the browser. Share links, files and PNG pictures.
- Undo and redo, both themes, keyboard-only use, narrow windows, and the offline page opened as a file.
- Icons once `tools/build_icons.py` has been run; text tiles until then.
- `npm test` runs everything side by side in about 12 seconds.

## Known gaps
- **About 1 in 1,500 random graphs is refused** as "does not settle". It shows an error, never wrong numbers. None of the 1,584 auto-built factories in the tests hit it.
- **A loop across several machines can run itself down** when an unlimited user takes an equal share, as in the game. A splitter with input priority on the loop fixes it.
- **No pinch zoom on touch screens.** Use Fit.
- **Two windows editing the same factory:** the last edit wins. Different factories are safe.
- Fit stops at 10% zoom, so a factory more than about 6,000 units tall does not fit on screen at once.
- Beacon power is not counted.

## For whoever is next
1. `limitFor()` and `roundUp()` are in `src/doc.js`; the totals panel is `showTotals()` in `src/panel.js`. V3 extends these.
2. A new field on a document must be added in three places: `clean()` in `src/doc.js`, and `pack()` and `unpack()` in `src/share.js`. The round-trip test fails if one is missed, but only if `make()` in `tests/share.test.js` sets the field.
3. Old share links are out in the world once this is used. Never change what format 1 means; add a format 2.

## Waiting on Charlie
- Whether the icons may go into a public build. Until then the icon sheet and the screenshots with icons stay out of git, and nothing is deployed.
