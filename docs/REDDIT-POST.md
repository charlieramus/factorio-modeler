# Draft: a post for r/factorio

**Not posted.** Before it goes up:

- Publish the app and put its address where it says ADDRESS.
- Do the checks in `TRY-IN-GAME.md`. If the exports import, the sentence marked with \* can lose "I have not tested that much yet".
- Settle the artwork question, then add two pictures: a plan, and the same factory as a build with "What holds it back" open.
- It is written in your voice. Change whatever is not true of you.
- Read the subreddit's rules on posting your own projects.

---

**Title:** I made a free planner that also reads your blueprint and tells you what holds it back

I kept planning factories in one tool, building them in another, and then finding out in the game that one inserter was too slow. So I made one page that does all three.

**Plan it.** Name an item and a rate, and it lays out the whole factory: how many machines, what flows between them, what is missing. Base game and Space Age, also across several planets.

**Build it.** Start a build from the plan and it lists what is still to place. The keys are the ones from the game. Copy it out as a blueprint when you are done.\* I have not tested that much yet, so tell me if one does not import.

**Check it.** Paste any blueprint and it follows the belts lane by lane. It tells you what the build makes a minute and names what limits it: "This inserter moves 51 copper cable a minute, the assembling machine needs 103." It also finds inserters turned round, belts that miss by a tile, machines without power and labs without science.

The editor picks up where FBE left off. Teoxoy's Factorio Blueprint Editor is what many of us used for years, and its open requests (a bottleneck finder, a check for unpowered buildings, Space Age) told me what to build. This is a separate app and not a new version of it. Thank you, Teoxoy.

What it does not do:

- Inserter speeds are estimates, close to the wiki's tables. Set your inserter research in Settings, or the numbers come out too low.
- It works out steady running, not a simulation tick by tick.
- Trains, circuits, robots and spoiling are left out.
- Some builds, mostly mixed belts and loops, do not settle in its maths. Then it says so and gives no number.

It runs in your browser, with no account, and nothing you make is uploaded.

ADDRESS

I would most like to see blueprints it gets wrong. If it says your build makes 400 a minute and the game says 900, please post the string.

*Unofficial fan project, not affiliated with or endorsed by Wube. Item and machine art © Wube Software Ltd.*
