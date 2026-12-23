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

_Pending._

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

_Pending._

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

_Pending._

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

_Pending._

---

# After These Stages
- The app does what Satisfactory Modeler does, in a browser, plus auto-build and sharing.
- Deferred on purpose: blueprint export, quality-upgrade maths, mods, accounts.
- Open decision for Charlie: whether game icons ship on a public site.
