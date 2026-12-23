# NOW

The canvas rebuild (V1, V2) and V3 (rate targets, movable links, stats sidebar) are **finished**. V4 (machine options and a customizable sidebar) is next, then Freebuild (V5 to V8).

## Works
- Draw a factory by hand for either game: recipes, links, limits, splitters with priority and filters, and outposts inside outposts.
- Auto-build a whole factory from an item and a rate, or only what a red input is missing.
- Limits as machines or as a wanted rate, round up, belts per link, notes, coloured areas.
- Links that bend at waypoints, as curves, straight lines or right angles.
- A stats sidebar for everything, one outpost or the selection: power, output, inputs, machines and cost to build.
- Several named factories in tabs, saved in the browser. Share links, files and PNG pictures.
- Undo and redo, both themes, keyboard-only use, narrow windows, and the offline page opened as a file.
- Icons once `tools/build_icons.py` has been run; text tiles until then.
- `npm test` runs everything side by side in 15 to 20 seconds.

## Known gaps
- **About 1 in 1,500 random graphs is refused** as "does not settle". It shows an error, never wrong numbers. None of the 1,584 auto-built factories in the tests hit it.
- **A loop across several machines can run itself down** when an unlimited user takes an equal share, as in the game. A splitter with input priority on the loop fixes it.
- **No pinch zoom on touch screens.** Use Fit.
- **Two windows editing the same factory:** the last edit wins. Different factories are safe.
- Fit stops at 10% zoom, so a factory more than about 6,000 units tall does not fit on screen at once.
- Beacons shared between machines are counted once per machine, so their number, power and cost come out too high. The sidebar says so.
- Cost to build goes one crafting step deep, not down to ore.

## For whoever is next
1. Every total shown anywhere comes from `stats()` in `src/stats.js`; `src/side.js` only draws it. V4 extends both. `limitFor()` and `capOf()` are in `src/flow.js`, link shapes in `src/paths.js`.
2. A new field on a document must be added in three places: `clean()` in `src/doc.js`, and `pack()` and `unpack()` in `src/share.js`. The round-trip test fails if one is missed, but only if `make()` in `tests/share.test.js` sets the field.
3. Old share links are out in the world once this is used. Never change what formats 1 and 2 mean; add a format 3. Factories without targets or bent links are still written as format 1.

## Waiting on Charlie
- Whether the icons may go into a public build. Until then the icon sheet and the screenshots with icons stay out of git, and nothing is deployed.
