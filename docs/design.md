# BRRRR design philosophy

*Design direction for Adventure · 28 December 2026. The [player’s guide](playing.md) describes the current game. This document guides future changes.*

**Bring the whole crew home at speed.**

The best moment in BRRRR is landing all 32 threads on a strip that looked too small, seeing the road open up and firing a Warp Pop straight through the next obstacle. The player chose where to land, how long to stay together and when to let go. Build the game around making that moment happen often, in surprising places.

## What makes a run feel good

1. **The crew matters.** A wider pack makes a landing harder. A clean landing with everyone aboard should feel like an achievement. When a thread tumbles away, show why and give the player a chance to bring it back.
2. **Speed is something you earn and carry.** Let a good choice improve the next move. A Pop leads into a straight, a carve lines up a jump, a clean tunnel exit sets up the next landing. Leave room to enjoy the speed.
3. **One decision at a time.** A course can have a lot of variety. At any given moment the player should know which choice matters. Avoid asking them to read a pickup, choose a fork and learn an enemy counter on the same approach.
4. **Give each city a skill worth remembering.** Introduce it safely, offer a faster way to use it, then bring it back under pressure. The boss should feel familiar before 08 says a word.

## Give each jump a clear purpose

A player approaching a gap should be able to point to the landing and say what pressing Jump will do. Give each takeoff spot one special move. Keep ordinary jumps available from clear ground. An SM dock records a race choice and can stand on its own without a launcher.

| What the player sees | What the player can expect |
| --- | --- |
| Open ground | Tap Jump for a short hop or hold for height. Steer in the air and Gather for a narrow landing. |
| Cyan fan with a vertical column of wind | Cross it while spread to rise straight up to a higher platform. Keep the same horizontal position throughout the lift. |
| Spring or coil | Run onto it for an immediate bounce that carries the crew forward. |
| Mint and gold prism arrows | Choose a destination with Gather or Spread, then jump. The dotted arc shows the route, and the player can switch once in the first half. |
| Blue wings | Gather and jump to start a longer flight. Steer through the gates. |

**Give every course at least two optional [updrafts](../src/dock-routes.ts).** Space them apart so the player can try the lift early and recognize it again later. Use the side of a wide platform and keep the ordinary line through the middle clear. Keep fans away from prisms, wings and spring takeoffs. On Ada, leave both landing docks clear so the player can read the next rail or rooftop jump.

**The fan takes 07 straight up.** Show rising air above a cyan rotor. Spread on the rotor to rise through three rings without drifting forward or sideways. The rooftop opens overhead and closes under the crew. Let the player stop there, steer for either bonus ring, then jump or run off the far edge to rejoin the course. Gather over the fan to stay low.

Kepler’s first fork shows how to use a whole dock for a fan. The left dock lifts 07 eight metres to the roof. The right dock keeps both formations on the low route. Both choices still count for the race.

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

Chases, NVLink, InfiniBand and Overclock belong in BRRRR. Each gives the player a different way to read a route at speed. Keep all seven current chases, the four tunnel runs and the optional halfpipes as the starting point. Make room by cutting repeated fights and unrelated platform sequences first.

| Section | The decision | How it should feel |
| --- | --- | --- |
| Chase | Which lane will still be safe when I reach it? | The camera reveals the threat, then gives the road back before the first dodge. The first three pursuers teach the lane warnings with bolts, fire and etchant. The later four add timed mines, expanding waves, gravity wells and split lasers. Let the player steer without managing heat or pickups. |
| NVLink | Can I collect the packet and still make the opening? | Volta teaches wide gates, Maxwell rewards precision and Turing tests diagonals through a corkscrew. The mint line always reads first. The packet is a voluntary detour. |
| InfiniBand | Do I trust my aim enough to take the small gold port? | Keep Blackwell’s choice between a generous route and a faster one. Make the gold port itself the reward. A clean switch needs no extra button. |
| Overclock | Where do I want to be on the next wall? | The bowl carries a beginner through. A skilled player takes a faster line by carving, jumping or committing to a bank. Let a missed strip cost time while leaving the next move playable. |

**Give each transition room.** Show the new line before the controls change. Let players see the exit and the first landing. After a chase, give them a short stretch to regroup and recognize the boss move. When a tunnel and chase share a course, put the city’s main skill between them.

## Overclock should change how you drive

The [current halfpipes](../src/overclock.ts) give Tesla, Volta, Fermi and Pascal their own bank shapes and boost timing. The other eight courses share four longitudinal strip positions. Vary where the reward sits, what players can see and where they land. Keep steering and Jump familiar. A player should be able to describe the difference between two routes without mentioning the colors.

The first four prototypes and the remaining sketches each pair a city’s main skill with a way to practice it at speed.

| City | Main skill | Overclock variation to try |
| --- | --- | --- |
| Tesla | Gather for a narrow landing, Pop into open space | A broad S with the exit visible from the first wall. One clean bank change lines up the ramp. |
| Hopper | Choose a route and control the landing | Show the existing transfer back to mint from the entrance. Ride high to stay in the pipe or cut low to exit early. |
| Volta | Aim a launch | Hold the right wall through a long bend. Two high strips carry the pack above the patrol. |
| Ampere | Time a moving crossing | Let a passing carrier reveal a fast crossing. A steady outer line stays clear. |
| Kepler | Steer through a descent | A downhill bowl with a low, quick line between patrols and an unobstructed high wall. |
| Rubin | Choose when to leave a rail | Two visible exit heights. Launch high toward a rooftop or stay low for a direct rail approach. |
| Fermi | Read the rhythm of moving keys | Space crests like the keys on the course. Three well-timed landings play the chord. |
| Maxwell | Read moving freight | Cargo crosses the bottom of the bowl. Choose an early crossing or carry speed around it on the wall. |
| Pascal | Use height to set up the next jump | A climbing pipe with two shelves. Ride the left bank up both steps and return to the center for launch. |
| Turing | Time the width of a landing | Let a wide strip contract and expand on the familiar beat. The floor underneath stays safe. |
| Blackwell | Choose precision or safety at each switch | Repeat the port choice as a broad low line versus a narrow high line. Let players switch at the next bend. |
| Ada Lovelace | Commit to a branch and revise it once | Show two lines that trade height midway. A single cross-bowl jump lets the player switch to the other exit. |

Compare Tesla, Volta, Fermi and Pascal through steering, timing and height alone. If a variation needs a new control or a paragraph of coaching, simplify the terrain.

## Give each reward a job

Warp Pop is the dependable player action. A pickup earns its place when it creates a tempting route or helps a player recover. Start with one featured power per course and add a second only when the two routes offer a clear choice.

| Reward | Direction |
| --- | --- |
| Gold rings and rescue rings | Keep the crew visible and worth saving. Place them along the line players should learn to read. |
| Shared Memory | Cover individual landing mistakes. Keep the gold shield with a plus as the recognizable source of landing saves. |
| Warp Shield | Protect against incoming hits. Let normal heat and Pop timing continue. Avoid granting automatic narrow landings or cooling the player out of a charged Pop. |
| Warp Boost | Mark an optional fast line with the runout visible. Keep boosts away from blind precision jumps. |
| Thread Block | Make a short, deliberate smash route. Put the giant before a convoy or a practice ram, away from the course’s defining width test. |
| Kernel Strike | Try removing it from the main route first. If it earns a place, reserve it for a clearly marked enemy group on an optional path. |

Keep the single pickup slot. Avoid replacing a power before the player reaches the reason they chose it. Never make a random pickup the only way through a required encounter. If a boss needs a power, teach the same move on the track and renew the power inside the arena.

## Edit the course around the payoff

**Tesla as a first run.** Both docks launch to the same broad deck. The player can practice a narrow landing, Pop through a patrol, then choose the mint path or Overclock. The mint path rewards the landing with Shared Memory. There are no timed power-ups, conveyors or mandatory combat stops on the track. The Memory Wall leads to a practice socket that uses the same hold as Short Circuit.

**Ampere as a consistency check.** Preserve the low road, carriers and Firehawk. Move a renewable giant pickup beside a practice fist. Require the same armor and speed that Surge expects. Remove the extra timed cage before adding another explanation.

**Maxwell as a pacing check.** Keep the water block crossings, coolant NVLink, a heat sequence and the chase. Compare a ground route without the duplicate convoy, turret stretch and second combat stop against the existing route. Keep the long glide worth discovering. Test pickup changes separately.

For any boss, start with the move the player practiced. Change the timing, angle or available space in the middle. Let the final hit reward mastery of that same move. Keep a second arena game only if it strengthens the lesson.

## How we decide whether it worked

The [replay audit](../output/level-review/evidence.md) records the routes before the Tesla pass. In an additional heat check, none of the twelve scripted clears reached the warning. A player who forgets Gather is on will teach us more about the heat penalty than a perfect replay.

- **First run.** Without prompting, can the player predict a landing, fire one intentional Pop and recognize the cause of the first lost thread? Test touch and keyboard separately.
- **Recovery.** Can a player who overheats keep steering, release the charge and see where to recover the crew? Watch for accidental repeat losses and unavoidable penalties on scripted transitions.
- **Second run.** Does the player voluntarily take a different line through the halfpipe or tunnel? Ask which move they want to try again.
- **At the dome.** Can the player land a deliberate first hit using something learned on the track? If they need a new explanation, revisit the last practice opportunity.

When two ideas compete for the same stretch of road, keep the one that makes the next move more satisfying.
