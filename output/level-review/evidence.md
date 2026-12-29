# BRRRR · What the courses ask of 07

28 December 2026 · Current working tree, including uncommitted changes

I counted the [assembled courses](../../src/levels.ts), then ran one [saved input sequence](../../tests/pilot/clears.json) per course through [the simulation](../../src/sim.ts). All twelve matched their recorded finish ticks and delivered 32 threads. These are scripted routes with retries and shortcuts. They measure what happened on those routes. They cannot establish what new players notice, prefer or need.

## What gets placed and what gets used

Each power column shows **collected / placed**. Placed includes mutually exclusive branches. The last three columns count successful practice targets, pre-boss Warp Pops and the full run in simulation seconds. Gold Shared Memory shields, coil rewards, rail rewards and the Ampere reactor are separate from course diamonds.

| Course | Boost | Shield | Block | Strike | Practice | Pops | Time (s) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Tesla | 0/2 | 0/4 | 0/1 | 0/1 | 0/3 | 10 | 60.47 |
| Hopper | 0/2 | 1/6 | 1/2 | 0/0 | 2/3 | 7 | 70.49 |
| Volta | 1/2 | 1/4 | 1/3 | 1/1 | 1/3 | 11 | 77.79 |
| Ampere | 1/6 | 1/4 | 0/2 | 0/1 | 0/3 | 9 | 65.43 |
| Kepler | 0/3 | 0/3 | 3/6 | 0/1 | 0/3 | 10 | 71.13 |
| Rubin | 0/3 | 2/5 | 1/1 | 1/1 | 1/3 | 3 | 78.33 |
| Fermi | 0/1 | 0/5 | 0/0 | 0/1 | 0/3 | 16 | 73.42 |
| Maxwell | 1/4 | 0/5 | 2/6 | 0/1 | 2/3 | 10 | 90.35 |
| Pascal | 2/4 | 0/7 | 0/2 | 0/0 | 1/4 | 14 | 90.07 |
| Turing | 0/5 | 1/4 | 1/3 | 0/0 | 1/3 | 14 | 99.25 |
| Blackwell | 0/3 | 0/4 | 1/3 | 1/1 | 0/3 | 12 | 87.33 |
| Ada | 1/1 | 2/8 | 0/1 | 0/1 | 0/4 | 8 | 83.21 |
| **Total** | **6/36** | **8/59** | **10/30** | **3/9** | **8/38** | **124** | |

The twelve routes collected 27 of 134 placed diamonds. A low count can reflect the route taken, especially when powers sit on opposite branches. The stronger evidence for simplification comes from *where* the choices sit and *which skills they interrupt*.

## Where the extra decisions enter

The [course builder](../../src/kernel.ts) combines distinct openings with a common fork, short [sections](../../src/finale.ts) and longer [set pieces](../../src/acts.ts). Using the center of the dispatch checkpoint as the boundary, 39 diamonds sit before it and 95 from there onward. Every course offers a narrow path with Warp Shield opposite an Overclock halfpipe. Every ambush also places a Warp Shield. Those two repeated placements alone account for 24 of 59 purple shields.

Every course has an enemy-clear barrier. Eight add a timed cage, seven have a chase and six add a fork between two slides. Chases take over forward motion and leave only lateral steering. All twelve have optional gliders and [fan and Render docks](../../src/dock-routes.ts). Each guardian has a signature attack, [three intermediate challenges](../../src/panic.ts) and an Overdrive finish. These features can compound even if the player ignores every diamond.

## Four checks that change the design question

**1. A shield can suppress the move the tutorial teaches.** From a cold start on Tesla, I held Gather for 120 ticks on the runway and released. With no power or with Thread Block, the result was one Warp Pop. With Warp Shield, the result was zero. [Gather builds heat](../../src/sim.ts#L167) and [heat doubles as charge](../../src/coherence.ts). The purple shield cools it. A different [gold shield](../../src/memory-shield.ts) refills four individual landing saves. Thread Block also protects landings and smashes enemies. The boss crew shield is another separate effect. Test whether a player can predict what the next release and landing will do.

**2. A strong Tesla line bypasses its own practice.** The first two [mint targets](../../src/breakers.ts) require contact with the ground on word2 and word4. The [burst routes](../../src/generations.ts) fly over both. Overclock skips the third target on write. In an in-memory placement test I moved those targets to the center line of byte, dispatch and join1, respectively −3, +4 and +3 units from each deck center along the track. I kept all pickups in place. The same replay went from 0/3 to 3/3 with identical inputs, 7,256 ticks, two falls and 32 threads. The best chain rose from 30 to 32. All three hits came between 6.36 and 11.71 seconds, too close together to prove good teaching. Try just one early contact and a later deliberate hold. The boss needs a quarter-second hold, while the practice target currently accepts a pass-through.

**3. Replacements can matter, but were rare here.** [The next activation replaces the current one](../../src/encounters.ts#L82). In the Volta replay a coil awarded Thread Block and Kernel Strike replaced it about 0.46 seconds later, with 3.54 seconds remaining. Maxwell replaced a Block with Boost with only 0.05 seconds left. Those were the only different-power replacements before the bosses across these runs. This is stronger evidence for checking specific placements than for adding an inventory.

**4. Removing every diamond would change movement on many routes.** I separately filtered each of the four kinds out of the simulation's collectible list, then filtered out all four together. I replayed the same inputs without replanning. The number of runs still matching finish time and crew was 7/12 without Boost, 7/12 without Shield, 5/12 without Block, 12/12 without Strike and 2/12 without any diamonds. Tesla and Fermi already collected none. All twelve best chains also matched without Strike. Three routes had used it, so most of that comparison was unchanged by construction. A changed replay indicates timing or outcome sensitivity. It cannot prove a power is required or that a human would fail.

## What to verify with people

- Start a fresh Adventure without the optional tutorial. At the first dock, ask what Gather + Jump will do and where 07 will land. Let the player answer through movement first.
- Watch a narrow landing both with and without a purple shield. Ask when the player expects to Pop. Note a missed release, unexpected extra speed or unexplained loss.
- Compare the first boss attempt after the current route and after one visible rehearsal. Count attempts before the first intentional hit, then ask what the player learned.
- Try a second run with a shortcut. Look for an intentional choice, fewer corrections and a reason to return. Record keyboard and touch separately.
- Keep the number of powers and the course layout as separate experiments. A faster time alone cannot tell whether the player understood the move.

The current [course tests](../../tests/acts.test.ts) explicitly expect length, ambushes and three boss acts. Any future structural experiment should review those expectations alongside saved routes and medal times. No game files or saved inputs were changed for this analysis.
