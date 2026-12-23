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

## 2026-12-22: Modeler's rates, links and summary panel

Source: the developer's release notes: [1.3.1 summary panel](https://store.steampowered.com/news/app/3187030/view/4441205298304123073), [1.4.0 parts per minute](https://store.steampowered.com/news/app/3187030/view/4485117301459255673), [1.6.0 connections](https://satisfactorymodeler.itch.io/satisfactorymodeler/devlog/872536/160-the-ocd-update).

- **Parts per minute** is a toggle on each machine. It changes both the typed limit and the displayed value (italic for parts, bold for machines). Settings hold a default for new machines and an apply button for everything, the current outpost, or the selection.
- **Connection styles:** Curves, Direct, or 2D (horizontal and vertical only), one setting for the whole app.
- **Waypoints:** dragging a link's label anchors it and the link runs through it. Double left click adds one, double right click removes one. They stay put when one machine moves and travel along when both ends are selected and moved.
- **Summary panel:** opened from the bottom left, with a scope selector (everything, current outpost, selection) and sections the user can choose.
  - Power: created and used, average, most used and least produced, and net.
  - Output: unused (green), used by machines outside the scope, and sunk. Inputs: unmade (red), made outside the scope, and mined.
  - Machines, rounded up per placed machine. Cost to build: the parts for all of those.
  - It has no list of everything made including intermediates; that part is Charlie's own request.

## 2026-12-22: Saving, tabs and sharing

- **Each factory has its own storage key** (`factorio-canvas/<id>`), so two windows, such as one opened by a share link, cannot overwrite each other's factories. Two windows editing the *same* factory: the last edit wins. V1's single key is read once and left alone.
- **A share link holds the factory itself**, after the `#`, which browsers never send to a server. Format 1: names listed once, everything else by number, deflated, base64url. A changed format needs a new version number; a newer version is refused with a message.
- **Links and files are untrusted.** Size is checked before and while unpacking (8 MB, 5,000 machines), then `clean()` rebuilds the document from known fields only. Names and notes are only ever set as text.
- **Rounding up sets limits** and remembers the old ones, so it can be undone per machine. Rounded machines run at that limit, so they may show spare output.
- **Belts** count one tier for the whole game, chosen in Settings. Fluids have none.

## 2026-12-22: Overclocking, in Factorio terms

- **The Modeler's side:** the summary panel's Overclock section counts the power shards and somersloops needed, with machines rounded up ([1.3.1 notes](https://store.steampowered.com/news/app/3187030/view/4441205298304123073)). In Satisfactory, shards raise a machine's clock speed up to 250% and somersloops amplify its output.
- **Factorio has no clock speed setting.** Speed modules and beacons do the shards' job, productivity modules the somersloops', and efficiency modules cut power. Quality (Space Age) improves machines, modules and beacons.
- **What our data holds:** module slots, allowed effects and beacon support per machine; two slots per beacon with a diminishing return by beacon count; 9 modules in the base game, 12 in Space Age; five quality levels in Space Age and only Normal in base.
- **What `configure()` could do before V4:** one module type across all slots, one beacon module type, and quality for the whole factory only.

## 2026-12-23: Freebuild and FBE

- **Freebuild is built around the checker**, not as another blueprint editor. Order: read and check (V5, V6), edit (V7), rates and plans (V8).
- **FBE** is [Teoxoy/factorio-blueprint-editor](https://github.com/Teoxoy/factorio-blueprint-editor), MIT, © 2020 Tanasoaia Teodor Andrei, marked unmaintained on 2026-08-16. Read it at commit `62d8b92d1e3ce48218b95043b70889dd35d62439`; paths below are under `packages/editor/src/`.
- **Worth reading or porting:** `core/bpString.ts` (reading strings, renamed items), `core/PositionGrid.ts` (overlaps the game allows), `core/factorioData.ts` (sizes, rotations, fluid connections, wire reach), `core/WireConnections.ts`, and `containers/Paint*.ts` (placing). It is TypeScript on PixiJS with its own data, so we port pieces and do not fork.
- **Borrowing rules:** Charlie agreed to borrow code where it saves work. The first borrowed piece adds `THIRD_PARTY.md` with the full MIT notice, a comment naming the source file, and a credit visible in the app, because the built site drops comments. The MIT licence does not cover Wube's artwork, so take no images from it.
- **Known bugs not to copy:** beacon area too large ([#263](https://github.com/Teoxoy/factorio-blueprint-editor/issues/263)), and a wire from a belt to a splitter failing to open ([#273](https://github.com/Teoxoy/factorio-blueprint-editor/issues/273)).
- **Its users asked for what we are building**, all still open: unpowered buildings ([#23](https://github.com/Teoxoy/factorio-blueprint-editor/issues/23)), lone undergrounds ([#20](https://github.com/Teoxoy/factorio-blueprint-editor/issues/20)), a throughput and bottleneck finder ([#21](https://github.com/Teoxoy/factorio-blueprint-editor/issues/21)), and Space Age ([#268](https://github.com/Teoxoy/factorio-blueprint-editor/issues/268)).
- **How to describe it in public:** "picks up where FBE left off", crediting Teoxoy. Not "we maintain FBE" or "the new FBE": this is a separate app that borrows parts.

## 2026-12-23: Reading blueprints and following belts

- **No FBE code is used so far.** Renamed items come from the game's own `base/migrations` (tag 2.1.28). FBE renames without looking at the version, which turns a 2.x stack inserter into a bulk inserter.
- **A blueprint is kept exactly as it came.** `modern()` makes a separate copy with 2.x names and directions for looking at. It leaves 1.1 wires, module requests, chest requests and circuit settings as they were, so it must not be exported.
- **Belt lanes:** a single belt from the side makes a curve and keeps its lanes. With anything else feeding that belt, it lands on the near lane. Splitters keep lanes apart, and a filter counts only when an output side is chosen ([wiki](https://wiki.factorio.com/Belt_transport_system)).
- **Undergrounds block half of a side belt.** From the side, an entrance takes only the lane at its back and an exit only the lane at its front ([wiki](https://wiki.factorio.com/Transport_belts/Physics), "sideloaded early" and "late").
- **An entrance joins the first underground of its own kind on its line**, if that is an exit going the same way. Other tiers and crossing lines do not block it.
- **Not settled by the sources:** whether an underground of the same kind facing the other way, in between, breaks a pair (we say it does), and how loaders are turned in a blueprint (we treat them like undergrounds).

## 2026-12-23: Targets, link paths and the stats sidebar

- **A target is stored as the rate**, never converted to machines. The engine works out the cap from it each time, so changing modules or machine keeps the wanted rate.
- **Waypoints and link styles are looks only.** `src/flow.js` never sees them. Waypoints are kept per level, because the same link is drawn differently inside and outside an outpost.
- **Share format 2** adds targets, styles and waypoints. A factory with none of these is still written as format 1, so older copies of the app can open it.
- **Every item balances in every scope:** made + mined + brought in + missing = used + spare + sent out. Splitters count as neither making nor using. Mined and pumped items are inputs, not output.
- **Beacons:** 480 kW, one sixth less per quality level, always on ([wiki](https://wiki.factorio.com/Beacon): 480, 400, 320, 240, 80 kW). Each machine counts its own, because the canvas does not know which ones stand close enough to share.
- **Full steam** is each node's machines rounded up, all running flat out. **Average** is what the calculated machines use.
- **Cost to build** takes the recipe named after the thing, one step deep, never recycling. Something without a recipe is listed as itself.
- **Clicking a sidebar row highlights and does not select**, since the sidebar may be counting the selection.

## 2026-12-23: Loadouts and the customizable sidebar

- **A loadout** is a machine's quality, its module slots and its kinds of beacon. When one module fills every slot and there is one plain kind of beacon, it is stored in the old short form, so old files and links do not change. Anything else uses share format 3.
- **A part's quality follows Settings** until it is chosen on the machine. At most 30 beacons per machine.
- **Pasting or applying** puts in what fits and leaves out the rest. A machine that can take none of it is left alone and counted in the message.
- **Raw** means mined, pumped, gathered or farmed on the planet in Settings. Heavy oil is raw on Fulgora and not on Nauvis.
- **Down to raw** plans what is missing with `solve()`, set up as auto-build is, and does not change the drawing. What cannot be made there is listed as itself with the reason.
- **Cost in raw items** is worked out for one of each machine, module and beacon, then multiplied, so opened rows always add up to the total. This replaces "one step deep" only when Raw items is chosen.
- **Quality in the cost:** the extra tries needed to get better parts are not counted, and the sidebar says so.
- **Sidebar order, hidden sections and ticks** belong to the device, not to the factory or its links.

## 2026-12-23: Rounded panels

- **Charlie's rule, from now on:** panels, cards, dialogs and messages have rounded corners and a small gap from the window edge, all using one shared corner size. This includes the new panels in Freebuild.
- **Not covered:** the menu bar and tab strip across the top, which stay flat and full width, and the machines on the canvas.
- **How:** `--round` in `src/style.css`, 10px, and a gap of 12px, or 8px in narrow windows.

## 2026-12-23: Defaults

- **Dark, right angles, per minute, stats open.** The computer's light or dark setting is ignored. Preferences from before version 3 get these once; the first script in `index.html` checks the same version number, so change both together.
- **The stats lie over the canvas**, and a view is measured from their right edge. Opening them moves the drawing along, as it did when they were a column.
- **Right-angle links without waypoints are placed together**, round machines and in lanes of their own, because the way each one goes depends on the rest. Links that share a port carry one item and may share a line. Where they go is worked out from the drawing each time and never saved.

## 2026-12-23: Planets

- **What was asked for is made, not brought in.** The planner brings in the ingredients a planet lacks. Only without a usable recipe is the item itself refused.
- **On a space platform** the electromagnetic and cryogenic plants are used only for recipes nothing else can make, because an early platform has neither. The other planets' machines are as before.
- **An empty factory follows** what is asked of it to a planet that can make it, and says so. One with machines in it is only ever switched by a button. Building and switching are one undo step.
- **If several planets work**, the one that brings in the smallest amount is taken, then the fewest kinds of item.
- **The picker** shows recipes from other planets only when this one has none that match, not counting recycling.

## 2026-12-23: Adding waypoints

- **Double-clicking a link's line adds one there.** Labels are only for selecting and dragging, unlike in Satisfactory Modeler.
- **The first add gives two**, one of them where the label already is, because a single point can only pull the link one way.
- **Waypoints are kept in whole units**, not on the 10-unit grid, so one placed on a right-angle line does not put a small kink in it. They still move in steps of 10. Files and links keep their format.

## 2026-12-23: First visit and publishing

- **The start panel is not a pop-up.** It lies on the empty canvas and lets double-clicks through.
- **Greyed-out menu buttons use `aria-disabled`**, not `disabled`, so they can be pointed at and say what they need.
- **The ordinary recipe comes first** in the picker when several match equally well. "gear" used to offer the foundry's version first.
- **The strip asks "how many?"** when nothing sets a machine's size, because newcomers have not met the word "limit".
- **The share picture and the README's picture use text tiles** until the artwork is decided.
- **Paths in the build are relative**, so the site works from any folder.
- **Mod packs:** suggestions are collected with an issue form on GitHub and not mentioned in the app. Two are supported since V13, see "Mod packs" below.

## 2026-12-23: Checking a build

- **A false alarm is worse than a missed mistake.** A rule that cannot be sure stays quiet, and the sidebar always lists what was not checked.
- **Error or worth a look.** An error is wrong whatever surrounds the blueprint. Worth a look may be explained by what was left out: an inserter or an underground at the edge, separate pole networks, a machine with no recipe.
- **A gap two tiles wide that runs out of the blueprint counts as an edge**, because train stations are often saved without their track. Without this, 34 inserters in 4 public station blueprints were called errors.
- **Overlaps** use the game's own collision boxes and layers. Rails are left out: the game lets them cross each other, gates and signals, as `core/PositionGrid.ts` in Factorio Blueprint Editor lists, and a curve's exact ground is not in our data. No FBE code was used.
- **Pole networks** follow the copper wires in the blueprint. With none, poles in reach count as joined, by the smaller of the two reaches. The half tile added to that reach keeps large poles from false alarms.
- **Quality on poles** adds one tile to each side of the area and two to the wire for each level ([wiki](https://wiki.factorio.com/Quality)).
- **No power check** on space platforms, which need no poles, or when an unknown building may be a pole.
- **A recipe or module is refused only if both games refuse it.** A build does not say which game it is for.
- **Marks differ by shape:** a solid outline and a triangle with "!" for errors, a dashed one and a disc with "?" for the rest. They are not in the saved picture.

## 2026-12-23: One factory, several planets

- **A Planet section is an outpost with a planet**, in the same document. A factory is still one thing to save, share, undo and close.
- **Fluids do not fly.** Drawing such a link is refused with the reason. One that comes about by moving machines or changing a planet stays, brings nothing and says why, so nothing is lost by accident. Two sections on the same planet may share a pipe; two space platforms may not.
- **"Not here" is a mark, not a stop.** The numbers never checked whether ore is there or a recipe is allowed, and old factories must keep theirs.
- **Colour is never the only sign.** The name is always there. Each theme has its own six colours, kept apart also for red-green colour blindness and at 3:1 or more against the bar. Charlie approved the look.
- **Pictures** come from the game for Nauvis and from the [wiki](https://wiki.factorio.com/Planets) for the rest, in the icon sheet that stays out of git. Without it there are discs.
- **A section is a tab beside its factory**, under one line in the planets’ colours. The factory’s own tab opens its main planet.
- **Deleting a section asks nothing** and offers Undo, like deleting anything else on the canvas.
- **Tabs move with "Move left" and "Move right"** in the factory menu. There was no way to reorder them, and dragging would not work from the keyboard.

## 2026-12-23: Auto-build over several planets

- **Where things are made:** what was asked for starts at home, Nauvis unless another planet is chosen. Everything else is made on a planet that can make it, with the fewest new planets, then the least brought in. A planet makes itself whatever its own ground allows.
- **Finished parts fly, not ore** to be worked up elsewhere, and nothing is flown in to be shredded in a recycler.
- **The plan is shown before it is built**, because the rule knows nothing of rockets, spoiling or taste. Any item can be moved or marked as supplied.
- **The spaceport is a view** of the links that cross planets. It is not saved, cannot be moved, and `src/flow.js` does not know of it.
- **No launch counts.** Rates between planets are shown, and how to carry them is left to the player.
- **An empty factory goes where nothing has to be brought in**, if one planet can make all of it, and says so. Choosing a planet by hand is always respected.
- **One planet's numbers count what it sends as used elsewhere and what it receives as brought in.** Everything counts neither. The planets add up to everything, which is tested on random factories.
- **Raw inputs are worked back where a thing is made.** For one planet, what is flown in is left out, because it counts on the planet that sends it. What nobody supplies is worked back on this planet if it can be made here, otherwise on one that can.
- **Crops count as raw** as soon as the farm is drawn, and so does what a mine digs up where the game has no such ground. Both used to be left out.

## 2026-12-23: What belts carry

- **Where inserters drop:** the far lane, or the right one when the belt runs along the inserter, or the inside of a bend. They take from both lanes ([wiki](https://wiki.factorio.com/Inserters)). Drills drop at the point in the game's data, which is the near lane.
- **We trace what can arrive.** A machine always counts as making its product, so one that lacks something does not make everything after it look wrong too.
- **A belt that starts at open ground may bring anything**, on each lane where nothing is dropped before something is taken. A belt that starts right behind another, or in line with one up to three tiles back, brings nothing.
- **What the user says comes in** is stored by spot, as x,y of the tile or building, for each lane. Null is not said, an empty list is nothing.
- **Real blueprints to test with** are the public books of deniszholob and raynquist on GitHub. The first is GPL-3.0 and the second has no licence, so they stay out of the repository: give the folder to a test as an argument. The 2.x ones are the MIT-licensed test set of FactoryGameFan/factorio-blueprint-editor, which could be added with its notice.

## 2026-12-23: Connection mistakes

- **An error needs a cause that can be pointed at:** a belt that does not run into the next one or stops short of it, an inserter turned round, a belt that ends before the machine. A machine that lacks something without such a cause is only worth a look, because people feed machines by hand and save parts of a factory. Two cases need no cause: a coal burner that is fed but gets no fuel, and a lab whose belt carries only things that are not science.
- **What may come from outside is never a mistake.** It is listed under "Needs from outside" with where it should come in.
- **One mistake is shown once**, at the piece to change, with the number of machines it stops. Causes at the same spot are joined, so a belt with ore and coal is one line.
- **An inserter is called turned round** only if it has no filter and the machine lacks what lies on the belt it drops on, or nothing takes the product and it takes from where nothing useful is.
- **A belt that begins right behind an underground end** was laid over it on purpose.
- **A single underground end is worth a look, not an error**, unless another single end in line was clearly meant for it: up to three tiles too far, of another kind, or turned the wrong way. Real designs use single ends to block a lane. This took errors of this rule in the 2.x test set from 132 to none.
- **No power close to the edge** is worth a look, because a pole of the next blueprint may reach it.
- **Fuel goes on from boiler to boiler** by inserter ([wiki](https://wiki.factorio.com/Boiler)).

## 2026-12-23: Fluids

- **Mirrored buildings** are flipped left to right before they are turned: `mirror` negates x. A developer describes it so on the [forum](https://forums.factorio.com/viewtopic.php?p=681024), and of 283 mirrored buildings in real 2.x blueprints none then joins two fluids. Without flipping, 26 networks do.
- **Slots:** a recipe's fluids take a machine's slots in order. Some recipes name the slot (`fluidbox_index` in [the game's recipes](https://github.com/wube/factorio-data), 2.1.28): basic oil takes crude in the second and gives gas in the third, simple coal liquefaction gives heavy oil in the first.
- **A fluid alone on its side can use any slot there.** Not written down that we found, but real plastic plants take gas on the first slot in 43 cases and on the second in 41. Two fluids over three slots use the outer ones, going by three cryogenic plants.
- **A pump splits a network in two** and carries fluid one way. Valves too.
- **A line of pipes comes from outside only at its end.** When the same line goes on after a gap of up to three tiles, the gap is a mistake.

## 2026-12-23: Editing a build

- **Edits stay in the blueprint's own version.** A 1.1 blueprint is written back as 1.1, with its old names, directions and filter inserters. What the app does not know is never touched.
- **Overlaps are refused, everything else is reported.** Placing over a building of the same kind replaces it and keeps its settings.
- **Keys follow the game,** except: arrows move the keyboard's cursor, so W A S D move the view; Shift+1 to 0 fills a slot, because browsers keep Ctrl+1 to 9; Shift+C and Shift+V also copy and paste settings.
- **Quality is the building's own.** Copying settings leaves it alone.
- **A machine without a recipe is not a problem** until an inserter reaches it or a pipe joins it.
- **A fix button must be certain.** It is tried out of sight first, and offered only for an underground or inserter that looks turned round. It changes nothing unless fewer errors are left.
- **No partial check.** A full one takes about 55 ms with 5,000 buildings, so it runs right after the edit is drawn. Until then old results are dimmed and say "Checking…".

## 2026-12-23: Sharing a build

- **Format 5 is a build:** its blueprint as it is, and what the user said comes in. Older copies of the app say it is from a newer version.
- **A link stops at 64,000 characters.** Browsers cut addresses at different lengths. Above it the app offers the blueprint string or a file. 5,000 buildings in regular rows take 36,589.
- **An export changes nothing but what was edited.** It gets the tab's name, and icons only if it had none. Problems are mentioned and never stop it.

## 2026-12-23: How fast a build runs

- **Steady running only.** What a build does once it has settled, with everything it needs. Not a tick by tick simulation.
- **Belts are not links.** On a real belt the first machine takes first, so nothing of `src/flow.js` is used. A lane carries half of what its belt does. What goes straight on comes first, then what joins from the side, then what inserters put down.
- **Inserter speeds are estimates.** The turning speed in the game's data gives all 30 values of [the wiki's chest to chest table](https://wiki.factorio.com/Inserters) once rounded down to whole, even ticks. Putting down on a belt is within 2.5% of its other table, except for the long-handed inserter, where the wiki has up to 4.3% less. Picking up from a belt has no table for 2.x, so we use the same rule there.
- **Hand size and belt stacking are settings of a build,** none at first. So are mining productivity and the planet.
- **Fluids have no limit** inside joined pipes. The pumps' own limit is left out.
- **A way in is a full lane** unless a rate is typed. A mixed lane whose items are not used in the proportion they come in stops, as in the game.
- **No answer is better than a wrong one.** A part that does not settle, or where what goes in is not what is used, gets no numbers. About 9% of 193 real blueprints have such a part, nearly always belts with several things on them or belts in a ring.
- **Format 6 is a build with a typed rate or its own settings.** Builds without them are still written as format 5, so older copies of the app can open them.

## 2026-12-23: What holds a build back

- **The bottleneck is what helps most when it is no limit.** It is found by working the build out again without each limit that is reached, not by following the belts back. So what it promises is always what the same sums give.
- **A promise is the most there is to get.** A faster inserter can still be too slow, and then it is named again.
- **Being full is not wrong.** A belt or machine at its limit is only mentioned when changing it brings 5% more.
- **A fluid can go into any slot on its side, and passes through a machine whose pipe ends go both ways,** such as an electromagnetic plant. Real blueprints depend on it.

## 2026-12-23: A plan beside a build

- **The link belongs to the build's tab,** not to either document. It is not undoable and does not travel in a file or a share link, because the other end would not be there.
- **A plan that is gone leaves the link in place.** The build says so and works on, and undoing the deletion brings it back.
- **A linked build takes its planet and the mining and recipe research from the plan.** Inserter research and belt stacking stay its own, as a plan has neither.
- **Only what a recipe is there for is a goal.** By-products and what is left over from the plan's own use are not, unless the plan names them or another planet needs them.
- **A machine that differs still counts as placed,** and the difference is named beside it.
- **A plan made from a build has a machine limit on every node,** so its counts are those of the build.

## 2026-12-23: Plans and builds, in words

- **Two words for two things.** A plan says how many machines you need. A build is a blueprint, tile by tile. New tabs are called "Plan 1" and "Build 1". Inside a plan, "factory" is still what is drawn, and "the main factory" is the part outside the planet sections.
- **Research is offered as a cure.** A build starts with no inserter research, and most published blueprints expect all of it. So where an inserter limits a build and research would help, the app says so beside it and opens the setting.
- **A plan that is met is met.** What is slower than it could be is still listed under Problems, and the comparison says that it only matters if you want more.
- **The post for r/factorio** is a draft in `docs/REDDIT-POST.md`. It must not say that exports work in the game before someone has tried one.

## 2026-12-23: Mod packs

- **AAI Industry and Krastorio 2, on the canvas only.** No builds or blueprints, no pack together with Space Age.
- **The data is FactorioLab's** (MIT), numbers and names only. Five matter recipes of Krastorio 2 were corrected from the mod's own files. AAI Industry's files are not public, so its numbers could not be checked that way.
- **No icons in a pack, ever,** not even for things from the base game. Text tiles, with the full name on hover or focus.
- **A pack is loaded only when it is used.** Until then its tab is shown but not touched.
- **Auto-build goes the ordinary way.** The planner saves ore, and in Krastorio 2 that meant plates made from matter. What comes late is worked out from the tech tree when the data is made: another way to the same thing at least two science packs earlier, machines from after the first rocket, crushing something back into its parts, and enriching ore first. Late recipes stay in the picker, and a late machine is used where no other can do the job.
- **Disposal** (flare stacks and the like) is never in a plan, and is in the picker only when searched for.
- **The app says that the packs are new and unchecked** on the start panel, in Settings and under "?", until players have tried them.
