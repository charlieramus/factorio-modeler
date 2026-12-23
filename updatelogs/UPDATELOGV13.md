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

_Pending._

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

_Pending._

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

_Pending._

---

# After These Stages
- Two packs work from one converter. Other FactorioLab sets (Bob's, Space Exploration, Krastorio 2 Spaced Out) could follow, but each needs its own check. Pyanodons last, if ever: over 12,000 entries.
- The data is as fresh as FactorioLab's. Newer versions mean running the tool again with a new commit.
- Deferred on purpose: icons for packs, packs in builds, packs with Space Age.
