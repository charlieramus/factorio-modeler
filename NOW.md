# NOW

The canvas rebuild (V1, V2), V3 (rate targets, movable links, stats sidebar), V4 (machine options and a customizable sidebar) and V9 (first impressions) are **finished**. The app can be published once the points under "Waiting on Charlie" are settled.

**Freebuild is a quarter done.** V5 is finished: a blueprint can be opened, looked at and checked for placement mistakes. Nothing follows what belts and pipes carry yet (V6), a build cannot be changed (V7), and it is not compared with a plan (V8).

## Works
- A first visit: dark theme, right-angle links, items per minute, stats open, and a start panel that says how to begin. The menu bar explains itself.
- Draw a factory by hand for either game: recipes, links, limits, splitters with priority and filters, and outposts inside outposts.
- Auto-build a whole factory from an item and a rate, or only what a red input is missing.
- Limits as machines or as a wanted rate, round up, belts per link, notes, coloured areas.
- Links as right angles that go round machines, curves or straight lines, bent at waypoints. Double-click a link to add one.
- Modules, beacons and quality for each machine, slot by slot, with copy, paste and apply to many.
- A stats sidebar for everything, one outpost or the selection: power, output, inputs, raw inputs, machines and cost, modules and beacons. Sections can be hidden, reordered and copied as text.
- Several named factories in tabs, saved in the browser. Share links, files and PNG pictures.
- Undo and redo, both themes, keyboard-only use, narrow windows, and the offline page opened as a file.
- Icons once `tools/build_icons.py` has been run; text tiles until then.
- A build that works from any folder, with or without the icons.
- Paste a Factorio blueprint, 1.1 or 2.x, or pick one from a book, and see it drawn to scale in its own tab, with recipes, modules, pole and beacon areas and pipe connections. 5,000 buildings pan at 60 fps.
- Placement mistakes in a blueprint are listed, marked and one click away, along with what was not checked.
- `npm test` runs everything side by side in 15 to 20 seconds.

## Known gaps
- **Links with waypoints do not avoid machines**, only right-angle links without any. Many machines piled on top of each other make routing slow, about 350 ms for 400 links.
- **About 1 in 1,500 random graphs is refused** as "does not settle". It shows an error, never wrong numbers. None of the 1,584 auto-built factories in the tests hit it.
- **A loop across several machines can run itself down** when an unlimited user takes an equal share, as in the game. A splitter with input priority on the loop fixes it.
- **No pinch zoom on touch screens.** Use Fit.
- **Two windows editing the same factory:** the last edit wins. Different factories are safe.
- Fit stops at 10% zoom, so a factory more than about 6,000 units tall does not fit on screen at once.
- Beacons shared between machines are counted once per machine, so their number, power and cost come out too high. The sidebar says so.
- **Builds:** 2.x curved rails, half-diagonals and ramps are drawn as plain blocks, and pipe connections of mirrored buildings are not shown. No 2.x factory blueprint made by a player has been tried, because none was at hand.
- **The placement check stays quiet when it is unsure**: rails, trains, circuits and modded buildings are not checked.
- Cost to build does not count the extra tries needed to get better quality parts.

## For whoever is next
1. Every total shown anywhere comes from `stats()` in `src/stats.js`; `src/side.js` only draws it. Working back to raw items is in `src/raw.js`, and takes the planner, so the sidebar does it only once typing stops. Loadouts are read and written only through `src/loadout.js`. `limitFor()` and `capOf()` are in `src/flow.js`, link shapes in `src/paths.js`, and the way right-angle links go in `src/route.js`. Everything the app says about itself is in `src/words.js`.
2. A new field on a document must be added in three places: `clean()` in `src/doc.js`, and `pack()` and `unpack()` in `src/share.js`. The round-trip test fails if one is missed, but only if `make()` in `tests/share.test.js` sets the field.
3. Old share links are out in the world once this is used. Never change what formats 1, 2 and 3 mean; add a format 4. A factory is written in the lowest format that can hold it.
4. The first script in `index.html` checks the preferences version from `src/prefs.js`. Change both together.
5. For V6: `src/trace.js` already follows belts lane by lane (V6 stage 1, items 1 to 5) but the app uses it only to pair undergrounds. Highlighting (item 6) can use `choose(v, all)` in `src/buildview.js`, which outlines several buildings. `see()` in `src/builddoc.js` gives a build's buildings, and `check()` in `src/check.js` its problems. A new rule needs a line in `RULES`, and a test both ways or `tests/check.test.js` fails.
6. For V7: a build is kept exactly as it was pasted. Undo keeps up to 200 whole copies, so large builds will need something lighter once they can be changed.

## Waiting on Charlie
What publishing needs. Nothing is deployed, and the repository is private.
- **The artwork:** whether the icons may go into a public build. Until then the icon sheet and the screenshots with icons stay out of git. The app looks finished without them, with text tiles.
- **Making the repository public**, so that the app's "Code on GitHub" link and the note's "open an issue" work. Until then visitors get "not found".
- **Your email address** is on every commit and becomes public with the repository. Decide before opening it. GitHub can hide it on new commits; removing it from old ones means rewriting history.
- **A licence.** There is none, so by default nobody may reuse the code.
- **Where to host it.** Any static host works. Then build with `SITE_URL` set to the address, so that posted links show the picture.
