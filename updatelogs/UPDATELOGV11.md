charlie

# Factorio Modeler — Planets 1/2: One factory, several planets
# Work on one stage at a time. Do NOT combine stages.

---

## Context
**V10 must be finished and merged first.** Read `NOW.md`, then "Splitters and outposts" in `docs/DECISIONS.md`. Today a whole factory sits on one planet, in `settings.planet`. In Space Age, players make things on several planets and fly them between, usually to Nauvis.

**A Planet section = an outpost that has its own planet. What crosses its edge arrives by space.**

First log of two. It lets a factory hold several planets, by hand, and makes it clear which one you are looking at. It does **not** teach Auto-build to split work between planets; that is V12. This set runs before V6.

## Decisions
- **One factory, not linked files.** Sections share one document, so changes, undo, saving and share links always cover both ends.
- **Reuse outposts.** A section is an outpost with a `planet` field. An outpost without one is on the planet of whatever it sits in, and at the top that is `settings.planet`.
- **Knowing where you are:** a badge in the top right of the canvas, just below the menu, with the planet's picture and name. The same planet colour is a thin line on its tab. No tinted background, and area colours keep their own meaning.
- **Planet pictures:** the game's own if `tools/build_icons.py` can get them, else simple discs we draw. Not yet checked. The app must look finished with the discs, because the artwork question in `NOW.md` is open.
- **Colour is never the only sign.** The name is always there too.
- Charlie does not own Space Age. Check game facts against the data or the wiki, and name the source.
- Large feature: four stages.

---

# Stage 1 — A section knows its planet

```
1. Add an optional planet to outposts in clean() in src/doc.js, and to pack() and unpack()
   in src/share.js. Use share format 4 only when a factory needs it. Formats 1 to 3 keep
   their meaning.
2. One helper gives the settings for a node or outpost, with the right planet. Use it
   everywhere that reads doc().settings for a machine: flow, canvas, picker, panel,
   fitting, stats, raw, autobuild and picture. Quality and research stay shared.
3. Building inside a section uses its planet for recipes, machines and Auto-build.
4. Handle moving machines, pasting, grouping and ungrouping across planets. Something that
   cannot run where it lands stays, and says why. Nothing is deleted silently.
5. Changing a section's planet does the same.

Verify: npm test and npm run build pass. Test that factories without sections give exactly
the same numbers as before, that old links still open, and one factory with machines on
three planets. Report every place that read the planet and what it does now.
```

## Stage 1 Report

_Pending._

---

# Stage 2 — Always know which planet you are on

```
1. Extend V10's planet badge in the top right of the canvas, below the menu: picture and
   name of the planet of the level in view. It changes as you go in and out of a section.
2. The selection panel also opens on the right. The badge must stay visible and neither
   may cover the other, including in a narrow window.
3. Clicking the badge lists the planets in this factory to jump to, "Add a planet", and
   changing this one.
4. Give each planet a picture and a colour, in one place. The colours must be easy to tell
   apart in both themes and from the red and green that mean missing and spare.
5. A section on the canvas shows its planet's picture and name, so it does not look like an
   ordinary outpost. The PNG shows it too. The base game shows none of this.

Verify: npm test and npm run build pass. Show Charlie screenshots with and without game
art, in both themes and a narrow window, and get an answer before going on.
```

## Stage 2 Report

_Pending._

---

# Stage 3 — Joined tabs

```
1. When a factory has sections, its tab shows one tab per planet beside it, joined by a
   coloured line above them. Clicking one opens that section.
2. Other factories in the tab strip must clearly not be part of the group.
3. Deleting a section asks nothing but can be undone, and leaves no broken links. Renaming,
   reordering and closing the factory treat the group as one.
4. Keyboard and screen readers get the same: say which factory a planet tab belongs to.
5. Many factories, many planets and narrow windows still work.

Verify: npm test and npm run build pass. Check in a browser with one factory of three
planets between two ordinary ones. Report screenshots.
```

## Stage 3 Report

_Pending._

---

# Stage 4 — Check and hand over

```
1. In a browser, build by hand: a section on another planet making one item, sent to Nauvis
   and used there. Then undo it all, redo it, share it and open the link.
2. Check that drawing links between planets works, and that a fluid cannot cross unless it
   is in barrels. Say why when it is refused.
3. Check 200 machines over four planets is still smooth.
4. Update NOW.md: planets by hand work, Auto-build does not split yet. Add decisions to
   docs/DECISIONS.md. Do not call the set finished.

Verify: npm test and npm run build pass. Report each step, and anything V12 must know.
```

## Stage 4 Report

_Pending._

---

# After These Stages
- V12 adds the spaceport and an Auto-build that uses several planets.
