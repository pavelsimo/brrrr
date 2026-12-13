# BRRRR · Lane 08

A single-player 3D platformer inside a GPU. **You race a teammate who learns from your runs.**

[![BRRRR · Lane 08 — Watch the 29-second gameplay trailer](docs/trailer.webp)](docs/trailer.mp4?raw=true)

[Gameplay trailer (MP4, 0:29)](docs/trailer.mp4) · [Course guide](docs/playing.md) · [Development](DEVELOPMENT.md) · [Playtest plan](PLAN.md)

## One runner, 32 lanes

You’re **07**. You lead a pack of little robots called lanes. Four start awake. Each gold ring wakes four more, up to a full **warp** of 32.

A jump that’s easy for you can leave half the warp in the gap. Spread out to build speed, then hold **Gather** in midair to pull everyone in for a narrow landing. Your score is **lanes delivered per second**. Sometimes the faster run scores less.

## Run it again with 08

On **Hopper**, take the mint rail to dock 02. Once **08** can finish that route on its own, choose **Run together**. This time, let 08 ride the rail while you jump up the pink pads to dock 06.

Now you’re racing each other *and* going for a shared record. You can deliver **64 lanes** together. Each dock takes 1.5 seconds to recharge, so arriving together at the same one can cost you the record. The grid clock stops at the last delivery.

On **Blackwell**, finish through two different docks to unlock **09**. Take the center while your teammates split left and right. Can you light all **96** squares at the finish?

## Play locally

Use Node.js 26 and a desktop browser with WebGL 2.

```sh
npm ci
npm run dev
```

Open the printed URL ending in `/brrrr/`. Press **Enter** to start and **Enter** again for Hopper. All eight courses are open from the start. Move to skip the flythrough and start the clock.

| Action | Keyboard | Gamepad |
| --- | --- | --- |
| Move or steer | WASD or arrows | Left stick |
| Jump | Space | A |
| Gather | Hold Shift | Hold X |
| Retry | R | Y |
| Choose course | L or 1–8 | Back |
| Pause and settings | Esc | Start |

08 learns locally. Your routes, records and settings stay in your browser. See the [player’s guide](docs/playing.md) for speed tunnels, shortcuts, powers and the full controls.
