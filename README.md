# BRRRR

[![07 and three threads land on a GPU, collect gold rings, and take on Deadlock.](docs/trailer.gif)](docs/trailer.mp4)

[Play BRRRR](https://pavelsimo.github.io/brrrr/) · [Watch Full Warp](docs/trailer.mp4) · 54 seconds

**First run?** Tap **Tutorial** on the title screen, press **T** or use the controller’s **left bumper**.

On a touchscreen, drag the left stick to move. Tap **Gather** once before or during a jump. Tap **Spread** to open the pack again.

Blue **08** [speaks up as you run](docs/playing.md#your-companion-08). Watch for shortcuts, boss hints and the occasional bad joke.

## Three new courses

Open the course picker and press **0** for Tesla, **−** for Fermi or **=** for Ada Lovelace. [Jump across a row of memory, play a chord on moving platforms or switch rooftops in midair](docs/playing.md#formation-jumps).

## One warp, 32 threads

You’re **Thread 07**, a little robot running on a GPU. Every robot in your pack is a thread, and each thread has its own **lane** in the **warp**.

You and three other robots start awake. Each gold ring wakes four more until all 32 of you are running together.

A jump that’s easy for you can leave half the warp in the gap. Toggle **Gather** for a narrow landing without losing speed. Watch the coherence ring. You lose a thread after seven seconds together, then one per second. Spread out to recharge twice as fast. Your score is **threads delivered per second**. Land all 32 on a platform too narrow for your spread formation without using shared memory for a **Perfect Gather**.

Earn **36 medals** across twelve courses. Deliver a full warp, string together clean jumps and dodges, and beat the clock. Each medal stays yours across runs.

Drifting off course? While spread out, steer sideways and tap **Jump** again for a [Warp Shuffle](docs/playing.md#warp-shuffle). The farther your wing reaches, the farther you can move.

Take the purple branch for [Bug Bash](docs/playing.md#bug-bash). Gather for mint beetles and spread for gold. Tap Jump as the ring closes to send them flying. Bash every bug for Turbo!

On Hopper, try [Warp Split](docs/playing.md#warp-split). Jump while gathered on the twin arrows before the purple fork. Steer both halves through three pairs of rings.

Try the [16 glider routes](docs/playing.md#take-the-high-route) and 98 optional targets. Tap Gather, then press **Space** on a blue wing pad. Bank through the gates, then press **Space** to roll through the drones.

In a boss fight, tap **Shift** when a red volley marker turns amber to parry.

## Play locally

Use Node.js 26 and a browser with WebGL 2.

```sh
npm ci
npm run dev
```

Open the printed URL and press **Enter** twice to start Hopper. Move with **WASD** or the **arrow keys**, jump with **Space**, and tap **Shift** to toggle Gather.

[Player’s guide](docs/playing.md) · [Development](DEVELOPMENT.md) · [Playtest plan](PLAN.md)
