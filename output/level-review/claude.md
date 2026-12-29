# Claude’s course review

Edited summary of Claude Code’s independent source review, 28 December 2026. Claude read the working tree including local changes. Difficulty and feel are hypotheses for playtesting. Pickup totals agree with [the assembled course audit](evidence.md).

## Design argument

Claude would start with Maxwell and use Fermi as the reference. Give a course one question, let the player try it, vary it and test it again in the dome. Keep the four powers available across the campaign and feature one or two in a given course. Use Shield for recovery, Boost for speed, Block for a smash route and Strike for groups of enemies. Move each away from the test it can bypass.

Gather controls width, launches, deck access, parries, heat and Pop. Claude suggests teaching fold, burst, parry and Pop in sequence. That would change the current tutorial, where Pop is already taught early. Claude also favors fewer compulsory fights, with freely passable enemies elsewhere. Chases can preserve momentum because the player can focus on steering.

## Course notes in Adventure order

1. **Tesla.** Keep the choice between hopping and bursting. A bolt just ahead of the first Collector can defeat it before the player learns what it does. Keep Shield as the only diamond, cut the ambush to one Interrupt and defer wings, locks and the other powers. Preserve the ring run and chase. The boss’s mint sockets fit, but the enemy waves demand different skills.
2. **Hopper.** Keep the rail, rooftop and bypass routes, the later dodge-or-smash fork and the high rails. Give each branch one clear reward. Defer disappearing decks and remove the shield that can protect the crew through the narrow turret stretch. Stomps prepare players for the eye. The flywheel and bull add new lessons.
3. **Volta.** Keep the garden paths, coil launches and final coil sequence. Make the gathered coil reward explicit or remove it. Trim alternating or disappearing platforms and the cage. Arc Flash’s catch and release has good practice targets. Add a coil to the arena relay if the fight should test launch steering too.
4. **Ampere.** Keep the choice between timing the carriers and chaining speed down the low road. Keep the ferries and Firehawk. Remove the late conveyors and timed cage. Put a deliberate giant ram before Surge so the player learns the exact hit the boss accepts.
5. **Kepler.** Steering around patrols and finding the side lane with giant form can be a meaningful risk choice. Keep two or three Blocks on slides and keep the disappearing ice. Defer the formation-only platforms and cage. Frostbite already tests high-speed gathering well. Use one middle challenge.
6. **Rubin.** Keep the rail exits, skyline footwork, bypass rails and high rails. Replace the headwind section. Use a shield on the precision route and speed on the exit. High and low hoops fit Helix. The bull round breaks the pace, and rail leaning never comes back in the arena.
7. **Fermi.** The rising keys, Spread vault and switching banks make timing legible. Remove the formation-only decks and let playing the keys supply the reward. Discord checks a grounded sprint in Spread. Light the keys to a beat if the boss should also test the timing players practiced.
8. **Maxwell.** Start here. Sixteen diamonds compete with freight, heat, locks, a tunnel and combat. Keep the ferry crossings, transfer, later freight and one heat sequence. Delete either the yard or crusher, plus the narrow turret run and cage. Try six or seven diamonds. The long glide skips three sections, so compare ground and flight separately. Jumping a firewall fits the lesson better than bull rounds.
9. **Pascal.** The piston and coil routes solve the same climb. Protect the rising route and summit, keep ledge shields for recovery and drop the disappearing decks and cage. The high eye uses exactly the right motion. Try a taller piston sequence in place of the arena’s unrelated middle challenges.
10. **Turing.** Keep the slide landings and pulsing surfaces. Try a shorter tunnel and remove either formation-only platforms or the late branch. The moth asks for tracking. Introduce that earlier or make it land on a pulsing pad.
11. **Blackwell.** Preserve the early stairs versus lifts, the coils and the two later route choices. Keep either switching banks or formation-only decks. Drop the cage. Put the first sight-baiting rehearsal on a fixed surface so the player can learn to dodge before adding platform motion.
12. **Ada Lovelace.** Keep prism routing, refraction and the chase. Remove the uphill conveyor run, disappearing decks and cage. Test the narrow section without its shield. Course gold routes ask for Spread on takeoff, while Mirage accepts either formation at height. Make that distinction visible or use the same rule.

## Questions Claude would test

- Can players describe the main idea of each course afterward?
- Which pickups do they steer toward deliberately and which replace something they meant to keep?
- Do they predict that Warp Shield stops charge building?
- How often do players find flight shortcuts? Do those discoveries feel earned?
- How much time and how many retries do ambushes cost? Which boss changes create confusion?
- After trimming, do players miss the removed sequence?

## Verification notes from Codex

[Fermi already awards a chord](../../src/sim.ts#L1217) for completing a group of keys. Claude’s suggestion can build on that reward. [Long glides](../../src/glide.ts#L27) can bypass some ground sections. [Turing’s](../../src/boss.ts#L947) marked moth and [Ada’s](../../src/boss.ts#L713) high prism are different tests. Only Ada uses a height check for the gold prism.
