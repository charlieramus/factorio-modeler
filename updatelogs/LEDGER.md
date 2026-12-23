# LEDGER — every build log, one line each

**Read this, not the logs.** A log is a set of instructions written for an agent to
execute; once executed it is a historical artifact and usually misleading. This table is
the history.

Statuses: `planned` · `in progress` · `done` · `abandoned`

| # | Title | Status | Date | What it actually changed |
|---|---|---|---|---|
| V1 | Canvas Rebuild 1/2: engine, icons, canvas | done | 2026-12-22 | Replaced the target form and results table with a canvas (`src/canvas.js`, `store.js`, `picker.js`, `panel.js`) driven by a new flow engine, `src/flow.js`, which reproduces golden examples A and B and balances 1,499 of 1,500 random graphs (one is refused with an error); added `tools/build_icons.py` with icons for all 207 base and 309 Space Age ids, kept out of git; 200 nodes pan and drag at 60 fps; `npm test` fell from 14 s to 6.5 s; the target planner has no screen until V2. |
| V2 | Canvas Rebuild 2/2: splitters, outposts, auto-build, sharing | done | 2026-12-22 | Added splitters with priority and filters and nested outposts (`src/flow.js`, `src/doc.js`); auto-build from an item and a rate (`src/autobuild.js`, `src/build.js`), where all 1,584 factories tested over 7 planets match the planner; tabs with one storage key per factory, share links, files and PNGs (`src/tabs.js`, `src/share.js`, `src/picture.js`), 100 nodes making a 2,232 character link; and round-up, belts per link, totals and notes. 2 of 3,000 random graphs are still refused with an error; the shortcut sheet was broken in `stage3v2` and fixed in `stage4v2`; 200 nodes solve in 4 ms; nothing is deployed. |
| V3 | Rate targets, movable links, stats sidebar | done | 2026-12-23 | Let a limit be a wanted rate, stored as typed (`src/flow.js`, `src/doc.js`); bent links at waypoints in three styles (`src/paths.js`, `src/canvas.js`); replaced the totals panel with a stats sidebar (`src/stats.js`, `src/side.js`) covering power, output, inputs, machines and cost to build, where 15,710 item balances hold over 1,962 scopes of 400 random factories; and counted beacon power, with shared beacons overcounted. Share links gained format 2, and 200 factories saved before this log open unchanged. 200 nodes drag at about 17 ms a frame; 313 kB of JS; nothing is deployed. |
| V4 | Machine options and a customizable sidebar | done | 2026-12-23 | Gave each machine its own quality, module slots and mixed beacons (`src/solver.js`, `src/loadout.js`), set in the panel with copy, paste and apply to many (`src/fitting.js`); added right-drag selection; and made the sidebar (`src/side.js`) hideable, reorderable and copyable, with raw inputs and costs worked back to ore by the planner (`src/raw.js`), matching it on 13 auto-built factories. Share links gained format 3, and 300 factories written by older code open unchanged. A keystroke at 200 nodes takes 32 to 51 ms with the sidebar open; 336 kB of JS; `stage2v4` also holds V9's plan from another session; nothing is deployed. |
| V5 | Freebuild 1/4: Read a blueprint, see it, find placement mistakes | planned | 2026-12-23 | |
| V6 | Freebuild 2/4: Follow the belts and pipes | planned | 2026-12-23 | |
| V7 | Freebuild 3/4: Build it yourself | planned | 2026-12-23 | |
| V8 | Freebuild 4/4: Does the build make what the plan promised? | planned | 2026-12-23 | |
| V9 | First impressions: a clear start, better defaults, a dev note (runs before V5) | planned | 2026-12-23 | |
