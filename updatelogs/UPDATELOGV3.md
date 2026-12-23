charlie

# Factorio Modeler — Rate targets, movable links, stats sidebar
# Work on one stage at a time. Do NOT combine stages.

---

## Context
**V2 must be finished and merged first.** Read `NOW.md`, then the "Modeler's rates, links and summary panel" entry in `docs/DECISIONS.md`. V2 stage 3 adds three things this log builds on: `limitFor()` in `src/doc.js`, the round-up toggle, and a totals panel. **Extend them, do not make second copies.**

**A Target = a node's limit typed as items per minute or second instead of as a number of machines.**
**A Waypoint = a label on a link, fixed to a spot on the canvas, that the link must pass through.**

This log adds targets, waypoints, link styles and a full stats sidebar. It does **not** add power generation, pop-out windows, or links that route themselves around machines.

## Decisions
- **A target is stored as a rate, not converted once.** Changing the machine, modules or beacons changes the machine count and keeps the rate.
- **Per minute or per second** is the switch already in the header. Stored rates stay per second.
- **Where we differ from the Modeler:** its rate mode also turns the calculated number into a rate. Charlie wants the machine count shown there, so typing a rate gives you machines.
- **Waypoints and styles are looks only.** `src/flow.js` never sees them, and they can never change a number.
- **Sidebar goes on the left**, the selection panel stays on the right.
- **Old saves, files and share links must still open.** Every new field is optional and validated in `clean()`.
- Large feature: four stages.

---

# Stage 1 — Targets: type a rate, get machines

```
1. Give each recipe node a mode: Machines (as now) or Rate. Switch it from the
   selection panel and from a small control on the node itself.
2. In Rate mode the bottom strip takes items per minute or second and shows the
   unit. The number under the machine shows how many machines that needs.
3. If a recipe has several outputs, the user picks which one the rate is for. The
   default is the first output. Show that item's icon beside the rate.
4. Store the item and the rate on the node, and work out the machine limit from them
   whenever the factory is solved, reusing limitFor(). A target is still a cap that
   pushes: if inputs fall short, show the real machine count and say it is held back.
5. Switching mode keeps the factory the same size. A blank strip still means no limit.
6. Make V2's round-up work here: it raises the rate to what whole machines make, and
   turning it off restores the typed rate.
7. Settings gets "New machines use: machines / rate", and an "Apply to" action for
   everything, the open outpost, or the selection. Each is one undo step.
8. Auto-build puts the requested rate on its product as a target.
9. Cover copy, paste, undo, export and share links.

Verify: npm test and npm run build pass, with tests that a target survives a machine
and module change, for a multi-output recipe, for old documents, and for bad values.
Report machine counts for three recipes typed as rates, checked by hand.
```

## Stage 1 Report

_Pending._

---

# Stage 2 — Waypoints and right-angle links

```
1. Dragging a link's label anchors it there as a waypoint, and the link runs through it.
   Double-click a label to anchor it or, if anchored, to add another. Allow several
   per link: two must be enough to bend it at two separate points.
2. Remove a waypoint with Delete or from the link's panel, which also gets "Add
   waypoint" and "Reset path". Links from a node to itself need that button, because
   their label can sit behind the machine.
3. Every waypoint shows the item icon and rate, like the normal label.
4. Three styles: Curves, Right angles, Direct. A default in Settings, and an override
   per link. Curves pass smoothly through each waypoint, with no kinks.
5. Right angles draws only horizontal and vertical segments. It leaves an output and
   enters an input horizontally, including when the target is to the left, and never
   doubles back over itself at a waypoint.
6. Waypoints stay put when one machine moves, and move when both ends are selected and
   moved together. They snap to the same grid as machines.
7. Outposts: a link can be drawn at more than one level and one drawn wire can stand for
   several links. Keep waypoints per level, and make grouping and ungrouping leave
   no stray bends. Copy, paste, undo, export, share and PNG must all keep them.
8. Tidy clears the waypoints of the links it re-lays, in the same undo step.
9. Put the path maths in its own file with no page code.

Verify: npm test and npm run build pass, with tests that right-angle paths contain only
horizontal and vertical segments for random ends and waypoints, that every path passes
through its waypoints, and that waypoints change no number. With /browse, screenshot one
link in all three styles with two waypoints. Report drag timing at 200 nodes.
```

## Stage 2 Report

_Pending._

---

# Stage 3 — The stats sidebar

```
Turn V2's totals panel into a collapsible sidebar on the left.

1. A selector at the top: Everything, This outpost, or Selection. Every section obeys it.
2. Power: "Average" (as calculated) and "Full steam" (every placed machine, rounded up,
   running flat out). List use per machine type, largest first. Count beacon power, which
   is left out today; state in the UI how shared beacons are treated. Show fuel burned
   separately from electricity.
3. Output, with a switch:
   - All items: everything made, including what is used up inside.
   - Net: only what leaves, meaning the product and by-products. This is spare output
     plus what links carry out of the chosen scope.
   Show both numbers per row in All items, so gross and net can be compared.
4. Inputs: what nothing supplies, what links bring in from outside the scope, and what
   is mined or pumped, each labelled.
5. Machines: how many of each to build, rounded up per node.
6. Cost to build: the items needed to craft those machines, their modules and beacons.
   One crafting step deep, from the game data, using the ordinary recipe and never a
   recycling one. List anything without a recipe as itself.
7. Splitters pass items on and make nothing, so never count them as output.
8. Rates follow the header's per min / per sec switch. Sections collapse and remember it.
   Clicking a row highlights its nodes.
9. The selection panel jumps left near the right edge today. It must never cover the
   sidebar. On narrow windows the sidebar opens over the canvas and closes again.

Put the sums in a file with no page code.

Verify: npm test and npm run build pass. For random factories, scopes and nested
outposts, test per item that made + brought in = used + sent out. Report golden example
A's full sidebar, and a cost to build checked by hand.
```

## Stage 3 Report

_Pending._

---

# Stage 4 — Coherence and verify

```
1. Walk through with /browse: ask for 60 red science a minute as a target, bend a link at
   two points, switch it to right angles, then read power, net output and cost to build
   in the sidebar. Fix whatever is confusing.
2. Open a file and a share link made before this log. Nothing may change or be lost.
3. Check that the node, the selection panel and the sidebar never disagree on a number.
4. Check both themes, keyboard use, narrow windows and the offline page. Add the new
   actions to the "?" sheet.
5. Remove dead code and styles. Update NOW.md, README and its screenshot, and add this
   log's own decisions to docs/DECISIONS.md.
6. Do not deploy.

Verify: npm test, npm run build and npm run offline pass. Report the walkthrough,
screenshots, bundle size and 200-node timings with the sidebar open.
```

## Stage 4 Report

_Pending._

---

# After These Stages
- You can plan from the rate you want, lay links out neatly, and read the factory's cost and power in one place.
- Deferred on purpose: net power, because the data has boilers and reactors but no turbines, engines or solar panels, so only use is known.
- Also left out: cost to build down to raw ore, reordering a machine's inputs and outputs, and popping the sidebar out into its own window.
