# BRRRR · Train Lane 08

You're 07, leading a warp of 32 GPU lanes. Teach the little cyan bot to reach the gold gate, then race it. When 08 can finish all four courses, it graduates.

## Play on desktop

Use Node 26 and open the printed **/brrrr/** URL.

```sh
npm ci
npm run dev
```

| Action | Keyboard | Gamepad |
| --- | --- | --- |
| Move | WASD or arrows | Left stick |
| Jump | Space | A |
| Gather | Hold Shift | Hold X |
| Restart | R | Y |
| Courses | L for the menu, 1–4 to start | Back, then D-pad and A |
| Look | Drag, Q to center | Right stick |
| Pause | Esc | Start |
| Mute | M | X while paused |
| After a finish | R to retry or click the next course | A to retry, X for the next course |

**Teach by playing.** The clock starts when you move or jump. Finish, restart or switch courses after reaching a checkpoint to train 08. If it misses a jump in practice, it can fly back to watch. At the finish, check the model's own test result. It may take a few demonstrations before it can race. Each course remembers its strongest model in this browser.

**Score = lanes delivered ÷ seconds.** Four lanes start awake. Each gold ring wakes four more. Red followers risk missing their landing. Gather to squeeze through gates and land together. Release for long jumps. A fall returns 07 to a checkpoint while the clock keeps running. The optional personal best ghost uses your highest score. Races with 08 use finish time.

## On the board

- Stomp a red **Dropout** for a bounce. Side contact costs up to four lanes.
- Gather to slip past a purple **Garbage Collector**. Chase it and stomp it to free captured lanes.
- The blue bolt activates **Overclock** for three seconds of full-speed gathering.
- The pink **Megacore** merges the team into a giant for four seconds. Run through bots and gates.

## Four open courses

1. **Hopper · Switchyard** — Hold W onto the spring and release as you reach the rotating deck. Take the mint rail to 02 or jump up the pink pads to 06. Cross the roofs to 04. For the tunnel shortcut, release W just after launch, drop onto the conveyor, squeeze through the two gates and run forward off the orange vent.
2. **Volta · Coil gardens** — Run onto copper coils to launch. Gather before landing on the middle pins, or try the wider path on the left.
3. **Ampere · Memory channel** — Time your jumps with the orange carriers. Try the right bypass for Megacore.
4. **Blackwell · Gravity well** — Climb the split terraces, cross the moving platforms or take the outer towers, then chain two launches to reach the summit.

See the [development notes](DEVELOPMENT.md) for saves, assets and replays and the [playtest plan](PLAN.md) for open questions. The [earlier music game](archive/eighth-voice-source.tar.gz) and [original GPU pitch](archive/concept-01.md) are archived.
