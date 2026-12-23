charlie

# Factorio Modeler — Freebuild 3/4: Build it yourself
# Work on one stage at a time. Do NOT combine stages.

---

## Context
**V6 must be finished and merged first.** Read `NOW.md`, then "Freebuild and FBE" in `docs/DECISIONS.md`. Build tabs open a blueprint, draw it (`src/buildview.js`), trace it (`src/trace.js`) and list its mistakes (`src/check.js`). They cannot be edited. **Do not redo any of that.**

**A Brush = the building, or copied group, held at the cursor and waiting to be placed.**

Log 3 of the Freebuild set. It makes builds editable from empty ground, with mistakes shown as they happen, and exports them to the game. It does **not** work out rates (V8), or edit trains, circuits or landfill, which are kept as they are and not changed.

## Decisions
- **Controls follow the game** wherever a browser allows: Q picks, R rotates, right-drag removes. List any that must differ.
- **Edits go through `change()`** in `src/store.js`. One drag is one undo step.
- **Bad placement is shown before it happens.** Overlaps are refused, as in the game. Everything else may be placed and is reported.
- **Edit rules live in `src/buildedit.js`** with no page code, so they can be tested without a browser.
- **What we do not understand survives editing.** Moving a building keeps its wires and unknown settings; deleting one removes wires to it.
- Large feature: four stages.

---

# Stage 1 — Place, turn, remove

```
1. New src/buildedit.js: add, remove, move and turn buildings, refusing overlaps with the
   same test src/check.js uses. Placing over a building of the same kind replaces it and
   keeps its settings, as the game's fast replace does.
2. "New build" makes an empty build tab for either game.
3. A building picker with search and groups, like the recipe picker, and a quick bar of
   ten slots the user can fill, remembered on this device.
4. The brush shows a preview on the grid, with its pole or inserter reach, and marks tiles
   that are blocked. Q picks what is under the cursor, or drops the brush.
5. R and Shift+R turn, H and V mirror where the building allows it.
6. Click places. Right-drag removes. Escape drops the brush.
7. Every action also works by keyboard with a visible tile cursor.

Verify: npm test and npm run build pass. Test replacing, turning non-square buildings,
wires after a delete, and undo of each. With /browse, build one powered assembler with
two inserters and a chest from empty ground. Report the steps taken and screenshots.
```

## Stage 1 Report

**You can build from empty ground now**, with the mouse or only the keyboard. "New build" for either game is under the "+" beside the tabs and in the File menu.

**The rules** are in `src/buildedit.js`, with no page code. Every edit is first a plan (what is changed, removed, added and blocked), which is what the preview draws, and then one undo step. Overlaps use `clash()`, taken out of `src/check.js`, so the two cannot disagree. Fast replace follows the game's own groups, which `tools/extract.py` now keeps: `over`, `up` and `fn` are new in the layout data, and nothing else in it changed.

- Replacing keeps the settings and the building's number, so its wires stay.
- Deleting takes away the wires to it and nothing else, in both the 1.1 and the 2.0 way of writing them.
- A 1.1 blueprint is edited as one and never converted. It cannot hold a mirrored building or anything from Space Age, so those are refused with the reason.
- Rails and trains stay as they are, with a message.

**On the page:** `src/hand.js` does the pointer and the keys, `src/buildings.js` the list of buildings and the quick bar, and `src/picker.js` is now one list used for recipes and buildings. An edit to a build shares what it did not change with the undo history, where it used to copy the whole build twice.

**Controls that differ from the game:** the arrow keys move the keyboard's cursor, so W A S D move the view. With an empty hand, dragging still moves the view; selecting by dragging is stage 2. Shift+1 to 0 fills a slot, because the browser keeps Ctrl+1 to 9 for its tabs. X removes as well as Delete.

**Not in this stage:** moving a building is in the rules and tested, but nothing on the page does it until stage 2. A recipe cannot be set until stage 3.

**Tests:** `tests/buildedit.test.js` has 2,428 checks: 3,000 random pairs refused exactly where the checker reports an overlap, every building turned all the way round and mirrored twice, replacing, wires, both ways of writing. `tests/store.test.js` has undo and redo of place, replace, turn, move, mirror and remove. All 50 test runs pass in 28.8 s, and the build passes: 532 kB, 153.9 kB zipped. One edit in 5,000 buildings takes 8 to 35 ms in the test, the most while the other tests were running.

**In the browser:** from empty ground, 6 and a click for the assembler, 4 and two clicks for the inserters, 0 and two clicks for the chests, 7 and a click for the pole. The checker then says only "No recipe set". The same was built with arrow keys, numbers and Enter. Mouse actions were pointer events sent from a script, not a real mouse; key presses in the keyboard run were real. Found and fixed there: a splitter turned out from under the cursor and the next R did nothing, a clicked underground did not become the other end, and a new brush forgot which way the last one faced.

Screenshots, kept out of git in `docs/screenshots/v7/`: `powered-assembler.png`, `blocked.png`, `pole-reach.png`, `picker.png`, `narrow.png`, `shortcuts.png`.

---

# Stage 2 — Belts, groups, copy and paste

```
1. Dragging a belt lays a line that turns corners with the cursor and faces the way you
   drag. Dragging an underground lays pairs at full reach. Pipes work the same way.
2. Dragging poles places them as far apart as their reach allows. New poles join nearby
   ones as the game does.
3. Drag selects several; moving, turning, mirroring, copying and deleting act on all of
   them. Turning a group turns positions and directions together.
4. Copy, cut and paste within a build, between builds, and as a blueprint string on the
   system clipboard, so it pastes straight into the game.
5. An upgrade action swaps a selection's belts, inserters or machines one tier up or down.

Verify: npm test and npm run build pass. Test that turning a group four times, or
mirroring it twice, returns it exactly, and that undergrounds stay paired. Report a
4-lane bus with a splitter branch built by dragging, and the time per frame while doing it
in a 5,000-building build.
```

## Stage 2 Report

**Lines, groups, and copy and paste work**, by dragging or by keyboard. The rules are in a second file with no page code, `src/buildgroup.js`, because `src/buildedit.js` was already the size of one subject: one building.

- **Lines:** belts, pipes, heat pipes and walls follow the cursor in straight legs. One step aside only bends the end, two make a corner, and going back undoes it. Undergrounds and pipes to ground lay pairs straight along the drag, at full reach or up to the last free tile before something in the way.
- **Poles** go as far apart as their wire reaches, and further with better quality. A new pole joins the nearest first, five at most, and none that is already joined to one of them. The game's exact rule is not published, so this is its known behaviour, not its code. A blueprint without any copper wires stays without. A pole moved out of reach lets go of its wires.
- **Several:** drag to select, Ctrl+click or Ctrl+drag to add. Moving, turning, mirroring, copying and deleting act on all, and the panel has the same as buttons. A group turns around one point that is remembered, so four turns bring back exactly what was there.
- **Copy, cut and paste** work in a build and between builds, with wires, and put a blueprint string with icons on the clipboard. A pasted string goes in the hand; a book, or more than 10,000 buildings, opens in tabs as before. Between 1.1 and 2.0, names, recipes, modules and filters are carried over, circuit settings are left out, and a message says so.
- **Tiers:** U and Shift+U, or the buttons. An underground takes its other end with it. Modules a lower tier has no room for are dropped, as the game hands them back.

**Changed for people who already use builds:** dragging with an empty hand selects now, as the log asks. Moving around is W A S D, the middle button, Space and drag, or one finger.

**A 4-lane bus with a splitter branch, by dragging:** four drags of 21 belts, one click for the splitter, one drag for a branch that turns a corner. Six undo steps, no problems found. **In a build of 5,040, all in view, each frame of those drags takes about 7 ms**, 10.3 ms at the slowest, and letting go 38 to 54 ms with the checks. Selecting takes 7.7 ms. Moving some thousands at once takes 21 ms, with one frame of 70 ms when they are picked up.

**Tests:** `tests/buildgroup.test.js` has 206 checks. 40 random builds of up to 25 buildings, turned four times each way and mirrored twice each way, come back exactly; undergrounds stay paired through all of it. Lines always end at the cursor over 400 random walks. Wires in both ways of writing, and strings that open again with the same content. The tests found two bugs, both fixed: a filter inserter from 1.1 lost its filter when copied, and an edit could leave behind a reading of the build from before it. All 51 test runs pass in 31.0 s and the build passes: 551 kB, 160.4 kB zipped.

**Not checked:** the system clipboard itself. The test browser did not allow it, so the string was caught on its way there. Mouse actions were sent from a script; the keyboard run used real key presses.

Screenshots, kept out of git in `docs/screenshots/v7/`: `bus.png`, `pasted.png`, `several.png`, `five-thousand.png`.

---

# Stage 3 — Settings and live checks

```
1. The selection panel edits what a building has: recipe, modules per slot, quality in
   Space Age, inserter filters, splitter priority and filter, underground direction.
   Reuse V4's module controls and rules, do not make second copies.
2. Copy settings from one building to others, as the game's Shift+click does. Each paste
   is one undo step.
3. Tracing and checks run after each edit without slowing it. Never show a stale result
   as current. If full checks are too slow at 5,000 buildings, redo only what changed.
4. Do not nag about unfinished work: problems made by the current drag wait until it ends,
   and a new machine without a recipe shows a quiet mark until something is joined to it.
5. "Fix" buttons only where one answer is certain, such as turning an underground around.

Verify: npm test and npm run build pass. Test that redoing part of a check gives the same
result as a full one over random edits. Report the time from edit to updated problems at
200, 1,000 and 5,000 buildings.
```

## Stage 3 Report

**The panel sets what a building has:** recipe, modules for each slot, quality in Space Age, inserter filters and whether they allow or refuse, splitter priorities and filter, and which end an underground is. It works on one building or on several of the same kind. The rules are in `src/buildset.js`, with no page code, and the controls in `src/buildfit.js`.

- **No second copies:** the module slots and their menu are V4's, from `src/fitting.js`. What fits is decided by V4's `moduleFits()`, `beaconFits()` and `refit()`, and the recipe list is the planner's. In a build the menu has no "as in Settings", because a build has no Settings.
- Changing a recipe takes out modules that no longer fit. Things a building asks for besides modules stay.
- In a 1.1 blueprint, a fast or bulk inserter that gets a filter becomes the filter inserter of that version, and back.

**Copying settings:** Shift and the right button copies, Shift+click pastes, or Shift+C and Shift+V, or the buttons. Each paste is one undo step. A building's own quality stays.

**Checks after each edit:** up to 800 buildings they run at once. Above that the edit is drawn first and checked right after, and never during a drag. Until then the sections say "Checking…", dimmed and out of use, and the marks on the build are faint. Full checks were fast enough, so there is no partial check: only the reading of the buildings is redone in part. Most of the time goes into following belts, where one edit can change everything after it.

| Buildings | Click handled | Drawn | Problems updated |
|---|---|---|---|
| 200 | 7 ms | 7 ms | 7 ms, slowest 9 |
| 1,000 | 4 ms | 5 ms | 16 ms, slowest 20 |
| 5,000 | 5 ms | 12 ms | 55 ms, slowest 73 |

Medians of 15 edits each in the browser, from the click. The test build is rows of the same machines and belts; a denser one takes longer.

**No nagging:** a machine without a recipe is a new, quiet level: a small ring on it and one line in the sidebar, not counted as a problem, until an inserter reaches it or a pipe joins it.

**"Turn it round"** is offered for an underground that faces the wrong way and for an inserter the checker calls turned round. It is tried first, and nothing changes unless there are fewer errors afterwards.

**Tests:** `tests/buildset.test.js`. 1,232 random edits in both ways of writing gave exactly the problems that reading and checking everything anew gives, 9,954 in all. For every building with slots and every module, what the panel lets in is what the checker allows. Every recipe on offer passes the check too. All 52 test runs pass in 30.8 s and the build passes: 564 kB, 165.1 kB zipped. In the browser: recipe, modules, a filter, copying settings with one undo, and turning an underground round, with no console errors.

Screenshot, kept out of git: `docs/screenshots/v7/settings.png`.

---

# Stage 4 — Export, share, and verify

```
1. "Copy blueprint" puts a string on the clipboard with a name, a description and icons.
   Problems are mentioned before exporting but never stop it.
2. Files and share links for builds. Give links a new version number; old plan links must
   open unchanged. If a build is too large for a link, offer the blueprint string.
3. Walk through with /browse: from an empty build, make red science at 45 per minute
   using only the app, fixing what the checker finds, then export it. Fix whatever is
   confusing.
4. Give Charlie three exported strings and a short checklist to paste into the game: does
   it import, does it look the same, does it run. Record it under "Waiting on Charlie" in
   NOW.md. Do not claim it works in the game until Charlie says so.
5. Check both themes, keyboard use, narrow windows and the offline page. Update the "?"
   sheet, README and its screenshots, NOW.md and docs/DECISIONS.md. Remove dead code.
6. Do not deploy.

Verify: npm test, npm run build and npm run offline pass. Import, edit one thing and
export must change only that thing. Report the walkthrough with screenshots, bundle size
and timings.
```

## Stage 4 Report

**"Copy blueprint"** is in the sidebar and under File. It asks for a name and a description, shows the icons, says how many problems are left, and copies all the same. If the browser refuses the clipboard, the string is shown to copy by hand. `src/export.js` is the dialog, `exportOf()` in `src/buildgroup.js` the string.

**Import, edit one thing, export:** a test does this for six kinds of edit in both 1.1 and 2.x, around parts the app does not know. Only the edited values differ. With no edit the string's contents come back identical. A build without a name or icons gets them.

**Files and links:** share format 5 holds a build. A link from each of formats 1 to 4, made with the code from before this stage, is kept in `tests/old-links.json` and opens the same. Above 64,000 characters the app offers the blueprint string or a file instead. The 60-building plastic build is 1,027 characters, 5,000 buildings in regular rows 36,589.

**Walkthrough:** red science at 45 a minute from an empty build, using only the app's own controls. Mouse actions were scripted events, because the test browser refuses real mouse input. I placed one inserter the wrong way and left out poles. The checker found both, "Turn it round" settled the inserter, and the export has 98 buildings and no problems. The rate is worked out by hand: five assembling machines 2 at 0.75 speed, 5 s each. The app does not work out rates until V8.

What was confusing, and is fixed:
- Typing "Inserter" offered the bulk inserter first. What was typed in full now comes first.
- Enter did nothing useful with several machines selected. It now picks a recipe for all of them.
- The description box was narrow and in another font.

**For Charlie:** three exported strings and a checklist are in `docs/TRY-IN-GAME.md`, listed under "Waiting on Charlie" in `NOW.md`. They read back with no unknown buildings and no problems here. **None has been in Factorio, so whether they import, look right or run there is not known.**

**Checked:** both themes, a 390-pixel window, and the offline page opened as a file, where a machine was placed, given a recipe and exported with real key presses only. No console errors. "?" lists the new keys. README has a build section with its own picture, made with text tiles. The unused `panBuild` is gone. Nothing was deployed.

**Numbers:** all 52 test runs pass in 31.6 s. Website 568 kB, 165.7 kB zipped (564 and 165.1 after stage 3). Offline page 1,582 kB, 915 kB zipped. Timings from edit to problems are in the stage 3 report; this stage did not touch that code.

**Left as it is:** splitters look much like two belts, and quality shows only in the panel. Both are under "Known gaps" in `NOW.md`.

Screenshots, kept out of git, in `docs/screenshots/v7/`: `walk-1-empty`, `walk-2-mistakes`, `walk-3-fixed`, `walk-4-export`, `walk-5-done`, `try-2`, `try-3`, `light`, `export-light`, `narrow`, `narrow-panel` and `offline`.

---

# After These Stages
- Build from nothing in the browser, with mistakes shown as you go, and paste it into the game.
- V8 joins builds to plans and adds rates.
- Deferred on purpose: editing circuits, trains and landfill, and real game sprites, which wait on the artwork decision.
