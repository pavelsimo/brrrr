# BRRRR

[![07 and three threads land on a GPU, collect gold rings, and take on Deadlock.](docs/trailer.gif)](docs/trailer.mp4)

[Play BRRRR](https://pavelsimo.github.io/brrrr/) · [Watch Full Warp](docs/trailer.mp4) · 54 seconds

**First run?** Tap **Tutorial** on the title screen, press **T** or use the controller’s **left bumper**.

On a touchscreen, drag the left stick to move. Tap **Gather** once before or during a jump. Tap **Spread** to open the pack again.

Blue **08** [speaks up as you run](docs/playing.md#your-companion-08). Watch for shortcuts, boss hints and the occasional bad joke.

## Three new courses

Open the course picker and press **1** for Tesla, **7** for Fermi or **=** for Ada Lovelace. [Jump across a row of memory, play a chord on moving platforms or switch rooftops in midair](docs/playing.md#formation-jumps).

## One warp, 32 threads

You’re **Thread 07**, a little robot running on a GPU. Every robot in your pack is a thread, and each thread has its own **lane** in the **warp**.

You and three other robots start awake. Each gold ring wakes four more until all 32 of you are running together.

A jump that’s easy for you can leave half the warp in the gap. Tap **Gather** for a narrow landing without losing speed. Tap **Spread** when the ring turns gold for a **Warp Pop** speed boost. If the ring fills, the pack briefly overheats and spreads out. Your score is **threads delivered per second**. Land all 32 on a platform too narrow for your spread formation without using shared memory for a **Perfect Gather**.

Pick up a diamond to activate one of [four power-ups](docs/playing.md#power-ups). The next one replaces it. The yellow bolt fires automatically.

Earn **36 medals** across twelve courses. Deliver a full warp, string together clean jumps and dodges, and beat the clock. Each medal stays yours across runs.

Drifting off course? While spread out, steer sideways and tap **Jump** again for a [Warp Shuffle](docs/playing.md#warp-shuffle). The farther your wing reaches, the farther you can move.

Take the purple branch into [Overclock](docs/playing.md#overclock). Carve up the walls of the halfpipe, cut across bends with a jump and hit the gold strips for speed. The ramp launches you over the next section.

On Hopper, try [Warp Split](docs/playing.md#warp-split). Jump while gathered on the twin arrows before the purple fork. Steer both halves through three pairs of rings.

Try the [16 glider routes](docs/playing.md#take-the-high-route) and 38 optional targets. Tap Gather, then press **Space** on a blue wing pad. Bank through the gates, then press **Space** to roll through the drones.

In a boss fight, tap **Shift** when a red volley marker turns amber to parry.

## The hardware fights back

Each course is a run of set pieces taken from how a GPU works. Memory banks switch on and off underfoot. Cache lines hold for one landing, then evict. The [Memory Wall](docs/playing.md#outrun-the-memory-wall) chases you down the runway while you watch it in the mirror.

[Six enemies](docs/playing.md#enemies) each need a different answer. Sidestep an Interrupt, bat a Scoreboard's packet back at it, or stomp a Memory Leak before it grows. Every boss fight has [three acts](docs/playing.md#three-acts).

## Play locally

Use Node.js 26 and a browser with WebGL 2.

```sh
npm ci
npm run dev
```

Open the printed URL and press **Enter** twice to start Tesla. Move with **WASD** or the **arrow keys**, jump with **Space**, and tap **Shift** to toggle Gather.

[Player’s guide](docs/playing.md) · [Development](DEVELOPMENT.md) · [Playtest plan](PLAN.md)
