charlie

# Factorio Modeler — Canvas Rebuild 1/2: engine, icons, canvas
# Work on one stage at a time. Do NOT combine stages.

---

## Context
Read `docs/DECISIONS.md` first: it records how Satisfactory Modeler behaves, with worked numbers. Today the app is a form plus a results table: you name a target and `src/solver.js` picks everything. **There is no way to build a factory yourself.** This log replaces that UI with a canvas you place machines on.

**A Node = one recipe in one machine type on the canvas, with an optional machine limit. A Link = one item flowing from a node's output to another node's input.**

This log builds the flow engine, icons and basic canvas. It does **not** build splitters, outposts, auto-build, sharing or export: those are V2.

## Decisions
- **Match the Modeler's look:** same node anatomy, red/green cells, curved labelled links, white canvas. Dark theme is a toggle.
- **Two solvers, two jobs:** new `src/flow.js` calculates a factory the user drew. `src/solver.js` stays untouched; reuse its `configure()` for speed, productivity, power and fuel, and V2 reuses `solve()`.
- **Replaced:** `src/ui/controls.js`, `results.js`, `graph.js` and the page layout. Git history keeps them.
- **Saved data:** new localStorage key. Never write to or delete the old `factorio-modeler` key.
- **No framework:** plain JS, DOM nodes, SVG links. The offline single-page build must keep working.
- **Icons are optional at runtime** and the sprite is not committed (see DECISIONS).
- **Data:** `src/data/*.json` is generated. Do not hand-edit it.
- Large feature, first half: four stages.

---

# Stage 1 — Flow engine

```
Create src/flow.js: a pure function from a graph (nodes, links, game data) to results.
No DOM code.

1. A node has: id, recipe id, machine id, module, beacon settings, limit (or null), x, y.
   Get its per-machine rates by calling configure() from src/solver.js with options
   built for that one node. Burner fuel counts as an input.
2. Recipes with no machine (gather, spoil, launch) take their limit as crafts per
   second. The UI will convert units.
3. Follow the rules in docs/DECISIONS.md: limits push material forward, unlinked inputs
   are treated as supplied, and outputs split equally with unused share passed on.
   Several links into one input add together.
4. A connected group with no limit anywhere has no defined size: return zero and flag
   it "needs a limit". Do not guess.
5. Handle loops: kovarex, coal liquefaction, and heavy/light oil cracking. If a graph
   does not settle, return a clear error. Never return numbers that do not balance.
6. Return per node: machine count, power, fuel, missing inputs, spare outputs. Per
   link: rate. Also return totals.
7. Add tests/flow.test.js. Let the core accept plain per-machine rates so golden
   examples A and B can be tested with Satisfactory numbers. Add Factorio cases for
   green circuits, advanced oil with cracking, kovarex, and a mass-balance check over
   generated random graphs with a fixed seed.
8. Make npm test run both test files. tests/solver.test.js accepts a mode/planet
   argument: run those sweeps in parallel, with every planet still covered.

Verify: npm test passes. Report golden A and B actual vs expected, the time to solve a
200-node graph, and total test time.
```

## Stage 1 Report

Added `src/flow.js`: `flow(nodes, links)` is the core and takes plain per-unit rates; `evaluate(D, graph, settings)` wraps it with `configure()` from `src/solver.js`, which is unchanged. No DOM code.

**How it works.** Each link carries an offer (the most its source could send) and an ask (the most its target could take). Sweeping these finds which constraint holds each node. Loops only creep towards their answer that way (kovarex gains 41/40), so once the pattern of constraints is steady it is solved exactly as sparse linear equations. An answer is returned only if it passes a check of balance, limits and fair shares. Otherwise the group reads zero with an error.

**Rules the log left open** are now in `docs/DECISIONS.md` ("Flow rules the screenshots do not settle"). The main two: a limited node runs at its limit and shows spare, and an unlimited node never makes spare on a linked output. My first version followed the busiest output, which gave 9.75 refineries where 5 balance exactly.

| Golden A | expected | actual | | Golden B | expected | actual |
|---|---|---|---|---|---|---|
| ingots to rods / screws / plates | 17.14 / 21.43 / 21.43 | 17.143 / 21.429 / 21.429 | | ingots to plates / rods | 33.75 / 26.25 | 33.750 / 26.250 |
| rod / screw / plate machines | 1.14 / 1.71 / 0.71 | 1.143 / 1.714 / 0.714 | | rods to screws / frames | 11.25 / 15 | 11.250 / 15.000 |
| rotor machines | 0.86 | 0.857 | | plate / rod / screw machines | 1.13 / 1.75 / 1.13 | 1.125 / 1.750 / 1.125 |
| spare rotors / plates | 3.43 / 14.29 | 3.429 / 14.286 | | reinforced / frame machines, spare | 0.75 / 1.25 / 2.5 | 0.750 / 1.250 / 2.500 |

**Tests.** `tests/flow.test.js` also covers green circuits (sized from either end), advanced oil with cracking (5 refineries, 1.25 heavy, 4.25 light), kovarex three ways, coal liquefaction, a loop that must stop, missing limits, burner fuel, and 1,500 random graphs with a fixed seed whose balance is recomputed from the raw recipes. One of the 1,500 is refused as unsettled; none returns numbers that do not balance.

**Timing.** 200 random nodes with about 300 links: median 30-39 ms and slowest 77-118 ms, on a machine whose CPU was already at 96% from an unrelated process. `tests/run.js` runs the flow tests and one process per planet; the planet list is read from the data. `npm test` takes 6.6 s against 14 s before, still under that load.

Verify: `npm test` passes, 8 of 8 runs.

---

# Stage 2 — Icons

```
Create tools/build_icons.py, run with uv, that writes one sprite sheet and an index
(id -> position) for every visible item and every machine in src/data/.

1. Take icons from a local Factorio folder passed as an argument. Crop the first,
   largest square of each mipmap strip and scale to 64px. Search subfolders.
2. For ids with no local file, fetch from the Factorio wiki by display name through its
   API: batch the lookups, download a few at a time, use a generic User-Agent, and
   cache downloads outside the repo. Keep a small alias table for names that differ.
3. Treat downloaded files as untrusted: check that each is a PNG of sane size.
4. Add the generated sprite and index to .gitignore. The build must succeed without
   them.
5. Add src/icons.js: icon(id) returns the sprite image, or a neat text tile with the
   item's initials when there is no icon.
6. Put the copyright notice for Wube's art in the footer and README.

Verify: npm run build and npm run offline succeed both with and without the sprite.
Report coverage (found / total per game), ids still missing, and sprite file size.
Look at the sheet yourself and say whether any icon is wrong or badly cropped.
```

## Stage 2 Report

Added `tools/build_icons.py` (run with uv and Pillow) and `src/icons.js`. The sheet and its index go to `src/generated/`, which git ignores.

| | found / total | from the game | from the wiki | missing |
|---|---|---|---|---|
| Base game | 207 / 207 | 195 | 12 | none |
| Space Age | 309 / 309 | 194 | 115 | none |

Totals count visible items plus every machine. The sheet is one 1152 x 1152 WebP of 701 KB with 18 x 18 cells of 64px. WebP rather than PNG because the offline page carries the whole image inside itself.

**Downloads.** Names are looked up 50 to a request and files fetched four at a time with a generic User-Agent, one retry, and a cache in `~/.cache/factorio-modeler-icons`. A file is used only if it comes from the wiki's own host, is under 2 MB, starts with a PNG signature and decodes at a sane size. Nine Space Age names differ on the wiki and sit in a small alias table (Tesla gun, Plasma, Fluoroketone (cold) and so on).

**At runtime** `icon(id, name)` returns an element: a slice of the sheet, or a coloured tile with the item's initials. The image address is set once as a CSS variable, so the offline page does not repeat it per icon.

**Looked at the sheet:** no wrong item, no mipmap strip showing, nothing badly cropped. `copper-cable` and `copper-wire` look alike because the game draws them alike.

Verify: `npm run build` and `npm run offline` pass both with and without the sheet. The offline page is 1,180 KB with it and 216 KB without. `npm test` passes. Wube's copyright notice is in the footer and README.

---

# Stage 3 — The canvas

```
Replace the page with a full-window canvas and one slim top bar (game, per min/sec,
undo, redo, theme, clear). Delete src/ui/controls.js, results.js and graph.js.

1. Pan by dragging empty space, zoom at the cursor, and add a "fit to screen" button.
   Snap nodes to a light grid.
2. Double-click empty space for a searchable recipe picker with icons. It matches
   recipe, ingredient and product names, and works by keyboard.
3. Drag from an input or output icon to a matching icon to link them. Drop on empty
   space to open the picker showing only recipes that make or use that item. This is
   the main way to build, so make it fast.
4. Type the limit directly into the node's bottom strip. Results update as you type.
5. Selecting a node opens a small panel: machine, module, beacons, fuel, and exact
   figures. Nothing else is permanently on screen.
6. Box select, multi-drag, delete, copy, paste, and duplicate with settings kept.
7. Put planet, research, quality and mining bonuses in one Settings dialog. The planet
   filters the picker.
8. Keep the document in one store with undo/redo and autosave. One drag or one typed
   value is one undo step.
9. An empty canvas shows one line of instructions and an example to load.

Verify: npm test and npm run build pass. With /browse, build green circuits from ore
by hand and check the counts against the tests; undo to empty, redo, and reload.
Report console errors and screenshots in both themes.
```

## Stage 3 Report

The page is now one full-window canvas under a slim bar. Deleted `src/ui/controls.js`, `results.js`, `graph.js` and the old `src/state.js`. New files:

- `src/store.js`: one document per game, undo and redo (200 steps), autosave to a new key `factorio-canvas`. Loaded data is checked field by field. The old `factorio-modeler` key is never touched.
- `src/canvas.js`: drawing, pan, zoom, links, selection, clipboard. `src/picker.js`, `src/panel.js` (selection panel and Settings) and `src/example.js` do what they say.

**Building.** Double-click for the picker. Drag an icon onto a matching icon, or anywhere on a node that has one, to link. Drop on empty space for only the recipes that fit. Clicking an icon does the same and places the new node beside it. With one node selected, typing a digit goes straight into its limit. Limits accept `1.5` and `1/2`, as the Modeler does.

**Choices the log did not spell out**
- Shift-drag draws the selection box, because plain drag pans.
- The bar also has Add, Fit and Settings, so nothing needs a double-click.
- Selecting several nodes shows their total power, machines to build, missing and spare. The panel moves to the left when it would cover its node.
- A new node uses the machine last chosen for that kind of recipe.
- Changing a machine drops links that no longer fit, such as coal into an electric furnace, in the same undo step.
- There is no permanent footer, so Wube's notice is on the empty canvas and in Settings.

**Verify.** `npm test` (8 of 8) and `npm run build` pass. `/browse` loaded the example with no console errors. It has no mouse-drag command, so the hand-built run used real mouse input in headless Chromium through gstack's bundled Playwright: green circuits from ore gave 2 circuit, 3 cable, 7.2 and 4.8 furnace, 9 and 6 drill machines, the same as `tests/flow.test.js`. Undo to empty took 9 steps; redo and reload both restored it exactly. A second run passed 29 checks on the remaining interactions. No console errors. Both themes were looked at.

A fourth golden example was added to the tests from the Modeler's recycled plastic and rubber screenshot (26.67 machines each, 800 looped, 800 out). It passes.

---

# Stage 4 — Verify and hand off

```
No new features. Prove the canvas is solid enough for V2 to build on.

1. Rebuild golden example A's shape with Factorio recipes in the browser. Compare it
   side by side with the Modeler's screenshot and fix differences in anatomy, spacing
   and label legibility.
2. Test 200 nodes: panning, dragging and typing must stay smooth. Report timings.
3. Check keyboard use, narrow windows, and the offline page opened as a file.
4. Create NOW.md: what works, what is half-done, what V2 inherits. Do not call the
   rebuild complete. Update README's layout and feature sections.

Verify: npm test, npm run build and npm run offline pass. Report timings, before/after
screenshots, and the named list V2 inherits.
```

## Stage 4 Report

**Golden A's shape.** Iron plate into pipes, gears and sticks, with pipes and gears making offshore pumps, has the same shape as golden A. Two electric furnaces give 75 plates a minute, split 20.45 / 27.27 / 27.27 as the rule predicts. This is now in `tests/flow.test.js`. Side by side with the Modeler's own screenshot the anatomy, cell colours, curves and midpoint labels match. Differences left on purpose: nodes are the same size on screen but icons are a little larger, and the line does not show through the label. Fixed on the way: the limit strip was grey instead of white, and the panel cut off the number in "Assembling machine 2".

**200 nodes, 238 links**, production build, headless Chromium at 1400 x 860, on a machine already busy with other work:

| | median frame | 95th percentile | worst |
|---|---|---|---|
| pan | 16.7 ms | 16.8 ms | 16.8 ms |
| drag one node | 16.7 ms | 16.7 ms | 33.3 ms |
| drag all 200 | 16.7 ms | 16.7 ms | 33.4 ms |
| zoom | 16.7 ms | 16.8 ms | 33.3 ms |

One keystroke in a limit, to finished layout: median 27 ms, worst 48 ms.

**Keyboard, narrow, offline.** A factory was built, linked, moved, deleted and undone by keyboard alone in a 390 x 780 window, with the bar and panel fitting. The offline page opened as a file loads the example, shows its icons, saves between visits and makes no network requests.

**One engine rule changed.** Checking a claim for `NOW.md` showed that a limited kovarex machine with one unlimited user read zero: equal shares gave half its U-235 away. A node linked to itself now feeds itself first and shares only the net amount. The random-graph balance check then caught a mistake in my first version of that (a node feeding itself only partly was treated as supplied), which is fixed. `docs/DECISIONS.md` has the rule.

**Before and after** are in `docs/screenshots/` (`before.png`, `after-light.png`, `after-dark.png`, `golden-a-shape.png`). Git ignores that folder because the pictures contain Wube's art.

**What V2 inherits** is listed in `NOW.md`: a splitter node kind, priority in `share()` and `check()`, loops across several nodes that can run down, `clean()` for untrusted files, the old layout code for auto-build, and golden example C. The target planner has no screen until V2. `README.md` has new layout and usage sections.

Verify: `npm test` (8 of 8 runs; 1,574 flow checks), `npm run build` and `npm run offline` pass. The browser runs from Stage 3 were repeated on the final build and pass, with no console errors.

---

# After These Stages
- You can build and size any factory by hand, with icons.
- The old "name a target" planner is absent from the UI until V2 Stage 2 brings it back.
- Next: V2 adds splitters, outposts, auto-build and sharing.
