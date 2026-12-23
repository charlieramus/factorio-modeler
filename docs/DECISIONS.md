# DECISIONS

Append-only, dated. Logs point here instead of repeating facts.

## 2026-12-22: How Satisfactory Modeler behaves

Source: its Steam store text and screenshots (app 3187030). The splitting rule is inferred from the numbers in those screenshots, not documented by its author.

- **Node anatomy:** input icons stacked on the left, machine image in the middle with the calculated count under it, output icons on the right. A white strip along the bottom holds the optional typed limit (blank = no limit).
- **Red cell** = an input nothing supplies, with the missing rate beside it. The node still runs, as if supplied. **Green cell** = output nothing takes, with the spare rate beside it.
- **Links** are curves with the item icon and rate at the midpoint. No arrowheads, no colour coding.
- **Limits drive everything.** Nothing asks for a target: material is pushed forward from limited nodes as far as it will go.
- **Splitting rule:** an output with several links offers each an equal share. A link that cannot use its share takes what it can, and the rest is shared equally among the others.

### Golden example A (per minute, Satisfactory recipes)
Smelter 30 ingot, limit 2 -> 60 ingots, linked to three constructors: rods (15 ingot -> 15 rod), cast screws (12.5 ingot -> 50 screw), plates (30 ingot -> 20 plate). Rods and screws feed an assembler (20 rod + 100 screw -> 4 rotor).
Expected: ingots 17.14 / 21.43 / 21.43; machines 1.14 / 1.71 / 0.71; rotor machines 0.86; spare 3.43 rotors, 14.29 plates.

### Golden example B
60 ore -> smelters 2 -> plates (30 -> 20) and rods (15 -> 15). Rods -> screws (10 rod -> 40 screw) and frames. Plates + screws -> reinforced plate (30 + 60 -> 5). Reinforced plate + rods -> frame (3 + 12 -> 2).
Expected: ingots 33.75 to plates, 26.25 to rods; rods 11.25 to screws, 15 to frames; machines 1.13 plates, 1.75 rods, 1.13 screws, 0.75 reinforced, 1.25 frames; spare 2.5 frames.

### Golden example C
60 coal through a chain of splitters, each feeding one generator (limit 1, uses 15) and the next splitter. Expected generator feeds: 15, 15, 15, 7.5, 3.75, 1.88, 0.94, 0.94.

## 2026-12-22: Icons

- Base game icons are 64px-high mipmap strips in `<Factorio>/data/base/graphics/icons/` (subfolders too). 13 of 224 base ids have no same-named file.
- This machine's install has no Space Age, so 125 of 335 Space Age ids are missing locally. The Factorio wiki has `File:<Display name>.png` for 106 of the 116 distinct names; the rest differ only in naming.
- The art is Wube's copyright and the wiki's licence excludes it. Staff forum replies range from "fine with a notice, not redistributed" to "no third-party use". So the generated sprite stays **out of git** and the app must work without it, until Charlie decides on publishing.

## 2026-12-22: Flow rules the screenshots do not settle

Chosen while building `src/flow.js`; golden examples A and B hold with them.

- **A limit is a cap that pushes.** A limited node runs at its limit unless a linked input falls short, and anything its links cannot use is spare. Its links do not slow it down.
- **An unlimited node never has spare on a linked output.** It makes no more than *every* linked output can use, as in the game, where one full output stops the machine. Following the busiest output instead gave 9.75 refineries where 5 balance exactly.
- **A node linked to itself** (kovarex, coal liquefaction) feeds itself first; only the net amount is shared. With plain equal shares, one unlimited user would take half the U-235 and stop the loop.
- **Several links into one input** are each asked for an equal share, mirroring the output rule.
- **A branch no limit reaches** is parked at zero and flagged "needs a limit"; the rest of the group is still sized.
- **A link from a node that cannot run here** counts as no link, so the input shows as missing.

## 2026-12-22: Splitters and outposts

- **A splitter is a node that passes its item on**, with the ordinary equal-share rule on both sides. Golden example C holds.
- **Priority is offered, or asked for, everything first**; the other link shares what is left. A **filter** uses the preferred output, as in the game: that item goes there and nowhere else, and nothing else goes there. A link on the shut side stays and brings nothing.
- **Two items on one unfiltered splitter are worked out separately**, with a warning, because a link carries one item and cannot show a mixed belt.
- **A ring made only of splitters** can circulate any amount without changing anything outside it. When it has no size, the links closing it read zero. A splitter left with no way in or out by that stands still.
- **An outpost is only a label on nodes** (`in`), so the engine never sees it. What crosses its edge includes inputs nothing supplies and output nobody takes, since those have to come from or go somewhere. A link drawn to an outpost joins every machine inside still open for that item.

## 2026-12-22: Auto-build

- **As few limits as reproduce the plan.** Only the product gets a limit, so changing it resizes the whole factory. Where loops or by-products leave more than one way to run, machines that differ from the plan are pinned too, nearest the product first.
- **A chain built for a red input has no limit of its own**: it takes its size from what it feeds and follows it.
- **An item both made here and brought in is left unlinked**, because one link cannot show both. It is red where used and green where made.
- **Loops with two valid answers take the running one.** Seeds on Gleba make exactly what they use, so "all running" and "all stopped" both balance. The engine now works out what everyone would take before it shares anything, and so starts from the running side.
