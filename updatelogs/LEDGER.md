# LEDGER — every build log, one line each

**Read this, not the logs.** A log is a set of instructions written for an agent to
execute; once executed it is a historical artifact and usually misleading. This table is
the history.

Statuses: `planned` · `in progress` · `done` · `abandoned`

| # | Title | Status | Date | What it actually changed |
|---|---|---|---|---|
| V1 | Canvas Rebuild 1/2: engine, icons, canvas | done | 2026-12-22 | Replaced the target form and results table with a canvas (`src/canvas.js`, `store.js`, `picker.js`, `panel.js`) driven by a new flow engine, `src/flow.js`, which reproduces golden examples A and B and balances 1,499 of 1,500 random graphs (one is refused with an error); added `tools/build_icons.py` with icons for all 207 base and 309 Space Age ids, kept out of git; 200 nodes pan and drag at 60 fps; `npm test` fell from 14 s to 6.5 s; the target planner has no screen until V2. |
| V2 | Canvas Rebuild 2/2: splitters, outposts, auto-build, sharing | planned | 2026-12-22 | |
| V3 | Rate targets, movable links, stats sidebar | planned | 2026-12-22 | |
