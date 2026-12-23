charlie

# Factorio Modeler — First impressions: a clear start, better defaults, a dev note
# Work on one stage at a time. Do NOT combine stages.

---

## Context
**Run this after V4 and before V5**, although its number is higher. Numbers are never reused, and Charlie wants this out early. Read `NOW.md` first. The app opens with one short hint under "Double-click to place a recipe", starts light with curved links and the stats closed, and explains its menu bar with brief browser tooltips.

**The Start panel = what an empty factory shows: how to begin, what else there is, and a note from Charlie.**

This log makes the app explain itself to a first-time visitor and gets it ready to publish. It does **not** add planning features, start Freebuild (V5 to V8), or deploy.

## Decisions
- **Defaults:** dark theme always, whatever the computer prefers; right-angle links; items per minute; stats open. All can still be changed, and a user's own choice is remembered.
- **Nothing is deployed yet, so old saved preferences get the new defaults once.** After that, never override a choice. Factories themselves do not change.
- **Belts can already be customized** in Settings (belt tier, link style). The problem is that nobody is told.
- **Links:** portfolio https://charlieramus.com, code https://github.com/charlieramus/factorio-modeler.
- **The dev note is Charlie's voice.** Use the text in stage 3 word for word, and keep it in one easy place to edit.
- **Mod pack suggestions live on GitHub only**, as an issue form. The app and the dev note do not mention them. Mods would be for the flow chart planner, never for Freebuild.
- **No pop-up on opening.** The start panel sits on the empty canvas and never blocks it.
- **Double-clicking a link's line adds a waypoint there**, with its own label, so the link can be shaped from two points or more. Waypoints exist since V3, but today only double-clicking a label adds one, which nobody would guess. Charlie wants it on the line only: labels are for dragging, and double-clicking one adds nothing.
- Medium feature: four stages.

---

# Stage 1 — Defaults and rounded panels

```
1. In src/store.js: theme dark, link style right angles, unit per minute (already the
   default, so keep it) and stats open. Do not follow the computer's light or dark setting.
2. Preferences saved before this log get these four defaults once, using a new
   preferences version number. Everything else they hold is kept.
3. No flash of the light theme while the page loads, in the site and the offline page.
4. In narrow windows, where the stats would cover the canvas, they start closed.
5. Links with their own style keep it. Others follow the new default.
6. Fix anything in the dark theme or with right-angle links that looked fine only because
   it was not the default: contrast, crossed labels, links running under machines.
7. The open stats sidebar becomes a rounded card with a small gap around it, matching the
   button it closes to, instead of a square column against the window edge. Its content
   scrolls inside the corners, and the canvas shows around it.
8. Follow "Rounded panels" in docs/DECISIONS.md everywhere: one shared corner size in
   src/style.css, used by every floating panel, message and dialog.

Verify: npm test and npm run build pass. Test a new visitor, an old saved preference,
and a changed choice surviving a reload. With /browse, report screenshots of an empty and
an example factory as a new visitor sees them, wide and narrow.
```

## Stage 1 Report

Done. A new visitor gets the dark theme, right-angle links, items per minute and the stats open.

- **Defaults** are in `src/prefs.js`, with preferences version 3. Tested in the browser: a new visitor gets the four; version 2 preferences set to light, curves, per second and closed got them once and kept their other choices; light, per second and closed, chosen after that, survived a reload.
- **No flash:** dark is now the base in `src/style.css`, and a one-line script ahead of the styles picks light for those who chose it. Checked by reading the built page's order, not by filming a slow load.
- **Narrow windows** start with the stats closed (checked at 480 px).
- **Right angles were not ready to be the default.** Links between two columns shared one vertical line, so different items ran together, and in the auto-built factories tried, up to 15 of 50 links ran under machines. New `src/route.js` leads them round machines, gives each item its own lane and finds each label a free spot. Across 24 auto-built factories (498 links), 1 still runs under a machine and none lies on another item. Links with waypoints are drawn as before.
- **Speed at 216 machines and 400 links:** 2.4 ms a frame while dragging one, 78 ms when letting go, 27 ms a keystroke. With eight factories piled on top of each other, routing takes about 350 ms.
- **The example** had its two rows swapped, because its links crossed.
- **Contrast:** the green of a spare output is slightly darker in the dark theme. All text now has at least 4.5 to 1, except the amber "1st" label in the light theme (4.1).
- **The stats** are a rounded card over the canvas, scrolling inside its corners. Every floating panel, message and dialog uses `--round` (10 px); the nine measured are 12 px or more from the window edge.

Verify: `npm test` 27 of 27 runs in 13.7 s, with the new `tests/route.test.js`; `npm run build` and `npm run offline` pass. No console errors. Screenshots, not in git because they show the icons: `docs/screenshots/v9-s1-*.png`. While testing I first used a headless browser left open by the V4 session, added four throwaway factories to its test page, and removed them.

---

# Stage 2 — Double-click a link to add a waypoint

```
1. Double-clicking anywhere on a link's line adds a waypoint at that spot, in the right
   order along the link, with its own label. Today only labels react (the dblclick handler
   and addBend in src/canvas.js).
2. On a link with no waypoints, the first add gives two: the label stays where it is as one,
   and the new one is the second. From the menu, place the new one far enough along the
   link that the two labels do not overlap.
3. Double-clicking a label no longer adds anything. Labels only select and drag.
4. Clicking a link opens its menu with "Add waypoint", which always adds a visible one too.
   Keep "Remove this waypoint" and "Reset path" there. Reword the hint to say you can
   double-click the link.
5. The new waypoint is selected and can be dragged at once. Each add is one undo.
6. It works for curves, straight lines and right angles, for links that leave an outpost,
   and for a machine linked to itself. Double-clicking empty space still adds a recipe.
7. Waypoints change looks only, never a number. Saved factories and share links keep
   their format.
8. Update the "?" sheet, README and docs/DECISIONS.md to match.

Verify: npm test and npm run build pass. Add tests that a new waypoint lands on the right
leg in every style. With /browse, double-click a line, check that double-clicking a
label adds nothing, use the menu button, then drag two waypoints apart, undo and reload. Report screenshots.
```

## Stage 2 Report

Done. Double-clicking a link's line adds a waypoint there; double-clicking a label adds nothing.

- **Finding the spot:** `nearest()` in `src/paths.js` gives the closest point on the drawn link and the leg it is on, so the order is right in every style. `addBend()` in `src/canvas.js` uses it for the double-click.
- **A link without waypoints gets two**, one where its label was. In the browser the label moved by at most 0.5 px and the new one was within 0.7 px of the click.
- **"Add waypoint" in the link's menu** uses `roomy()`: the point on the link farthest from its other labels and its ends, clear of machines if possible. A link too short for two labels gets the new one just below. The labels never overlapped, on a long and a short link, once and twice each, in all three styles. A double-click goes exactly where you click, so close to a label the two can overlap until one is dragged.
- **One undo each**, and the new waypoint is selected and can be dragged at once.
- **Whole units, not the 10-unit grid.** Machine icons sit at heights such as 17 or 34, so a waypoint on a straight run was rounded off it when the factory was opened again, leaving a small kink. `clean()` in `src/doc.js` now keeps whole numbers, and dragging still moves in steps of 10. Waypoints saved before are already multiples of 10, so nothing old changes and share links keep their formats.
- **Thin links are easier to hit** when zoomed out: the clickable strip stays 14 px wide on screen.
- The link's menu, "?" sheet, README and `docs/DECISIONS.md` say the same.

Verify: `npm test` passes, with new checks in `tests/paths.test.js` that a new waypoint lands on the right leg in every style, that room is found for its label, and that a straight run gets no kink. `npm run build` and `npm run offline` pass. In the browser: all three styles, a machine linked to itself, a link leaving an outpost seen from both sides, dragging two waypoints apart, undo, redo and a reload that drew the same path. Pointer events were sent by script, not by a real mouse. Screenshots: `docs/screenshots/v9-s2-*.png`.

---

# Stage 3 — The start panel, the dev note and the menu bar

```
1. Under "Double-click to place a recipe", add short steps, one line each:
   - Drag an icon to another machine to link them, or to empty space to pick a recipe.
   - Type a number under a machine to set how many, or switch it to items per minute.
   - Red is missing, green is spare.
   - Auto-build makes a whole factory from an item and a rate.
   - Settings has more: belt tier, link style, and planet and quality in Space Age. Make
     "Settings" a button that opens it.
   Check each line against the real app and correct any that is wrong.
2. Keep "name an item" and "Load an example" as clear buttons. The panel must stay easy to
   scan, and double-clicking the canvas around it still works.
3. Below, a dev note, set apart quietly, with links to Charlie's portfolio and the code:
   "Hi, this is a fan project I made for the many who love the complicated world of
   Factorio. It's still growing, so if something breaks or you want something added, open
   an issue on GitHub."
4. The panel goes once something is placed. "About" in the "?" sheet shows the note, both
   links and the Wube notice at any time. Links open in a new tab.
5. In Settings, put links and belts together near the top under a clear heading, with one
   sentence on what each choice changes.
6. Hovering or keyboard-focusing anything in the menu bar shows one plain sentence saying
   what it does, plus its shortcut. Cover the game switch, rates, every button, File and
   the "?". Example: "Auto-build: name an item and a rate, and get the whole factory. (B)"
7. Replace the browser tooltips there, so two never show. Appear after a short delay, move
   between buttons without waiting again, close on Escape, never cover the button, and
   stay inside the window. Screen readers get the same sentence.
8. Say what a greyed-out button needs, such as "Nothing to undo yet."

Verify: npm test and npm run build pass. With /browse, hover and tab through the whole
menu bar and open every link and button in the panel. Report every sentence used, and
screenshots in both themes, wide and narrow.
```

## Stage 3 Report

Done. An empty factory shows how to begin and the note from Charlie, and the menu bar explains itself.

- **All the wording is in `src/words.js`**: the note, both links, the Wube notice and every menu bar sentence.
- **Start panel** (`src/start.js`): a rounded card with "Double-click to place a recipe", two buttons, "Name an item" and "Load an example", five steps, and the note below a line. Double-clicking around it or on it adds a recipe. It goes once something is placed and comes back on undo. In a short window it scrolls inside itself.
- **One step corrected:** the second says how to switch, "or click the × there to set items per minute", because nothing on a machine says "switch". The others match the app.
- **"?" sheet:** the shortcuts, then "About" with the note, both links and the Wube notice. Links open in a new tab. https://charlieramus.com answers; the GitHub link gives "not found" until the repository is public.
- **Settings** starts with "Links and belts": link style ("Changes how links are drawn, never a number.") and belt tier ("Changes how many belts each link says it needs.").
- **Menu bar** (`src/tips.js`): appears after 0.45 s, moves between buttons at once, closes on Escape, a click or leaving. The browser tooltips there are gone, and screen readers get the same sentence. Buttons that can do nothing can now be focused and hovered, so they can say why.

Every sentence:

- Base game: plan a factory without the Space Age expansion.
- Space Age: plan a factory with the expansion’s planets, machines and quality.
- Per minute: show every rate as items a minute.
- Per second: show every rate as items a second.
- Add: pick a recipe and place a machine for it. (N)
- Splitter: share or combine links, or put one into the selected link. (S)
- Auto-build: name an item and a rate, and get the whole factory. (B)
- Note: write something on the canvas. (L)
- Area: mark off a coloured part of the canvas, around the selection if there is one. (A)
- Undo: take back the last change. (Ctrl+Z) / Nothing to undo yet.
- Redo: bring back what you last undid. (Ctrl+Y) / Nothing to redo until you undo something.
- Fit: show the whole factory on screen. (F) / Nothing to fit yet, so place a recipe first.
- Tidy: line up the selection or everything, and clear the waypoints in between. (T) / Nothing to tidy yet, so place a recipe first.
- File: share, save, open or clear a factory, or save a picture of it.
- Settings: choose the belts, links, planet, quality and research. (Base game: choose the belts, links and research.)
- Light: switch to the light theme. / Dark: switch to the dark theme.
- Help: see every shortcut, and who made this. (?)

Verify: `npm test`, `npm run build` and `npm run offline` pass. In the browser all 17 buttons were pointed at by script, wide and at 480 px: every sentence showed, stayed inside the window, never covered its button and matched the screen reader text. Real Tab presses reached the greyed-out Undo and showed why. Every button and link in the panel was opened or checked. No console errors. Screenshots: `docs/screenshots/v9-s3-*.png`.

---

# Stage 4 — Ready to publish, and verify

```
1. Walk through with /browse as someone who has never seen the app: open it, follow only
   what is on screen, and make a small factory by hand and one with auto-build. Fix
   whatever is confusing.
2. Check a clean build without src/generated/, since the icons are not in git: text tiles
   must look intended, not broken.
3. Page title, description, share picture and favicon are right for a posted link. The
   share picture uses text tiles until the artwork is decided.
4. The site works from a sub-folder as well as from the top of a domain, and share links
   still open there.
5. Look for anything that should not be public before the repository opens: keys, private
   paths, personal notes, artwork, and past commits as well. Report it. Change no history.
6. Add a GitHub issue form, "Suggest a mod pack", in .github/ISSUE_TEMPLATE/. Ask for the
   pack's name, its mod portal link, its documentation or wiki, its Factorio version, and
   why people play it. Say that popular, well-documented packs come first, that they would
   be added to the flow chart planner and not to blueprints, that a suggestion is not a
   promise, and to search first and give an existing one a thumbs-up instead of repeating
   it. Use the built-in "enhancement" label. Blank issues stay allowed, for bugs and ideas.
   Mention the form in the README.
7. Check both themes, keyboard use, narrow windows and the offline page. Update the "?"
   sheet, README and its screenshot, NOW.md and docs/DECISIONS.md.
8. Under "Waiting on Charlie" in NOW.md, list what publishing needs: the artwork decision,
   making the repository public so the GitHub link works, a licence, and where to host.
   Do not deploy or change the repository's visibility.

Verify: npm test, npm run build and npm run offline pass. Old factories, files and share
links open unchanged. Report the walkthrough with screenshots, the search in step 5, and
bundle size.
```

## Stage 4 Report

Done. The app is ready to publish once Charlie settles what `NOW.md` lists. Nothing was deployed and the repository is still private.

**Walkthrough**, on a build without the icons, served from a sub-folder, following only what is on screen:

- By hand: double-click, "gear", Enter; drag its red icon to empty space, Enter, twice; type 2 under the gears. Result: 2 assemblers, 16 furnaces, 20 drills. The × turned 2 machines into 300 a minute.
- Auto-build: "Name an item", "blue sci", Enter, Enter. Result: 20 kinds of machine, no link under a machine, no labels overlapping.
- **Fixed on the way:** "gear" offered the foundry's recipe first, now the ordinary one leads. The strip said "needs a limit", cut off on small machines, and now asks "how many?". The stats and the panel say where to type the number. In narrow windows, Fit no longer puts a selected machine behind the panel.

**Without the icons** the text tiles look intended, in both the canvas and the lists.

**A posted link** has a title, a description and a 1200 by 630 picture with text tiles, `public/share.png`. The favicon is our own drawing and stays. The picture needs a full address, so the build takes `SITE_URL`; this was checked in the built page, not with a real preview.

**Any folder:** the same build ran from `/apps/modeler/` and from `/`. A share link of 809 characters opened in both with the same numbers.

**What should not be public**, searched in all branches and past commits:

- No keys, passwords or private paths. No artwork, now or before: all three past versions of `docs/screenshot.png` use text tiles.
- **Charlie's Gmail address is on all 28 commits** made before this one, and would become public. No history was changed. Also in the open would be these build logs, `docs/DECISIONS.md` and `NOW.md`, which hold planning notes but nothing private.
- The branch `freebuild-spike` exists only on this computer.

**Issue form:** `.github/ISSUE_TEMPLATE/mod-pack.yml`, with the existing "enhancement" label, and blank issues allowed. GitHub shows it only once it is on `main`, so it has not been seen there yet.

Verify: `npm test` 27 of 27 runs in 18.0 s; `npm run build` and `npm run offline` pass. 300 factories written by the code before this log, as links, files and saved data, open with the same contents and numbers and are written back as the same links (2,100 checks). Checked too: the offline page opened as a file, keyboard only, 480 px wide, and both themes. Double-clicks and drags were sent by script, while clicks and typing were real input.

Size: 347 kB of JS (93 kB gzipped) and 19 kB of CSS, plus 718 kB of icons when they are included. JS was 336 kB after V4. The offline page is 1.3 MB.

Screenshots: `docs/screenshots/v9-s4-*.png`.

---

# After These Stages
- A stranger can open the app and make a factory without help, so it can be published before Freebuild exists.
- Next: V5, the first Freebuild log. Build tabs will need start instructions of their own.
- Mod packs: suggestions are collected, none is supported yet.
- Deferred on purpose: a guided tour, analytics, and accounts.
