charlie

# Factorio Modeler — Small fixes and polish
# Work on one stage at a time. Do NOT combine stages.

---

## Context
Read `NOW.md` first. **This log is still collecting.** Charlie adds to it as they find things they dislike or want changed. New items go under "Inbox" until they are sorted into a stage, so do not start while the Inbox has unsorted items without asking Charlie.

It covers small changes to the plan canvas and to what the app says about itself. It does **not** touch Freebuild (V5 to V8). It does not depend on them either, so it can run whenever no other log is in progress.

## Decisions
- **Broken things come first:** notes, then planets. The rest is polish.
- **Highlighting stays calm:** clearer placement and wording, with no pop-ups, banners or anything that moves.
- **Nobody should need to know the planet.** An empty factory switches to a planet that works and says so. One with machines in it never switches by itself; it offers a button.
- **Wording lives in `src/words.js`**, as before.
- **The tip link is an idea, not a task.** It is under "Open ideas" and is not built until Charlie says so.
- Medium feature so far: three stages. Four at most; anything beyond that goes in a new log.

---

# Stage 1 — Notes can be edited again

```
Charlie reports: double-clicking a note does not let you write in it. It opens the recipe
picker instead.

1. Reproduce it in a real browser with real mouse clicks before changing anything.
   Synthetic dblclick events sent straight to the note will hide the bug.
2. Likely cause, from reading the code and not yet confirmed: pointerdown in src/canvas.js
   calls stage.setPointerCapture() at once, so the browser sends the double-click to the
   stage and not the note, and the dblclick handler falls through to addAt(). Links
   already avoid this by not capturing until something really moves.
3. Fix it so a double-click on a note writes in it. Check area titles and double-clicking
   an outpost to open it, which go through the same code.
4. Empty canvas still opens the picker. Dragging, resizing, box selection and panning
   still work, including when the pointer leaves the window mid-drag.
5. Charlie says areas barely work. Try naming, moving, resizing, recolouring and deleting
   one, and selecting things inside it. Only its title bar takes clicks today.
6. Go through the rest of a note's life: add, write, click away, edit again, Enter on a
   selected note, resize, colour, undo, copy, delete. Fix what is broken.

Verify: npm test and npm run build pass. Report the confirmed cause, and each check in
steps 3 to 6 as done with a real mouse in the browser.
```

## Stage 1 Report

**Cause, confirmed in Chromium with real mouse input before any change:** `pointerdown` in `src/canvas.js` called `stage.setPointerCapture()` at once, so the `dblclick` event's target was `#stage` for a note, an area's title and an outpost alike. The handler found none of them and fell through to `addAt()`. So outposts could not be opened by double-click either, and a double-click on a machine opened the picker over it.

**Fix (`src/canvas.js`).** Nothing is captured until the pointer has moved 4 px, as links already did. Until then the pointer can leave the stage, so move, release and cancel are now listened for on the window.

**Areas had two more faults, both fixed.**
- A box drawn inside an area always selected the area as well, so dragging the machines dragged the area too. A box now takes an area only when it goes all the way round it.
- Only the title took clicks, so colour and Delete were hard to reach. A plain click inside an area now selects it, unless that click is clearing a selection. Dragging there still pans, and a double-click still opens the picker. The panel says how to name, move and resize an area.

**Checked with a real mouse in Chromium, 44 checks, all passing.** On the old code the double-click and box checks fail.
- **Step 3:** double-click writes in a note, renames an area by its title and opens an outpost.
- **Step 4:** empty canvas opens the picker; panning, moving, resizing, linking and both kinds of box selection work; a drag released outside the window ends, one that goes out and back carries on, and a press at the canvas edge released on the menu bar does not stick.
- **Step 5:** an area can be named, renamed, moved, resized, recoloured and deleted (its machines stay), and what is inside it selected.
- **Step 6:** add, write, click away, edit again, Enter on a selected note, resize, move, colour, undo, copy and paste, duplicate, delete, undo the delete.

`npm test`: all 33 runs pass. `npm run build` passes. No console errors.

Not changed: moving an area leaves the machines in it where they are, as before. This commit also holds the plans for V11 and V12 and their ledger rows, which were waiting uncommitted. gstack's `$B` cannot drag or double-click, so its Chromium was driven by a script.

---

# Stage 2 — The right planet, without knowing to ask

```
Charlie reports: open the app, switch to Space Age, ask for a promethium science pack, and
it says it cannot be made on this planet. Nothing had said which planet that was.
A new factory starts on Nauvis, and the only setting is in Settings.

Found on 2026-12-23 by running plan() for every item on every planet with default settings:
47 items work on exactly one planet other than Nauvis. 18 work on none, including
promethium science, quantum processor, railgun, foundation and fusion power cell. So
switching planet alone does not fix Charlie's case. Two causes in src/solver.js:
 - lockedFor() rules out the cryogenic and electromagnetic plants on the space platform,
   where these recipes need them.
 - When some ingredients cannot be made locally, solve() imports the target itself, not
   the ingredients. Naming every ingredient as supplied makes it work on Aquilo.

1. Never import the item that was asked for. Import the ingredients that cannot be made
   there and list them under "Brought in".
2. Allow on the space platform the planet machines a player would have brought there.
   Leave the other planets' defaults alone.
3. Auto-build shows the planet and lets you change it there. If the item cannot be made on
   the current one, follow the decision above: switch an empty factory and say so, or
   offer "Switch to Space platform". If several planets work, take the one that brings in
   the least.
4. The recipe picker does the same when a search matches only recipes from elsewhere:
   show them with the planet's name in place of "No recipe matches on this planet".
5. In Space Age, show the current planet as a small badge in the top right of the canvas,
   just below the menu: its name and a simple coloured disc. Clicking it changes the
   planet. Keep it clear of the selection panel. V11 builds on it.

Verify: npm test and npm run build pass. Add a test that every item with a recipe, other
than named exceptions, builds on at least one planet. Report the exceptions with reasons,
and Charlie's exact steps done in a browser from a fresh start.
```

## Stage 2 Report

_Pending._

---

# Stage 3 — Portfolio, shortcuts and tabs easier to read

```
1. Make charlieramus.com stand out more. Today it is one of two equal links under the note
   on the start panel and in the "?" sheet (LINKS in src/words.js, about() in
   src/start.js). It should be the clear main link, with GitHub second.
2. The start panel goes once a factory exists, so also give the site one small, permanent
   place that is visible while working. It must not cover the canvas or crowd the menu
   bar in a narrow window.
3. Make it obvious where the shortcuts are. Today only the "?" button and key lead there.
   Say so on the start panel, and give the menu bar button a label that says what it is.
4. Tabs do not show which game they are for; only the hover text says so. Clicking one
   switches the game, which is a surprise. When both kinds are open, put a small quiet
   "Space Age" or "SA" mark on the Space Age tabs. With one kind open, show nothing.
   Use a word, not a colour: V11 uses tab colours for planets.
5. Show Charlie screenshots of two options for steps 1 to 4 and let them pick.
6. Update NOW.md.

Verify: npm test and npm run build pass. Check both themes, a narrow window, keyboard-only
use and the offline page. Report before and after screenshots.
```

## Stage 3 Report

_Pending._

---

# Inbox
Things Charlie finds, one line each, until they are sorted into a stage.

- _Empty._

# Open ideas
Not agreed. Do not build without Charlie's say.

- **A tip link** (Ko-fi or Buy Me a Coffee).
  - Charlie makes the page and connects payouts, then it is one more entry in `LINKS` in `src/words.js`. Compare both sites' current fees first.
  - A plain link, not their widget, which loads outside scripts and would not work offline. No features behind it.
  - Only useful once the site is published. Settle the artwork question in `NOW.md` first, since taking tips may weaken the case for using Wube's icons.
  - It must not compete with the portfolio link.

# After These Stages
- Later finds go in the Inbox here if this log has not run yet, or in a new log if it has.
- Next are V11 and V12, which let one factory use several planets. Freebuild carries on with V6 after them.
