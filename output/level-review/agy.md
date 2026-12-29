# Agy’s course review

Edited summary of Agy’s independent assessment, 28 December 2026. Agy reviewed a packet of current source, the player guide and assembled course data supplied after its command request was blocked in noninteractive mode. The suggestions below are design hypotheses. Agy did not play the levels.

## What to preserve

The player controls the width of a living pack. The best sections let players use that control to solve a problem they can see coming. A launching coil, a narrowing landing or a gold hoop can carry that lesson from the course into the boss fight.

## Where the lesson gets lost

Warp Shield and Thread Block can both bypass the cost of a bad crew landing. The purple shield also stops normal Warp Pop charging. The game places shields around recurring forks, ambushes and narrow lanes. Agy would keep one obvious safety route, reserve the giant for intentional smashing, and try removing automatic Kernel Strike attacks so players have a reason to learn Pop and stomp.

Agy would also try fewer late set pieces, three or four landmark chases across the campaign and fewer changes of rules in the middle of early bosses. The aim is to see if players remember what they practiced before entering the dome.

## Course notes in Adventure order

1. **Tesla.** Keep the mint burst, the fallback hops, the ring staircase and the mint sockets. Drop the early auto-fire and giant. Try the first run without conveyors, flight, the halfpipe, the chase or a mix of enemy types in the arena. Let players learn Gather before they have to identify an enemy.
2. **Hopper.** Keep the different ways up to 04 and the late rails. The gold spring and eye reward a well-aimed jump. Reduce shields, move the narrow turret stretch out and postpone Warp Split until it can recur. Keep one middle phase in the dome.
3. **Volta.** Keep the coil rhythm, first tunnel and catch-and-release practice for Arc Flash. Pick one source of giant form on this course. A gathered coil and a diamond can both grant it. Cut the automatic bolt and shorten the alternating and disappearing deck detours.
4. **Ampere.** Keep the moving carriers, ferries and Firehawk chase. Offer speed on visible straights. Remove the extra slide choice and try skipping the timed cage. Make practice and Surge agree on whether a high-speed ram needs the giant.
5. **Kepler.** Protect the downhill rhythm. Keep fan routes, breaking ice and blue crystals. Try two giant diamonds at most, away from the slalom. Move formation-only decks and the cage off the main descent. Frostbite’s ice skating is a good fit.
6. **Rubin.** Preserve early exits, the two rooftop rewards and later rail choices. Remove the extra slide fork and uphill conveyor run first. The high gold and low mint hoops in Helix keep the vertical theme but leave rail switching behind. Reconsider the chase if it crowds that sequence.
7. **Fermi.** Treat this as a reference for a coherent level. Moving keys, Spread vaults, alternating banks and Discord’s sprint all reward reading the beat. Keep giant form out. Test fewer purple shields, no auto-fire and no detour down the paired slides.
8. **Maxwell.** Keep moving freight, the furnace tunnel and firewall jumps. Both furnace routes give giant form. Differentiate their rewards or drop the duplicate. Remove a convoy, narrow turret decks, extra slides and the final chase before touching the ferry timing.
9. **Pascal.** The rising piston and high eye repeat the same skill especially well. Keep the optional coils and summit. Test a continuous climb without the slide fork, disappearing platforms or uphill conveyor interlude. Keep a single arena challenge in the middle.
10. **Turing.** Keep the narrowing and widening landings, corkscrew and slide alternate. Move the giant away from pulse landings where it protects an over-wide pack. Give the real moth a tell timed to the familiar pulse. Try dropping the late branch, cage and chase.
11. **Blackwell.** Keep the tower routes, InfiniBand switches, dock goal and beam baiting. Cut the uphill conveyors and one of the two late deck rules. Let the player practice drawing fire to a tower before Blackout.
12. **Ada Lovelace.** Keep prism routing, midair switching, the inverted height choice and Mirage’s gold and mint pattern. Reduce the shield supply. Test a direct transition from the last prisms to the arena without the cage, uphill conveyors and chase.

## Questions Agy would test

- Can new players recover from a miss with rescue rings and landing saves when fewer purple shields are present?
- Do players discover Warp Pop without an automatic attack, and do they use it intentionally?
- Do shorter late courses feel more replayable or end too soon?
- Can players find Hopper’s split, Volta’s coil reward and Blackwell’s dock goal without 08’s prompts?
- Do boss rule changes feel like a climax or a separate lesson?

## Verification notes from Codex

The [simulation counts](evidence.md) correct Agy’s estimates for Volta, Maxwell, Pascal and Ada. Ada has eleven diamonds, eight of them Warp Shields. Tesla already has a Memory Leak on the conveyor section. Its boss can add a Scoreboard to the wave. Course sections describe available paths, and shortcuts can skip some sections. A grounded mint target rewards passing through while gathered. Tesla’s boss asks for a slightly longer hold. On Ampere, [ram practice](../../src/breakers.ts#L169) accepts either armor or a fast spread approach, while [Surge](../../src/boss.ts#L854) requires both giant form and speed.
