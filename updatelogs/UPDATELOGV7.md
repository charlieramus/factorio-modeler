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

_Pending._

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

_Pending._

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

_Pending._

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

_Pending._

---

# After These Stages
- Build from nothing in the browser, with mistakes shown as you go, and paste it into the game.
- V8 joins builds to plans and adds rates.
- Deferred on purpose: editing circuits, trains and landfill, and real game sprites, which wait on the artwork decision.
