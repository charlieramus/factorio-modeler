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

**Built.** A recipe node can count its limit in machines, as before, or as a rate of one output. In Rate mode the node stores `aim` (the item) and `rate` (per second) and has no `limit`; `capOf()` in `src/flow.js` turns them into a machine limit on every solve through `limitFor()`, which moved there from `src/doc.js` because the engine now needs it.

- **On the node:** the strip has a button at its left end. It shows `×` for machines or the item's icon for a rate, and clicking it (or `M`) switches. The unit is at the right end. The count under a target that falls short reads "0.03 of 4", and the panel names the input holding it back.
- **In the panel:** "Count" offers machines or any output, and "At most" is the same number as the strip. These replace V2's "Set the limit" fields, which converted a rate once and forgot it.
- **Switching** goes through `countBy()` in `src/doc.js`: 2,314 limits in 200 random factories were switched to rates, to another output and back, with every count unchanged.
- **Round up:** a rounded target always runs the next whole number of machines, and still does after its machine changes. Turning it off restores the typed rate.
- **Settings:** "New machines use" and "Apply" for everything, the open outpost or the selection, one undo step each.
- **Auto-build** puts the asked rate on the product. A product that also feeds itself (such as kovarex) gets its gross output instead, because a target counts everything made.
- **Files and links:** factories with a target are written as version 2. Those without are still written as version 1, so older copies can open them. Both versions open here.

**Checked by hand** (per minute): 60 red science = 5 s x 60 / 60 / 0.75 = 6.67 assembling machines 2; 150 iron plates / 37.5 = 4 electric furnaces; 450 copper cable / 180 = 2.5 assembling machines 2. The app gives the same.

**Verify:** `npm test` passes, 18 runs in 11.4 s, with a new `tests/target.test.js` (machine, module and beacon changes, three outputs of advanced oil, old documents, eight bad values). `npm run build` passes, 298.39 kB of JS. Walked through with `/browse`: auto-build at 60, switch, held back, per second, apply to everything, undo. No console errors.

**Left for stage 3:** the selection panel still covers the right-most node after an auto-build.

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

**Built.** Path maths is in the new `src/paths.js`, with no page code. `trace()` takes the two ends, the waypoints and a style and returns the path, its legs and the middle of each leg.

- **Waypoints:** dragging a label anchors it. Double-clicking one adds another halfway along the next stretch. The selected waypoint can be removed with Delete, nudged with the arrow keys, or removed from the link's panel, which also has "Add waypoint", "Reset path" and "Delete link". Every waypoint shows the icon, rate and belts.
- **Styles:** Curves, Right angles and Direct, with a default in Settings and an override per link. Right angles are found by a small search that counts each turn as extra length and never allows a step back the way it came.
- **Moving:** waypoints stay when one machine moves and travel when every visible end moves, by mouse or arrow keys.
- **Outposts:** a link stores waypoints per level, as `bends: { level: [[x, y]] }`. Grouping and ungrouping carry along those of links wholly inside. A wire that still stands for the same links keeps its waypoints; one that now stands for different links goes back to its plain shape. `prune()` drops waypoints for any level where the link is not drawn.
- **Tidy** clears the waypoints of links it re-lays, in the same undo step. **Inserting a splitter** shares them between the two halves. Copy, undo, files, share links and the PNG keep them; share links with styles or waypoints are version 2.

**Spec choice:** a link that ends outside the open outpost can be bent too, and then ends at its last waypoint.

**Found by the tests:** a waypoint exactly on a port or on another waypoint let a right-angle path turn back unseen. Fixed.

**Verify:** `npm test` passes, 23 runs in 14.6 s. The new `tests/paths.test.js` checks 20,000 random links (about 126,000 square segments: none slanted, none doubling back, ends always horizontal, every waypoint passed, no kinks in curves) and 250 random factories with nested outposts, where 2,645 bent wires changed no number. `npm run build` passes, 307.41 kB of JS. With `/browse`, one link with two waypoints was captured in all three styles (`.gstack/browse-reports/v3/s2-curve.png`, `s2-angle.png`, `s2-direct.png`, not in git because they show the icons). Pointer input there was simulated events, not a physical mouse.

**Drag timing, 200 nodes and 289 links** (script time per move, median; frames stayed at 16.5 to 16.7 ms median in every case):

| Style | One machine | All 200 |
|---|---|---|
| Curves | 0.2 ms | 3.0 ms |
| Right angles | 0.3 ms | 3.9 ms |
| Right angles, two waypoints on every link | 0.6 ms | 2.7 ms |

The last case first ran at 50 ms a frame. Links that move as a whole are now slid along instead of worked out again.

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

**Built.** V2's totals panel is replaced by a sidebar docked at the left (`src/side.js`), with all the sums in `src/stats.js`, which has no page code. Open or close it with `I`, its × or the Stats button at the bottom left.

- **Scope:** Everything, This outpost or Selection. Every section obeys it, and the selection panel now takes its numbers from the same function.
- **Power:** Average and Full steam, in total and per machine type. Fuel is listed separately as "Burned as fuel, not electricity".
- **Beacons** are counted now: 480 kW each, one sixth less per quality level (480, 400, 320, 240, 80 kW on the [wiki](https://wiki.factorio.com/Beacon)), always on. Each machine is counted with its own beacons, so shared ones are overcounted; the sidebar says so. A node's own power includes them too, so all places agree.
- **Output:** All items (made and net side by side) or Net. **Inputs** are labelled "Nothing supplies this", "Linked from outside" or "Mined or pumped here". Mined items are listed there and not under All items.
- **Machines** and **Cost to build** round up per node. Cost uses the recipe named after the machine, never recycling, one step deep, and includes modules, beacons and the modules in the beacons.
- **Clicking a row** outlines its nodes in orange and leaves the selection alone, because the Selection scope may be counting it.
- **Selection panel:** it is placed inside the canvas area, so it cannot reach the sidebar, and Fit leaves room for it. That also fixes the panel covering the last machine after an auto-build.
- **800 px or narrower:** the sidebar starts closed, opens over the canvas, and closes with ×, Escape or a row click.

**Golden example A, whole sidebar** (per minute, with Satisfactory's machines and building costs):

| Section | Numbers |
|---|---|
| Power | 35.14 MW average, 43 MW full steam: constructors 14.29 / 20, assembler 12.86 / 15, smelters 8 / 8 |
| All items, made / net | screws 85.71 / 0, ingots 60 / 0, rods 17.14 / 0, plates 14.29 / 14.29, rotors 3.43 / 3.43 |
| Net | plates 14.29, rotors 3.43 |
| Inputs | ore 60, nothing supplies it |
| Machines | 5 constructors, 2 smelters, 1 assembler |
| Cost to build | 50 cable, 18 reinforced plates, 16 wire, 10 rods, 4 rotors |

**Cost checked by hand:** 1.5 assembling machines 3, each with 4 speed modules and 2 beacons of speed modules, is 2 machines, 16 modules in all and 4 beacons. That is 4 assembling machines 2, 8 speed modules (for the machines themselves), 160 green and 160 red circuits, 40 steel and 40 copper cable. The app gives the same.

**Verify:** `npm test` passes, 24 runs in 19.1 s while a browser check ran beside it. In the new `tests/stats.test.js`, 15,710 item balances hold over 1,962 scopes of 400 random factories, 1,210 of them with links across the edge. Made + mined + brought in + missing = used + spare + sent out. `npm run build` passes, 313.00 kB of JS. With `/browse`: scopes, highlight, panel position, beacons, fuel, and a 480 px window; no console errors.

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

**Walkthrough** with `/browse`, once on the dev site and once on the offline page opened as a file: Auto-build, "automation sci", Enter, 60, Enter. Six nodes appear with the product's limit held as 60 /min. Dragging the iron plate label bends the link, double-clicking the waypoint adds a second, and Settings switches the lines to right angles. The sidebar reads 3.16 MW average, 3.61 MW at full steam, net output 60 red science, 17 machines, and a cost to build led by 60 iron plates, 60 steel and 60 stone bricks.

**Fixed:** the power total was shown twice, in the heading and right below it. The heading now shows it only when the section is collapsed.

**Old files and links:** 200 random factories (4,022 nodes, 5,164 links) were written as links and as files by the code on `main` before this log. All open here with the same document and the same numbers for every node and link. One such link was also opened in the browser.

**Numbers agree:** 65 comparisons of power and machine count between the selection panel and the sidebar, over every node and outpost of three auto-built factories with a beacon and an outpost added. None disagree. Both read the same results the nodes are drawn from.

**Also checked:** both themes; Tab, Enter and `I` in the sidebar; Escape at 480 px; 375 px wide with nothing running off the page; the offline page. No console errors. The "?" sheet lists `M`, `I` and dragging a link's label.

**200 nodes, 289 links, sidebar open,** time per frame while dragging:

| | One machine | All 200 |
|---|---|---|
| Curves | 16.5 ms | 16.7 ms |
| Right angles | 16.6 ms | 16.7 ms |
| Right angles, 2 waypoints on every link | 16.7 ms | 16.8 ms |

These are medians; the slowest 5% take up to 19.5 ms. Letting go takes 29 to 40 ms, or 105 ms in the last case.

**Size:** 313.01 kB of JS (79.69 kB gzipped), from 295.28 kB before this log. The offline page is 1,286.79 kB.

**Clean-up:** the old totals panel and its styles went in Stage 3. A search for unused imports, exports and styles found none. `NOW.md`, `README.md` with a new screenshot, and `docs/DECISIONS.md` are updated.

**Verify:** `npm test` passes, 24 runs in 16.5 s. `npm run build` and `npm run offline` pass. Nothing is deployed.

**Note on `stage3v3`:** it also holds V5 to V8, their ledger rows and the "Freebuild and FBE" decisions. They were written to the folder while Stage 3 was being built and were picked up by `git add -A`, unchanged. They are not part of this log's work.

---

# After These Stages
- You can plan from the rate you want, lay links out neatly, and read the factory's cost and power in one place.
- Deferred on purpose: net power, because the data has boilers and reactors but no turbines, engines or solar panels, so only use is known.
- Also left out: cost to build down to raw ore, reordering a machine's inputs and outputs, and popping the sidebar out into its own window.
