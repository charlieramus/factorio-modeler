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

**A build now says what it makes, what it takes in, what power it uses and what holds it back,** at the top of its sidebar. The sections fold and copy like those of a plan, and the per minute or second switch works on them.

**The bottleneck is found by trying.** Every limit that is reached (inserters, belts, drills, machines, typed rates) is lifted in turn and the build worked out again. The one that brings the most is it, so the rate it promises comes from the same sums. When two are equally slow and only changing both helps, both are named. The one after it is found the same way. It reads "This fast inserter moves 150 copper cable a minute, the assembling machine 2 needs 180", then what would help, then "That allows up to 60/min". Clicking goes there.

**How busy** is a new tick beside the others: four steps, each with its own colour and pattern, for belts, inserters and machines. Pointing at a building, or moving the keyboard's cursor to it, gives the numbers, and so does its panel.

**Three new rules** in `src/check.js`: "Too little comes in", "Too little is taken out" and "Full belt". They are "worth a look", never errors. Only something whose change raises the output by 5% or more is reported, once, however many machines wait for it. A column with exactly as many furnaces as its lane feeds gets no remark.

**It runs beside the page** (`src/rates.worker.js`), because a large build takes seconds. The rates come first and the bottleneck follows. An edit never waits for it. The offline page does the same.

**Does it keep its promise?** `tests/results.test.js` has 53 checks. It makes the change that is named and compares: a slow inserter in, a slow one out, a full belt, too little ore, a slow machine. Every one reached the promised rate.

**Three real blueprints,** by Jepakazol, with all inserter research:

| Blueprint | Claims, a minute | We say |
|---|---|---|
| Red science, 175 buildings | 1,100 | 1,131.8 |
| Blue science, 545 buildings | 1,000 | 1,040.2 |
| Yellow science, 843 buildings | 1,000 | 458.2 |

Green (1,100, we say 1,105.6) and black (1,000, we say 1,034.3) from the same book agree too. **Yellow does not, and we do not know who is right.** It moves two kinds of circuit on one lane past one inserter, and our rule for mixed lanes is strict. For purple we give no number at all, because it does not settle.

**Found through these blueprints and fixed in the engine:** a foundry with its pipe on the second slot got nothing, and a fluid did not pass through an electromagnetic plant to the next one. Both are tested now. Of the 193 real blueprints of stage 1, 15 have a part that does not settle, where it was 18.

**Not done:** inserters, pumps and lamps are not in the power, as the data has no numbers for them. The section says so. A build with many products is looked into for one at a time, the most complex at first; choosing another is under Makes.

**Checks:** all 54 test runs pass in 28.7 s. The build passes: 683 kB, 208.6 kB zipped, 111 kB more than after stage 1, of which a part is the engine a second time for the background. In the browser (gstack's headless one): red science in the dark, light and narrow view, clicking a limit, pointing at a belt, the 1,100 red science, and the offline page opened as a file. No console errors.

Screenshots, kept out of git in `docs/screenshots/v8/`: `bottleneck.png`, `busy.png`, `narrow-light.png`.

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

**A build can now be linked to a plan, and says what is still to place.** The link can go to a whole plan, to one planet of a plan that uses several, or to one outpost. It is kept with the build's tab (`src/link.js`), in neither document, so it changes neither of them. Files and share links go without it.

**The comparison** is the first section of a linked build's sidebar (`src/compare.js`, `src/beside.js`): what the build makes beside what the plan asks for, then each recipe with "Your plan needs 8 assembling machines 2, you placed 6". Another machine, other modules, another quality or missing beacons are named. What is not in the plan has its own list. Only the plan's machines on that planet count, and what the planet receives and sends is listed below. The planet and the mining and recipe research of a linked build come from its plan.

**"Place"** puts the missing machine in the hand with its recipe, modules and quality set. There is a button for a missing beacon too.

**"Start a build from this"** is in the sidebar of a plan, in the panel of an outpost and under File. With several planets it says "Start a build for Aquilo", and the build says that the others need their own.

**"Make a plan from this"** does the reverse (`src/planfrom.js`). Matching machines become one node, joined as the trace found, on the build's planet. What could not be carried over is named: labs, machines without a recipe.

**One plan built to completion from its list.** Auto-build made 60 green circuits a minute from ore: 12 machines in 6 recipes. All 12 went down in the browser, by a script that pressed Place for the furnaces and assemblers and took the five drills up directly to turn them. With all 12 there, it said "Every machine is there, but it makes less than planned" at 50 of 60, and named the fast inserter between the cable and the circuits: 150 cable a minute where 180 are needed. After upgrading that one inserter it made 60 of 60. The plan made back from it has the same 6 nodes and 12 machines.

**Found on the way and fixed:**

- A furnace has no recipe until ore reaches it, so one placed for copper was counted as iron. Now it counts first for the recipe whose Place was pressed, until something reaches it.
- What is left over was listed as a goal: ten kinds of scrap on Fulgora, where the plan is there for holmium. Only what a recipe is there for counts now.
- 22 machines where 1 was needed got a tick. It now says how many more there are.
- A message stayed on screen after switching tabs, where it named the wrong plan.

**Tests:** `tests/compare.test.js` has 44 checks: a plan made from a build has the same machine counts, also from plan to build and back for three products; builds for the two planets of a cryogenic science plan are each compared with their own only; what is sent is what is received. `tests/store.test.js` has the links: with the plan deleted the build is as it was, and undoing the deletion brings the link back.

**Not done:** which recipe an idle furnace was placed for is forgotten on reload. Once ore reaches it, it is known for certain. A plan knows nothing of belts and inserters, so one made from a build can show more than the build makes. The app says so.

**Checks:** all 55 test runs pass, in 32.1 s. The build passes: 701 kB, 214.8 kB zipped, 18 kB more than after stage 2. In the browser (gstack's headless one): the walk above, two planets, an outpost, a deleted plan and its undo, the light theme and a narrow window. No console errors.

Screenshots, kept out of git in `docs/screenshots/v8/`: `to-place.png`, `all-placed.png`, `plan-from-build.png`, `beside-light.png`, `beside-narrow.png`.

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

**Walk one, from an item to a build that keeps its promise.** In the browser, from an empty app, by a script that pressed the app's own buttons and keys:

1. Auto-build made green circuits at 60 a minute: 12 machines in 6 recipes, from ore.
2. "Start a build from this", then all 12 machines from their Place buttons, with belts, plain inserters and poles between them.
3. The script had turned one inserter and three drills the wrong way and left one inserter without power. All five were listed. "Turn it round" settled the inserter, and the rest took a few keys.
4. It then made 17.14 a minute. We did only what "What holds it back" said, five times, one upgrade each: 34.29, 50, 51.43, 51.43, 60. The fourth brought nothing by itself, because two inserters were equally slow and both had to change. The app names such limits together; the script upgraded one at a time.
5. "This build makes what the plan asks for." Exported, read back with the same 103 buildings and the same 60 a minute.

**Walk two, a blueprint from the internet.** Green science by Jepakazol, 275 buildings, which claims 1,100 a minute. Pasted with nothing set, we say 840, held back by three bulk inserters and ten machines. The reason is that its author has all inserter research and a new build here has none. The app now says that and opens the setting. With level 7 it makes 1,105.6, within 1% of the claim. Red science from the same book gives 1,131.8 for a claimed 1,100 without any setting.

**Confusing, and fixed:**

- The start panel did not say that the app reads blueprints. It has "Or check a blueprint" now, with two buttons.
- "Plan" and "factory" meant the same thing. New tabs are "Plan 1" and "Build 1", and the "?" sheet says what each is.
- The File menu mixed what is new with what is about this tab. It has two parts now.
- "What holds it back is below" was shown when the reason was an error under Problems. It now points there.
- Advice for a slow inserter did not mention research. It does, with a button.
- "Too little comes in" next to a plan that was met looked like a contradiction. The comparison explains it.
- The comparison repeated "Your plan needs 2, you placed 2" on every finished row.
- A build with machines waiting for something unknown did not say so under Makes.

**Numbers agree.** For four items over one or several planets, the comparison needs the same machines, of the same kinds, and asks for the same goods as the plan's own sidebar, and what the build makes is the number under Makes. That is in `tests/compare.test.js`, 72 checks now.

**Old work opens unchanged.** The code of V4, V9 (the last before V5) and V12 wrote 611 factories, five of them over several planets. Today's code reads their files and links to the same document, machine for machine and total for total, in all 13,442 comparisons. The 20 tabs each of them saved in the browser come back the same.

**Also checked:** both themes, a 390-pixel window, the "?" sheet, placing from the list by keyboard only, and the offline page opened as a file, with its background work. No console errors. No code is borrowed from FBE, so there is no credit to show; the post thanks Teoxoy.

**Tidied:** three unused imports. No style was unused. NOW.md, the README and both its pictures, and `docs/DECISIONS.md` are up to date. `docs/TRY-IN-GAME.md` has the green circuits as a fourth build to time. The post is drafted in `docs/REDDIT-POST.md`. Nothing is posted or deployed.

**Sizes and times:**

| | |
|---|---|
| Website | 702.6 kB, 215.5 kB zipped, without the icons |
| Offline page | 1,718 kB, with the icons |
| An edit in a plan of 200 nodes | 21 ms |
| An edit in a build of 5,000 | 8 ms, 14 ms when linked to that plan |
| Its rates and what holds it back, beside the page | 1.0 s, 1.2 s when linked |

**Checks:** all 55 test runs pass in 30.6 s. `npm run build` and `npm run offline` pass.

**Not known:** whether the game agrees. No export has been pasted into Factorio and no rate has been timed there. That is Charlie's to do, and nothing may claim it before.

Screenshots, kept out of git in `docs/screenshots/v8/`: `walk-1-plan.png`, `walk-2-list.png`, `walk-3-problems.png`, `walk-4-rate.png`, `walk-5-export.png`, `bp-1-opened.png`, `bp-2-short.png`, `bp-3-research.png`, `narrow-plan.png`.

---

# After These Stages
- One tool plans a factory, checks a layout and says why it falls short.
- Publishing waits on Charlie: the artwork decision, and the in-game checks from V7 and V8.
- Deferred on purpose: turning a plan into a finished blueprint, tick-by-tick simulation, trains, circuits and robots.
- Left as it is, not filed: about 8% of real blueprints have a part that gets no number, mostly mixed belts and belts in a ring.
- Left as it is, not filed: yellow science by Jepakazol claims 1,000 a minute and we say 458. Timing it in the game would settle who is right about mixed lanes.
- Left as it is, not filed: a build's link to its plan stays in one browser, and which recipe an idle furnace was placed for is forgotten on reload.
