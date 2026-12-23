charlie

# Factorio Modeler — Freebuild 1/4: Read a blueprint, see it, find placement mistakes
# Work on one stage at a time. Do NOT combine stages.

---

## Context
**V4 and then V9 must be finished and merged first.** V9 runs before this log despite its number. Read `NOW.md`, then "Freebuild and FBE" in `docs/DECISIONS.md`. The app draws *plans*: machines and links with no positions on the ground. It knows recipes and speeds, but not how big a machine is or where an inserter reaches.

**A Build = real buildings on the game's tile grid, in its own tab, as a blueprint holds them.**

Log 1 of the Freebuild set (V5 → V6 → V7 → V8). It opens blueprint strings, draws them, and finds mistakes that need no belt tracing. It does **not** trace belts or pipes (V6), edit or export (V7), or work out rates (V8).

## Decisions
- **A build is a separate kind of tab**, sharing tabs, undo, autosave and theme with plans. A saved tab with no kind is a plan.
- **Nothing is lost on import.** Keep every field of the blueprint, including ones we do not understand, such as circuit wires, trains and modded buildings.
- **Sizes and reaches come from the game's data**, never from a typed-in list.
- **Drawn on one `<canvas>` with 2D drawing**, as coloured blocks with icons. No PixiJS, no game sprites.
- **A false alarm is worse than a missed mistake.** If a rule is unsure, it stays quiet, and the panel says what was not checked.
- **Borrowed FBE code** is ported to our plain JS and credited as `docs/DECISIONS.md` says.
- Large feature: four stages.

---

# Stage 1 — Layout data

```
1. Extend tools/extract.py and tools/build_data.py to write src/data/layout-base.json and
   src/data/layout-sa.json, from the same game version as the recipe data. Cover every
   building a player can place.
2. Per building: name, type, tile size, collision box and layers, allowed directions,
   energy source, module slots, and the item that places it.
3. Where it applies: inserter pickup and drop points, belt speed, underground reach, pole
   wire reach and supply area, pipe connections with side and in/out/both, mining area,
   beacon area.
4. Leave out sounds, graphics and anything unused. src/data/base.json and sa.json must
   come out byte for byte the same.
5. Say in the README how to regenerate the files.

Verify: npm test and npm run build pass. A new test checks every machine in the recipe
data has a layout entry. Check ten buildings against the wiki, including a rotated
non-square one, an inserter, a pole and a refinery's pipes. Report the ten, and file sizes.
```

## Stage 1 Report

Built early on the `freebuild-spike` branch, beside V9. Now moved on top of V9: all 30 test runs and the build pass, and the recipe files are byte for byte as they were on `main`.

**New files:** `layout-base.json` (109 buildings, 17 kB) and `layout-sa.json` (146 buildings, 25 kB), from tag 2.1.28. They hold everything an item places, the rails a rail item lays, and the two old rails that 1.1 blueprints use.

**The recipe files are untouched.** The tools never gave the same bytes twice, because the game's data comes out in a new order each run. `build_data.py` now leaves a recipe file alone when it says the same thing.

**One thing is not in the game's data:** which types can turn. Pipes, a drop point or a shape that is not square settle most of them. The rest is a short list of types, `TURNS`, in `tools/build_data.py`.

**Twelve buildings match the wiki:** oil refinery, steam engine (3×5, and 5×3 turned), boiler, chemical plant, splitter, fast underground belt, substation, medium and big pole, beacon, electric mining drill and long-handed inserter. The wiki does not give inserter points or pipe positions as numbers, so those come from the game's data alone.

**Real blueprints:** 67,605 vanilla buildings from public strings all stand on tiles their size allows and face a way we say they can. 99 more are from one mod. Those strings hold no mining drills, refineries or Space Age buildings.

**For later stages:** a missing `ae` on a building with module slots means the data does not limit its modules. Rails and vehicles do not use `w` and `h`. 2.x can also mirror a building, which moves its pipes, and nothing handles that yet.

---

# Stage 2 — Blueprint strings and build tabs

```
1. New src/blueprint.js, no page code: a blueprint string to a build, and back again.
   Look at FBE's core/bpString.ts first, especially its table of renamed items. Use the
   browser's own decompression, with the size limits src/share.js uses.
2. Read strings from Factorio 2.x, and 1.1 with renames and its older direction numbers.
   A book lets the user pick one blueprint, including from nested books.
3. New src/builddoc.js: a build's shape and its own clean(). Strings are untrusted input.
   Known fields are checked, unknown ones are kept as inert data.
4. Give tabs a kind in src/store.js. change(), undo, autosave, duplicate, delete and
   two-window handling work for both kinds. Plan-only actions do nothing on a build.
5. Pasting a blueprint string anywhere outside a text field opens it in a new tab. The
   File menu gets "Open blueprint". Bad strings get a plain message.
6. Unknown buildings stay, are counted, and are listed by name.

Verify: npm test and npm run build pass. Test that reading then writing gives back the
same data for every fixture, plus broken, huge and wrong-version strings, and that old
plan tabs, files and links are unchanged. Use strings exported from the game if Charlie
has added some to tests/blueprints/. Otherwise build them by hand and say so.
```

## Stage 2 Report

**A build is kept exactly as its blueprint came.** `src/builddoc.js` stores `{ blueprint }` untouched, and `see()` makes a separate checked reading of it to draw and check: names, positions, directions, recipes and modules, in 2.x terms. A bad field only loses that field. An entry that is not a building stays in the blueprint and is counted.

**Tabs have a kind** (`src/store.js`). Undo, autosave, duplicate, delete and two windows work for both. A plan is still saved byte for byte as before, without a kind. While a build is open the plan buttons are hidden and their keys do nothing.

**Opening** (`src/open.js`): paste anywhere outside a text field, or File, then Open blueprint. A book lists its blueprints with their folders and sizes, with a search box above 12. Colour codes in names are taken out. The sidebar lists the buildings and, separately, the ones we do not know.

**Two changes beyond the spec:**
- One tab too big for the browser to save used to stop every tab after it from being saved. Now the others are saved and the message names the one that is not.
- Copying machines on a plan also puts their names on the system clipboard. Otherwise Ctrl+V could open a blueprint string copied earlier.

**The game** of a build is the base game unless something in it needs Space Age. The game switch is hidden on builds, and buildings are always read with the data for both games.

**Tests:** `tests/builddoc.test.js`, and `tests/store.test.js`, the first tests the store has had. There are no strings from Charlie in `tests/blueprints/`, so the fixtures are built by hand. 576 public blueprints with 67,704 buildings, from the same strings as stage 1, also come through with nothing lost; 99 buildings in them are from a mod. The slowest took 36 ms to read. Files and share links hold plans only until V7, and `src/share.js` reads and writes them as before. All 32 test runs and the build pass.

**Checked with /browse:** pasting, the 568-blueprint book, bad strings, both dialogs, every plan key and button on a build, and a reload.

**For V7:** undo keeps up to 200 whole copies of a build, which is heavy at 5,000 buildings. Nothing edits builds yet, so it does not matter until then.

---

# Stage 3 — Draw it

```
1. New src/buildview.js draws a build on one canvas: tile grid, each building as a block
   at its true size with its icon, coloured by what it does, in both themes.
2. Direction must be readable: arrows on belts, a hand on inserters from pickup to drop,
   in and out on undergrounds, both halves of a splitter. Show a machine's recipe.
3. Pan, zoom and Fit feel the same as on a plan. Draw only what is on screen, and less
   detail when zoomed out.
4. Hover shows the name. Click selects and opens a panel with recipe, modules, direction
   and position. Switches show pole areas, beacon areas and pipe connections.
5. Without the icon sheet, use text tiles as the plan canvas does.
6. Save as PNG works for builds.

Verify: npm test and npm run build pass. With /browse, open a small, a medium and a
5,000-building blueprint. Report screenshots in both themes and the time per frame while
panning the largest, aiming for 60 fps.
```

## Stage 3 Report

**`src/buildview.js` draws a build on one canvas.** Buildings are blocks at their true size, coloured by what they do, in both themes. Belts have an arrow in the colour of their speed, inserters a round hand where they pick up and an arrow where they drop, undergrounds a bar on the side that goes under, and splitters an arrow on each half. A machine shows what it makes, with the machine itself small in the corner and its modules along the bottom.

**Looking around** is the same as on a plan: both use the zoom and fit in the new `src/view.js`. Zoomed out, a build shows only blocks. Pointing at a building names it, and clicking opens a panel with its recipe, quality, modules, direction, position and size. Ticks in the sidebar show pole areas, beacon areas and pipe connections. Save as a picture works for builds, up to 8,000 pixels a side.

**Time per frame**, panning 5,004 buildings at 1440 × 900 in headless Chromium: 16.7 ms at three zooms, which is 60 fps. The drawing itself takes 10.6 ms with everything on screen, 6.6 ms closer and 1.8 ms close up. It leaves little to spare on a much slower computer.

**Opened with /browse:** 17 buildings by hand, a generated layout of 401 and one of 5,004, and a public rail junction of 4,005. Screenshots are in `docs/screenshots/v5/`, outside git because they show the icons. The build without icons and a narrow window work too. There is still no real factory blueprint among the test strings, only rails and small pieces.

**Rails:** where 1.1 rails end was worked out from the public junctions, where every straight piece meets the next. 2.x curved rails, slants and ramps are drawn as plain blocks, because no blueprint we have holds any.

**Not drawn:** pipe connections of mirrored buildings, which V6 stage 3 handles. Pole areas grow with quality by one tile to each side per level. That rule is from memory of the wiki and not checked again.

All 32 test runs and the build pass.

---

# Stage 4 — Placement mistakes, and verify

```
1. New src/check.js, no page code: takes a build, returns problems. Each has a rule name,
   plain words, the buildings involved, and a level: error, or worth a look.
2. Rules: buildings overlapping; an underground belt or pipe with no partner in reach;
   an inserter with nothing to pick from or drop into; an electric building outside every
   pole's area; poles split into separate networks; a machine with no recipe set (not
   furnaces, which choose their own); a module or recipe the building does not allow.
   FBE's core/PositionGrid.ts lists the rail and gate overlaps the game permits.
3. A blueprint is often part of a factory. With no poles at all, say so once instead of
   once per machine. An inserter at the edge is "worth a look", not an error.
4. A problems panel groups by rule, with counts. Clicking one zooms to it. Mark the
   buildings in a way that does not rely on colour alone. List what is not checked yet.
5. Update NOW.md with the half-done state and what V6 inherits. Add decisions to
   docs/DECISIONS.md. Do not call Freebuild finished. Do not deploy.

Verify: npm test, npm run build and npm run offline pass. Every rule has a test that
catches the mistake and one that stays quiet on a correct layout. Known-good blueprints
give no errors. Report the problems found in three real blueprints, each checked by eye.
```

## Stage 4 Report

**`src/check.js` finds placement mistakes**, with no page code. It has the seven rules asked for as nine names: recipes and modules are separate, and "no poles at all" is said once on its own. Each problem is an error, or worth a look when what was left out of the blueprint could explain it.

**`src/problems.js` lists them in the sidebar**, grouped by rule with counts. Clicking one selects its buildings and zooms to them, and a building's panel says what is wrong with it. On the build an error has a solid outline and a triangle with "!", and the rest a dashed outline and a disc with "?". A tick hides the marks. The sidebar always lists what was not checked.

**Tests** (`tests/check.test.js`, 296 checks): every rule has layouts that catch the mistake and layouts that stay quiet, nearly all facing four ways, and the test fails if a rule lacks either. A generated layout of 4,500 correct buildings gives no errors, and takes about 40 ms to check.

**Real blueprints:** of 576 public ones, 573 give no errors. The other 3 have 6 between them, all solar panels outside every pole's area. Working out the distances by hand agrees: the panels are 0 to 1 tile short, so those blueprints do have the mistake.

**Three checked by eye:**
1. *Diagonal 4-way Intersection*, 693 buildings: 4 errors, solar panels one tile outside the nearest substation. Right.
2. *2 express belt Balanced*, 60 buildings: 8 worth a look, inserters that take from an empty strip two tiles wide. It is a train station saved without its track, so nothing is wrong. These were errors at first, and led to the rule about gaps.
3. *Whirlpool 2.0*, 4,005 buildings: 2 worth a look, medium poles standing alone. Right, no copper wire leads to them. They may be there on purpose: one of them only carries circuit wires.

**Not tried:** a 2.x factory made by a player. The public strings are all 1.1 and mostly rails, so most rules have only met made-up mistakes.

**Speed with many marks:** 1,495 marked buildings out of about 4,500 still give a median of 16.6 ms a frame, but when zoomed out at least one frame in twenty takes twice that. Clicking a problem takes 10 ms.

**Pole areas and quality**, noted in stage 3 as from memory, are now confirmed on the wiki. No code from FBE was used, so there is no notice to add.

`npm test` passes, all 33 runs in 17.7 s. `npm run build` and `npm run offline` pass. /browse shows no console errors in both themes and a narrow window. Nothing was deployed.

---

# After These Stages
- Paste any blueprint and see what is misplaced, unpowered or left unpaired.
- V6 follows what the belts and pipes carry.
- Deferred on purpose: train and circuit checks, modded building sizes.
