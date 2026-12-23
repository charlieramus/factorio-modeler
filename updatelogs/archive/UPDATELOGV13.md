charlie

# Factorio Modeler — Mod packs: AAI Industry and Krastorio 2
# Work on one stage at a time. Do NOT combine stages.

---

## Context
**V8 must be finished and merged first.** Read `NOW.md`, then "Mod packs" and "Borrowing rules" in `docs/DECISIONS.md`. The app knows two games, `base` and `sa`, from `src/data/`. Neither covers a mod.

**A pack = one more game to plan for: its own recipes, machines and modules, on the flow chart only.**

This log adds two packs, AAI Industry (`aai`) and Krastorio 2 (`kr2`). It does **not** touch builds or blueprints, add other packs, combine a pack with Space Age, or make any icons.

## Decisions
- **Data comes from FactorioLab** (MIT), not from the game: `public/data/<id>/data.json` at commit `8975bb62485f292de50af39e84c5517ea3c1dbed`. Its 2.1 set matches our base game on all 188 crafting recipes in both. Take the numbers and names only. **Never copy its `icons.webp`.**
- **No icons in a pack, ever.** Every item and machine is today's text tile (coloured, with initials), as in the `factorio-modeler-freebuild` copy. Even when `src/generated/` exists, a pack shows tiles for vanilla things too: all or none, never a mix.
- **Tiles keep their look.** Only 15 of 545 Krastorio 2 recipes, crushers aside, have two things with the same letters on one side. The full name must be one hover or focus away everywhere.
- **Base game and Space Age do not change**, in data, looks or saved files.
- **Packs load only when used**, so a visitor to the base game downloads nothing extra.
- **Recipes that only destroy things** (411 in Krastorio 2, from the crusher and flare stack) stay out of the planner, and out of the picker unless searched for.
- **Nobody here has played these packs.** The app says which version the data is from and that it is new. Report anything odd, do not guess.
- Medium feature: three stages.

---

# Stage 1 — The data

```
1. New tools/build_packs.js: takes a folder with FactorioLab's data.json files, already
   downloaded from the commit above, and writes src/data/aai.json and src/data/kr2.json
   in the shape of src/data/base.json. Leave out technologies and icon positions. Record
   the pack and mod versions.
2. Match our meanings, not just the field names: ids like "mine:iron-ore", expected
   amounts and what productivity acts on (their "catalyst"), which recipes take
   productivity, drain, burner machines and their fuel types, pumps, boilers, reactors,
   rocket launches. Their recipes name machines, ours name categories.
3. Krastorio 2 has two beacons (beacon, and kr-singularity-beacon with other numbers).
   The app knows one. Let a dataset hold several and a beacon group say which, with the
   ordinary one as default. If a field is added to documents, follow points 2 and 3 of
   "For whoever is next" in NOW.md. Old links and files must read the same.
4. Mark recipes with no output as disposal, and keep the planner off them.
5. New THIRD_PARTY.md with FactorioLab's full MIT notice.
6. New tests/packs.test.js: convert FactorioLab's 2.1 set the same way and compare it
   with base.json, field by field, listing every difference with its reason. For both
   packs: every id resolves, every recipe has a machine or is marked as by hand, and no
   machine has zero or missing speed.

Verify: npm test and npm run build pass, base.json and sa.json are unchanged. Report the
counts per pack, every difference from step 6, and anything left out and why. Work three
recipes per pack by hand, from the pack's own source files, not from FactorioLab.
```

## Stage 1 Report

**Done.** Both packs are in the shape of `base.json`, the app's sums run on them, and nothing in the base game or Space Age moved.

**Made:** `tools/build_packs.js`, `src/data/aai.json` (59 kB) and `src/data/kr2.json` (183 kB), `THIRD_PARTY.md`, `tests/packs.test.js`, and `tests/lab-2.1.json`, a shortened copy of FactorioLab's base game set so that the comparison runs with every `npm test`.

| | Data from | Items | Recipes | Machines | Of which disposal |
|---|---|---|---|---|---|
| AAI Industry | 0.7.5, on Factorio 2.1.20 | 237 | 251 | 20 | 0 |
| Krastorio 2 | 2.1.3, on Factorio 2.1.20 | 433 | 939 | 39 | 409 |

**How theirs became ours.** Every set of machines that turns up in their recipes became one category. Mining, pumping, boiling, burning and launching got our ids. Boilers were turned from energy into what one does in a second. The planner skips disposal (kind `void`). Krastorio 2's oil and mineral water fields run dry and do not thin out, so the "Fluid field yield" setting leaves them alone.

**Two beacons.** A dataset can hold several as `beacons`, and a group of beacons says which as `b`, or nothing for the ordinary one. The game counts each kind by itself (`beacon_counter = "same_type"` in both games' files), and so do we. A pack is written as share format 7. Formats 1 to 6 are read and written as before, and `tests/old-links.json` now has a real format 7 link too.

**The comparison with `base.json`:** 1,877 fields are the same. Every difference is on a list in the test with its reason, and any other fails it:
- 41 items and 4 recipes (pistol and three loaders) they leave out, because nobody can get or use them in a normal game.
- 14 barrel recipes: only we write down that productivity does nothing there. They take none anyway.
- The engine unit's category, and so that of three assembling machines: the same machines make it.
- 3 machines without module slots that we mark as deaf to beacons, and 5 where no list of effects means all are allowed.
- **Drills and pumpjacks: we add 3 kW of idle draw to 90, they add none.** The packs follow them. Our base game may be the one that is wrong, by 3%. `base.json` was to stay unchanged, so it did.

**Checked at the source, Krastorio 2** (tag v2.1.3 on Codeberg, worked by hand, all in the test): enriched iron in an advanced chemical plant with four productivity modules, quartz, and the production tech card. Also rare metal ore, oil, the boiler, the reactor and both beacons.

**A mistake in FactorioLab, corrected.** Its script rounds the amount of a fluid made down to a whole number. Five recipes that turn things into matter were too low: coal and stone (3, really 3.5), imersite powder (3, really 3.35), quartz (1, really 1.84), uranium-238 (47, really 47.1). The converter puts in the pack's own amounts and stops if theirs ever change.

**Not done: three AAI Industry recipes from its own files.** They are not public. The mod has a "limited distribution" licence and downloading it needs a Factorio account. What could be checked in public agrees: the mod portal says processed fuel holds 10% more energy than went in, and it does here. Its page also says **the offshore pump now needs power**, and FactorioLab has none for it, so the app shows 0 kW there.

**Left out, and why:** technologies, icons and icon positions; heat, steam engines, turbines, heat exchangers and labs, as in the base game; steam of separate temperatures, because the app has one steam, which merged 8 recipes in Krastorio 2 and 1 in AAI Industry that were otherwise the same. Things that share a name, such as nine kinds of "Tree", have the game's id after it.

**Verify:** `npm test` passes, 56 of 56 runs, 28.5 s. `npm run build` passes. `base.json` and `sa.json` are unchanged in git.

---

# Stage 2 — The packs in the app

```
1. Offer both packs wherever a new plan picks its game, named "AAI Industry" and
   "Krastorio 2". Builds stay base game and Space Age only. Keep the menu bar tidy at
   narrow widths: four long names may need a menu.
2. Load a pack the first time a tab, link or file needs it, with a short loading state
   and a clear message with "Try again" if it fails. The offline page must hold both and
   still open by double-clicking.
3. make() in src/store.js turns any unknown game into Space Age. Fix that: an unknown
   game must be kept, never converted, and say it needs a newer version. A saved pack
   plan must survive a reload, even if its data cannot load.
4. Check every place that asks for 'sa' or 'base' (src/tabs.js, share.js, check.js and
   others). Packs have no planets, no quality and no spaceport. Tabs get a short mark,
   as "SA" does.
5. Tiles only: icon(), drawn() and paintIcon() in src/icons.js give tiles for a pack,
   on the canvas, in lists and in the PNG. Full name on hover and keyboard focus.
6. The picker finds things by full name, and shows disposal recipes only when searched.
7. Auto-build, stats, raw inputs, modules, beacons, belts, share links, files and PNG
   work for both packs. Remove any vanilla id that is assumed to exist.

Verify: npm test, npm run build and npm run offline pass. In the browser, with and
without src/generated/: build a plan in each pack by hand and with Auto-build, reload,
share it, open the link, save the PNG. Report how much the first page load grew, which
must be close to nothing. Base game and Space Age plans saved before this open unchanged.
```

## Stage 2 Report

AAI Industry and Krastorio 2 can be planned in the app. `npm test` passes (56 of 56 runs), and so do `npm run build` and `npm run offline`.

**Choosing one.** The menu bar has a third choice beside Base game and Space Age, "Mod packs ▾", which opens a menu of the two and then shows the open pack's name. On a phone it says "Mods", "AAI" or "K2", so at 375 pixels the bar is as tall as before (104.6 px). Builds are offered for the base game and Space Age only. A pack's start panel leaves out the blueprint part, and its File menu, stats and outposts leave out "Start a build".

**Loading.** `src/packs.js` fetches a pack as a file of its own, and `src/games.js` names the games. The first load of the page grew from 215.88 to 218.07 kB of script and 7.64 to 7.81 kB of styles, both gzipped, so 2.4 kB. In the browser no pack was fetched at the start, even with a Krastorio 2 plan in another tab. A pack is then 9.8 kB (AAI) or 26.5 kB (K2). While it loads the canvas says so. If it fails it says why, that what was saved is safe, and offers "Try again". A share link that needs a pack keeps its address until the pack has arrived. The offline page grew from about 1.72 to 2.05 MB and opened both packs from `file://`.

**Unknown games.** `make()` no longer turns them into Space Age. A tab that cannot be read yet is *held*: it shows empty, refuses edits, and is saved again exactly as it came. An unknown game says it needs a newer version. A link or file for one says the same. A second window that switched a plan's game used to be read with the old game's data; that is fixed too.

**Places that asked for "sa" or "base".** Packs have no planet badge, no quality and no spaceport. Tabs are marked AAI and K2 as Space Age is marked SA. The fluid field yield setting is hidden in Krastorio 2, which has no such fields. "Load an example" in a pack uses Auto-build for a green circuit, because the drawn example's recipes differ there. Krastorio 2 has two kinds of beacon, so its beacon rows have a choice of kind: one Singularity beacon with two speed modules takes the Advanced furnace from ×12 to ×22.8, as the numbers in the pack say.

**Tiles.** `icon()`, `drawn()` and `paintIcon()` give tiles for everything in a pack, vanilla things too. With and without `src/generated/` the canvas had 0 pictures and the PNG was the same size to the byte. A machine's hover text now also names the machine. In the recipe list a line under the list spells out the marked recipe, by pointer or arrow keys. On the canvas and in the panel, keyboard focus shows the same name that hovering does.

**Disposal recipes** show only when their name is typed ("crush lamp"), after everything else.

**Checked in the browser**, on the site with icons, the site without and the offline page: in each pack Auto-build, reload and PNG. On the two sites also a machine placed by hand, modules, beacons, settings, a share link copied and opened. Saved base game and Space Age plans opened and were still the same text afterwards, byte for byte. Opening a file was tested in `tests/share.test.js` only, not through the browser's file dialog. 19 new checks in `tests/store.test.js` and 3 in `tests/share.test.js` cover the loading, failure and unknown games.

**Left for Stage 3, and bad:** Auto-build in Krastorio 2 picks matter machines and the latest assembler for a green circuit. The numbers are right and no player would build it.

---

# Stage 3 — Does it hold up? Coherence + Verify

```
1. Auto-build every craftable item in both packs. Each must match the planner's numbers
   or give a clear reason. List every item that fails, grouped by cause, and fix ours.
   Keep the run near a minute by splitting it as the planet sweeps are.
2. Look for bad defaults a player would laugh at: a strange recipe picked for plates or
   water, disposal in a plan, a late machine chosen first. Judge by recipe cost and the
   pack's own files.
3. Time the picker, Auto-build and a 200 machine drag in Krastorio 2 against the base game.
4. Words, in src/words.js: the two packs, their data version, that they are new and
   untested by players, where to report a mistake, and a credit to FactorioLab.
5. Update README.md, .github/ISSUE_TEMPLATE/mod-pack.yml ("No mod pack is supported
   yet"), the Mod packs lines in docs/DECISIONS.md, and NOW.md. In "Waiting on Charlie",
   ask for one or two Krastorio 2 players to plan something they have built.
6. Walk through as a stranger who plays Krastorio 2: start panel to a shared science plan.

Verify: npm test, npm run build and npm run offline pass. Report the failures by cause,
the timings, screenshots of one plan per pack in both themes, and a list of what a player
of each pack should check first.
```

## Stage 3 Report

Both packs hold up as far as we can test them without a player. `npm test` passes (62 of 62 runs, 33.1 s), and so do `npm run build` and `npm run offline`.

**Auto-build of everything.** Each item at 1 a second, compared with the planner. `tests/run.js` now sweeps both packs, Krastorio 2 in three parts.

| | Built and equal to the plan | Refused with a reason | Wrong |
|---|---|---|---|
| AAI Industry | 236 | 0 | 0 |
| Krastorio 2 | 423 | 5 | 0 |

- **No recipe makes it (5, theirs):** potato, spoiled potato, poop, first note, cyber potato equipment. The app says "cannot be made on Nauvis".
- **A loop that only just holds (1, ours, fixed):** tritium came out at 0.81 of what was asked. Lithium gives back exactly the chlorine it took, and that loop settled too low while machines around it had no limit. Auto-build now gives every machine its limit when the first try does not match the plan (`raise()` in `src/autobuild.js`). About a fifth of the Krastorio 2 items at each of five other rates, 1 to 2,700 a minute, also matched.

**Bad defaults, fixed.** The planner saves ore, so in Krastorio 2 it made plates from matter: a green circuit took 29 steps. `tools/build_packs.js` now works out from the tech tree what comes late and writes it into the pack: 61 recipes and 7 machines in Krastorio 2, one recipe and no machine in AAI Industry. The planner, new machines and "Cost to build" leave them out where there is another way (`offFor()` and `avoidFor()` in `src/solver.js`). A recipe is late when the same thing can be had at least two science packs earlier, or at all earlier if it needs a machine from after the first rocket. So are crushing something back into its parts, and enriching ore first where the plain recipe comes no later. Nothing is picked by hand.
- A green circuit is now 8 steps. Plates come from ore, water from a pump, wood from a greenhouse, steel from iron and coke.
- The sweep fails if a plan holds disposal, a late recipe, or a late machine where another could do the job. `tests/packs.test.js` pins plates, steel, water and rare metals.
- The late recipes are still in the picker, and the late machines in each machine's panel.

**Timings**, on this computer, middle value of 9 (60 for a drag), with 200 machines and 289 links:

| | Base game | Krastorio 2 |
|---|---|---|
| Picker opens | 4.9 ms | 7.7 ms |
| Each letter typed in it | 3.9 ms | 9.7 ms |
| Auto-build plans chemical science | 5.9 ms (20 steps) | 11.0 ms (25 steps) |
| Utility science added to the 200 | 160 ms (27 steps) | 165 ms (37 steps) |
| Dragging one of 200, each move | 1.1 ms | 1.0 ms |
| Dragging all 200, each move | 1.9 ms | 1.9 ms |
| Frame while dragging | 16.6 ms | 16.7 ms |

**Words.** A pack's start panel, Settings and the "?" sheet say which version the numbers are for, that nobody who plays it has checked them, where to report a wrong one, and that the data is FactorioLab's. All in `src/words.js`. The "report" link leads to "not found" until the repository is public. README, the issue form, DECISIONS and NOW are up to date.

**Walkthrough.** From an empty browser: Mod packs, Krastorio 2, Name an item, "chemical tech", Build it, Copy share link, and the link opened in a browser with nothing saved. 25 machines arrived, none with a problem. The same in AAI Industry with chemical science, 21 machines. This was me at the controls, not a player. It led to two changes: Settings gave the version twice, and AAI Industry's note spoke of late machines it does not have. Typing only "chemical" offers the chemical plant first, as in the base game.

**Screenshots** in `docs/screenshots/` (not in git): `v13-s3-kr2-dark.png`, `v13-s3-kr2-light.png`, `v13-s3-aai-dark.png`, `v13-s3-aai-light.png`.

**What a player should check first.** Krastorio 2:
1. Is this how you make it? Look at a chemical tech card, then rare metals and imersium beams.
2. Crude oil: a pumpjack gives a steady 40 a second, whatever the field, until it runs dry.
3. Matter recipes. Five were corrected from the mod's own files where FactorioLab differs, for example 10 coal to 3.5 matter.
4. An advanced furnace with both kinds of beacon: speed and power.

AAI Industry, whose files are not public, so nothing here was checked against the mod itself:
1. The offshore pump. The mod's page says it needs power; the data has none, so we show 0 kW.
2. Processed fuel: we give 10% more energy than goes in, which the change log calls the default.
3. The speed and power of the area mining drill and the industrial furnace, and 1.2 s for iron ore.

**Odd, and left alone.** Auto-build leaves a big gap in some plans, 1,420 units in AAI Industry's chemical science. It is the layout, not the packs: 19 base game plans have gaps over 500, up to 2,200 for a bulk inserter. A fix would change how the base game looks. Our base game drills also draw 3 kW when idle that FactorioLab does not count, so one of us is wrong by 3%.

---

# After These Stages
- Two packs work from one converter. Other FactorioLab sets (Bob's, Space Exploration, Krastorio 2 Spaced Out) could follow, but each needs its own check. Pyanodons last, if ever: over 12,000 entries.
- The data is as fresh as FactorioLab's. Newer versions mean running the tool again with a new commit.
- Some Auto-build plans have a big empty gap, in every game (`arrange()` in `src/layout.js`). Users see it, but closing it changes the base game's looks, so it is in NOW.md under Known gaps.
- Base game drills and 3 kW of idle power: ours or FactorioLab's is wrong. Only the game can say.
- Deferred on purpose: icons for packs, packs in builds, packs with Space Age.
