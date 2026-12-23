charlie

# Factorio Modeler — Canvas Rebuild 2/2: splitters, outposts, auto-build, sharing
# Work on one stage at a time. Do NOT combine stages.

---

## Context
Read `NOW.md`, then `docs/DECISIONS.md`. V1 built the flow engine (`src/flow.js`), icons (`src/icons.js`) and the canvas with undo and autosave. **Do not redo those.** Missing are the Modeler's two signature features, splitters with priority and outposts, plus the target planner that V1 took out of the UI.

**An Outpost = a named group of nodes shown as a single node, whose inputs and outputs are whatever crosses its edge.**

This log finishes the rebuild. It does **not** add accounts, a backend, blueprint export, or quality-upgrade modelling.

## Decisions
- **Splitters are Factorio splitters:** at most two links in and two out, with optional input priority, output priority and item filter.
- **Outposts are a view, not a second solver:** `src/flow.js` always solves the flattened graph.
- **Auto-build reuses `solve()`** from `src/solver.js` unchanged and turns its rows into ordinary editable nodes.
- **Sharing has no server:** the factory is compressed into the link itself.
- **Loaded files and links are untrusted:** validate them, and never insert their text as HTML.
- Large feature, second half: four stages.

---

# Stage 1 — Splitters and outposts

```
1. Add a splitter node to src/flow.js and the canvas. It has no recipe: it carries
   whatever item is linked in, and uses the same equal-share rule as outputs.
2. Output priority fills the preferred link first and passes on the rest. Input
   priority drains the preferred source first. A filter sends one item to one side.
   Mark priority links visibly.
3. Test golden example C from docs/DECISIONS.md, each priority, a filter, and a belt
   loop that returns through a splitter.
4. Group selected nodes into an outpost, and ungroup. Double-click opens it, a
   breadcrumb returns, and outposts can nest.
5. An outpost shows its name, crossing items with rates, and total power.
6. Grouping must never change a number. Test that by solving random graphs before and
   after grouping.
7. Copying an outpost copies its contents. Undo covers every action here.

Verify: npm test and npm run build pass. With /browse, build a priority splitter and a
nested outpost. Report golden C actual vs expected and screenshots.
```

## Stage 1 Report

**Splitters.** `src/flow.js` treats a splitter as a node that passes its item on, so equal shares came for free. Priority is new in `share()`, in the exact solve and in `check()`. Golden example C, from `npm test`:

| generator | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
|---|---|---|---|---|---|---|---|---|
| actual | 15 | 15 | 15 | 7.5 | 3.75 | 1.875 | 0.938 | 0.938 |
| expected | 15 | 15 | 15 | 7.5 | 3.75 | 1.88 | 0.94 | 0.94 |

Also tested: output priority to either side, input priority from either side, a filter with two items, and links on the filter's shut side. Kovarex returning its U-235 through a splitter runs at its limit of 60 with priority and runs down to 0 without, as V1's `NOW.md` predicted.

**A bug the random graphs found.** Another 1,500 random graphs with 13,880 splitters are now checked: nothing made or lost, and a priority link never short while the other still gets some. One of them lost material. A ring made only of splitters can circulate any amount, so I cut the link that closes it, but a splitter whose only exit was that link then swallowed everything sent to it. Such a splitter now stands still, with tests for a ring with no exit and one with no source. 4 of 3,000 graphs are refused as unsettled, against 1 of 1,500 before.

**Outposts.** A new file, `src/doc.js`, holds the document rules with no page code: validation, grouping, copying, and `survey()`, which works out what crosses each edge. Grouping is only a label on nodes, so the engine cannot see it. Still tested: 300 random factories were solved, grouped (355 outposts nested), and solved again with identical numbers; ungrouping restored every position, and every outpost's edge balanced (6,702 rates).

**On the canvas.** *Splitter* in the bar, S, or *Insert a splitter* on a link. Priority links are thick, orange and marked "1st", with an arrow on the cell. *Group into an outpost* or G; Shift+G ungroups. Double-click or Enter opens an outpost, a breadcrumb or Escape returns, and links to the outside show as dashed stubs. A link dropped on an outpost joins every machine inside still open for that item.

**Beyond the spec:** two different items on a splitter with no filter are worked out separately with a warning, since a link cannot show a mixed belt.

Checked in headless Chromium on the production build with no console errors: a splitter switched from equal (37.5 / 37.5) to top (75 / 0) to bottom (0 / 75); an outpost inside an outpost, opened two deep, copied, its copy linked, then all 6 steps undone and redone. `<b>` in a name shows as text. Screenshots are in `docs/screenshots/` (`v2-splitter.png`, `v2-outpost.png`, `v2-outpost-open.png`), which git ignores because they contain Wube's art.

Verify: `npm test` (9 of 9 runs; 3,111 flow and 1,566 document checks) and `npm run build` pass.

---

# Stage 2 — Auto-build

```
Bring the old planner back as a canvas tool: name an item and a rate, get a whole
factory you can edit.

1. An "Auto-build" button opens a small dialog: item, rate, and which items are
   supplied from elsewhere. It uses the planet, research and machine settings already
   in Settings.
2. Convert solve() rows into nodes with links, and lay them out left to right with few
   crossings. The layout code removed in V1 (src/ui/graph.js in git history) is a
   starting point.
3. Set limits so the drawn factory reproduces the planner's machine counts. Test that
   across a range of items in both games, including oil and a loop.
4. If the planner says something is impossible, show its message and change nothing.
5. Add "Auto-build this" on any red input: it builds the supply chain for the missing
   rate and links it.
6. Add "Tidy layout" for the selection or the whole canvas. Each is one undo step.

Verify: npm test and npm run build pass. Report planner vs canvas counts for the tested
items, and a screenshot of an auto-built processing unit factory.
```

## Stage 2 Report

**Planner against canvas.** `tests/autobuild.test.js` auto-builds every visible item on every planet, solves the drawn factory with the flow engine, and compares each machine count with the planner's. All 1,584 factories (20,105 nodes) match to 1 in 100,000. The other 477 item and planet pairs are refused with a reason.

| planet | built | refused | need only one limit | nodes with a limit |
|---|---|---|---|---|
| base, Nauvis | 202 | 5 | 190 | 13% |
| Nauvis | 235 | 74 | 221 | 14% |
| Vulcanus | 237 | 72 | 214 | 15% |
| Gleba | 240 | 69 | 10 | 80% |
| Fulgora | 222 | 87 | 64 | 39% |
| Aquilo | 214 | 95 | 195 | 13% |
| space platform | 234 | 75 | 98 | 50% |

Some of them, planner / canvas, per second:

| item | counts |
|---|---|
| processing unit, 1 (oil) | itself 8.000 / 8.000, red circuits 9.600 / 9.600, copper furnaces 64.000 / 64.000, refineries 2.436 / 2.436, light cracking 2.071 / 2.071, heavy cracking 0.609 / 0.609 |
| rocket fuel, 1 (oil) | itself 12.000 / 12.000, from light oil 6.685 / 6.685, from petroleum 3.315 / 3.315, refineries 6.027 / 6.027 |
| U-235, 1 a minute (loop) | kovarex 0.979 / 0.979, uranium processing 0.592 / 0.592 |
| electromagnetic science, 1 (recycling) | itself 3.333 / 3.333, scrap recyclers 43.556 / 43.556, drills 108.889 / 108.889 |

**Limits.** `src/autobuild.js` starts with one limit, on the product, and pins another machine only where the drawing would differ from the plan. So most factories resize by editing one number. Gleba mostly does not: its nutrient and seed loops have several ways to run, and 80% of its machines end up pinned. The app says so after building.

**An engine fault this found.** Two Gleba soils came out at zero with every limit right. I first blamed rounding and added a little headroom, which did not help at any size, so I removed it. The real cause: a seed loop that only just sustains itself has two valid answers, running and stopped, and the engine's first sweep shared seeds before it knew what each user could take. `settle()` now works out demand first. Refused random graphs fell from 4 to 2 in 3,000.

**On the canvas.** *Auto-build* (B) opens a dialog (`src/build.js`) with item, rate, things supplied from elsewhere, and a live line with steps and machines or the planner's reason. An impossible request (tungsten plate on Nauvis) disables the button and changes nothing, not even undo. A red input offers *Auto-build this* in its picker and in the panel; the new chain is linked, has no limit of its own, and doubled when its user's limit doubled. *Tidy* (T) works on the selection or the whole level. Each is one undo step, checked by counting.

**Layout** is new (`src/layout.js`), starting from V1's columns. Links that skip columns now reserve a lane, because in the first processing unit drawing they ran behind machines. Some labels still sit close together in dense oil factories.

Processing unit at 60 a minute: 17 steps, 27 links, 25 ms from click to drawn. Screenshots: `docs/screenshots/v2-autobuild-processing-unit.png`, `v2-autobuild-red-input.png` (not in git, as before).

Verify: `npm test` (16 of 16 runs) and `npm run build` pass, with no console errors in the browser runs.

---

# Stage 3 — Everyday helpers

```
1. Round up: a per-node toggle and a "round up all" action that set the limit to the
   next whole machine.
2. Set limit by output: type the wanted rate of an item on a node and the machine
   limit is worked out.
3. Belts: each link shows how many belts of the chosen tier it needs, and is flagged
   when it exceeds one. Leave fluids out.
4. A collapsible totals panel: machines to build, raw materials, missing, spare, and
   power. Clicking a row highlights its nodes.
5. Text notes and coloured areas for labelling the canvas.
6. Several named factories in tabs: new, rename, duplicate, delete with undo.
7. Export and import as a file; copy a share link; save the canvas as PNG.
8. Opening a share link creates a new tab and never overwrites saved work. Reject
   malformed or oversized data with a plain message.
9. A "?" shortcut sheet.

Verify: npm test and npm run build pass, with tests for save/share round trips and for
malformed input, including HTML in names. With /browse, open a share link in a clean
profile. Report link length for a 100-node factory.
```

## Stage 3 Report

**Link length.** A Space Age factory with 100 nodes and 160 links makes a 2,232 character link, against 40,136 characters as a file.

**1. Round up.** *Round up to whole machines* in the panel, *Round up all* in the totals, or R (Shift+R undoes). The old limits come back when it is turned off, and typing a limit ends it. **2. Limit from output:** *Set the limit → To make …* takes a rate; 1,200 circuits a minute gave 13.33 machines. **3. Belts** show beside each rate and turn red above one. The tier is in Settings, which can also turn the count off. Fluids have none.

**4. Totals** (`src/panel.js`) sit bottom left, collapsed to one line until opened, and cover the whole factory even inside an outpost. Clicking *Electric furnace* selected both furnace nodes; machines inside an outpost select the outpost. **5. Notes and areas** (L, A) can be coloured, resized, copied and grouped. An area wraps the selection and lets clicks through to the canvas, all but its title. Moving an area does not move the machines on it.

**6. Tabs** (`src/tabs.js`): new, rename, duplicate, delete. Deleting offers *Undo* until the next edit or message, and brings back the undo history too. The game switch now goes to the last factory of that game, or starts one.

**7. File menu:** share link, file, picture, open, clear. `src/picture.js` draws the PNG itself from the same shapes, with a credit line, since browsers disagree on turning a page into an image. **9. "?"** lists the shortcuts.

**8. Opening a link.** In a clean profile the link opened in a new tab with all 8 things on the canvas. The address is then cleared, so reloading does not open it twice. With work already saved, the link added a tab and changed nothing else. This needed a storage change: V1 kept everything under one key, so a second window would have overwritten the first. Each factory now has its own key, tested with two windows open. Saved V1 factories moved over as two tabs, and V1's key is left in place.

**A bug the round-trip test found.** Links dropped trailing default values to save space, and "item number 0" counted as a default, so any link carrying the first item in the list was lost. Fixed before it was ever shared.

**Tests** (`tests/share.test.js`, 2,309 checks): 120 random factories with splitters, outposts, notes and HTML in every name come back identical from a file and from a link, with the same totals. Refused with a plain message: empty, cut short, not compressed, wrong game, newer version, 6,000 machines, and a small link that unfolds to 40 MB. 400 links with one wrong letter and 400 with scrambled contents never threw an error, and whatever opened could be solved. In the browser `<img onerror>` in a note and `<b>` in names stayed text.

**Not checked:** the *Open a file* picker itself, because the headless browser has no file dialog; the function behind it is tested. Copying to the clipboard was checked with a stand-in for the browser's clipboard.

Screenshots: `docs/screenshots/v2-helpers.png`, `v2-saved-picture.png` (not in git, as before).

Verify: `npm test` (17 of 17 runs) and `npm run build` pass, with no console errors.

---

# Stage 4 — Coherence and verify

```
1. Walk through as a new user: open the app, build red science by hand, auto-build blue
   circuits, group one into an outpost, share it. Fix whatever is confusing or slow.
2. Compare with the Modeler's screenshots once more. List every remaining difference
   and whether it is deliberate.
3. Remove dead code, styles and unused exports. Check both themes, keyboard use, and
   the offline page.
4. Update NOW.md and README, with a new screenshot. Keep README's "Not modelled" list
   truthful.
5. Do not deploy. If the site is to be published, ask Charlie about the icons first
   (docs/DECISIONS.md).

Verify: npm test, npm run build and npm run offline pass. Report the walkthrough, the
difference list, bundle size and 200-node timings.
```

## Stage 4 Report

**1. Walkthrough** (Space Age, new profile). Red science by hand: search, pick it, then click each red icon and press Enter; six steps, one limit, 20 machines. Blue circuits: auto-built as 17 steps, grouped with G into one box, and shared as an 843 character link. No console errors. It turned up five things, all fixed:

- **The first recipe offered was a trap.** Clicking a red gear or plate icon in Space Age listed foundry casting first, which a new player cannot make yet. The item's ordinary recipe now comes first.
- **Players' names found nothing useful.** "Red science" and "blue circuit" are now searchable, with eight others (`names()` in `src/store.js`).
- **The shortcut sheet was broken.** It showed `[object HTMLElement]` instead of the keys. This went out in Stage 3, whose report said "?" lists the shortcuts; I had only checked that it opened. The cause was in `h()`, now fixed there, and checked by reading the sheet.
- **The totals covered the selection panel** when the panel moved to the left. They now sit beside it.
- **Good news looked like an error.** "Link copied" was red; only real errors are now.

**2. Compared with the Modeler's eight store screenshots.** The box, white strip, red and green icons with the amount outside, curves with an icon and number, dark theme and loops all match. One difference was fixed: a limit is now bold when reached and thin when not. What remains:

| Difference | Deliberate? |
|---|---|
| Splitters take two in and two out; theirs go three ways and merge freely | Yes, that is Factorio's splitter |
| Mines and pumps count machines; theirs count parts per minute | Yes for now; V3 adds rates |
| No "sink" box that swallows several items; spare output stays green | Yes, Factorio has none |
| Outposts show their name and power, not a factory symbol | Yes, several can be told apart |
| Belts beside each rate, "needs a limit" in an empty strip, a priority link drawn thick with "1st" | Yes, additions |
| No straight or right-angle links, and labels cannot be moved | No, planned for V3 |

**3. Clean-up.** A scan of every export, import and style found one unused constant and 11 exports used only in their own file; all removed. What is left exported only for tests: `pack`, `unpack`, `moduleEffect`. Both themes, a 420 px window and the offline page opened as a file all work; the offline page loads nothing from elsewhere, and says that its share links only work on this computer. By keyboard alone: add, limit, round up, write a note, select all, group, undo, shortcuts.

**4. Docs.** `NOW.md` and `README.md` rewritten where V2 changed them. README's screenshot, `docs/screenshot.png`, shows a build without the icons, because pictures with Wube's art stay out of git. "Not modelled" gained belt layout. **5.** Nothing was deployed; the icon question is still Charlie's.

**Size.** 295 kB of script, 73 kB compressed; offline page 1,267 kB, icons included.

**200 nodes, 311 links:** solving takes 4 ms (worst 8.5), a typed digit 24 ms (worst 34), and panning and dragging hold 60 frames a second (worst frame 16.8 ms, headless browser). As a link: 3,742 characters.

**Not from this log.** The V3 plan, its ledger row and the "Modeler's rates" entry in `docs/DECISIONS.md` were written by someone else while Stage 3 was running, and `git add -A` swept them into `stage3v2`. They are planning text and were left as they are. The V4 plan arrived the same way and is not committed here.

Verify: `npm test` (17 of 17 runs), `npm run build` and `npm run offline` pass.

---

# After These Stages
- The app does what Satisfactory Modeler does, in a browser, plus auto-build and sharing.
- Deferred on purpose: blueprint export, quality-upgrade maths, mods, accounts.
- Open decision for Charlie: whether game icons ship on a public site.
