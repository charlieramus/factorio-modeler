charlie

# Factorio Modeler — Freebuild 2/4: Follow the belts and pipes
# Work on one stage at a time. Do NOT combine stages.

---

## Context
**V5 must be finished and merged first.** Read `NOW.md`, then "Freebuild and FBE" in `docs/DECISIONS.md`. V5 opens blueprints in build tabs, draws them, and finds placement mistakes in `src/check.js`. **Do not redo any of that.**

**A Trace = which items can be on each lane of each belt and which fluid is in each pipe, and how they got there.**

Log 2 of the Freebuild set. It finds mistakes in what is connected to what. It does **not** work out how fast anything moves (V8) or allow editing (V7).

## Decisions
- **We trace what can arrive, not when.** No ticks and no moving items.
- **Lanes are separate from the start.** Left and right lanes carry different things, and adding that later would mean a rewrite.
- **Things from outside are normal.** A belt that starts at nothing is an *entrance*, not a mistake. Its contents are unknown until the user says or the trace can tell.
- **Unknown never makes an error.** It may give "needs iron plates from this belt".
- **Tracing lives in `src/trace.js`** with no page code. V8 builds on its output, so the shape it returns matters.
- **Behaviour comes from the wiki or the game**, with the source noted in `docs/DECISIONS.md`.
- Large feature: four stages.

---

# Stage 1 — Belts, lane by lane

```
1. New src/trace.js turns a build into a network of belt lanes: straight belts, curves,
   side-loading, undergrounds, splitters, and loaders where the data has them.
2. Get right: a belt fed from one side only is a curve, but with a belt behind it that is
   side-loading. Side-loading fills only the near lane. An underground's entrance and exit
   each block one lane when side-loaded.
3. Splitters keep lanes apart, and honour filters and priorities.
4. Join plain runs into single segments that remember their buildings, so large builds
   stay fast. Loops must finish.
5. Mark entrances and exits.
6. Selecting a belt highlights everything upstream and downstream, in two ways that
   differ by more than colour.

Verify: npm test and npm run build pass. Test each case above in all four directions,
plus a loop and a 4-to-4 balancer. Report the 5,000-building trace time, aiming under
50 ms. List for Charlie any case the sources do not settle, to try in the game.
```

## Stage 1 Report

**Items 1 to 5 were built early on `freebuild-spike`.** Item 6, highlighting, came with this commit.

**Highlighting:** selecting a belt outlines everything before it with dashes and leaves it empty, and fills in everything after it with a solid outline. The panel has the same two signs with the number of pieces, or "Starts here" and "Ends here". `beltsOf()` in `src/trace.js` traces a build once, and `lineOf()` in `src/buildside.js` gives the two lists. Looked at in the browser on a public 4-to-4 lane balancer.

`src/trace.js` returns a graph with one node for each lane of each belt piece. Its opening comment describes the shape, which V6 stage 2 and V8 build on. Plain stretches are joined into runs that keep their order, because something dropped halfway along must not reach the belts before it.

**Tests** (`tests/trace.test.js`): each case in item 2 and 3, a loop, a loop with a way in, gaps, belts head on, and four belts to four through splitters, all facing four ways. The four-to-four test checks that every input reaches every output on its own lane. It does not check that the split is even.

**Real blueprints:** first 28 public ones with 972 belt pieces, where all 116 underground ends found their partner. Now 371 more, from the books of raynquist and deniszholob on GitHub, with 72,085 belt pieces, most of the balancers from 2.0. 12,894 underground ends found their partner and 284 did not. The blueprints themselves are not in the repository.

**5,000 buildings trace in about 22 ms**, under the 50 ms aimed for.

**For Charlie to try in the game:**
1. Put two basic undergrounds in a line, 4 tiles apart, so they join. Then place a third one between them, facing the other way. Does the pair break? We say yes.
2. Loaders are hidden in the normal game, so only a modded blueprint would show whether we turn them the right way.

---

# Stage 2 — What is on each belt

```
1. Work out what each inserter and mining drill can move: a machine's outputs onto a belt,
   a belt's items into a machine that wants them, chests, machine to machine, burner fuel,
   and labs. Honour inserter filters.
2. Inserters drop on the far lane, seen from the inserter. Take the exact point from the
   layout data, including for long and turned inserters.
3. Spread items through the lanes until nothing changes. Keep how each item got there.
4. The user can say what enters at an entrance or sits in a chest, saved with the build
   and undoable. Otherwise suggest what the machines downstream need, clearly marked as a
   guess, with one click to accept.
5. Selecting a belt shows what each lane carries and where it came from.

Verify: npm test and npm run build pass. Test a red science build, smelting columns with
ore and coal sharing a belt, direct insertion, and a filtered splitter. Report the lane
contents of one real blueprint beside what the picture shows.
```

## Stage 2 Report

**`carry()` in `src/trace.js`** works out which items can be in each place: a lane of a belt, what a machine takes in or gives out, a chest, or a spot of ground between two inserters. Every item keeps the ways it got there, so `path()` gives the shortest way and `origins()` everything it can have come from.

**What moves things:** inserters with their filters (whitelist, blacklist, and 1.1's filter inserters), drills, recyclers that drop by themselves, loaders, lab to lab, over bare ground, and into machines only what the recipe, the furnace or the fuel slot takes. The build's own game decides the recipe where the two differ.

**Lanes** come from the drop point in the layout data. Along the middle of a belt things go right, and on a bend to its inside, as the [wiki](https://wiki.factorio.com/Inserters) says.

**What is unknown** is followed as "something from source 3", through furnaces too. A way in is a belt that starts at open ground. One that starts right behind another belt, or in line with one across a gap, is not: nothing can come from there. Stage 4 needs that to find a belt turned the wrong way. Drills on the same belts count as one source.

**The guess** shares out what the machines lack over the unknown sources, the most wanted first, and works back through furnaces: gears from a furnace line give "coal and iron ore". It is marked Guess, with a button for one and one for all.

**Saying it:** select a belt that starts at the edge, a chest, a drill or an inserter at a track. What is said is kept as `said` in the build, by spot, and undo takes it back. Trains and drills were not asked for but need the same thing.

**In the app** (`src/carried.js`): lane contents with where each item is from, what a chest holds, what a machine gets and lacks, and a "Comes in from outside" list in the sidebar.

**Tests** (`tests/carry.test.js`, 175): red science, smelting with ore and coal on one belt, direct insertion, filtered splitters and inserters, bends, drills, loaders, a loop, and more, all facing four ways.

**A real one:** the red and green science build from deniszholob's book, 244 buildings. The app guesses copper plates and gears on the lower belt, inserters and belts on the upper one. The belt between the rows then carries red science on its left lane, from 10 machines, and green on its right, from 12. The picture shows 10 red ones below it and 11 green ones above, with the twelfth at the end of the lower row, and inserters drop on the far lane, so this is right.

**All 401 real blueprints** trace without trouble. 5,000 buildings take about 30 ms. The slowest is a 128-to-128 balancer with 7,315 pieces and 256 unknown lanes, 0.3 s.

**Left out:** quality, so a filter for rare plates counts as one for plates. Power, speed and circuits are not looked at, so a filter set by circuit lets everything through.

---

# Stage 3 — Pipes and fluids

```
1. Trace pipes, undergrounds, tanks, pumps and machine connections into fluid networks,
   from the connection points in the layout data. Pumps are one-way, and their two sides
   are separate networks.
2. A machine's recipe decides which fluid uses which connection. Honour mirrored machines
   from 2.0 blueprints.
3. Name each network's fluid from what makes it, or let the user say, as for entrances.
4. Problems: two fluids in one network; a fluid input joined to nothing; an output joined
   to nothing, which stops the machine; a connection facing a neighbour that has none.
5. Selecting a pipe highlights its whole network and names the fluid.

Verify: npm test and npm run build pass. Test a refinery and chemical plant block in all
four directions and mirrored, a pump between networks, and two pipes that touch by
accident. Report one real oil blueprint, checked by eye.
```

## Stage 3 Report

**`plumb()` in `src/trace.js`** joins every fluid slot into networks: pipes, undergrounds, tanks, pumps, valves, machines, boilers, engines, fusion. A pump or valve has a network on each side and passes fluid one way. `endsOf()` gives a building's ends on the ground, mirrored or not, and the Pipe connections layer now shows mirrored buildings too.

**Which slot:** a recipe's fluids take the slots in order, except where the game's recipes name one. My first version also gave a lone fluid only the first slot, and called working plastic plants broken. Real blueprints showed that a lone fluid may use any slot on its side, so now it does. The counts are in `docs/DECISIONS.md`.

**Mirroring** was not certain from the documentation. Tried three ways on 283 mirrored machines from real 2.x blueprints: flipped left to right, no network holds two fluids; not flipped 26 do, flipped the other way 24.

**Naming:** from what makes it, through pumps, or said by the user on any pipe of the network. Otherwise a guess from what the machines on it want, in the same "Comes in from outside" list as belts.

**Problems:** two fluids in the same pipes (marked where they meet), a fluid that cannot get in or out, and a pipe end that points at a building with no connection there. A pipe that stops one to three tiles short of the next one is an error when nothing else fills it. Ends at open ground are only worth a look.

**Selecting a pipe** fills in its whole network and names the fluid. A machine lists each of its fluids and whether it comes in.

**Tests** (`tests/fluid.test.js`, 269, all facing four ways and mirrored): refinery with cracking plants, pumps both ways, two pipes that touch by accident, a missing pipe, undergrounds, steam, and more.

**One by eye:** "Starter-Oil-Refining" from deniszholob's book, 70 buildings. The refinery's three oils and the lubricant plant are read as the picture shows. The app reports one error, that the right cracking plant gets no light oil, and it is right: the pipe to ground below it is turned the wrong way, so its open end points away from the plant.

**All real ones:** 135 blueprints with fluids, 2,770 networks. The 2.x set gives no errors. The rest gives 11: the one above, and 10 in speed-run books whose parts are laid over each other and are not complete alone.

**5,760 buildings** take about 80 ms.

**Left out:** temperatures, how much flows, and fluid wagons, which count as unknown.

---

# Stage 4 — Connection mistakes, and verify

```
1. Add rules to src/check.js: a machine that can never get an ingredient, naming it; an
   output with no way out; an item on a belt that nothing downstream takes, which will
   clog it; a mixed lane feeding a machine that wants only some of it (worth a look); a
   burner with no fuel; the wrong science for a lab.
2. An ingredient that could come from an unknown entrance is not an error. List it as
   "needs from outside" with the belt it should arrive on.
3. Each problem says why in one sentence, such as "Copper only reaches the left lane, and
   this belt ends before the machine", and clicking it shows the path traced.
4. One mistake that breaks twenty machines shows once, at its cause, with a count.
5. Heat, spoilage, asteroids, circuits, trains and robots are not traced. Say so in the
   panel when a build uses them, and do not report machines that depend on them.
6. Walk through with /browse: open a good blueprint, then copies with one belt turned,
   one inserter reversed and one pipe removed. Fix whatever is confusing.
7. Update NOW.md, README and docs/DECISIONS.md. Remove dead code. Do not deploy.

Verify: npm test, npm run build and npm run offline pass. Every rule has a test that
catches it and one that stays quiet. Known-good blueprints give no errors. Report the
walkthrough with screenshots, any false alarms left, and 5,000-building timings.
```

## Stage 4 Report

**New rules in `src/check.js`** (`feeding()`): ingredient that never arrives, burner without fuel, lab without science, nothing takes the product, item that blocks a belt, and several items in one lane. Each is tested both ways in all four directions.

**When it is an error:** only with a cause to point at. A belt that does not run into the next one, a gap in a belt, an inserter turned round, a belt that ends too early. Without one it is worth a look. What may come from outside is never a mistake; that list is now called "Needs from outside".

**Shown once:** a turned belt gives one line, at that belt, such as "10 machines never get inserter or transport belt: this belt does not run into the next one". My first version gave up to four lines when a belt carried ore and coal; causes at one spot are now joined.

**Clicking a problem** outlines the piece and the machines it stops, and fills in the way it was followed. While that is shown the panel says "How it was followed" in place of before and after.

**Not followed**, and said in the sidebar when a build has them: heat, spoiling, asteroids, circuits, trains, robots. Machines that depend on them are left alone.

**Found on the way:** mirrored recyclers dropped on the wrong side in my trace, and inserters can pass fuel from boiler to boiler. Both are fixed; they gave 126 and 198 false cases in a trial.

**Older rules made quieter:** a single underground end is only worth a look unless its partner is clearly in line, and so is a building without power close to the edge.

**Walkthrough** with /browse, on "Science-RG" (244 buildings) and "Oil-Ref" (31) from deniszholob's book. The good copies: no errors. One belt turned, one inserter reversed, one pipe removed: one error each, at the right piece, no console errors. Changed after looking: the wording of the messages, and the legend while a way is shown. The screenshots show game icons, so they are not in the repository.

**One mistake at a time**, by script, about 20 of each kind on eight real blueprints: whole ones never gave an error. In Science-RG 21 of 24 reversed inserters gave an error and the other 3 something worth a look; belts turned, 11 of 20. The quiet ones are mostly belts that carry the product away.

**Errors left on real blueprints:**
- 35 of the 2.x set: 3 have one error each, down from 20. Two are inserters with nothing on one side. The third, the beacon mall, has a one-tile gap in a belt that may be left open for the player's own belt, so this may be a false alarm.
- 324 from the public books: 14 have errors. 103 of the 123 are buildings outside every pole's area, 77 of them in one marked "WIP". The rest are inserters with nothing there, underground ends that miss their partner, the refinery from stage 3, and one real gap in a belt.
- 77 speed-run overlays, which are not complete alone: 20 have errors.

So "known-good blueprints give no errors" holds for most, not all.

**Times** for 5,124 buildings: reading 17 ms, belts 9, what they carry 20, pipes 2, checking 17.

**Verify:** `npm test` (49 runs), `npm run build` and `npm run offline` pass. Not deployed.

---

# After These Stages
- Paste a blueprint and learn why it will not run, not only that something is off. This is worth showing people by itself.
- V7 makes builds editable, with these checks running live.
- Deferred on purpose: everything stage 4 step 5 lists as not traced.
- Left as they are: a turned belt on the way out is not reported, and temperatures, flow and fluid wagons are not followed.
