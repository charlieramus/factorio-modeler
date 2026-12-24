# Factorio Modeler

One page to plan a factory, build it tile by tile, and find out why a blueprint falls short.

- **A plan** is drawn on a canvas and shows how many machines each step needs, what flows along every link, and what is missing or spare.
- **A build** is a blueprint: pasted from the game, or made here. The app finds what is wrong with it, what it makes a minute and what holds it back.

Covers the base game and Space Age, and plans (not builds) for two mod packs, AAI Industry and Krastorio 2. It is a static site: everything runs in the browser and there is no backend. The way it works follows [Satisfactory Modeler](https://store.steampowered.com/app/3187030/).

![A green circuit factory on the canvas, shown with text tiles because the icons are not in this repository](docs/screenshot.png)

    npm install
    npm run dev       # local site with live reload
    npm test
    npm run build     # website in dist/, ready for any static host
    npm run offline   # one self-contained page, offline/index.html, opens by double-clicking

## Layout

- `src/flow.js`: works out a factory you drew, with no page code
- `src/solver.js`: the target planner, with no page code. The canvas uses its machine, module and beacon maths, and auto-build uses its plans
- `src/autobuild.js`, `src/build.js`, `src/layout.js`: turning a plan into machines on the canvas, its dialog, and where everything goes
- `src/place.js`, `src/spread.js`, `src/across.js`: which planet a machine is on, deciding what each planet makes, and building that, with no page code
- `src/doc.js`: the rules for a factory document: checking, outposts, copying, rounding
- `src/data/`: generated data, for each game one file of recipes and one of building sizes and reaches (`layout-*.json`)
- `src/blueprint.js`, `src/builddoc.js`, `src/tiles.js`: reading and writing Factorio blueprint strings, a build as the app keeps it, and where a building stands, with no page code. `node tools/read_blueprint.js file.txt` lists what a string holds
- `src/check.js`, `src/problems.js`: finding mistakes in a build, with no page code, and the list of them in the sidebar
- `src/trace.js`, `src/carried.js`: following belts, inserters and pipes to see what can arrive where, with no page code, and what the panel and sidebar say about it
- `src/open.js`, `src/buildview.js`, `src/buildside.js`: opening a blueprint, drawing it, and what the sidebar and panel say about it
- `src/buildedit.js`, `src/buildgroup.js`, `src/buildset.js`, `src/fix.js`: changing a build, one building or many, their settings, and mistakes with one certain answer, with no page code
- `src/throughput.js`, `src/results.js`: how fast a build runs once it has settled, and what holds it back, with no page code. `src/rates.js` runs them beside the page (`src/rates.worker.js`), and `src/making.js` shows them
- `src/compare.js`, `src/planfrom.js`: a plan beside a build, and a plan made from a build, with no page code. `src/link.js` keeps which belongs to which, and `src/beside.js` shows it
- `src/buildsettings.js`: the research and planet a build is worked out with, and what is left out
- `src/hand.js`, `src/buildings.js`, `src/buildfit.js`, `src/export.js`: what you hold and every key and drag, the list of buildings and quick bar, the settings in the panel, and "Copy blueprint"
- `src/view.js`: zooming and fitting, the same for plans and builds, with no page code
- `src/store.js`, `src/tabs.js`: the open factories, with undo, redo and saving in the browser, and the tab strip and File menu
- `src/share.js`, `src/picture.js`: files, share links and the PNG
- `src/canvas.js`, `src/picker.js`, `src/panel.js`: the canvas, the recipe picker, and the selection panel with Settings
- `src/paths.js`, `src/route.js`: how a link is drawn, and how right-angle links find their way round the machines, with no page code
- `src/prefs.js`: how the app looks to someone new, with no page code
- `src/loadout.js`, `src/fitting.js`: the modules, beacons and quality on a machine, with no page code, and the part of the panel that sets them
- `src/stats.js`, `src/raw.js`, `src/side.js`: the sums behind the stats sidebar and working back to raw items, with no page code, and the sidebar itself
- `src/words.js`, `src/start.js`, `src/tips.js`: what the app says about itself, including the note from its maker, the start panel with the "?" sheet, and the menu bar's explanations
- `src/icons.js`: item and machine icons, or text tiles without them
- `tools/`: regenerates the recipe data and the icon sheet
- `docs/TRY-IN-GAME.md`: exported blueprints to try in Factorio, and rates to time there
- `docs/DECISIONS.md`: the rules the canvas follows, with worked numbers

## Using the canvas

- **Double-click** empty space (or press N) to add a recipe. In Space Age it shows what the current planet can make, and if nothing matches, what other planets can. The planet is at the top right.
- **Use several planets** by clicking the planet at the top right and choosing "Add a planet". Each gets a section and a tab of its own. Link sections and machines in the main factory. Fluids have to go in barrels. **Arrivals** and **Departures** at the edges of a section list what flies in and out; click one to go to the other planet.
- **Drag an icon** to another machine to link them, or to empty space to pick from the recipes that fit. Clicking an icon does the same.
- **Type a limit** in the strip under a machine: how many of them, such as `2` or `1/2`. Everything linked is sized from it. For things gathered by hand it is a rate.
- **Or type the rate you want**: press M, or click the × in the strip, to count in items instead of machines.
- **Red** is an input nothing supplies, with the amount missing. **Green** is an output nothing takes, with the amount spare.
- **Auto-build** (B) takes an item and a rate and places the whole factory as ordinary machines. Clicking a red icon offers to build just what is missing, or to bring it from another planet. If an item takes several planets, the dialog shows what each one makes and sends, and you can move an item or mark it as supplied before building.
- **Splitters** (S) take up to two links in and two out, with input priority, output priority and a filter.
- **Outposts** (G) turn a selection into one box. Double-click to go in, Esc to come out.
- **Links** show how many belts they need, in red above one. Settings has the belt tier.
- **Bend a link** by dragging its label. Double-click its line to add a waypoint there. Links can be curves, straight lines or right angles, for all of them in Settings or for one in its panel.
- **Modules, beacons and quality** are set per machine, slot by slot, in its panel, which compares the result with nothing fitted. Shift+C copies a loadout, Shift+V pastes it onto the selection, and Apply to gives it to every machine that can take it.
- **Stats** (I) is a sidebar for everything, one planet, one outpost or the selection: power, what is made and left over, what comes in, what flies between planets, raw inputs, machines and what they cost in parts or raw items, and modules and beacons. Click a row to see which machines are behind it. Customize hides and reorders the sections.
- **File** copies a share link, saves a file or a picture, and opens files. A link holds the whole factory, so nothing is uploaded. Links and files always open in a new tab.
- **Point at** anything in the menu bar to read what it does. **Shortcuts** in the menu bar, or **?**, lists every key and says who made this.
- **Drag** pans, **scroll** zooms, **right-drag** or **Shift-drag** selects several. Ctrl+C, X, V, D, A, Z and Y do what you expect; F fits everything on screen; arrow keys move the selection.

## Building it yourself

Freebuild places real buildings on the ground, checks them as you go, says what they make, and copies them out as a blueprint. Exports have not been tried in the game yet.

![Green circuits built from a plan, with all 12 machines placed and the planned rate reached. Shown with text tiles because the icons are not in this repository](docs/screenshot-build.png)

- **From a plan:** press "Start a build from this" in the plan's sidebar. The build lists what is still to place, and **Place** puts a machine in your hand with its recipe and modules set. On a plan with several planets, each planet gets a build of its own. "Make a plan from this" does the reverse.

- **From nothing:** start with the + beside the tabs, for either game. Press E to pick a building, or 1 to 0 for the quick bar.
- **Click** to place and **drag** to lay a line. Belts turn with the drag, undergrounds come in pairs and poles are spaced to reach. Drag with the right button to remove.
- **R** turns, **H** and **V** mirror, **Q** takes up what is under the cursor, **U** upgrades. With an empty hand, drag over buildings to select them, then copy, cut, paste or move them.
- **Select a building** to set its recipe, modules, quality, filters or priorities. Enter picks a recipe, also for several at once. Shift+right-click copies a building's settings and Shift+click pastes them.
- **Problems** are listed after each edit. Where only one answer is certain, "Turn it round" settles it.
- **Copy blueprint** puts the string for the game on the clipboard, with a name, a description and icons. File also makes a share link or saves a file.

## What a build makes

- **Makes** shows the rate once the build has settled, and **What holds it back** names the belt, inserter or machine that limits it, what would help, and how far that gets you. Click it to go there.
- **How busy** colours every belt, inserter and machine by how much of the time it works.
- **Needs from outside** takes a rate, if less than a full belt comes in.
- **Settings** has the inserter research, belt stacking, mining productivity and planet. It starts with no research, and most published blueprints expect all of it.
- **Inserter speeds are estimates.** Settings lists everything the rates leave out.

## Looking at a blueprint

- **Paste a blueprint string** anywhere (Ctrl+V), or use File. It opens in a tab of its own, and pasted into a build it goes in your hand. A book asks which blueprint to open. What the app does not know is kept as it is.
- **Click a building** for its recipe, modules, direction and position. Ticks in the sidebar show the areas of poles and beacons and where pipes connect.
- **Click a belt** to see what is on each lane, with the belts before it outlined and those after it filled in. Click a pipe for its whole network and the fluid in it.
- **Needs from outside** lists what has to come in and where, guessed from what the machines need. Accept the guesses, or select the belt, chest or pipe and say what it is.
- **Problems** says why a build will not run: a belt that does not run into the next one, an inserter turned round, a burner without fuel, a lab without science, a product nothing takes, an item that blocks a lane, or fluids that mix or cannot get in or out. One mistake is shown once, with the number of machines it stops, and clicking it shows the way it was followed. It also lists placement mistakes: overlaps, undergrounds without a partner, inserters with nothing to take from or put into, buildings without power, separate pole networks, and recipes or modules a building does not allow. Click one to go to it. A triangle is an error; a disc is worth a look, often because the blueprint is part of something bigger. It also says what was not checked.

## Where the numbers come from

`src/data/` is generated from Wube's own prototype files ([wube/factorio-data](https://github.com/wube/factorio-data), tag 2.1.28). `tools/extract.py` runs the game's Lua data stages, so generated recipes such as recycling and barrelling are included. Only graphics, music and menu scenes are stubbed.

To update for a new game version (needs [uv](https://docs.astral.sh/uv/)):

    git clone --depth 1 --branch <version> https://github.com/wube/factorio-data.git
    uv run --with lupa python tools/extract.py factorio-data base base.json
    uv run --with lupa python tools/extract.py factorio-data sa sa.json
    uv run python tools/build_data.py base.json sa.json "<Factorio>/data/base/locale/en/base.cfg" <version> src/data
    npm test

This writes all four data files. A recipe file is left alone when only its order would change, since the game's data lists things in a new order every run.

`node tests/solver.test.js sa/fulgora` checks one planet, so sweeps can run side by side.

### Mod packs

`src/data/aai.json` and `src/data/kr2.json` are made from the data of [FactorioLab](https://github.com/factoriolab/factoriolab) (MIT licence, commit `8975bb62`): numbers and names only, no pictures. Its licence is in `THIRD_PARTY.md`. To update them, download `data.json` of its sets `aai`, `kr2` and `2.1` into folders of those names, then:

    node tools/build_packs.js <folder>
    npm test

The tool also works out from the tech tree which recipes and machines come late, so that Auto-build goes the ordinary way. FactorioLab's own set for the base game goes through the same tool in the tests, and has to come out as our `base.json`.

## Publishing

`dist/` works from the top of a domain or from any folder. Links posted elsewhere show a title, a description and `public/share.png`; the picture needs a full address, so give the build one:

    SITE_URL=https://example.com/modeler/ npm run build

## Mod packs

Two packs can be planned on the canvas, AAI Industry 0.7.5 and Krastorio 2 2.1.3, both for Factorio 2.1. They are new, and nobody who plays them has checked the numbers yet, so please [report a wrong one](https://github.com/charlieramus/factorio-modeler/issues/new). To suggest another, open an issue on GitHub and choose **Suggest a mod pack**. Search first, and give an existing suggestion a thumbs-up instead of repeating it. Bugs and other ideas can go in a blank issue.

## Putting it online

The site is at https://factoriomodeler.com, on Cloudflare. Pushing `main` tests, builds and uploads it from your computer. The site shows the icons of the base game and Space Age, so build them first (see below), or set `NO_ICONS=1` to deploy with text tiles. Mod packs always show text tiles. Turn deploying on push on once per copy, after `npx wrangler login`:

    git config core.hooksPath tools/hooks

`npm run deploy` does the same without a push, and `git push --no-verify` pushes without it. If a test fails, the push goes through and the site stays as it was.

## Icons

The icons are not in this repository. Without them the app shows text tiles. To build them from your own copy of the game (needs uv; anything your copy lacks, such as Space Age items, comes from the Factorio wiki):

    uv run --with pillow python tools/build_icons.py "<Factorio>"

This writes `src/generated/`, which git ignores. Factorio's item and machine art is © Wube Software Ltd. and is not covered by any licence here, so check Wube's terms before publishing a build that includes it.

## How the target planner chooses recipes

`solver.js` is a linear program that minimises raw material use, then machine count. Auto-build uses it.

## Not modelled

- Quality of the items produced (quality modules slow machines down, but upgrade chances are ignored, also in the cost to build)
- Spoilage losses in transit, and freshness
- Beacons shared between machines: each machine is counted with its own, so shared ones are overcounted
- Power generation. The sidebar shows what a factory uses, not what it could produce
- In a plan: inserters, pipe throughput, rocket cargo and belt layout. Links show how many belts a flow needs, not where to put them, and splitters are assumed never to be a bottleneck
- In a build: circuits, robots, trains, spoiling and the limits of pipes and pumps. It works out steady running, not a simulation tick by tick
- Agricultural tower crane speed (towers are assumed to have all 48 plots planted)
- Space Age item names are derived from internal ids, so a few differ from the in-game name

## License

The code is under the [MIT License](LICENSE). That does not cover what belongs to others: the mod pack data comes from FactorioLab under its own MIT notice, in [THIRD_PARTY.md](THIRD_PARTY.md), and Factorio, its name, art and game data belong to Wube Software Ltd.

Unofficial fan project, not affiliated with or endorsed by Wube Software. Factorio item and machine art © Wube Software Ltd.
