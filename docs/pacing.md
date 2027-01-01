# Campaign pacing

Run `node tests/pilot/pacing.ts` from the project root to find stretches worth playing through by hand. The report lists each route’s longest stretch, then other non-overlapping stretches of at least four seconds. The metre marks are course coordinates.

## How long can you just hold forward?

The check replays all 12 campaign clears and nine alternate runs. About every third of a second while the player is running on the ground, it copies the simulation, keeps the current speed and direction, then holds forward alone. Picking up rings, crossing checkpoints and hitting speed pads all count as continued running. A hit, a forced slowdown, losing footing for more than 0.18 seconds or entering a different movement mode ends the sample.

The table shows the longest sampled time in seconds per level, including alternate runs for Hopper, Volta and Blackwell. The baseline uses the same check on `2c45666`.

| Level | Before | After | What the player does |
| --- | ---: | ---: | --- |
| Tesla | 5.1 | 4.0 | Dodge the Interrupt, then vault the live trace or take the edge. |
| Hopper | 6.6 | 4.8 | Jump the tether on the lower belt, time the freight lane and dodge the ticket hall block. |
| Volta | 7.4 | 3.6 | Jump the fence, dodge the dive and slip past the Collector before the next fence. |
| Ampere | 6.0 | 4.5 | Dodge the belt block, fire the beam and choose between a center jump and two solid flanks. |
| Kepler | 4.8 | 4.1 | Read the patrol on each ice route and steer around the Dropout before the vault. |
| Rubin | 2.9 | 2.9 | Keep the existing train transfers, skyline turns and shutter fight. |
| Fermi | 5.7 | 4.0 | Clear the tether and time the fourth and seventh keys against alternating fences. |
| Maxwell | 7.5 | 4.6 | Weave between moving blocks after the shot, then jump or skirt the last fence. |
| Pascal | 3.6 | 3.6 | Dodge alternating fences in the lower motor hall or stay in the rafters. |
| Turing | 3.7 | 3.7 | Start the slalom on the first chute. The folding bridge still has a safe center line. |
| Blackwell | 16.0 | 5.8 | Dodge patrols on the banks, weave across the spine, break the shutter and jump the split track or run the shoulders past the tethers. |
| Ada Lovelace | 6.7 | 4.5 | Dodge the bridge exit block, pass the shield guard and take the spring or fight the Collector below. |

The longest stretch on the 12 main clears fell from 14.3 to 4.9 seconds. Both were on Blackwell. The remaining 5.8-second sample starts on the uphill bank of Blackwell’s core route and ends at the left fence on the spine.

A well-chosen line can carry the player through live hazards, especially after a boost or an earlier crew action. The check samples those lines too. It does not measure how challenging a fight, chase, ride or flight feels, or cover every possible approach.
