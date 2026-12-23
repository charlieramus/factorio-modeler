charlie

# Factorio Modeler — Freebuild 4/4: Does the build make what the plan promised?
# Work on one stage at a time. Do NOT combine stages.

---

## Context
**V7 must be finished and merged first.** Read `NOW.md`, then "Freebuild and FBE" in `docs/DECISIONS.md`. Plans know how many machines are needed. Builds know what is on the ground and what is joined to what (`src/trace.js`). Nothing connects them, and builds show no rates. **Do not redo any of that.**

**A Bottleneck = the first belt, inserter or machine that stops a build from making more.**

Last log of the Freebuild set. It works out what a build really makes and compares it with a plan. It does **not** turn a plan into a finished blueprint, or simulate the game tick by tick.

## Decisions
- **Steady running only:** what the build makes once belts have filled. Warm-up is ignored.
- **Machine speeds come from `configure()`** in `src/solver.js`, with modules and beacons as placed, so plans and builds agree.
- **Belts are not links.** `src/flow.js` shares equally, but on a real belt the first machine takes first. Reuse its parts only where tests show the same answer.
- **Inserter speeds are estimates** and are labelled so. Hand size bonus is a setting, as research is.
- **A build stands on one planet, a plan may use several** (V11, V12). So a build is linked to one planet of a plan, or to one outpost, in the same browser. With one planet that is the whole plan. The link never changes either one. `onSite()` in `src/place.js` gives the machines of one planet, `flown()` in `src/stats.js` what it sends and receives.
- **A blueprint does not say its planet.** A linked build takes it from the plan. Otherwise the user can pick one, Nauvis at first.
- Large feature: four stages.

---

# Stage 1 — How fast it runs

```
1. New src/throughput.js, no page code: takes a traced build and gives the steady rate of
   every machine, inserter, belt lane and entrance.
2. Beacons act on the machines their area really covers. Belts have a limit per lane,
   splitters share as the game does, with priority and filters.
3. Inserter speed comes from the layout data and hand size. Compare it with the wiki's
   tables for chest to chest and chest to belt, and note the difference.
4. Entrances supply a full lane unless the user types a rate. Exits take everything. Goods
   from another planet are entrances too, and goods for one are exits.
5. Fluids are treated as unlimited within one network, unless the sources give a simple
   limit. State this in the app.
6. Loops must finish. If an answer does not settle, say so and never show a wrong number.

Verify: npm test and npm run build pass. Test hand-worked examples: a smelting column on
one full belt, red science at 45 per minute, one slow inserter, a beaconed row, and too
little ore. Report the working, and three small builds for Charlie to time in the game.
```

## Stage 1 Report

**The app can now work out how fast a build runs.** Nothing shows the numbers yet, that is stage 2. The rules are in `src/throughput.js`, with no page code: the steady rate of every machine, inserter, belt lane, way in and way out, and why each machine is not running faster.

**How it works:** every place where two things join holds an offer (the most that could come) and an ask (the most that could be taken), and the smaller one flows. These are swept over the build until they stop changing. A belt serves whoever comes first, so nothing of `src/flow.js` could be reused.

**Worked by hand, all in `tests/throughput.test.js`:**

| Build | Working | Result |
|---|---|---|
| Smelting column, one full belt | A stone furnace makes 1 plate in 3.2 s, 0.3125 a second. A lane of ore is 7.5 a second, enough for 24 furnaces | 24 of 26 run, 7.5 plates a second |
| Red science | 5 s a pack in five assembling machines 2 is 0.75 a second. The gear machine makes 1.5 a second, so it is half busy | 45 a minute |
| One slow inserter | 70 ticks a swing, one plate each: 0.857 a second. A gear takes two | 0.4286 gears a second |
| Beaconed row | 1.25 × (1 + 4 × 0.5 + 4 beacons × 1.5 × 0.5 × 2 modules × 0.5) = 7.5 times the speed, a gear is 0.5 s. A beacon further off adds nothing | 15 gears a second |
| Too little ore | 1 ore a second typed, for ten furnaces that could use 3.125 | 1 plate a second, the first furnaces full |

**Inserters against the wiki:** the chest to chest table comes out exactly, all 30 values. Chest to belt is within 2.5%, except the long-handed inserter: we say up to 4.3% more. The wiki has 1.2 a second there and the game's own turning speed gives 1.25. From a belt the wiki has no table for 2.x, so that is the least certain.

**On the page:** a build has its own Settings now: planet, inserter capacity, stacks on belts and mining productivity, and below them what the rates assume, with fluids moving without limit among them. A way in takes a typed rate for each lane, beside where you say what comes in. "per min / per sec" is there on builds too. A build with a typed rate or settings is saved in a new format 6; everything older opens as before.

**Loops and mixed belts:** every sweep ends, at the latest after 500,000 visits. When a part has not settled, or what goes in is not what is used, that part gets no numbers and says so. Of 193 real blueprints 175 settle completely. The other 18 are mostly large bases, belts with several things on them and belts in a ring. The two largest files tried earlier were not run again.

**Different from the plan:** labs have no recipe in the data, so they count 60 seconds for one of each pack. Boilers are taken to burn at full power. Both are said in Settings. New in the layout data, from the installed 2.1.28: turning speed, hand sizes and lab speed.

**Time:** 5,000 buildings in about 0.1 s. The worst real one, 7,391 buildings that never settle, took 4.8 s with five others running beside it, which is too long to do on the page while editing. Stage 2 has to deal with that.

**Checks:** all 53 test runs pass in 29.1 s, 357 new checks among them. The build passes: 572 kB, 166.9 kB zipped. In the browser (gstack's own headless one): opened red science, typed 30 a minute, saw 0.5 per second after switching, saw it saved, and undid it. No console errors.

**For Charlie to time:** three small builds at the end of `docs/TRY-IN-GAME.md`: 25.7 gears, 50 circuits and 51.4 plates a minute. Nobody has timed them in the game yet.

Screenshots, kept out of git in `docs/screenshots/v8/`: `settings.png`, `typed-rate.png`.

---

# Stage 2 — Show the bottleneck

```
1. A results panel for builds: what it makes, what it takes in, power, and what holds it
   back. Reuse V3 and V4's sidebar sections and the per minute or second switch.
2. Name the bottleneck plainly, such as "This inserter moves 50 plates a minute, the
   machine needs 90". Clicking it zooms there.
3. Say what the next bottleneck would be once this one is fixed, and the rate it allows.
4. A view that shades belts and machines by how busy they are, with numbers on hover and a
   pattern as well as colour.
5. Add rules to src/check.js: machine starved, machine blocked, belt full. Report the
   cause once, not every machine it affects.

Verify: npm test and npm run build pass. Test that fixing the named bottleneck raises the
output to the rate it promised. Report three real blueprints, with what each claims to
make and what we work out.
```

## Stage 2 Report

_Pending._

---

# Stage 3 — Plan beside build

```
1. Link a build to a plan, to one planet of a plan that uses several, or to one outpost.
   Deleting either one is safe.
2. Compare them, counting only the plan's machines on that planet: needed and placed by recipe, planned and real rates, modules
   and beacons that differ. Say it plainly: "Your plan needs 8 assemblers, you placed 6."
3. From the comparison, "Place" puts a missing machine in the brush with its recipe and
   modules already set.
4. "Start a build from this" on a plan or outpost makes a linked empty build with its
   to-place list open. On a plan with several planets it is for the planet that is open,
   and says so. What that planet receives and sends is listed beside it.
5. "Make a plan from this" on a build does the reverse: matching machines become one node,
   joined as the trace found, on the build's planet. Name anything that could not be
   carried over.
6. Changing either one updates the comparison.

Verify: npm test and npm run build pass. Test that a plan made from a build gives the
same machine counts, that a deleted partner breaks nothing, and that builds for two
planets of one plan are each compared only with their own. Report one plan built to
completion from its to-place list.
```

## Stage 3 Report

_Pending._

---

# Stage 4 — Coherence and verify

```
1. Walk through with /browse from the start: auto-build green circuits, start a build from
   it, place everything, fix what the checker finds, reach the planned rate, export. Then
   paste a blueprint found online and explain why it falls short. Fix whatever is
   confusing.
2. A first-time visitor should understand plans and builds without help. Fix names, empty
   tabs and the File menu until they do.
3. Check that plan, build, comparison and sidebar never disagree on a number.
4. Open plans, files and links made before V5, and one with several planets from V12.
   Nothing may change.
5. Check both themes, keyboard use, narrow windows, the offline page and the "?" sheet.
   Check the credits for borrowed code show in the app.
6. Remove dead code and styles. Update NOW.md, README, its screenshots and
   docs/DECISIONS.md. Draft the r/factorio post in docs/, following "Freebuild and FBE".
   Do not post it and do not deploy.

Verify: npm test, npm run build and npm run offline pass. Report both walkthroughs with
screenshots, bundle size, and timings at 200 nodes and 5,000 buildings.
```

## Stage 4 Report

_Pending._

---

# After These Stages
- One tool plans a factory, checks a layout and says why it falls short.
- Publishing waits on Charlie: the artwork decision, and the in-game checks from V7 and V8.
- Deferred on purpose: turning a plan into a finished blueprint, tick-by-tick simulation, trains, circuits and robots.
