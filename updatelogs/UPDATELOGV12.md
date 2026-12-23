charlie

# Factorio Modeler — Planets 2/2: The spaceport, and Auto-build across planets
# Work on one stage at a time. Do NOT combine stages.

---

## Context
**V11 must be finished and merged first.** Read `NOW.md` and V11's Stage 4 report. A factory can already hold several planets, each an outpost with its own planet, with joined tabs, a badge and links between them. **Do not redo any of that.**

**A Spaceport = the place on a planet where goods from other planets arrive or leave.**

Last log of the set. Ask for something like promethium science, and Auto-build makes a section on each planet it needs, joined by spaceports. It does **not** plan rockets, ship routes, travel time or spoiling on the way.

## Decisions
- **Nauvis is home** unless the user picks another planet. What can be made there is made there.
- **Each other item is made on a planet that can make it**, choosing the one that adds the fewest new planets, then the one that brings in the least.
- **The user sees the plan before it is built** and can move an item to another planet or mark it as supplied from elsewhere.
- **A spaceport is a view of links that cross planets**, not a new kind of machine. `src/flow.js` stays unaware of it.
- **Rates only.** Rocket launches may be shown as a count if the data has the figures; otherwise leave them out and never guess.
- Medium feature: three stages.

---

# Stage 1 — Plan over several planets

```
1. New planner code with no page code, beside src/autobuild.js: takes an item, a rate and a
   home planet, and gives what each planet makes and what is sent where.
2. Call the existing solve() per planet. Do not write a second solver.
3. Follow the decisions above for where things are made. Fluids do not travel unless
   barrelled.
4. Items that two planets need from each other must not loop forever. If there is no
   answer, say which item is the problem.
5. The same question always gives the same answer.

Verify: npm test and npm run build pass. Test every item with a recipe from a Nauvis home:
each has a plan or a named reason why not, and the balances hold on every planet. Work
promethium science, quantum processor and railgun by hand and report the working. Compare
which planet makes what with the wiki or player guides, and note differences.
```

## Stage 1 Report

_Pending._

---

# Stage 2 — The spaceport, and building it all

```
1. Goods crossing planets are drawn arriving at and leaving from a spaceport at the edge of
   each section, listing item, rate and the other planet.
2. Clicking a spaceport entry opens the other planet's tab at the machines that send or
   receive it.
3. Auto-build shows the split before building: one line per planet with what it makes and
   sends. Items can be moved to another planet or marked as supplied.
4. "Build it" makes the sections, links and tabs in one step that one undo takes back. It
   uses sections that already exist instead of adding a second one for the same planet.
5. A red input on one planet offers "Bring it from" the planets that can make it.
6. An item that needs only one planet works exactly as before.

Verify: npm test and npm run build pass. In a browser, from a fresh start, build promethium
science at 60 a minute, follow a spaceport link both ways, and undo it. Report screenshots.
```

## Stage 2 Report

_Pending._

---

# Stage 3 — Totals per planet, and finish

```
1. The stats sidebar can show one planet, with what it sends and receives. Totals for
   everything equal the sum of the planets and never count shipped goods twice.
2. Raw inputs work back on the planet where each thing is made.
3. Go through the set as someone new to Space Age: is it always clear where you are, where
   something comes from, and what to do next? Fix what is not.
4. Show Charlie, and suggest two or three Space Age players to try it before publishing.
5. Update NOW.md, README.md and docs/DECISIONS.md. Check V6 to V8 for anything that assumes
   one planet per plan, V8 above all, and fix the wording there.

Verify: npm test and npm run build pass. Test that per-planet totals add up on random
factories. Report the walkthrough and what changed in V6 to V8.
```

## Stage 3 Report

_Pending._

---

# After These Stages
- Freebuild carries on with V6.
- Left out on purpose: rocket and ship planning, travel time, spoiling in transit.
