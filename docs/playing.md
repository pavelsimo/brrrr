# BRRRR player’s guide

[Back to BRRRR](../README.md)

## Play the tutorial

Choose **Tutorial** on the title screen or at course select with **T** or the controller’s **left bumper**. The game waits for your input, even in midair. Follow 07 through the rings, ride the rail and practice two narrow landings. Then skip ahead to Deadlock for a one-hit fight and run through the gold gate.

Press **R** or **Y** to start over, or **L** or **Back** to choose a course. You can replay the tutorial at any time. It leaves medals, records, ghosts and teammate routes untouched.

## Start a run

Press **Enter** twice to play Hopper, or **A** twice on a controller. Move to skip the flythrough and start racing.

On a touchscreen, tap **Press Start**, then **Play course**. Tap **Skip** to skip the flythrough. Drag the stick on the left to steer, tap **Jump** to leap and tap **Gather** to pull the pack together. Drag outside the controls to look around. Tap the pause icon to restart or change courses.

Tap the rim of the stick for immediate movement or drag from the center to ease into a turn. Tap **Gather** before a jump or in midair. It stays on when you lift your thumb. Tap the same button, now labeled **Spread**, to open the pack. You can also slide between the two buttons to trigger both actions.

To try another course, swipe across the cards or use the arrows or D-pad after the first press. All twelve courses are open.

| Action | Keyboard and mouse | Gamepad |
| --- | --- | --- |
| Move or steer in flight | WASD or arrows | Left stick |
| Jump | Space | A |
| Toggle Gather | Tap Shift | Tap X |
| Brake | Hold B | Left trigger |
| Look around | Drag, Q to center | Right stick |
| Restart | R | Y |
| Choose a course | L, or 1–9, 0, − and = to launch directly | Back, then D-pad and A |
| Pause | Esc | Start |
| Mute all sound | M | X while paused |
| After a finish | R to retry, Enter for the next course, click Run details | A to retry, X for the next course, B for details |

Pause for tips or open **Settings** to change keys, hints, graphics and sound. **Reduced motion** skips the flythrough, stops tips rotating and stills the circuit lights.

## Your companion 08

Look for a speech bubble over the blue robot at the starting line. Once you move, 08’s portrait appears beside each message. Keep running. The messages appear and clear on their own.

08 points out shortcuts, celebrates rescues and offers a clue if you get stuck in a fight. Miss again for a more specific suggestion. Turn off **08 dialogue** in Settings for a quieter run. **Hints** controls the movement prompts separately.

## Your first run on Hopper

Hold **W** through the spring and the three rings. When you reach the turntable, release W and hold **A** to catch the mint rail. Ride it to 02, then hold **W** to launch to 04. At the first narrow gap, keep running through “Get ready for the gap”. When you see “Jump now”, tap **Space**, then **Shift** during the jump. You can stay gathered for both narrow jumps. Tap **Shift** again to spread out.

For the right path, press **D + Space** on the turntable to reach the first pink pad. Tap **Shift** in midair to keep the pack together. Press **W + Space** on each pad to follow the curve up to 06. Steer back or shuffle to break out of the jump assist.

With **Hints** on, the controls change as you approach these turns. The opening prompts retire after your first clear on that course. Wing pads and moving targets keep their cues.

## Take the high route

Look for blue wing pads on all twelve courses. On Hopper the first one sits before the relay fork. Tap **Gather** on the deck, then press **Jump** on the pad to launch. If you land already gathered, spread and tap Gather again. Steer left or right to line up each gate.

- **Gold** needs spread wings. Spread before you pass through.
- **Mint** needs folded wings. Stay gathered as you dive.
- **Two red drones** guard the landing. Press Jump again after the last gate to barrel roll through their link.

Each new gate you hit boosts your speed and wakes up to four threads. Miss one and you slow down. Hit every gate or roll through the drones to fill shared memory and clear nearby locks and patrols at the landing.

## Formation jumps

On courses 10–12, a dotted arc shows where **Jump** will take you. Any part of the marked deck works. On a single-color deck, switch to the other formation for a normal jump.

The routes borrow three ideas from [Modal’s GPU Glossary](https://modal.com/gpu-glossary). The game takes a few liberties with the hardware.

- **Tesla** turns [memory coalescing](https://modal.com/gpu-glossary/perf/memory-coalescing) into a shortcut. Nearby memory requests can share a transfer. Gather on mint to cross a row in one jump.
- **Fermi** turns [bank conflicts](https://modal.com/gpu-glossary/perf/bank-conflict) into a musical choice. Different banks can work in parallel. Spread on gold to play them together, or stay gathered and land on each moving key separately. Play all three keys in a group to wake up to eight threads, once per group.
- **Ada Lovelace** takes its branching paths from [warp divergence](https://modal.com/gpu-glossary/perf/warp-divergence). Your entire pack follows one branch. Gather for mint on the left or spread for gold on the right. Toggle formation once during the first half of the jump to bend the arc toward the opposite landing.

## Matrix floors

Try **Volta** and run straight ahead. The floor lights up the row and column under 07. The signs along the edges stand for +1 and −1. Multiply the four pairs and add them to get the number at the crossing. When all four signs match, the answer is **+4**.

Run or land on a **gold +4** to fill shared memory and build your chain. The floor turns blue once you’ve claimed it. Each floor pays once per run. Look for diamonds, chevrons and diagonal stripes across all twelve courses.

## Practice on the way to the dome

Look for moving targets marked **Breaker**. Each one teaches a move for that course’s boss. Try stomping a gold eye in Hopper, catching a blue spark and releasing it in Volta, or baiting a sight and dodging away in Blackwell. Each target adds to your chain and fills shared memory once. You can run past them.

## Keep the warp together

Tap **Shift**, **X** on a controller or **Gather** on touch to switch formation. Jumping keeps your choice. When Gather is on, the bar under the thread count and the ring around the touch button show your remaining **coherence**.

- At **3 seconds**, the meter turns amber and the back of the pack starts shaking.
- At **5 seconds**, it turns red. Spread out before the countdown hits zero.
- At **7 seconds**, one thread breaks away. You lose one more each second you stay gathered. Thread 07 always stays.

Spreading out restores two seconds of coherence per second. A full recharge takes **3.5 seconds**. Briefly toggling off only restores the time you earned. Rails and NVLink tunnels pull everyone in automatically and let coherence recover.

You’re **Thread 07**. Each robot in your warp is a thread. Its numbered place in the warp is its lane. Four threads start awake. Gold rings wake the rest, four at a time. Once all 32 have woken up, each ring you haven’t collected can bring one lost thread back.

A bad landing costs six threads at most. Lost threads tumble onto the deck ahead inside a gold ring. Run through it within six seconds to win them all back. Falling costs two threads, and they wait just past the checkpoint. Glider gates, Warp Split and Bug Bash stars also revive lost threads.

With hints on, a mint target shows where you’ll land if you keep steering the same way. An amber target means some threads would miss. Look for their amber squares on the grid. Tap **Gather** to pull them in. A red X marks the nearest edge when 07 would miss. Gather keeps your speed and jump distance unchanged. To brake on touch, drag the stick lightly near the center. If you fall, you return to a checkpoint and the clock keeps running.

Gather as you reach your first numbered dock to save up to four threads at later gates and landings.

For a **Perfect Gather**, jump at full width with all 32 threads, then turn on Gather in midair and keep it on until you land. Choose a narrow platform where the spread formation would lose someone. Land without armor, a shield or a shared memory rescue. Listen for the rising chord and look for **Coalesced!** Check your total in **Run details**.

## Warp Shuffle

On a normal jump, stay spread and steer left or right. Tap **Jump** a second time before the final descent. 07 takes the sideways position of the outermost awake teammate on that side. Watch the lane number flash as you roll. You keep your forward speed and get no extra height. You can shuffle once per jump, then gather to stick the landing.

## Chase a clean run

Every course offers three medals. Deliver 32 threads, reach the clean chain target and finish under the time shown in the course picker. You can earn them on separate runs. Finish to bank your medals and longest chain.

Each run also earns a rank from D to S, based on threads delivered and the time medal’s pace. Deliver all 32 within that time for an S. The results screen shows what you need for the next rank.

Land a forward jump on new ground, bank through a rail turn, clear a relay gate, dodge an NVLink barrier, smash a bot or hit a boss to build your chain. Each step adds a note. Falling, taking damage, spending shared memory to save a thread or missing a boss target breaks the chain. Your best streak stays on the results screen under **Run details**.

Turn on **Best ghost and splits** in Settings to race your highest-scoring run. At every tenth of the course, a negative time means you reached that point first. A positive time means the ghost got there first. Your fastest time and highest score can come from different runs.

## Leave the rail early

Lean in the direction of the gold arrows as you pass them to boost. You can also let the rail carry you.

- **Hopper** has three turns. Lean left, right, then left. On the last boost, press **Jump** when the sign lights up to fly to 02. Hold forward for the launch to 04.
- **Rubin** has a gold shortcut to SM 81. Lean left into the first motor, jump left when the sign appears, then hold forward across the small landing. Stay on the main rail if you want to choose between both rooftop docks.

## Choose a branch

- The **Uniform Branch** (mint) is narrow. Gather before you step on and grab the blue bolt to stay fast.
- The **Divergent Branch** (purple) starts **Bug Bash**. Your threads split into two squads. Only one can attack at a time, so you run at half speed between dashes.

### Bug Bash

Run down the middle of the purple track. **Gather** to send the even squad after mint beetles. **Spread** for the odd squad and gold beetles. If you see a steering arrow, move that way to get within reach. A lone thread can hit either color.

Match the beetle to squash it. For a star, tap **Jump** when the prompt lights up. Your squad dashes forward, sends the beetle tumbling and wakes up to two more threads. On touch, tap Bash while gathered for mint or spread for gold.

A miss can cost two threads. Squash every bug to fill shared memory. Earn every star, including the crowned beetle’s, to reunite early and blast out of the fork with **Turbo**.

On **Hopper**, the order is mint, gold, mint. After two hits, press **Right + Gather** while the rings are lit to launch across to the fast lane, or stay on purple for the crown.

## Warp Split

On **Hopper**, look left at the checkpoint just before the purple and mint fork. With at least two threads, tap **Gather** on the deck and press **Jump** on the twin arrows. The pad works once per run.

07 leads the gold pack on the left. The mint pack flies on the right. Steer both together. Toggle Gather to move the packs together or apart.

1. Steer **left** and spread for the gold rings.
2. Steer **right** and gather for mint.
3. **Center** the stick or release left and right. Spread for gold.

Each pair boosts your speed, adds to your chain and wakes or revives up to four threads. A miss slows you down and breaks the chain. Hit all three to fill shared memory. The two packs reunite automatically at the next checkpoint. You can teach 08 this route.

## Routes worth trying

| Course | Try this on your next run |
| --- | --- |
| Hopper | Run the right bend after 04. Later, take Megacore through the convoy or weave past three blockers on the left. |
| Volta | Cut through the gardens. After the relay, turn left for the coil chain or jump right for the shield. Once the lock breaks, steer right to the spring. |
| Ampere | Chain three speed boosts down the low road. Take the outside rail to bypass the S-bend. |
| Blackwell | Break both locks on the stairs, then look for the outside terrace near the dome. |
| Kepler | Carve left for Tensor on the second slide. After the relay, turn right while enlarged to break the first lock, then swing back left. |
| Maxwell | Run from the fourth ferry onto the gold spring. Steer left in midair for Tensor. Later, take the upper catwalk or jump right onto the moving pallet for Cache. |
| Pascal | Follow the outside springs around the piston stacks. Cut right for Tensor and steer left onto the anvil. |
| Turing | Follow the rim around the pulsing pads. Steer around both sweepers on the late descent. |
| Rubin | After the long drop, grab the shield before takeoff. Leap left to smash the lock. Dodge right, then cut back left for Cache. |
| Tesla | Jump from the first dock while spread. Gather in the air and zigzag through the mint hoops for shared memory. |
| Fermi | Take the left dock for Warp Shield and jump while gathered onto the first moving key. Listen for the chord on the third. |
| Ada Lovelace | Take both high rails by choosing mint first and gold second. For both low routes, reverse the order. |

## Break the dome

Run onto the lift after the last checkpoint. It carries the whole warp up to the arena in 1.5 seconds. When the lift docks, the boss draws power from the GPU for three seconds. Your warp and the race clock pause. Read the tip at the bottom of the screen and get ready to move when the meter fills.

Red circles warn where a volley will land. Step clear, or wait for the circle under you to turn amber and **tap Gather**. A successful parry turns the warning mint and gives you a guard against the next hit. Toggle Gather off before your next parry. If you tap too early, you can’t parry again for 0.4 seconds, so dodge instead.

| Course | Boss | How to land a hit |
| --- | --- | --- |
| Hopper | Deadlock | Stomp the eye once it opens cyan. On the second pass, jump the sweep or run into it and tap Gather to flip Deadlock. The last dive lands across the deck, so run for the circle and jump the shockwave on the way to the eye. |
| Volta | Arc Flash | Move into the blue orb’s path. Gather to catch it and spread before it overloads. |
| Ampere | Surge | Take the pink Megacore and sprint into each fist. Ram the visor when it drops. If your power expires, grab another Megacore. |
| Blackwell | Blackout | Lead the crosshair over a gold tower. Run clear when it locks red and let the blast destroy the tower. |
| Kepler | Frostbite | Gather and skate through the orbiting blue crystals. Jump red shards or tap Gather at contact to shatter one for a guard. |
| Maxwell | Overheat | Jump each firewall just before it reaches you. When two walls cross, clear both. For a faster hit, run to a side vent and tap Gather as it erupts. |
| Pascal | Stack Overflow | Run onto the piston and steer forward into the high eye. Dodge the low sweep on your way to the next piston. |
| Turing | Race Condition | Remember which moth wears the crown. Follow it through the Warp Shuffle and jump into it once the copies separate. A decoy costs threads. |
| Rubin | Helix | Steer to bait the hoop, then line up with the marked lane. Jump through the high gold hoops and gather on the ground through the low mint hoop. |
| Tesla | Short Circuit | Gather inside each mint socket until it fills. Leaving early resets the charge. |
| Fermi | Discord | Spread and sprint through four gold keys. Reverse as soon as the next key appears. |
| Ada Lovelace | Mirage | Jump into gold, gather on the ground at mint, then jump for the last gold prism. |

Missed Deadlock’s eye after a dive? Watch the arm lift a flywheel. Once the dotted line stops tracking you, run sideways to dodge. For a counterattack, stay in its path and tap **Gather** when the line turns amber. From a standstill you have about 0.4 seconds. A clean return hits the visor.

Getting hit costs up to two threads. Grab them from the gold ring before they fade. You can still win with just 07. Press **Jump** during the power-up to skip it. When the dome opens, run through the gold gate.

## Race with 08

Reach a checkpoint, then finish, retry or switch courses to let 08 practice your route. Once 08 can finish on its own, choose **Run together** after a solo run.

Before moving, click the route in the grid panel to change 08’s dock. Look for the cyan marker. On Hopper, try sending 08 along the mint rail to 02 while you take the pink pads to 06.

- **Solo score** measures threads delivered per second. Your ghost follows your best run.
- **Race results** show who finished first.
- **Grid time** stops at the last delivery. Docks take 1.5 seconds to recharge, so aim for different ones. More threads break a tie.

Open **Run details** for individual times, dock delays and rescues. Your browser saves routes and records locally. When the course changes, 08 tries each saved route again. Only routes that still finish can enter a race. If you see **Session only**, reloading clears new progress.

## NVLink

07 follows the tunnel at twice normal speed. Volta climbs over one high crest, Maxwell dives twice, and Turing winds through a corkscrew. The warp follows those bends automatically. Steer toward the green arrows to avoid the purple electricity.

W and S steer up and down on screen, even when the tunnel twists. A and D steer left and right. Release to center or hold two directions to move diagonally. When the opening lights up and a check mark appears, you’re lined up. Keep steering until the meter fills, then follow the next direction. A shock costs up to four threads. After the last barrier you land at a checkpoint and regain normal controls.

For a faster line, follow the diagonal arrow to a gold packet. Tap **Jump** after collecting it (on touchscreens, tap the glowing **Boost** button), then clear the green opening to complete a **peer copy**. String copies together for stronger boosts. Two copies in one course tunnel fill shared memory for the platforms ahead. You can skip the gold and fly straight to the opening.

## Hazards and powers

- Jump red beams or cross while the posts are green. Amber warns that the beam is about to switch on.
- Dodge the tall red **X** blocks. Some slide along orange tracks. Others mark the bends on downhill slides.
- Stomp a red **Dropout** for a bounce. Side contact costs up to four threads.
- Gather to slip past a purple **Garbage Collector**. Chase it and stomp it to free captured threads.
- The blue bolt activates **Overclock** for three seconds, recharging coherence even while gathered.
- Stomp either yellow robot in a **Mutex** to break the lock. Jump the red vents to dodge **Thermal Throttle**.
- Green **Cache Hit** boosts your speed for 1.55 seconds.
- Purple **Warp Shield** blocks hits for four seconds. Breaking a Mutex spends the shield.
- The orange **Tensor Core** turns the team into a spinning cube for 2.4 seconds. Roll through enemies and wake up to eight threads per gold ring.
- The pink **Megacore** merges the team into a giant for four seconds. Run through bots and gates.

## Course routes

1. **Hopper · Switchyard**. Hold W onto the spring and release as you reach the rotating deck. Ride the mint **PCIe Rail** to 02 or climb the pink pads of the **HBM Stack** to 06. Hold forward on SM 02 or 06 for a catapult ride to 04, or jump across the roofs manually. For the **L2 Bypass**, release W just after launch, drop onto the conveyor, squeeze through the two gates and run forward off the orange vent.
2. **Volta · Coil gardens**. Run onto copper coils to launch. Gather on a coil for a Tensor Core transformation. Fly through four openings in NVLink after the first coil. Gather before landing on the middle pins, or try the wider path on the left.
3. **Ampere · Memory channel**. Time your jumps with the orange carriers. Gather and hold forward on a carrier to surf a **CUDA Stream** to the next bank. Try the right bypass for Megacore.
4. **Blackwell · Gravity well**. Finish via two different docks to unlock 09. Try the left and right terraces first, then take the narrow center dock while your teammates split up. Cross the moving platforms or take the outer towers and chain two launches to the summit.
5. **Kepler · Glacier run**. Steer around red patrols with A and D on the five slides of the **Shader Pipeline**. They cross in pairs on the last three slides. Brake in tight bends and gather to slip past purple Collectors on the banks. Jump forward from the gold stripes.
6. **Maxwell · Freight frenzy**. Cross ten moving freight platforms. Halfway through, dodge five electrical barriers in NVLink. Watch for patrols riding with you. Take the east dock for Megacore or the west dock for Warp Shield.
7. **Pascal · Skyline lift**. Climb twelve pistons in groups of three. Watch the sliding blocks as you move to the front of each lift, then jump near the top. The wide ledges save your climb.
8. **Turing · Pulse cascade**. Each of the six **Shader Pipeline** slides ends with a jump to a platform that grows and shrinks. After the third slide, steer through six quick turns in NVLink. Aim for the center and jump again to solid ground. The outline shows each platform’s maximum size.
9. **Rubin · Switchback skyline**. Run between the mint stripes to ride the first **PCIe Rail**. Jump left to SM 81 for Megacore or right to SM 82 for Warp Shield. Jump back to the middle and ride down. Gather for the gate, jump the gap and clear the patrol. Ride up to the fork, then take the last drop to the narrow platforms. Each rail ends at a checkpoint.
10. **Tesla · Burst boulevard**. Jump to either dock and gather for the first burst. Keep the pack tight through the gate, then jump to the next mint deck. Take the narrow strip after the matrix floor. Past Bug Bash, grab Megacore on the right and burst from the next checkpoint.
11. **Fermi · Bank organ**. Spread and jump to vault the first three keys. Gather for the two round pins, then spread on the next gold deck. After the gate, gather for one more pin. Cross the three bells past Bug Bash and spread for the final vault.
12. **Ada Lovelace · Prism relay**. Choose a rail or the rooftops at each prism. Jump back to the middle after each branch. Beyond Bug Bash, pick up Warp Shield on the middle step to break the lock, then jump from the final prism and steer back to the center on your next jump.
