# BRRRR

[Open the illustrated game concept](BRRRR-01.pdf)

You are Lane 07. A sunrise has frozen on screen. Inside the GPU, your warp is working on the next frame, but something keeps holding it up. Leave your lane, follow a value through the chip, change one part of its route and race the previous run. A faster frame counts only if the picture still matches.

![The Ampere bridge viewed from behind Lane 07](../art/Ampere.png)

## Where to start

**Ampere** is the proposed first playable chapter. The player can see both sides of the puzzle from one lookout. The bridge is busy and the math unit keeps going quiet. Following a tile reveals the unnecessary write and read. Joining the two operations makes the detour disappear. A replay with a busy math unit tests whether the player learned to diagnose the slowdown.

This concept uses [Horace He’s first-principles approach](https://horace.io/brrr_intro.html). The same symptom, a late frame, can mean the GPU is doing arithmetic, moving data or waiting for the host to send work. Each chapter gives the player a way to tell the difference.

| Chapter | Landmark | What the player discovers |
| --- | --- | --- |
| [Volta](../art/Volta.png) | A floor of 32 launch pads | The warp shares an instruction. A compatible matrix operation can use specialized hardware. |
| [Ampere](../art/Ampere.png) | A bridge between memory stacks | Combining two operations can save an intermediate trip to global memory. |
| [Hopper](../art/Hopper.png) | A command suspended above an empty receiver | Replaying a captured sequence can reduce gaps between small jobs. |
| Blackwell | A projection room at dawn | The bottleneck can change after each fix. Diagnose it again. |

## Creative direction

The early brainstorm with `claude -p` produced three directions. **Warp Shift** gave the game its social reveal and a traffic puzzle. **Host Time** suggested stretching the pause between launches into an entire room. **The Roofline** imagined a mountain whose slope represents how much arithmetic happens per byte moved. Save that last idea for an optional overlook after players have seen both limits.

The exterior is an original accelerator design. Its visible die pattern is an artistic cutaway. Inside, a thread can roam so the player can inspect a computation. A real thread executes instructions and accesses data from its assigned processor. It does not travel through memory or persist between kernel launches. The architecture names identify fictional chapters.

## Art studies

The [seven renders](../art/) are 2400 × 1350 stills. The [five Blender scenes](../studies/) were made with [Baku](https://github.com/anomalyco/baku) and Blender 5.3. The hero is also available as a [standalone GLB](../studies/Lane-07.glb) for visual review. The scenes are concept models. No Three.js game, gameplay simulation or production optimization is included.

| Source | Views |
| --- | --- |
| [Board](../studies/Board.blend) | [Package and memory stacks](../art/Board.png) |
| [Lane 07](../studies/Lane-07.blend) | [Front](../art/Lane-07.png) · [Rear](../art/Rear.png) |
| [Volta](../studies/Volta.blend) | [Close-up](../art/Volta.png) · [Full warp](../art/Warp.png) |
| [Ampere](../studies/Ampere.blend) | [Third-person view](../art/Ampere.png) |
| [Hopper](../studies/Hopper.blend) | [Launch well](../art/Hopper.png) |

The pitch includes a Blackwell storyboard. Rear and full-warp stills use alternate camera angles on the character and Volta scenes.
