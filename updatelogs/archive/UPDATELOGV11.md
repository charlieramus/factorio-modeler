charlie

# Factorio Modeler — Planets 1/2: One factory, several planets
# Work on one stage at a time. Do NOT combine stages.

---

## Context
**V10 must be finished and merged first.** Read `NOW.md`, then "Splitters and outposts" in `docs/DECISIONS.md`. Today a whole factory sits on one planet, in `settings.planet`. In Space Age, players make things on several planets and fly them between, usually to Nauvis.

**A Planet section = an outpost that has its own planet. What crosses its edge arrives by space.**

First log of two. It lets a factory hold several planets, by hand, and makes it clear which one you are looking at. It does **not** teach Auto-build to split work between planets; that is V12. This set runs before V6.

## Decisions
- **One factory, not linked files.** Sections share one document, so changes, undo, saving and share links always cover both ends.
- **Reuse outposts.** A section is an outpost with a `planet` field. An outpost without one is on the planet of whatever it sits in, and at the top that is `settings.planet`.
- **Knowing where you are:** a badge in the top right of the canvas, just below the menu, with the planet's picture and name. The same planet colour is a thin line on its tab. No tinted background, and area colours keep their own meaning.
- **Planet pictures:** the game's own if `tools/build_icons.py` can get them, else simple discs we draw. Not yet checked. The app must look finished with the discs, because the artwork question in `NOW.md` is open.
- **Colour is never the only sign.** The name is always there too.
- Charlie does not own Space Age. Check game facts against the data or the wiki, and name the source.
- Large feature: four stages.

---

# Stage 1 — A section knows its planet

```
1. Add an optional planet to outposts in clean() in src/doc.js, and to pack() and unpack()
   in src/share.js. Use share format 4 only when a factory needs it. Formats 1 to 3 keep
   their meaning.
2. One helper gives the settings for a node or outpost, with the right planet. Use it
   everywhere that reads doc().settings for a machine: flow, canvas, picker, panel,
   fitting, stats, raw, autobuild and picture. Quality and research stay shared.
3. Building inside a section uses its planet for recipes, machines and Auto-build.
4. Handle moving machines, pasting, grouping and ungrouping across planets. Something that
   cannot run where it lands stays, and says why. Nothing is deleted silently.
5. Changing a section's planet does the same.

Verify: npm test and npm run build pass. Test that factories without sections give exactly
the same numbers as before, that old links still open, and one factory with machines on
three planets. Report every place that read the planet and what it does now.
```

## Stage 1 Report

**Done.** An outpost can carry a `planet`. Everything inside it runs by that planet's rules, and the rest of the factory by its own. `npm test` (35 runs) and `npm run build` pass.

- **One helper:** `src/place.js`. `places(d)` gives, for any outpost id, the settings there, the section it belongs to, and its `site`. `settle()` puts a section or the factory on a planet.
- **Format 4** is written only when an outpost has a planet. `clean()` leaves out unknown planets, and any planet in the base game.
- **What an edit did across planets** is said by `told()` in `src/moves.js`: after a paste, an ungroup, or a change of planet. It names what cannot run there, machines that became another kind, links that no longer fitted, and fluids.

**Every place that read the planet, and what it does now**

| Where | Now |
|---|---|
| `evaluate()` in `flow.js` | each node by its own place |
| `prune()`, `clean()`, `ports()` in `doc.js` | each node by its own place. A machine that cannot run keeps its fuel link too |
| `autobuild()` in `autobuild.js` | the planet of the level it builds into |
| `canvas.js`: new nodes, picking from another planet, Auto-build, feeding a red input, counting by rate | the planet of the open level. Switching changes the section, or the factory outside one |
| `picker.js`, `build.js` | the planet of the open level. "Empty" means this section is empty |
| `panel.js` | the machine's own place. Outposts have a Planet choice. Settings still means the factory's own planet |
| `fitting.js` | each machine by its own place |
| `side.js`, `stats.js`: raw inputs | each planet's share by itself, then added up. What is raw differs by planet |
| `side.js`: cost in raw items | the planet when there is only one, else the factory's own, and it says so |
| `badge.js` | the planet of the open level |
| `picture.js` | read no planet and still does not. That is stage 2 |

**Checked**
- 1,500 random factories without sections, 32,693 links, through the code on `main` and this code: no difference in numbers, stats, or the links written. Their formats 1, 2 and 3 all open the same.
- `tests/sections.test.js`, 3,231 checks: three planets at work, each with the same machine counts as in a factory of its own; 150 random factories split over planets; every way of changing planet.
- In a browser: tungsten on Vulcanus, bioflux on Gleba and gears on Nauvis in one factory, then moving, ungrouping, pasting and undoing. No console errors.

**Decided on the way**
- **Fluids do not fly.** A link that would carry one between planets stays, brings nothing, and says why. Drawing one is refused. Two sections on the same planet may share a pipe; two space platforms may not, because each is a place of its own.
- **"Not here".** The engine only ever checked whether a *machine* may stand on a planet, not whether the ore is there or the recipe allows it, so a coal mine on Gleba went on producing. Changing that would have changed old numbers. Such machines now say "not here" and the panel says why, but their numbers still count.

---

# Stage 2 — Always know which planet you are on

```
1. Extend V10's planet badge in the top right of the canvas, below the menu: picture and
   name of the planet of the level in view. It changes as you go in and out of a section.
2. The selection panel also opens on the right. The badge must stay visible and neither
   may cover the other, including in a narrow window.
3. Clicking the badge lists the planets in this factory to jump to, "Add a planet", and
   changing this one.
4. Give each planet a picture and a colour, in one place. The colours must be easy to tell
   apart in both themes and from the red and green that mean missing and spare.
5. A section on the canvas shows its planet's picture and name, so it does not look like an
   ordinary outpost. The PNG shows it too. The base game shows none of this.

Verify: npm test and npm run build pass. Show Charlie screenshots with and without game
art, in both themes and a narrow window, and get an answer before going on.
```

## Stage 2 Report

**Done.** Charlie saw the screenshots on 2026-12-23 and said to go on. `npm test` (35 runs) and `npm run build` pass.

- **The badge** (`src/badge.js`) names the planet of the open level, with its picture, and follows as you go in and out. Its menu lists the planets of this factory to go to, "Add a planet…" and "Change this planet…". A factory on one planet still gets the six planets to choose from at once.
- **Adding a planet** (`addSection()` in `src/canvas.js`) puts an empty section on the top level, named after its planet, and opens it. A section still called after its planet is renamed when its planet changes.
- **Pictures and colours:** `src/planets.js` gives the picture, `--p-<planet>` in `src/style.css` the colour, one set for each theme. `tools/build_icons.py` can get all six pictures: Nauvis from the game, the rest from the Factorio wiki. They are in the same sheet that stays out of git. Without it there are discs.
- **Colours were measured.** No two planets are closer than 8 (OKLab distance × 100) in either theme, also with simulated red-green colour blindness, and each has at least 3:1 contrast with the bar. For comparison, the red and green of missing and spare are 0.8 apart in the dark theme for one kind of colour blindness. That was so before this log; they also differ by side.
- **A section on the canvas** has its planet's picture, its name, the planet's name when that differs, and a frame in its colour. The PNG draws the same. The base game shows none of it.
- **Nothing covers the badge:** checked at 1440, 820, 700 and 375 pixels wide, with an outpost panel, a machine panel, inside a section, and with the stats open. On a phone the stats now start below it.

---

# Stage 3 — Joined tabs

```
1. When a factory has sections, its tab shows one tab per planet beside it, joined by a
   coloured line above them. Clicking one opens that section.
2. Other factories in the tab strip must clearly not be part of the group.
3. Deleting a section asks nothing but can be undone, and leaves no broken links. Renaming,
   reordering and closing the factory treat the group as one.
4. Keyboard and screen readers get the same: say which factory a planet tab belongs to.
5. Many factories, many planets and narrow windows still work.

Verify: npm test and npm run build pass. Check in a browser with one factory of three
planets between two ordinary ones. Report screenshots.
```

## Stage 3 Report

**Done.** `npm test` (35 runs) and `npm run build` pass.

- **A factory with sections is a group** in the tab row: its own tab, with its main planet, and one tab for each section, joined under one line in the planets' colours. Its background and the gaps around it set it apart from other factories. Clicking a planet tab opens that section, also in a factory that was not open.
- **A section's tab** has its own small menu while it is open: rename and delete. Deleting asks nothing, says how many machines went, and offers Undo, which gave back the exact document. A link to Nauvis went with it and came back; no link was left without both ends.
- **Reordering:** the app had no way to reorder tabs, so "Move left" and "Move right" are now in the factory menu. Renaming, moving, duplicating and closing act on the whole factory, because sections are part of its document.
- **Keyboard and screen readers:** every planet tab says which factory it belongs to ("Vulcanus, part of Science"), the group has a name, and exactly one tab is marked as the current one. Enter on a tab opens it and puts the focus on the canvas.
- **Many and narrow:** 17 factories with 57 tabs at 1440, 700 and 375 pixels wide: the open tab always scrolls into view, the row stays one line high, and the page never scrolls sideways.

**Found by the crowded test:** with a base game factory open, drawing the tabs of a Space Age group crashed, because planet names were looked up in the base game's data. They now always come from Space Age's.

**Screenshots:** `.gstack/v11/tabs.png` and `many.png`, not in git. One factory of three planets between two ordinary ones, in both themes.

---

# Stage 4 — Check and hand over

```
1. In a browser, build by hand: a section on another planet making one item, sent to Nauvis
   and used there. Then undo it all, redo it, share it and open the link.
2. Check that drawing links between planets works, and that a fluid cannot cross unless it
   is in barrels. Say why when it is refused.
3. Check 200 machines over four planets is still smooth.
4. Update NOW.md: planets by hand work, Auto-build does not split yet. Add decisions to
   docs/DECISIONS.md. Do not call the set finished.

Verify: npm test and npm run build pass. Report each step, and anything V12 must know.
```

## Stage 4 Report

**Done.** `npm test` (35 runs) and `npm run build` pass. The browser steps ran on the real page in headless Chromium. Its tool cannot drag, so clicks, drags and keys were events sent to whatever lay under the pointer.

**1. By hand**
- "Add a planet", Vulcanus; double-click, tungsten plate; back to the factory's tab; drag from the section's tungsten plate to empty space; the picker asks "What uses tungsten plate?"; artillery turret. With a limit of 1 the turret takes 112.5 plates a minute from Vulcanus.
- Ctrl+Z three times left an empty factory on Nauvis. Ctrl+Y three times gave back the exact document.
- "Copy share link" gave a link of 231 characters. Opened, it gave the same machines, sections, links, notes and settings, with its joined tab.

**2. Fluids.** Sulfuric acid from Vulcanus was refused in all three ways of drawing it: to empty space (no picker opens), to a battery machine on Nauvis, and backwards from that machine. Each time: "Sulfuric acid is a fluid, so it cannot fly between planets. Put it in barrels first." In barrels it works: 300 acid a minute became 6 barrels, crossed, and became 300 acid again.

**3. Large.** 235 machines on four planets, 419 links, 40 of them between planets, at 1440 × 900. In brackets: the same factory with the planets taken off.

| | Median | Worst |
|---|---|---|
| Frame while panning | 16.7 ms (16.7) | 16.8 |
| Frame while dragging a machine | 16.7 ms (16.7) | 16.8 |
| Typing a limit | 25 to 28 ms (24) | 36 |
| Going in or out of a section | 67 to 72 ms (61) | 98 |

**4. Written down** in `NOW.md`, `docs/DECISIONS.md` and the README.

**What V12 must know**
- Which planet a machine is on comes only from `src/place.js`. A link crosses planets when its ends have a different `site`; each space platform is a site of its own.
- `addSection()` is an undo step of its own. Building over several planets in one step needs one change that makes the sections, machines and links together.
- `autobuild()` builds into one level, on that level's planet. New links must refuse fluids as `linkUp()` in `src/canvas.js` does.
- Barrels have to go back: emptying them leaves empty ones, and the planner leaves barrel recipes out unless a barrel is asked for.
- A section with many items is a very tall box.

---

# After These Stages
- V12 adds the spaceport and an Auto-build that uses several planets.
- A machine that is "not here" still counts in the numbers. Changing that would change old factories, so it is left as it is and marked.
- A section with many different items going in and out is a very tall box. The spaceport in V12 may be the place to deal with it.
- The red and green of missing and spare look nearly the same with one kind of colour blindness. They also differ by side, so nothing depends on it.
