charlie

# Factorio Modeler — Machine options and a customizable sidebar
# Work on one stage at a time. Do NOT combine stages.

---

## Context
**V3 must be finished first.** Read `NOW.md`, then "Overclocking, in Factorio terms" in `docs/DECISIONS.md`. A selected machine already offers a machine type, one module type for every slot, one beacon module with a count, and fuel. Quality is set for the whole factory in Settings. V3 built the left sidebar with Power, Output, Inputs, Machines and Cost to build. **Do not redo any of that.**

**A Loadout = everything fitted to one node's machines: a module per slot, its beacons, and their qualities.**

This log makes loadouts as detailed as the game allows and lets the user choose what the sidebar shows, and adds right-drag selection. It does **not** work out the quality of the items produced, or add an overclock slider, because Factorio has none.

## Decisions
- **Factorio's version of overclocking:** speed modules and beacons stand in for power shards, productivity modules for somersloops.
- **Only real options are shown.** Slots, allowed effects and beacon support come from the game data, never from a fixed list.
- **Quality stays Space Age only.** A node uses the factory's quality unless it sets its own.
- **All loadout maths stays in `configure()`** in `src/solver.js`, so auto-build and the canvas always agree.
- **Right-drag selects, left-drag moves.** Shift-drag selection and moving a group already work; this adds the easier way in.
- **Raw item** = something mined, pumped, gathered or farmed, not crafted.
- **Old saves, files and share links must still open** with the same numbers.
- Large feature: four stages.

---

# Stage 1 — Loadout maths

```
1. Let a node hold a different module in each slot. An old document's single module
   fills every slot, giving exactly the numbers it gives today.
2. Let a node hold several beacon groups, each with a count and a module per beacon slot.
   The diminishing return depends on the total number of beacons.
3. Let a node override the quality of its machine, each module and each beacon. Blank
   follows Settings.
4. Check every module against what the machine, the recipe and the beacon allow. Changing
   machine or recipe drops only what no longer fits, and says what was dropped.
5. Validate it all in clean(), and carry it through copy, paste, undo, files and links.
   Keep share links short for nodes with no loadout.
6. Update the settings key nodeConfig() remembers results by, or edits will show old
   numbers.

Verify: npm test and npm run build pass. Test mixed modules, mixed beacons, quality
overrides, the speed floor and the productivity cap. Check three loadouts against the
official wiki's formulas and report the working. Old documents must solve identically.
```

## Stage 1 Report

**A node now holds a full loadout:** a module per slot, any number of beacon groups with their own count and modules, and a quality for the machine, each module and each beacon. A blank quality follows Settings. `configure()` in `src/solver.js` still does all the maths, for the canvas and auto-build alike. The new `src/loadout.js` only stores, checks and moves loadouts.

**Stored the shortest way.** One module in every slot and one plain kind of beacon keep the fields they always had. `mods`, `beacons` and `quality` appear only when those cannot say it. So an old document is not rewritten, and a factory without a mixed loadout still makes the same share link, character for character. Mixed ones use the new share format 3.

**Three loadouts by hand,** from the wiki's [Module](https://wiki.factorio.com/Module), [Beacon](https://wiki.factorio.com/Beacon) and [Quality](https://wiki.factorio.com/Quality) pages (effects add up, 20% floor, beacon strength is efficiency ÷ √n, each quality level adds 30% to a good effect):

| Loadout | Working | App |
|---|---|---|
| Assembling machine 3 with 2 productivity 3, 1 speed 3, 1 efficiency 3 | speed 1.25 × (1 − 0.3 + 0.5); power 375 × (1 + 1.6 + 0.7 − 0.5) + 12.5 | 1.5, +20%, 1,062.5 kW |
| Rare electric furnace, legendary speed 3 and productivity 3, 5 normal beacons (2 speed 3) and 3 epic (rare speed 2, efficiency 3) | speed 3.2 × (1 + 1.25 − 0.15 + 10 × 0.5 × 0.53025 + 3 × 0.48 × 0.74235); power 180 × (2.5 + 3.71175 + 0.2227) + 6; beacons 5 × 480 + 3 × 240 | 18.6247, +25%, 1,164.2 kW, 3,120 kW |
| The limits: 2 efficiency 3; 8 productivity 3 in a cryogenic plant; 5 legendary productivity 3 in an electromagnetic plant with 20 research levels | power 150 × 0.2 + 5; speed 2 × 0.2; +375% held at +300% | 35 kW, 0.4, +300% |

The game data rounds 1 ÷ √8 to 0.3535, so the second is within 0.02% of the wiki's exact formula.

**Old documents:** 300 random factories written by the code on `main` (5,762 nodes, 4,023 of them with modules or beacons, 7,414 links) open from links and from files as the same document, with exactly the same numbers for every node, link and sidebar total. Build costs agree within rounding error.

**Changing the machine** keeps what fits and the message line says what was taken out. The app has no way to change a node's recipe, so that path is only covered by a test.

**Verify:** `npm test` passes, 25 runs in 16.2 s, including the new `tests/loadout.test.js` with 4,207 checks. `npm run build` passes. The panel for mixed loadouts is Stage 2.

---

# Stage 2 — The machine panel

```
Clicking a machine opens everything about it, like the Modeler's overclock options.

1. Show the module slots as a row of icon buttons, one per real slot. Click to choose or
   clear one, with a "Fill all" action. Machines without slots show no module section.
2. Show beacons as groups: count, modules, add and remove. Hide this where beacons do not
   work.
3. In Space Age, show quality pickers for the machine, modules and beacons.
4. Show the result live: speed, productivity, power per machine, output per machine, and
   machines needed. Next to each, show what it would be with nothing fitted.
5. Say in plain words when a limit is reached, such as the lowest speed or power.
6. "Copy loadout" and "Paste loadout", plus "Apply to" for the same machine type in the
   selection, the open outpost, or everywhere. Each is one undo step. Report how many
   nodes changed and how many could not take it.
7. Show fitted modules, beacons and quality on the node, readable at normal zoom.
8. With several machines selected, edit what they share and mark mixed values.
9. Everything works by keyboard and in narrow windows.
10. Right-drag draws a selection box, starting anywhere, even on top of a machine.
   Whatever it touches is selected: machines, splitters, outposts, notes, and the
   waypoints of links whose two ends are both selected. Shift adds to the selection.
   Left-dragging any selected thing then moves them all, as one undo step. Keep
   Shift + left-drag, and left-drag on empty canvas still pans. Hide the browser's
   right-click menu on the canvas, but not in text fields.

Verify: npm test and npm run build pass. With /browse, fit four different modules and
two beacon groups to one machine and paste them onto others, then right-drag
over a group and move it. Report the numbers before
and after, with screenshots in both themes.
```

## Stage 2 Report

**The panel now shows everything fitted to a machine** (new `src/fitting.js`, used by `src/panel.js`): one icon button per real slot, "Fill all", beacon groups with a count and their own modules, and in Space Age a quality for the machine, each module and each kind of beacon. Slots, module choices and beacons come from the game data, so an assembling machine 1 shows no module or beacon section. Delete empties a slot. Before this fix it deleted the machine.

**The result sits next to "Nothing fitted"**, and a plain line says when the game's lowest speed, lowest power or most productivity is reached.

**Checked with `/browse`,** all in assembling machine 3 unless said. Electronic circuit was given productivity 3, a rare speed 3, efficiency 3 and quality 2, with 5 beacons of speed modules and 3 epic beacons of speed and efficiency 2, in an uncommon machine:

| | Nothing fitted | Fitted |
|---|---|---|
| Machines needed for the same rate | 16.15 | 4 |
| Speed | ×1.25 | ×5.05 |
| Productivity | 0% | +10% |
| Power each | 387.5 kW | 1.84 MW, and 3.12 MW of beacons |
| Circuits each, a minute | 150 | 666.22 |

Then copied and pasted over a right-dragged selection of three: "Changed 2 machines, 1 without the parts that do not fit. 1 already had it." Copper cable went from 24.23 machines to 5.45, and iron plate, which has two slots, from 64.6 furnaces to 14.32. One undo put all of it back.

**Right-drag** draws the box from anywhere: tested from on top of a furnace and from a limit box. Shift adds. Dragging one of the three then moved all three and the waypoint between them by the same 70, 50, and one undo put them back. Waypoints that will move along are outlined. The browser's menu stays away on the canvas and still opens on a limit box that is clicked and not dragged. These were simulated pointer events, not a hand on a mouse.

**On the node:** module icons with counts, the number of beacons, and the machine's quality as a letter. Up to three kinds of module show, more become "+2", and the tooltip and screen reader text list everything. The saved picture draws the same.

**Several selected** edit what they share, with "Mix" or "Mixed" where they differ. When their beacons differ they can only be removed together, or replaced by pasting.

**Also:** Shift+C and Shift+V copy and paste a loadout. Slots, menus and quality work from the keyboard, focus stays on the button used, and at 420 px the panel is a sheet at the bottom with nothing running off the page. Screenshots in both themes are in `.gstack/v4/`, which git ignores because they show the icons.

**Verify:** `npm test` passes, 25 runs in 16.3 s. `npm run build` passes at 327.25 kB of JS. No console errors.

---

# Stage 3 — A sidebar you can customize

```
1. A "Customize" button lists every section: show or hide it, and reorder by dragging or
   by keyboard. The choice is remembered on this device, not put in shared links, and has
   a reset.
2. New section, Raw inputs: every raw item the factory needs, with rates. A switch picks:
   - As drawn: only raw items the drawn machines take in.
   - Down to raw: anything still missing, such as unlinked iron plates, is also worked
     back to raw items with solve() and the current Settings.
   If something cannot be worked back, list it as itself and say why.
3. Machines and Cost to build become one list: every machine needed with its count, and
   each row opens to show the items that build it. The grand total sits below, with a
   switch between direct parts and raw items.
4. New section, Modules and beacons: how many of each to make, by quality, rounded up per
   node. State how beacons shared between machines are counted. Include them in the
   build cost.
5. Output and Inputs get checkboxes for what to include: spare or used elsewhere; missing,
   from outside, or mined.
6. Sections with nothing to show say so in one line. "Copy" puts a section on the
   clipboard as plain text.
7. Working back to raw must not slow editing. Do it only when shown, after typing stops.

Verify: npm test and npm run build pass. Test that raw totals match solve() for the same
demand, and that opened machine rows add up to the grand total. Report the full sidebar
for one auto-built factory, and edit timings at 200 nodes.
```

## Stage 3 Report

**Customize** lists the six sections: a tick shows or hides one, and a handle moves it by dragging or with the up and down arrows. Reset puts all back. The choice is kept with the other window settings on this device, never in a factory, file or link.

**Raw inputs** (new, sums in `src/raw.js`). "As drawn" is every raw item the drawn machines take in. "Down to raw" also works everything still missing back with `solve()`, set up exactly as auto-build sets it up. What counts as raw depends on the planet: heavy oil is raw on Fulgora, where it is pumped, and not on Nauvis. An item that cannot be worked back is listed as itself with the reason, such as "Cannot be made on Nauvis", and the rest still is.

**Machines and cost** is one list. Each machine opens to show what builds it, and "Modules and beacons" is one more row, so the opened rows add up to the total below. The total switches between parts and raw items. Raw amounts are worked out for one of each thing and multiplied, so rows and total cannot drift apart. Better quality needs parts of that quality, and a line says the extra tries are not counted.

**Modules and beacons** (new) counts each kind by quality, rounded up per node, and says that shared beacons are counted once per machine.

**Output and Inputs** have ticks for spare, used elsewhere, missing, from outside and mined. For Output they decide what "Net" means. Every section has Copy, and says in one line when it is empty.

**One auto-built factory, in full:** 60 processing units a minute in the base game, with 15 beacons on one machine.

| Section | Reads |
|---|---|
| Power | 60.6 MW average, 62.21 MW at full steam |
| Output, net | 60 processing units |
| Raw inputs a minute, both ways | 4,923.1 water, 2,923.1 crude oil, 2,400 copper ore, 1,446 iron ore, 120 coal |
| Machines | 292: 133 mining drills, 103 electric furnaces, 39 assembling machines 3, 8 chemical plants, 5 pumpjacks, 3 refineries, 1 offshore pump |
| Modules and beacons | 30 speed modules, 15 beacons |
| Cost in parts, largest | 1,330 iron plates, 1,290 steel, 1,060 stone bricks, 965 red and 944 green circuits |

**Tests** (`tests/raw.test.js`, 301 checks): 13 auto-built factories on Nauvis and Vulcanus need the same raw items as the planner, both drawn in full and with only their last machine left. 1,878 opened rows add up to their totals, in parts and in raw items. An assembling machine 1 worked by hand is 22 iron ore and 4.5 copper ore.

**200 nodes, one keystroke in a limit:**

| | Sidebar closed | As drawn, parts | Down to raw, raw items |
|---|---|---|---|
| 289 links, two kinds of machine row | 28.0 ms | 32.7 ms | 32.9 ms |
| No links, 200 mixed recipes with everything missing | 21.2 ms | 46.4 ms | 44.6 ms |

Working back starts 0.35 s after the last keystroke, only for what is showing, and the answer was there after 0.4 s. It never blocked the page for 50 ms.

**Verify:** `npm test` passes, 26 runs in 17.3 s. `npm run build` passes at 336.20 kB of JS. No console errors.

**Note on `stage2v4`:** it also holds `UPDATELOGV9.md`, its ledger row and one line of `UPDATELOGV5.md`. They were written to the folder while Stage 2 was being built and were picked up by `git add -A`, unchanged. They are not part of this log's work.

---

# Stage 4 — Coherence and verify

```
1. Walk through with /browse: auto-build blue circuits, fit productivity modules and speed
   beacons, apply them to every machine that can take them, then read raw inputs,
   machines, build cost and full-steam power. Fix whatever is confusing.
2. Check the node, the machine panel and the sidebar never disagree on a number.
3. Open files and share links made before V3 and before this log. Nothing may change.
4. Check both themes, keyboard use, narrow windows and the offline page. Update the "?"
   sheet.
5. Remove dead code and styles. Update NOW.md, README and its screenshot, and record this
   log's own decisions in docs/DECISIONS.md.
6. Do not deploy.

Verify: npm test, npm run build and npm run offline pass. Report the walkthrough with
screenshots, bundle size and 200-node timings.
```

## Stage 4 Report

**Walkthrough,** in the browser: auto-build 60 processing units a minute, fit four productivity modules 3 and four beacons of speed modules 3 on the last machine, copy that, select everything and paste. Fifteen machines changed, one already had it, and the offshore pump cannot take modules.

| | Nothing fitted | Fitted |
|---|---|---|
| Machines | 297 | 39 |
| Modules and beacons | 0 | 414 modules, 152 beacons |
| Copper ore a minute | 2,400 | 697.63 |
| Iron ore a minute | 1,446 | 585.84 |
| Crude oil a minute | 2,923.1 | 756.44 |
| Power, average | 50.71 MW | 111.95 MW |
| Power, full steam | 52.08 MW | 131.87 MW |

**Fixed on the way:**
- "Apply to" reached only machines of the same kind, so fitting a whole factory needed copy, select all and paste. It now also offers "Wherever it fits".
- The headings "Now" and "Nothing fitted" touched in the panel.
- An unused style name on the module badges is gone. A search for unused functions, imports and styles found nothing else.

**Numbers agree:** each node, the panel and the sidebar were compared in three factories, including one with mixed qualities: 182 comparisons, none different. A first run reported six differences, which were a mistake in the check: it did not count better quality beacons.

**Old files and links:** 300 random factories (5,762 nodes, 4,023 of them with modules or beacons) were written by the code from before V3 and by the code from before this log. All open unchanged with the same numbers.

**Also checked:** both themes; a 420 px window, where nothing sticks out; all 75 controls in the bar, sidebar and panel have a name and can be reached with Tab; the offline page opened as a file; and the saved picture, which shows the badges. No console errors. The mouse was simulated, not a real one.

**200 nodes:** dragging one node, dragging all of them and right-dragging a box over them each run at a median of 16.7 ms a frame. The slowest 5% of frames when dragging all took 33.3 ms or more. A keystroke in a limit takes 32.1 ms with 289 links and 50.7 ms with 200 mixed recipes and everything missing, or 27.1 and 20.3 ms with the sidebar closed.

**Verify:** `npm test` passes, 26 runs in 17.5 s. `npm run build` passes: 336.44 kB of JS (88.31 kB gzipped), up from 313 kB after V3. `npm run offline` passes: 1,313.80 kB. Nothing was deployed.

**Screenshots** are in `docs/screenshots/` as `v4-*.png`, outside git because they show the icons: walkthrough, sidebar, panel-dark, narrow and saved-picture. `docs/screenshot.png` in the README was retaken with text tiles.

**Not filed:** nothing. The `?` sheet, README, `NOW.md` and `docs/DECISIONS.md` are updated.

---

# After These Stages
- Every machine can be fitted as in the game, and the sidebar answers "what do I need to build this?" down to the ore.
- Deferred on purpose: the quality of items produced, power generation, and suggesting the best loadout.
