# NOW

The canvas rebuild (V1, V2), V3 (rate targets, movable links, stats sidebar), V4 (machine options and a customizable sidebar), V9 (first impressions), V10 (notes, planets, portfolio link), V11 (several planets by hand) V12 (the spaceport, and Auto-build over several planets), V5 to V8 (Freebuild) and V13 (mod packs) are **finished**. The app can be published once the points under "Waiting on Charlie" are settled.

**Planets are done.** Promethium science from a fresh start takes one dialog: six planets, linked, in one undo step. Rates only: no rockets, ships or travel time.

**Freebuild is done.** A blueprint can be opened, checked and followed, and a build can be made from nothing or from a plan, changed and copied back into the game. The app says what a build makes, what holds it back, and what is still to place for its plan. **Nothing has been tried in Factorio yet**, neither an export nor a rate.

**Mod packs are done:** AAI Industry 0.7.5 and Krastorio 2 2.1.3, on the canvas only, with data from FactorioLab. **No player of either has checked a number yet**, and the app says so.

**Nothing is planned after this.** There is no `docs/roadmap-*.md`. What stands between here and publishing is under "Waiting on Charlie".

## Works
- A first visit: dark theme, right-angle links, items per minute, stats open, and a start panel that says how to begin. charlieramus.com is the main link there and always at the end of the tab row. The menu bar explains itself.
- Draw a factory by hand for either game: recipes, links, limits, splitters with priority and filters, and outposts inside outposts.
- Auto-build a whole factory from an item and a rate, or only what a red input is missing. When one planet is not enough it shows the split first, each item can be moved or marked as supplied, and a red input can be brought from another planet.
- Space Age finds the planet for you: a badge at the top right shows it and changes it, and Auto-build and the recipe picker switch an empty factory to a planet that works, or offer to. All 303 items with a recipe build somewhere.
- One factory on several planets, by hand: a section for each planet, with its picture, name and colour on the canvas, a tab of its own joined to the factory's, and links between planets. A spaceport at the edge of each section lists what arrives and leaves, and a click follows it to the other planet. Fluids cross only in barrels, and the app says so. Works with undo, share links, files and pictures.
- Limits as machines or as a wanted rate, round up, belts per link, notes, coloured areas.
- Links as right angles that go round machines, curves or straight lines, bent at waypoints. Double-click a link to add one.
- Modules, beacons and quality for each machine, slot by slot, with copy, paste and apply to many.
- A stats sidebar for everything, one planet, one outpost or the selection: power, output, inputs, what flies between planets, raw inputs, machines and cost, modules and beacons. Sections can be hidden, reordered and copied as text.
- Several named factories in tabs, saved in the browser. With both games open, Space Age tabs say SA, and packs AAI or K2. Share links, files and PNG pictures.
- Undo and redo, both themes, keyboard-only use, narrow windows, and the offline page opened as a file.
- Icons once `tools/build_icons.py` has been run; text tiles until then.
- A build that works from any folder, with or without the icons.
- Paste a Factorio blueprint, 1.1 or 2.x, or pick one from a book, and see it drawn to scale in its own tab, with recipes, modules, pole and beacon areas and pipe connections. 5,000 buildings pan at 60 fps.
- Mistakes in a blueprint are listed, marked and one click away, along with what was not checked: placement, belts, inserters, fuel, labs and fluids. One mistake is shown once, where it was made, with how many machines it stops and the way it was followed.
- Click a belt to see what is on each lane and everything before and after it, or a pipe to see its whole network and the fluid. What has to come from outside is listed with a guess, which you can accept or correct.
- Build from empty ground with the game’s keys: place, drag lines, undergrounds and poles, turn, mirror, copy, paste, move, upgrade. Overlaps are refused before they happen.
- Set recipes, modules, quality, filters and priorities, and copy settings between buildings. Problems update after each edit: 7 ms with 200 buildings, 55 ms with 5,000. A mistake with one certain answer has a button that settles it.
- Copy a build as a blueprint string with a name, description and icons, or share it as a link or a file. Changing one thing in an opened blueprint changes only that in the string.
- What a build makes a minute, what it takes in and what power it uses, and the one thing that holds it back, with what would help. How busy everything is, in colours and patterns. Typed rates for what comes in, and settings for research and planet. 5,000 buildings take about a second, beside the page.
- A build linked to a plan, one planet of it, or one outpost: what is still to place, with a button that puts it in the hand, planned and real rates, and what differs. A plan made from a build. Either can be deleted without harm to the other.
- Plan for AAI Industry or Krastorio 2: everything on the canvas works but quality, planets and builds. A pack is loaded only when it is used. All 659 items with a recipe build and match their plan, by the ordinary way and not from matter.
- `npm test` runs everything side by side in about half a minute, and says how long each part took.

## Known gaps
- **Moving an area** leaves the machines in it where they are.
- **A section that gets more goods grows taller** and can reach over the one below it. The app says to press T.
- **The rule for splitting is simple:** the fewest new planets, then the least brought in. It knows nothing of rocket costs or spoiling, so a player may well choose otherwise. That is what the lists in the dialog are for.
- **A machine that is "not here"**, such as a coal mine on Gleba, is marked and explained, but its numbers still count.
- **Links with waypoints do not avoid machines**, only right-angle links without any. Many machines piled on top of each other make routing slow, about 350 ms for 400 links.
- **About 1 in 1,500 random graphs is refused** as "does not settle". It shows an error, never wrong numbers. None of the 2,243 auto-built factories in the tests hit it.
- **A loop across several machines can run itself down** when an unlimited user takes an equal share, as in the game. A splitter with input priority on the loop fixes it.
- **Some Auto-build plans have a big empty gap** between two parts that share only the product, up to 2,200 units for a bulk inserter. 19 base game items have one over 500. `arrange()` in `src/layout.js` does it; closing it changes how plans look in every game.
- **AAI Industry** could not be checked against the mod, whose files are not public. Its offshore pump may need power that we do not show.
- **Drills in the base game** draw 3 kW when idle in our data and not in FactorioLab's. One of the two is wrong, by 3%.
- **No pinch zoom on touch screens.** Use Fit.
- **Two windows editing the same factory:** the last edit wins. Different factories are safe.
- Fit stops at 10% zoom, so a factory more than about 6,000 units tall does not fit on screen at once.
- Beacons shared between machines are counted once per machine, so their number, power and cost come out too high. The sidebar says so.
- **Builds:** 2.x curved rails, half-diagonals and ramps are drawn as plain blocks. Splitters look much like two belts, and quality shows only in the panel.
- **Trains, circuits and landfill cannot be edited**, only kept as they are.
- **The check stays quiet when it is unsure**: heat, spoiling, asteroids, circuits, trains, robots and modded buildings are not followed, and the sidebar says so when a build has them.
- **A turned belt on the way out is not reported**, only one on the way in. The things on it just stop there.
- **A belt left open on purpose** can still be called an error if it stops one to three tiles short of the next. One of 35 public 2.x blueprints has such a gap.
- **Rates of a build:** inserter speeds are estimates, and nobody has timed one in the game. Of 193 real blueprints 15 have a part that does not settle, nearly always mixed belts or belts in a ring; it gets no number. A mixed lane is treated strictly: one public yellow science build that claims 1,000 a minute gets 458 from us, and we do not know who is right.
- **A build only knows its plan in the same browser.** Files and share links go without the link.
- Cost to build does not count the extra tries needed to get better quality parts.

## For whoever is next
1. Every total shown anywhere comes from `stats()` in `src/stats.js`; `src/side.js` only draws it. Working back to raw items is in `src/raw.js`, and takes the planner, so the sidebar does it only once typing stops. Loadouts are read and written only through `src/loadout.js`. `limitFor()` and `capOf()` are in `src/flow.js`, link shapes in `src/paths.js`, and the way right-angle links go in `src/route.js`. Everything the app says about itself is in `src/words.js`.
2. A new field on a document must be added in three places: `clean()` in `src/doc.js`, and `pack()` and `unpack()` in `src/share.js`. The round-trip test fails if one is missed, but only if `make()` in `tests/share.test.js` sets the field.
3. Old share links are out in the world once this is used. Never change what formats 1 to 7 mean; add a format 8. Format 4 is a factory with sections, format 5 a build, format 6 a build with typed rates or settings, format 7 a plan for a mod pack. A factory is written in the lowest format that can hold it. `tests/old-links.json` holds a real link of each older format.
4. The first script in `index.html` checks the preferences version from `src/prefs.js`. Change both together.
5. A section is an outpost with a `planet`. Which planet a machine is on comes only from `src/place.js`; never read `settings.planet` for that. A link crosses planets when `places()` gives its two ends a different `site`: each space platform is a site of its own, and two sections on one planet share a site. `spread()` in `src/spread.js` decides what is made where, `buildOver()` in `src/across.js` turns that into sections, machines and links, and neither has page code. The spaceport is `docks` from `survey()` in `src/doc.js`: a view of links, never saved. `onSite()` gives one planet's machines, `flown()` in `src/stats.js` what flies, and `perPlanet()` in `src/raw.js` what each planet has to dig up. A new way to make links must refuse fluids as `linkUp()` does. Pictures and names are in `src/planets.js`, colours in `src/style.css`, the badge in `src/badge.js`, joined tabs in `src/tabs.js`. `elsewhere()` in `src/autobuild.js` picks a planet for an empty factory, and `tests/planets.test.js` names the items that no planet makes.
6. The canvas captures the pointer only once it moves. Capturing on press sends clicks and double-clicks to the canvas and not to what was clicked.
7. `src/trace.js` follows a build: `beltsOf()` the lanes, `carryOf()` what is in each place and how it got there, `plumbOf()` the fluid networks. All are kept for each reading of a build, and buildings are named by their place in `see().list`. `src/throughput.js` builds on these. `check()` in `src/check.js` gives the problems, as `of` (where to change something), `hit` (who suffers) and `trail` (the way followed). A new rule needs a line in `RULES`, and a test both ways or `tests/check.test.js` fails. What the user said comes in is in the build's `said`, by position.
8. Editing a build: rules for one building are in `src/buildedit.js`, for groups, wires and export in `src/buildgroup.js`, for settings in `src/buildset.js`, all without page code. They make a plan first and `apply()` it inside `change()`. The hand is `src/hand.js`, the panel’s controls `src/buildfit.js`. Edits stay in the version the blueprint is in, 1.1 or 2.x. Entries are shared between undo steps, so never change one in place. `see()` keeps its reading for each document object: never call it on one still being changed. Above 800 buildings checks run just after drawing, and `ready()` in `src/buildside.js` says whether they are done.

9. The rates of a build come only from `throughput()` in `src/throughput.js`, by way of `rates()` in `src/rates.js`, which works in the background and may still hold the numbers from before the last change (`old`). `results()` finds what holds a build back by lifting each limit and working it out again, so a promise and a result always come from the same sums. A linked build gets its planet and research in `setOf()` in `src/link.js`; never read `doc().set` for that. The link is on the tab (`t.link`), never in a document.
10. Mod packs: `src/games.js` names the games and `src/packs.js` loads a pack. A saved tab whose pack is not here yet is held (`held()` in `src/store.js`) and must be saved back untouched. Never edit `src/data/aai.json` or `kr2.json`: run `tools/build_packs.js`, which also fills `late`, what Auto-build leaves out while there is another way. Read it only through `offFor()` and `avoidFor()` in `src/solver.js`. A pack never shows an icon.

## Waiting on Charlie
What publishing needs. Nothing is deployed, and the repository is private.
- **Three exported blueprints to paste into the game:** does each import, look the same and run? The strings and a short checklist are in `docs/TRY-IN-GAME.md`. The same file has **four builds to time**: do they make what we say? Until you say so, nothing may claim that exports work in Factorio.
- **Two or three Space Age players to try it first.** Best is one who has been to every planet, one who is on their second, and one who has only played the base game. Ask each to plan a science pack they have not made yet, and watch where they stop. The split between planets is the part most in need of a real player's eye.
- **One or two Krastorio 2 players** to plan something they have already built, and compare. Where to look first is in the Stage 3 report of `updatelogs/archive/UPDATELOGV13.md`. The same for AAI Industry, if you know one. Until then the app says the packs are unchecked.
- **The artwork:** whether the icons may go into a public build. Until then the icon sheet and the screenshots with icons stay out of git. The app looks finished without them, with text tiles.
- **Making the repository public**, so that the app's "Code on GitHub" link and the note's "open an issue" work. Until then visitors get "not found".
- **Your email address** is on every commit and becomes public with the repository. Decide before opening it. GitHub can hide it on new commits; removing it from old ones means rewriting history.
- **A licence.** There is none, so by default nobody may reuse the code.
- **The post for r/factorio** is drafted in `docs/REDDIT-POST.md`, with what to do before it goes up.
- **Where to host it.** Any static host works. Then build with `SITE_URL` set to the address, so that posted links show the picture.
