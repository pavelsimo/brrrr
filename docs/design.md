# BRRRR design philosophy

*Design direction for Adventure · 28 December 2026. The [player’s guide](playing.md) describes the current game. This document guides future changes.*

**Bring the whole crew home at speed.**

The best moment in BRRRR is landing all 32 threads on a strip that looked too small, seeing the road open up and firing a Warp Pop straight through the next obstacle. The player chose where to land, how long to stay together and when to let go. Build the game around making that moment happen often, in surprising places.

## What makes a run feel good

1. **The crew matters.** A wider pack makes a landing harder. A clean landing with everyone aboard should feel like an achievement. When a thread tumbles away, show why and give the player a chance to bring it back.
2. **Speed is something you earn and carry.** Let a good choice improve the next move. A Pop leads into a straight, a carve lines up a jump, a clean tunnel exit sets up the next landing. Leave room to enjoy the speed.
3. **One decision at a time.** A course can have a lot of variety. At any given moment the player should know which choice matters. Avoid asking them to read a pickup, choose a fork and learn an enemy counter on the same approach.
4. **Give each city a skill worth remembering.** Introduce it safely, offer a faster way to use it, then bring it back under pressure. The boss should feel familiar before 08 says a word.

## Give the last stretch a job

Decide what the player should carry into the lift. On Ampere, the feed belt lines up a ram and the Beam breaks the casting wall to reveal a split track before Surge. On Kepler, the payoff is speed. The tight final bank runs straight onto the lift approach. Leave that turn free of pickups that demand a new input.

Choose a crew power when it changes the route or gives the player a useful break. In Hopper the crew can turn the gap into a moving staircase to the signal box. Players who take the sleepers get a lower line with two running jumps. On Fermi the runners collect rings while the player takes a breath between two drum patterns. Try the section without the power and check that the other path is still worth taking.

## Design the miss as a second route

A high route should tell the player what happens if they fall. Platform nine catches players who run off the signal box. The gold arrows on high springs mark a landing above the camera’s horizon. Pascal puts the Beam on the motor floor while the trolley passes overhead. Keen players can take the lower route on purpose. Give each line a recognizable landing and a shared view of the next checkpoint.

Keep the differences playable. In Kepler the low route lets you steer continuously while the shelf asks for two jumps. In Blackwell, follow the bank twelve metres down, or launch above the same turn to ride a rail. In Turing the decision is when to cross. The leaves trade width while the crew assembles a rising bridge beside them.

Put the enemy where the intended counter has room to work. A charging guard needs a clean sidestep. A gun on a raised flank needs a visible return shot. Keep the next safe landing in view when the camera drops under a roof. Check it at phone width, particularly when the player drops off the trailing edge.

## Give the gate an exit

All routes on each course meet at one Sync Captain. A larger city enemy leads two helpers. The three gold plates above its head show how many hits remain. The gate stays locked until the last plate breaks, then clears the helpers and their shots. The camera pulls back so a charge past the crew stays in view.

Ada has a separate final wave. The Beam breaks the wall at the court entrance. Give players time to see the two raised gun decks before the first volley. A deliberate Pop can finish a stalled wave after fourteen seconds.

The seven pursuits still get a clean reveal. Avoid adding another generic circuit after the escape. Blackwell earns its exception by turning the pursuer’s gravity into the player's next move.

## Give each jump a clear purpose

A player approaching a gap should be able to point to the landing and say what pressing Jump will do. Give each takeoff spot one special move. Keep ordinary jumps available from clear ground. An SM dock records a race choice and can stand on its own without a launcher.

| What the player sees | What the player can expect |
| --- | --- |
| Open ground | Tap Jump for a short hop or hold for height. Steer in the air and Gather for a narrow landing. |
| Spring or coil | Run onto it for an immediate bounce that carries the crew forward. |
| Mint and gold prism arrows | Choose a destination with Gather or Spread, then jump. The dotted arc shows the route, and the player can switch once in the first half. |
| Blue wings | Gather and jump to start a longer flight. Steer through the gates. |

**Keep both race docks readable.** On Kepler the first slide runs directly to the split. Either dock registers the race choice, and both lead back to the same bank. Give the player time to look down the next wall.

## Gather creates a decision

Spread gives the crew room to cool. Gather pulls everyone in and builds heat. Warp Pop turns that pressure into a burst of speed and a shockwave. The player gets to decide whether to spend it now or carry it across one more gap.

**First tuning experiment.** A charged Pop stays available at maximum heat. Holding it longer costs threads. Times below assume a cold start.

| Time gathered | What the player sees and can do |
| --- | --- |
| Before 0.75 s | Tuck in for a landing. Spread early for a quiet exit at normal speed. |
| From 0.75 s | The ring turns gold. Spread to fire Warp Pop. Waiting longer gives no bigger blast. |
| From 3.4 s | The ring pulses and a rising sound warns of heat. Keep the ready signal visible. |
| From 4.3 s | Flash the outermost thread and show the Spread or Blast input. The first loss is still avoidable. |
| At 5 s, then every full second beyond | One thread breaks away each time. The pack stays narrow. Spread to fire the Pop, cool down and stop further loss. 07 is always safe. |

Imagine reaching the edge of a narrow bridge at 4.8 seconds. You can Pop onto a wide side deck now, or keep the pack tight, risk one thread and Pop down the faster straight. Both choices make sense. A bridge with no safe way to release before the first loss fails this test.

- Use the same rule for tap-to-toggle and hold controls. Keep the pack’s current state visible, especially on touch. A tap can leave Gather active long after a thumb lifts.
- Keep one heat indicator. Pair color with movement, sound and a clear input cue. Never make a player look away from the landing to read a countdown.
- Group losses from one prolonged Gather into one rescue opportunity on the next safe stretch. Keep the existing rescue vocabulary. Avoid a trail of competing markers.
- A miss should have one understandable consequence. Losing a thread already costs the player. Avoid a forced Spread, a speed cut or an input lock on top of it.
- Only charge for a choice the player controls. Automatic formation on rails, in tunnels and during chases lets the crew cool. Never charge for cinematics or forced movement, or trigger a Pop just because control changed. Give any required Gather a safe release point, including in the dome.

The first pass uses this [heat system](../src/coherence.ts) across the game. Test the warning window and loss rate with new players on touch and keyboard before settling on these timings.

## Keep the big moments

Chases, NVLink and Overclock belong in BRRRR. Each gives the player a different way to read a route at speed. Keep all seven current chases, the four tunnel runs and the optional halfpipes as the starting point. Make room by cutting repeated fights and unrelated platform sequences first.

| Section | The decision | How it should feel |
| --- | --- | --- |
| Chase | Which lane will still be safe when I reach it? | The camera reveals the threat, then gives the road back before the first dodge. The first three pursuers teach the lane warnings with bolts, fire and etchant. The later four add timed mines, expanding waves, gravity wells and split lasers. Let the player steer without managing heat or pickups. |
| NVLink · Volta | When do I let go? | One bank follows the winding over its crest. The last ring calls for a release to center. |
| NVLink · Maxwell | Can I line up several doors at once? | Show the low passage through the moving freight, then call for one sustained climb. |
| NVLink · Turing | Where will the opening be when I reach it? | Give the moving rim a full beat in view. Keep the mint mark on the intercept and reward staying still twice. |
| NVLink · Blackwell | Which side of the mass puts me in position for the next switch? | Gold changes the approach angle and the next mint port. Every switch offers a way back to safety. |
| Overclock | Where do I want to be on the next wall? | The bowl carries a beginner through. A skilled player takes a faster line by carving, jumping or committing to a bank. Let a missed strip cost time while leaving the next move playable. |

**Give each transition room.** Show the new line before the controls change. Let players see the exit and the first landing. After a chase, give them a short stretch to regroup and recognize the boss move. When a tunnel and chase share a course, put the city’s main skill between them.

## Overclock should change how you drive

[Six cities offer Overclock](../src/overclock.ts). Tesla teaches the bank change, Hopper offers an early mint transfer, Volta rewards the outside wall, Rubin feeds a rail crossing, Fermi asks for a beat and Pascal trades speed for elevation. Preserve a clear view of the landing on exit.

The other six use that distance for [playable city machinery](../src/crossings.ts). Ampere gives room to build ramming speed. Kepler continues the carve. Maxwell gives three suspended loads time to come together. Turing keeps the center of the bridge while the outside folds. Blackwell trades a broad arc for a narrow speed line. Ada sends two reflections around the same gap.

A shortcut may bypass a lesson. Keep a second chance on the main route or in the opening of the arena. The [campaign board](../output/gauntlet/index.html) shows those joins, both recorded approaches and the corresponding guardian move.

## Give each reward a job

Gold rings mark running lines and launch points. Their placement shows a line through the level. Give players enough time to see the next landing through the center of the ring.

| Moment | What the player sees |
| --- | --- |
| Wake threads | Four gold segments separate and four robots join the formation. Each ring banks six credits before upgrades. |
| Fill the warp | All 32 threads pulse together with a short motor rev. Further rings maintain speed. |
| Recover lost threads | The missing robots wait inside a gold rescue ring. One pass brings the group back. |
| Protect a landing | Gather at an SM dock or in an amber lane to earn four Shared Memory saves. |
| Accelerate | A green lightning bolt floats over a round pad. Keep the next stretch of track visible behind it. |
| Form a Thread Block | The pink face uses the same diamond frame and round pad on Ampere’s forge deck and in Surge’s arena. |

## Edit the course around the payoff

**Tesla as a first run.** Both docks launch to the same broad deck. The player can practice a narrow landing, Pop through a patrol, then choose the mint path or Overclock. Gather on the dock to earn Shared Memory. Keep the track clear of boost strips, conveyors and mandatory combat stops. After the Memory Wall, an Interrupt charges from the right before the final beam.

**Ampere as a consistency check.** Preserve the low road, carriers and Firehawk. The pink forge forms a Thread Block that can smash the shield guard. Keep the left lane clear for a bypass and reactivate the forge on recovery at dispatch. At the presses, route the two outer latches left then right. Each raises its row over 24 ticks, keeps it flush through tick 210 and releases over 42 ticks. Leave the center free for players timing their Pops.

**Maxwell as a pacing check.** Keep the water block crossings, coolant NVLink, a heat sequence and the chase. Use the mint seam to show the actual walkable overlap. The guard rides the second load, leaving a clear right lane. The long glide starts after the transfer.

For any boss, start with the move the player practiced. Change the timing, angle or available space in the middle. Let the final hit reward mastery of that same move. Keep a second arena game only if it strengthens the lesson.

## How we decide whether it worked

The [replay audit](../output/level-review/evidence.md) records the routes before the Tesla pass. In an additional heat check, none of the twelve scripted clears reached the warning. A player who forgets Gather is on will teach us more about the heat penalty than a perfect replay.

- **First run.** Without prompting, can the player predict a landing, fire one intentional Pop and recognize the cause of the first lost thread? Test touch and keyboard separately.
- **Recovery.** Can a player who overheats keep steering, release the charge and see where to recover the crew? Watch for accidental repeat losses and unavoidable penalties on scripted transitions.
- **Second run.** Does the player voluntarily take a different line through the halfpipe or tunnel? Ask which move they want to try again.
- **At the dome.** Can the player land a deliberate first hit using something learned on the track? If they need a new explanation, revisit the last practice opportunity.

When two ideas compete for the same stretch of road, keep the one that makes the next move more satisfying.
