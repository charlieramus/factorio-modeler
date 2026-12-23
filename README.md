# Factorio Modeler

Pick what you want to make and get the machines, raw materials, belts and power it takes. Covers the base game and Space Age. It is a static site: everything runs in the browser and there is no backend.

    npm install
    npm run dev       # local site with live reload
    npm test
    npm run build     # website in dist/, ready for any static host
    npm run offline   # one self-contained page, offline/index.html, opens by double-clicking

## Layout

- `src/solver.js`: the planner itself, with no page code, so it can be tested or reused alone
- `src/data/`: generated recipe data, one file per game
- `src/state.js`: the user's choices, saved in the browser
- `src/ui/`: side panel, results table and flow diagram
- `tools/`: regenerates the recipe data from Wube's files

## Where the numbers come from

`src/data/` is generated from Wube's own prototype files ([wube/factorio-data](https://github.com/wube/factorio-data), tag 2.1.28). `tools/extract.py` runs the game's Lua data stages, so generated recipes such as recycling and barrelling are included. Only graphics, music and menu scenes are stubbed.

To update for a new game version (needs [uv](https://docs.astral.sh/uv/)):

    git clone --depth 1 --branch <version> https://github.com/wube/factorio-data.git
    uv run --with lupa python tools/extract.py factorio-data base base.json
    uv run --with lupa python tools/extract.py factorio-data sa sa.json
    uv run python tools/build_data.py base.json sa.json "<Factorio>/data/base/locale/en/base.cfg" <version> src/data
    npm test

`node tests/solver.test.js sa/fulgora` checks one planet, so sweeps can run side by side.

## Icons

The icons are not in this repository. Without them the app shows text tiles. To build them from your own copy of the game (needs uv; anything your copy lacks, such as Space Age items, comes from the Factorio wiki):

    uv run --with pillow python tools/build_icons.py "<Factorio>"

This writes `src/generated/`, which git ignores. Factorio's item and machine art is © Wube Software Ltd. and is not covered by any licence here, so check Wube's terms before publishing a build that includes it.

## How it chooses recipes

`solver.js` is a linear program that minimises raw material use, then machine count. "Avoid" on a row makes it find another way. Clicking an ingredient treats it as supplied from elsewhere.

## Not modelled

- Quality of the items produced (quality modules slow machines down, but upgrade chances are ignored)
- Spoilage losses in transit, and freshness
- Beacon power, inserters, pipe throughput, rocket cargo
- Agricultural tower crane speed (towers are assumed to have all 48 plots planted)
- Space Age item names are derived from internal ids, so a few differ from the in-game name

Unofficial fan project, not affiliated with or endorsed by Wube Software. Factorio item and machine art © Wube Software Ltd.
