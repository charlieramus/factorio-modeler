# NOW

The canvas rebuild is **half done**. V1 (engine, icons, canvas) is finished. V2 (splitters, outposts, auto-build, sharing) is not started.

## Works
- Draw a factory by hand for either game: place recipes, link them, type limits, and see machine counts, rates, missing inputs, spare outputs and power.
- Undo and redo, autosave, copy and paste, box select, both themes, keyboard-only use, narrow windows, and the offline page opened as a file.
- Icons for every visible item and machine once `tools/build_icons.py` has been run; text tiles until then.
- `npm test` runs the engine tests and a planner sweep per planet side by side, in about 6 seconds.

## Half done
- **The target planner has no screen.** `solve()` in `src/solver.js` works and is tested, but nothing calls it from the page.
- **About 1 in 1,500 random graphs is refused** as "does not settle". It shows an error, never wrong numbers. No real factory has hit it yet.
- **A loop across several nodes can run itself down.** Only a node linked straight to itself is fed first. Two kovarex machines feeding each other work when what uses them has a limit, but an unlimited user takes an equal share and the loop reads zero, as it would in the game without a priority splitter.
- **No pinch zoom on touch screens.** Panning and dragging work; use Fit to zoom out.
- Beacon power is not counted, as before.

## What V2 inherits
1. `src/flow.js` has no node without a recipe, so splitters need a new kind. Its core, `flow()`, already takes plain rates.
2. Input and output priority do not exist: every link gets an equal share. The water-filling lives in `share()` and its result is verified in `check()`; both must learn priority together.
3. A belt loop through a splitter is a loop across several nodes, so it needs input priority to keep itself going (see above).
4. `clean()` in `src/store.js` already validates a document from anywhere. Use it for files and shared links.
5. Auto-build needs a layout; the old diagram's layering is in git history at `src/ui/graph.js` on commit `6dd9925`.
6. Golden example C is untested until splitters exist. A, B and the recycled plastic and rubber loop pass.

## Waiting on Charlie
- Whether the icons may go into a public build. Until then the sheet and screenshots stay out of git.
