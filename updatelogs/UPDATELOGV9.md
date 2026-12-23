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
- **The dev note is Charlie's voice.** Use the text in stage 2 word for word, and keep it in one easy place to edit.
- **Mod pack suggestions live on GitHub only**, as an issue form. The app and the dev note do not mention them. Mods would be for the flow chart planner, never for Freebuild.
- **No pop-up on opening.** The start panel sits on the empty canvas and never blocks it.
- Medium feature: three stages.

---

# Stage 1 — Defaults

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

Verify: npm test and npm run build pass. Test a new visitor, an old saved preference,
and a changed choice surviving a reload. With /browse, report screenshots of an empty and
an example factory as a new visitor sees them, wide and narrow.
```

## Stage 1 Report

_Pending._

---

# Stage 2 — The start panel, the dev note and the menu bar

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

## Stage 2 Report

_Pending._

---

# Stage 3 — Ready to publish, and verify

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

## Stage 3 Report

_Pending._

---

# After These Stages
- A stranger can open the app and make a factory without help, so it can be published before Freebuild exists.
- Next: V5, the first Freebuild log. Build tabs will need start instructions of their own.
- Mod packs: suggestions are collected, none is supported yet.
- Deferred on purpose: a guided tour, analytics, and accounts.
