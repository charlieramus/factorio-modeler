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

**Done.** `npm test` (39 runs) and `npm run build` pass.

**What there is now.** `spread(D, settings, { item, rate, home, given, at, last })` in `src/spread.js`, with no page code. It gives a part for each planet (the planner's own result, what is sent, what comes in), or an error that names an item. `at` holds what the user moved, `given` what is supplied. It decides only *where*; `solve()` decides *how*, once per planet.

**How it decides**
- What a planet can make from its own ground it makes itself. Any other solid thing is flown in finished, not as ore.
- The smallest set of planets that can do it is used, then the one that ships the least. An item is made where the least has to be brought in, home first.
- Fluids never travel. Things flown in are never put in a recycler.
- The product follows the same rule as its parts. Holmium plates are made on Fulgora alone; before, Auto-build made them on Nauvis from flown ore.

**Every item, from a Nauvis home.** 303 plans, 24 of them over several planets, nothing left coming from nowhere. The 6 without a plan are the known ones (wires, two remotes, fusion plasma), each named. The balance on each planet is worked out again from the bare recipes. Items made on Nauvis alone match the old plan row for row. The slowest item took 0.36 s with the tests running side by side.

**Loops.** Eggs on Nauvis need bioflux from Gleba, and that settles. If a circle does not settle the message names the item. None of the 303 items or the 81 moves tried does that.

**By hand**, for 1 a second, no modules. An electromagnetic plant gives 1.5 processors a craft.

| Product | Made on | Sent there, per second |
|---|---|---|
| Quantum processor | Aquilo | 1 / 1.5 = 0.667 each of processing units (Nauvis), tungsten carbide (Vulcanus), superconductors (Fulgora), carbon fibre (Gleba); 1.333 lithium plates are made there from 0.267 holmium plates, and 0.013 more go into the coolant |
| Railgun | Aquilo | 20 quantum processors made there take 13.333 of each part; 10 more superconductors make 23.333; 10 tungsten plates |
| Promethium science | Space platform | 10 a craft from 10 eggs, 1 processor and 25 chunks: 1 egg (Nauvis) and 0.1 processors (Aquilo). Aquilo takes a tenth of the first row. Gleba sends 0.033 bioflux for the spawners |

**Against the [wiki](https://wiki.factorio.com/Promethium_science_pack).** It agrees: promethium science only on a platform, from something of every planet; eggs only on Nauvis; [lithium](https://wiki.factorio.com/Lithium) only on Aquilo with holmium plates shipped from Fulgora; carbide on Vulcanus, superconductors on Fulgora, carbon fibre on Gleba. Differences:
- Players may also make quantum processors on the platform. We make them on Aquilo, because their coolant is made there.
- Players often bring the chunks to the eggs, because eggs spoil in 30 minutes. We do not plan spoiling.
- Speed module 3 and artillery come out wholly on Vulcanus. Many would ship the tungsten home. Stage 2 lets the user move them.

**Found on the way.** `solve()` could run a recipe without counting its ingredients when all it made was already supplied, such as uranium-238 left over from enriching. Fixed, with a test that fails without the fix. The solver's rules for what can run are now `usable()` and `reach()`, shared with the new planner.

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
