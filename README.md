# BRRRR

[![Mirage traps the Threads. Follow 07 and the crew into the GPU.](docs/trailer.gif)](docs/trailer.mp4)

[Play BRRRR](https://pavelsimo.github.io/brrrr/) · [Watch the trailer (1:59)](docs/trailer.mp4) · [Watch the opening film (1:08)](public/blackout.mp4)

**Mirage has trapped millions of threads across twelve GPU cities.** Bring them home one warp at a time. Help 08 trace his signal from Tesla to [the final battle on Ada Lovelace](docs/playing.md#face-mirage). In **Adventure**, use the arrows or D-pad to explore three rows of cities. Open **Routes** to see which cities are locked or tap a city to select it. Fly between GPU cities and shops with **WASD** or the left stick. On touch, select **Routes → Free flight** and drag to steer. Clear each course to unlock the next. Choose **Free Play** (**F** or controller **Y**) to race any course.

**First run?** Tap **Tutorial** on the title screen, press **T** or use the controller’s **left bumper**.

On a touchscreen, drag the left stick to move. Tap **Gather** once before or during a jump. Tap **Spread** to open the pack again.

Blue **08** [speaks up as you run](docs/playing.md#your-companion-08). Watch for shortcuts, boss hints and the occasional bad joke.

## Three ways to put your crew to work

Before the boss lift, watch for [round power-up pads](docs/playing.md#track-features). On **Tile Bridge**, tap **Gather** to lay a path across the gap. **Ring Runners** sends threads flying down both side lanes to collect gold rings. Tap **Gather** on a gold **Reduction Beam** pad to shatter the wall and reveal the road ahead.

## Routes to try

In Free Play, press **1** for Tesla, **7** for Fermi or **=** for Ada Lovelace. [Jump across a row of memory, play a chord on moving platforms or switch rooftops in midair](docs/playing.md#formation-jumps).

## One warp, 32 threads

You’re **Thread 07**, a little robot running on a GPU. Every robot in your pack is a thread, and each thread has its own **lane** in the **warp**.

You and three other robots start awake. Each gold ring splits into four pieces and wakes four more threads. Bring all 32 together and the whole warp lights up. Keep following the rings to hold your speed and earn [shop credits](docs/playing.md#warp-shop).

A jump that’s easy for you can leave half the warp in the gap. Tap **Gather** for a narrow landing without losing speed. Tap **Spread** when the ring turns gold for a **Warp Pop** speed boost. At five seconds of Gather, one thread slips away every second. Spread to fire your Pop and look for the rescue ring. Your score is **threads delivered per second**. Land all 32 on a platform too narrow for your spread formation without using shared memory for a **Perfect Gather**.

Run over the round pad under a green lightning bolt for speed. Gather at an SM dock to fill Shared Memory for narrow landings. On Ampere, step onto the pink forge to form a [Thread Block](docs/playing.md#track-features).

Earn **36 medals** across twelve courses. Deliver a full warp, string together clean jumps and dodges, and beat the clock. Each medal stays yours across runs.

Drifting off course? While spread out, steer sideways, hold **Brake** and tap **Jump** for a [Warp Shuffle](docs/playing.md#warp-shuffle). A teammate on that side moves you 3.88 metres.

In six cities, take the purple branch into [Overclock](docs/playing.md#overclock). Carve up the walls of the halfpipe, cut across bends with a jump and hit the gold strips for speed. The ramp launches you over the next section.

On Hopper, try [Warp Split](docs/playing.md#warp-split). Jump while gathered on the twin arrows on the right as you land at the checkpoint before Overclock. Steer both halves through three pairs of rings.

Try the [six glider routes](docs/playing.md#take-the-high-route) and 36 optional targets. Look for Maxwell’s blue pad after crossing the moving loads. Tap **Gather**, then press **Space** on the blue wing pad. Stay gathered to shoot incoming drones, spread for gold gates and press **Space** to roll through marked gates for bonus credits. Roll again after the last gate to dodge the final pair.

In a boss fight, tap **Shift** when a red volley marker turns amber to parry.

## The hardware fights back

Each course is a run of set pieces taken from how a GPU works. Memory banks switch on and off underfoot. Run across the three suspended loads in Maxwell or jump off the back of Hopper’s train and catch the front car by crossing the clock face. Each of the [seven chases](docs/playing.md#outrun-the-seven-pursuers) has its own pursuer. Dodge the Memory Wall’s bolts on Tesla, escape Nullkraken’s gravity wells on Blackwell and weave between Prismfang’s lasers on Ada Lovelace. Follow the rings by steering left and right.

[Six enemies](docs/playing.md#enemies) each need a different answer. Sidestep an Interrupt, bat a Scoreboard's packet back at it, or stomp a Memory Leak before it grows. Each course has a [Sync Captain](docs/playing.md#sync-gates) with two helpers and three gold plates to break. Bring eight threads into the later [boss acts](docs/playing.md#three-acts) to form a shield and turn Warp Pop into a hammer.

## Play locally

Use Node.js 26 and a browser with WebGL 2.

```sh
npm ci
npm run dev
```

Open the printed URL and press **Enter** for Adventure. After the opening film, press **Enter** on the map to start. Choose **More → Intro** on the title screen to watch the film again. Move with **WASD** or the **arrow keys**, jump with **Space**, and tap **Shift** to toggle Gather.

[Player’s guide](docs/playing.md) · [Development](DEVELOPMENT.md) · [Game design](docs/design.md) · [Campaign pacing](docs/pacing.md)
