# Jump trials before the final joins

Recorded before the five transitions were joined. [Inputs](after.json) · [Trial details](gap-trial.json). All 24 baseline tapes reproduced boss entry, first hit, recoveries, finish tick and 32 lanes at the finish. Each local baseline also reproduced its exact target, tick, lane count and landing position to the millimetre.

The pilot made **387 deck transfers across 277 different city and deck pairs**. Without Jump on the original course, 143 reached the landing station. 170 triggered recovery. The remaining 74 changed mode or missed the local target. A temporary bridge restored 48 missed transfers with actual foot contact on the added floor.

## First cuts to try

**5 pairs merit a playable comparison.** On 8 approaches the runner used the bridge, stayed grounded, kept at least the recorded crew and saw the same set of event types apart from jump, land and slide. Both timing probes also landed on the original deck. These are possible filler gaps. Each jump still adds some flow. The mean advantage at landing was 0.103 on a 0–1 scale. Check how that changes the following approach before connecting the decks.

| City | Decks | Route | Launch s | Live without Jump | On bridge s | Arrival Δ ms | Speed Δ m/s | Flow Δ |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| hopper | link2 → sync | ordinary | 13.525 | recover | 0.15 | -8 | 0.001 | -0.14 |
| hopper | link2 → sync | fast | 13.508 | recover | 0.275 | -8 | 0 | -0.14 |
| hopper | sprint → dispatch | fast | 19.492 | recover | 0.317 | -8 | 0.001 | -0.139 |
| volta | bus → fuse | ordinary | 2.167 | recover | 0.175 | -17 | 0.003 | -0.139 |
| volta | bus → fuse | fast | 2.167 | recover | 0.175 | -17 | 0.003 | -0.139 |
| maxwell | loading → unloading | ordinary | 24.617 | recover | 0.208 | -8 | 0.002 | -0.047 |
| blackwell | gravityB → join1 | ordinary | 28.292 | recover | 0.25 | -8 | 0.002 | -0.045 |
| blackwell | gravityB → join1 | fast | 23.092 | recover | 0.167 | -8 | 0.002 | -0.037 |

Try the transitions flagged on both tapes first. Check for shared approaches before treating a second observation as independent evidence. The signs in the table are bridge minus original jump.

Hopper’s sprint → dispatch also has an ordinary run where a late press led to recovery. Keep the timing challenge in mind.

Volta’s pin3 → sync awards a memory shield on the bridge. That changes the stakes even though the runner arrives on time.

## Timing and crew

At 100 ms early, 290 / 387 (75%) still landed first on the same deck. At 100 ms late, 310 / 387 (80%) did. The groups below overlap. They describe recorded approaches, including the pilot’s chosen steering and Gather. They do not isolate the effect of warp size or speed.

| Sample | Transfers | Pairs | Walk hit | Walk recovery | Fill hit | Restored | Early hit | Late hit | Review |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| All | 387 | 277 | 143 | 170 | 182 | 48 | 290 | 310 | 8 |
| ordinary | 207 | 199 | 71 | 98 | 98 | 29 | 158 | 161 | 4 |
| fast | 180 | 180 | 72 | 72 | 84 | 19 | 132 | 149 | 4 |
| Under 32 | 274 | 205 | 90 | 129 | 114 | 31 | 204 | 219 | 6 |
| 32 lanes | 113 | 97 | 53 | 41 | 68 | 17 | 86 | 91 | 2 |
| Pop boost | 88 | 82 | 43 | 40 | 51 | 10 | 66 | 73 | 0 |
| No Pop boost | 299 | 228 | 100 | 130 | 131 | 38 | 224 | 237 | 8 |
| tesla | 19 | 13 | 12 | 6 | 13 | 1 | 16 | 18 | 0 |
| hopper | 31 | 22 | 11 | 12 | 18 | 7 | 25 | 26 | 3 |
| volta | 27 | 18 | 9 | 14 | 11 | 4 | 20 | 24 | 2 |
| ampere | 39 | 27 | 16 | 15 | 18 | 2 | 32 | 26 | 0 |
| kepler | 21 | 19 | 18 | 3 | 18 | 1 | 18 | 20 | 0 |
| rubin | 18 | 14 | 6 | 12 | 9 | 3 | 15 | 14 | 0 |
| fermi | 45 | 33 | 17 | 26 | 21 | 6 | 32 | 34 | 0 |
| maxwell | 37 | 31 | 11 | 20 | 16 | 5 | 27 | 26 | 1 |
| pascal | 51 | 27 | 5 | 17 | 6 | 1 | 36 | 42 | 0 |
| turing | 49 | 38 | 28 | 18 | 39 | 13 | 34 | 42 | 0 |
| blackwell | 29 | 17 | 2 | 21 | 6 | 4 | 21 | 19 | 2 |
| ada | 21 | 18 | 8 | 6 | 7 | 1 | 14 | 19 | 0 |

## What the simulation tests

1. Replay every pre-boss jump event to first ground contact. Track the last supported frame, including coyote time, and the press that caused a buffered takeoff. Branch from the real approach with the pilot’s game clone. Preserve all movement, braking and Gather inputs.
2. Suppress Jump and its hold until the local trial ends. Repeat with a temporary six-metre-wide strip along the chord from last support to recorded landing, level with last support. Near sideways transfers use a rectangle spanning the endpoints. Only this clone sees the new collision surface. Real equal-height decks take priority.
3. A run counts on the original destination at or past the recorded landing plane along the chord, allowing 18 cm or entry into the elevator. Stop on recovery, another traversal mode, or 300 ms after the original touchdown. Walking can include a drop or intermediate platform. A missed run establishes a local need for Jump with these controls. A rise over 30 cm, drop, moving platform, or different line can defeat a flat bridge.
4. On unmodified terrain, shift the press and held-input sequence by 12 ticks each way, suppressing extra presses. A timing hit means first ground contact after a launch was the original destination. Buffering can absorb an early press. It may also change the takeoff deck. These probes cannot establish the full timing window.

## Reading the ledger

**Walkable** reaches the same station without Jump. **Walk cost** also reaches it but has fewer lanes or a loss or overheat event. **Height** marks over 30 cm of vertical change after a failed walk. **Slide** and **unresolved** need a different connection or steering test. **Event** marks a difference in crew safety or event types. **Mechanism** crosses moving or mechanical ground. **Timing** missed at least one shifted press. **Line** changed airtime or missed the comparison tolerances. **Review** passes every preceding check and remains within 100 ms, 1 m/s and 1 m per horizontal axis of the recorded landing. These are screening thresholds. Only playtesting can judge rhythm, readability and physical pleasure.

Counts by primary label are 188 height, 126 walkable, 18 event, 17 walk cost, 8 review, 8 timing, 1 line, 8 unresolved, 10 mechanism, 3 slide. Another 89 normal jumps returned to their own deck. The JSON includes those trials and lists 87 interrupted or special launches separately (13 recover, 31 overclock, 9 chase, 27 rail, 3 tunnel, 4 spring). Untaken branches, boss combat, camera visibility and downstream effects are outside this sample.

Each row gives the route, launch time, source and destination, height difference, crew on the original landing, and the outcomes. Floor counts ticks on the added deck at 120 Hz. Early and late describe first contact. Other means another deck. A miss means the target was absent at the deadline.

### Tesla

| Route | Time s | Transfer | Rise m | Crew | Walk | Fill | Floor | Early | Late | Read |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| ordinary | 1.025 | runway → east | 1 | 12 | recover | miss | 62 | hit | hit | height |
| ordinary | 3.308 | bus → address | 1 | 16 | recover | miss | 60 | hit | hit | height |
| ordinary | 7.042 | buffer → byte | 1 | 16 | miss | miss | 29 | miss | hit | height |
| ordinary | 8.075 | byte → runout | 0 | 20 | hit | hit | 0 | hit | hit | walkable |
| ordinary | 16.092 | join2 → k0x0 | 0 | 32 | hit | hit | 0 | hit | hit | walkable |
| ordinary | 19.125 | k0x3 → k0x4 | 0 | 22 | recover | hit | 19 | hit | hit | event |
| ordinary | 20.658 | k0x4 → k0x5 | 0 | 22 | hit | hit | 0 | no launch | hit | walkable |
| ordinary | 37.725 | k2x0 → hub2 | 0 | 32 | hit | hit | 0 | hit | hit | walk cost |
| ordinary | 38.825 | hub2 → elevator | 0 | 32 | hit | hit | 0 | hit | hit | walkable |
| fast | 0.842 | runway → west | 1 | 12 | recover | miss | 44 | hit | hit | height |
| fast | 3.208 | bus → address | 1 | 16 | recover | miss | 51 | hit | hit | height |
| fast | 5.808 | buffer → byte | 1 | 18 | recover | miss | 88 | miss | hit | height |
| fast | 6.942 | byte → runout | 0 | 28 | hit | hit | 0 | hit | hit | walkable |
| fast | 7.842 | runout → dispatch | 0 | 32 | hit | hit | 0 | hit | hit | walkable |
| fast | 14.675 | burstEnd → join2 | 0 | 32 | hit | hit | 0 | hit | hit | walkable |
| fast | 16.975 | k0x1 → k0x2 | 0 | 32 | hit | hit | 0 | hit | hit | walkable |
| fast | 19.575 | k0x4 → k0x5 | 0 | 32 | hit | hit | 0 | hit | hit | walkable |
| fast | 36.892 | k2x0 → hub2 | 0 | 32 | hit | hit | 0 | hit | hit | walkable |
| fast | 38.225 | hub2 → elevator | 0 | 32 | hit | hit | 0 | hit | boss | walkable |

### Hopper

| Route | Time s | Transfer | Rise m | Crew | Walk | Fill | Floor | Early | Late | Read |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| ordinary | 7.592 | 02 → 03 | 1.09 | 28 | miss | miss | 58 | hit | hit | height |
| ordinary | 8.658 | 03 → 04 | 1.34 | 28 | miss | miss | 0 | hit | hit | height |
| ordinary | 11.267 | bus → link | 0.91 | 32 | recover | miss | 63 | hit | hit | height |
| ordinary | 12.433 | link → link2 | 0.9 | 32 | recover | miss | 75 | hit | hit | height |
| ordinary | 13.525 | link2 → sync | 0 | 32 | recover | hit | 18 | hit | hit | review |
| ordinary | 14.792 | sync → shuttle | 0.95 | 32 | recover | miss | 93 | hit | recover | height |
| ordinary | 15.442 | shuttle → bank | 0.85 | 32 | recover | miss | 66 | recover | hit | height |
| ordinary | 16.225 | bank → pin1 | 1.1 | 32 | miss | miss | 47 | hit | hit | height |
| ordinary | 16.908 | pin1 → east2 | 0.3 | 32 | recover | hit | 21 | recover | hit | timing |
| ordinary | 17.658 | east2 → merge | 0.7 | 32 | miss | miss | 52 | no launch | hit | height |
| ordinary | 18.358 | merge → sprint | 0 | 32 | miss | hit | 38 | miss | hit | timing |
| ordinary | 19.992 | sprint → dispatch | 0 | 32 | recover | hit | 37 | hit | recover | timing |
| ordinary | 24.725 | freight → join1 | 0 | 28 | hit | hit | 0 | hit | hit | walkable |
| ordinary | 30.075 | hub0 → key | 0 | 26 | hit | hit | 0 | other | hit | walkable |
| ordinary | 31.492 | key → latch | 0 | 26 | hit | hit | 0 | hit | other | walk cost |
| ordinary | 32.508 | release → join2 | 0 | 27 | hit | hit | 0 | hit | hit | walkable |
| ordinary | 40.675 | hub1 → elevator | 0 | 32 | hit | hit | 0 | boss | boss | walkable |
| fast | 7.592 | 02 → 03 | 1.09 | 28 | miss | miss | 58 | hit | hit | height |
| fast | 8.658 | 03 → 04 | 1.34 | 28 | miss | miss | 0 | hit | hit | height |
| fast | 11.267 | bus → link | 0.91 | 32 | recover | miss | 63 | hit | hit | height |
| fast | 12.433 | link → link2 | 0.9 | 32 | recover | miss | 75 | hit | hit | height |
| fast | 13.508 | link2 → sync | 0 | 32 | recover | hit | 33 | hit | hit | review |
| fast | 17.925 | merge → sprint | 0 | 32 | recover | hit | 55 | hit | recover | event |
| fast | 19.492 | sprint → dispatch | 0 | 32 | recover | hit | 38 | hit | hit | review |
| fast | 25.108 | expressRear → stationClock | 1.1 | 32 | miss | miss | 12 | hit | hit | height |
| fast | 26.350 | stationClock → expressFront | -1.1 | 32 | hit | hit | 81 | hit | hit | walk cost |
| fast | 28.883 | hub0 → key | 0 | 26 | hit | hit | 0 | hit | hit | walkable |
| fast | 29.917 | latch → release | 0 | 26 | hit | hit | 0 | hit | hit | walkable |
| fast | 31.717 | join2 → k1x0 | 0 | 27 | hit | hit | 0 | hit | hit | walkable |
| fast | 37.500 | k1x2 → hub1 | 0 | 32 | hit | hit | 0 | hit | hit | walkable |
| fast | 38.183 | hub1 → elevator | 0 | 32 | hit | hit | 0 | hit | hit | walkable |

### Volta

| Route | Time s | Transfer | Rise m | Crew | Walk | Fill | Floor | Early | Late | Read |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| ordinary | 1.008 | runway → bus | 1 | 12 | recover | miss | 72 | hit | hit | height |
| ordinary | 2.167 | bus → fuse | 0 | 20 | recover | hit | 21 | hit | hit | review |
| ordinary | 11.683 | tunnelExit → pin1 | 1 | 24 | recover | miss | 42 | hit | hit | height |
| ordinary | 12.617 | pin1 → pin2 | 1 | 28 | recover | miss | 45 | miss | hit | height |
| ordinary | 13.317 | pin2 → pin3 | 1 | 28 | recover | miss | 59 | hit | hit | height |
| ordinary | 14.217 | pin3 → sync | 0 | 32 | recover | hit | 24 | hit | hit | event |
| ordinary | 17.733 | sprint → dispatch | 1 | 32 | recover | miss | 90 | hit | recover | height |
| ordinary | 22.233 | join1 → transformer | 1.5 | 32 | recover | miss | 57 | hit | hit | height |
| ordinary | 22.875 | transformer → relay | 1.5 | 28 | miss | miss | 37 | no launch | hit | height |
| ordinary | 24.333 | relay → join2 | 0 | 26 | hit | hit | 9 | hit | hit | walkable |
| ordinary | 26.767 | join2 → socket | -1.5 | 25 | hit | miss | 75 | hit | hit | walk cost |
| ordinary | 35.217 | understory → hub0 | 0 | 28 | hit | hit | 0 | hit | hit | walk cost |
| ordinary | 36.117 | hub0 → elevator | 0 | 28 | hit | hit | 0 | hit | hit | walkable |
| fast | 1.008 | runway → bus | 1 | 12 | recover | miss | 72 | hit | hit | height |
| fast | 2.167 | bus → fuse | 0 | 20 | recover | hit | 21 | hit | hit | review |
| fast | 10.808 | tunnelExit → pin1 | 1 | 18 | miss | miss | 24 | miss | hit | height |
| fast | 12.042 | pin1 → pin2 | 1 | 32 | recover | miss | 74 | hit | recover | height |
| fast | 12.758 | pin2 → sync | 1 | 32 | recover | miss | 85 | miss | hit | height |
| fast | 15.325 | merge → sprint | 0 | 32 | hit | hit | 11 | hit | hit | walkable |
| fast | 16.225 | sprint → dispatch | 1 | 32 | recover | miss | 76 | hit | hit | height |
| fast | 20.875 | join1 → transformer | 1.5 | 32 | miss | miss | 23 | overclock | hit | height |
| fast | 21.675 | transformer → relay | 1.5 | 28 | miss | miss | 35 | miss | hit | height |
| fast | 22.408 | relay → join2 | 0 | 28 | hit | hit | 3 | hit | hit | walkable |
| fast | 24.642 | socket → earth | -1.5 | 28 | hit | hit | 65 | hit | hit | walkable |
| fast | 25.542 | earth → join3 | 0 | 28 | recover | hit | 17 | hit | hit | line |
| fast | 26.575 | join3 → understory | -3.25 | 28 | hit | miss | 26 | other | hit | walkable |
| fast | 32.875 | hub0 → elevator | 0 | 32 | hit | hit | 0 | hit | boss | walkable |

### Ampere

| Route | Time s | Transfer | Rise m | Crew | Walk | Fill | Floor | Early | Late | Read |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| ordinary | 1.375 | runway → east | 1 | 7 | recover | miss | 92 | hit | recover | height |
| ordinary | 2.575 | east → bank | 1 | 12 | recover | miss | 73 | hit | recover | height |
| ordinary | 3.308 | bank → carrier | 1 | 12 | recover | miss | 42 | hit | hit | height |
| ordinary | 4.042 | carrier → sync | 1 | 16 | recover | miss | 70 | hit | hit | height |
| ordinary | 4.942 | sync → bridge | 0 | 20 | hit | hit | 9 | hit | miss | walkable |
| ordinary | 5.758 | bridge → east3 | 1 | 14 | recover | miss | 87 | hit | recover | height |
| ordinary | 7.125 | bus → carrier2 | 1 | 20 | miss | miss | 36 | hit | hit | height |
| ordinary | 8.125 | carrier2 → carrier3 | 1 | 20 | recover | miss | 68 | hit | miss | height |
| ordinary | 8.825 | carrier3 → merge | 1 | 24 | recover | miss | 59 | hit | hit | height |
| ordinary | 9.517 | merge → sprint | 0 | 18 | miss | hit | 22 | no launch | hit | event |
| ordinary | 10.825 | sprint → dispatch | 1 | 18 | recover | miss | 64 | recover | hit | height |
| ordinary | 14.125 | forge → join0 | 0 | 27 | hit | hit | 0 | hit | hit | walkable |
| ordinary | 15.725 | northBus → southBus | 0 | 29 | hit | hit | 0 | hit | hit | walk cost |
| ordinary | 16.625 | southBus → join1 | 0 | 29 | hit | hit | 0 | hit | hit | walkable |
| ordinary | 17.725 | join1 → stamp1 | -0.005 | 29 | hit | hit | 38 | other | hit | walkable |
| ordinary | 21.225 | stamp5 → stamp7 | -1.78 | 26 | miss | miss | 97 | hit | miss | height |
| ordinary | 22.100 | stamp7 → hub0 | 1.8 | 26 | miss | miss | 0 | no launch | hit | height |
| ordinary | 27.675 | spillway → ram | 0 | 28 | hit | hit | 0 | hit | hit | walkable |
| ordinary | 29.508 | ram → join2 | 0 | 28 | hit | hit | 0 | hit | hit | walk cost |
| ordinary | 43.392 | hub1 → elevator | 0 | 32 | hit | hit | 0 | hit | boss | walkable |
| fast | 0.692 | runway → west | 1 | 7 | miss | miss | 30 | hit | hit | height |
| fast | 2.075 | west → bank | 1 | 15 | recover | miss | 95 | hit | recover | height |
| fast | 3.175 | bank → carrier | 1 | 15 | recover | miss | 73 | hit | recover | height |
| fast | 3.725 | carrier → sync | 1 | 14 | recover | miss | 70 | recover | hit | height |
| fast | 5.192 | bridge → east3 | 1 | 18 | miss | miss | 37 | miss | hit | height |
| fast | 6.192 | east3 → bus | 0 | 22 | miss | miss | 0 | hit | hit | unresolved |
| fast | 7.092 | bus → carrier2 | 1 | 22 | miss | miss | 33 | hit | hit | height |
| fast | 8.025 | carrier2 → carrier3 | 1 | 20 | recover | miss | 77 | hit | miss | height |
| fast | 8.717 | carrier3 → merge | 1 | 14 | recover | miss | 81 | recover | hit | height |
| fast | 9.525 | merge → sprint | 0 | 14 | recover | hit | 62 | hit | recover | event |
| fast | 10.675 | sprint → dispatch | 1 | 20 | recover | miss | 55 | hit | hit | height |
| fast | 11.475 | dispatch → forge | 0 | 20 | hit | hit | 0 | hit | hit | walkable |
| fast | 13.675 | forge → join0 | 0 | 28 | hit | hit | 0 | hit | hit | walkable |
| fast | 14.858 | join0 → northBus | 0 | 28 | hit | hit | 0 | hit | other | walkable |
| fast | 15.658 | northBus → southBus | 0 | 28 | hit | hit | 0 | hit | hit | walkable |
| fast | 18.858 | stamp3 → anvilRest | 0 | 31 | hit | hit | 0 | hit | hit | walkable |
| fast | 20.942 | stamp6 → hub0 | 0 | 31 | hit | hit | 0 | hit | hit | walkable |
| fast | 27.525 | ram → join2 | 0 | 28 | hit | hit | 0 | hit | hit | walkable |
| fast | 40.625 | hub1 → elevator | 0 | 32 | hit | hit | 0 | hit | boss | walkable |

### Kepler

| Route | Time s | Transfer | Rise m | Crew | Walk | Fill | Floor | Early | Late | Read |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| ordinary | 16.200 | dispatch → moraine | 0 | 32 | hit | hit | 0 | hit | hit | walkable |
| ordinary | 17.867 | moraine → join0 | 0 | 27 | hit | hit | 0 | other | hit | walkable |
| ordinary | 19.167 | join0 → iceRun | 0 | 28 | hit | hit | 0 | hit | hit | walkable |
| ordinary | 19.908 | iceRun → iceLip | 0 | 28 | hit | hit | 0 | no launch | hit | walkable |
| ordinary | 20.767 | iceLip → iceShelf | 0 | 28 | hit | hit | 0 | hit | hit | walkable |
| ordinary | 22.167 | join1 → blueRun | 0 | 28 | hit | hit | 0 | hit | hit | walkable |
| ordinary | 26.217 | floe → iceField | -1.3 | 24 | recover | hit | 102 | hit | hit | height |
| ordinary | 27.083 | iceField → join3 | 0 | 24 | hit | hit | 3 | hit | hit | walkable |
| ordinary | 28.533 | join3 → elevator | 0 | 24 | hit | hit | 0 | hit | hit | walkable |
| fast | 2.425 | slide1 → west | 0 | 11 | hit | hit | 0 | no launch | hit | walk cost |
| fast | 3.525 | join → slide2 | -1.07 | 11 | recover | miss | 83 | hit | hit | height |
| fast | 5.575 | slide2 → bank1 | 0 | 15 | hit | hit | 0 | hit | hit | walkable |
| fast | 6.475 | bank1 → slide3 | -1.816 | 19 | hit | hit | 0 | hit | hit | walkable |
| fast | 8.375 | slide3 → bank2 | -0.005 | 19 | hit | hit | 36 | hit | hit | walkable |
| fast | 9.850 | spillLip → spillUpper | -2 | 31 | recover | miss | 87 | hit | hit | height |
| fast | 11.425 | spillLower → spillShoe | -1.5 | 32 | hit | miss | 63 | hit | hit | walkable |
| fast | 12.283 | spillShoe → bank3 | 0 | 32 | hit | hit | 0 | hit | hit | walkable |
| fast | 18.383 | join0 → iceRun | 0 | 32 | hit | hit | 0 | hit | hit | walkable |
| fast | 20.883 | iceShelf → join1 | 0 | 32 | hit | hit | 0 | hit | hit | walkable |
| fast | 23.150 | westCurl → westHook | 0 | 32 | hit | hit | 0 | hit | other | walkable |
| fast | 27.633 | join3 → elevator | 0 | 32 | hit | hit | 0 | hit | hit | walkable |

### Rubin

| Route | Time s | Transfer | Rise m | Crew | Walk | Fill | Floor | Early | Late | Read |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| ordinary | 5.225 | roof → west | 1 | 20 | recover | miss | 66 | hit | hit | height |
| ordinary | 6.758 | west → ridge | 0 | 20 | recover | hit | 24 | hit | recover | timing |
| ordinary | 11.200 | valley → launch | 1 | 32 | recover | miss | 69 | hit | hit | height |
| ordinary | 22.117 | join1 → needle | 2 | 27 | recover | miss | 51 | hit | hit | height |
| ordinary | 22.692 | needle → crossbar | 0 | 28 | hit | hit | 0 | no launch | hit | walk cost |
| ordinary | 23.617 | crossbar → join2 | 0 | 28 | recover | hit | 34 | other | recover | event |
| ordinary | 25.908 | metroA → metroB | -2 | 32 | recover | miss | 93 | hit | hit | height |
| ordinary | 27.258 | metroB → metroC | -3 | 32 | recover | miss | 85 | hit | hit | height |
| ordinary | 55.542 | hub1 → elevator | 0 | 32 | hit | hit | 0 | hit | hit | walkable |
| fast | 5.225 | roof → east | 1 | 16 | recover | miss | 67 | hit | hit | height |
| fast | 6.792 | east → ridge | 0 | 16 | recover | hit | 25 | hit | recover | timing |
| fast | 11.500 | valley → launch | 1 | 28 | recover | miss | 90 | hit | recover | height |
| fast | 26.067 | metroA → metroB | -2 | 32 | recover | miss | 92 | hit | hit | height |
| fast | 27.458 | metroB → metroC | -3 | 32 | recover | miss | 84 | hit | hit | height |
| fast | 29.142 | spillway → runout | 0 | 32 | hit | hit | 0 | other | hit | walkable |
| fast | 32.575 | join3 → k0x0 | 0 | 32 | hit | hit | 0 | hit | hit | walkable |
| fast | 39.158 | k0x2 → hub0 | 0 | 32 | hit | hit | 0 | hit | hit | walkable |
| fast | 52.858 | hub1 → elevator | 0 | 32 | hit | hit | 0 | hit | hit | walkable |

### Fermi

| Route | Time s | Transfer | Rise m | Crew | Walk | Fill | Floor | Early | Late | Read |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| ordinary | 1.242 | runway → west | 1 | 16 | recover | miss | 86 | hit | recover | height |
| ordinary | 2.625 | west → bank0 | 1.573 | 16 | recover | miss | 80 | hit | recover | height |
| ordinary | 3.225 | bank0 → bank1 | 0.743 | 16 | recover | miss | 88 | recover | hit | height |
| ordinary | 3.933 | bank1 → bank2 | 0.715 | 24 | recover | miss | 88 | hit | miss | height |
| ordinary | 4.758 | bank2 → treble | 2.031 | 28 | recover | miss | 85 | hit | recover | height |
| ordinary | 5.392 | treble → pinA | 1 | 26 | recover | miss | 60 | hit | hit | height |
| ordinary | 6.092 | pinA → pinB | 1 | 32 | recover | miss | 72 | hit | miss | height |
| ordinary | 6.783 | pinB → chord | 1 | 32 | recover | miss | 77 | recover | hit | height |
| ordinary | 11.400 | octave → pinC | 1 | 32 | recover | miss | 55 | hit | hit | height |
| ordinary | 12.333 | pinC → dispatch | 1 | 32 | recover | miss | 83 | hit | recover | height |
| ordinary | 16.717 | join1 → k0x2 | 0 | 32 | recover | hit | 41 | hit | hit | mechanism |
| ordinary | 17.517 | k0x2 → k0x6 | 0 | 32 | hit | hit | 0 | hit | hit | walkable |
| ordinary | 18.550 | k0x6 → k0x8 | 0 | 32 | recover | hit | 43 | hit | recover | mechanism |
| ordinary | 20.383 | k0x9 → k0x14 | 0 | 32 | hit | hit | 17 | hit | hit | walk cost |
| ordinary | 21.183 | k0x14 → k0x16 | 0 | 32 | recover | hit | 66 | hit | hit | event |
| ordinary | 22.883 | hub0 → tomR | -1.5 | 32 | hit | miss | 78 | hit | hit | walkable |
| ordinary | 23.817 | tomR → kick | -1.5 | 32 | recover | miss | 98 | hit | miss | height |
| ordinary | 28.350 | join2 → cadence0 | 0.23 | 32 | hit | hit | 0 | hit | hit | walkable |
| ordinary | 29.450 | cadence1 → cadence2 | 0.23 | 32 | hit | hit | 0 | hit | hit | walkable |
| ordinary | 30.350 | cadence2 → cadence4 | 0.46 | 32 | hit | hit | 0 | hit | other | walkable |
| ordinary | 32.283 | cadence7 → hub1 | 0 | 32 | hit | hit | 0 | hit | hit | walkable |
| ordinary | 33.617 | hub1 → elevator | 0 | 32 | hit | hit | 0 | hit | hit | walkable |
| fast | 1.025 | runway → east | 1 | 12 | recover | miss | 66 | other | hit | height |
| fast | 2.425 | east → bank0 | 1.814 | 16 | recover | miss | 46 | hit | hit | height |
| fast | 3.025 | bank0 → bank1 | 1.002 | 16 | recover | miss | 83 | recover | hit | height |
| fast | 3.725 | bank1 → bank2 | 0.723 | 22 | recover | miss | 88 | hit | miss | height |
| fast | 4.433 | bank2 → treble | 1.519 | 26 | recover | miss | 79 | recover | hit | height |
| fast | 5.358 | treble → pinA | 1 | 30 | recover | miss | 54 | hit | hit | height |
| fast | 5.792 | pinA → pinB | 1 | 24 | recover | miss | 66 | recover | hit | height |
| fast | 6.508 | pinB → chord | 1 | 21 | miss | miss | 33 | miss | hit | height |
| fast | 9.392 | octave → pinC | 1 | 23 | recover | miss | 36 | miss | hit | height |
| fast | 10.083 | pinC → dispatch | 1 | 24 | miss | miss | 40 | no launch | hit | height |
| fast | 15.558 | k0x1 → k0x3 | 0 | 32 | recover | hit | 66 | recover | hit | event |
| fast | 16.292 | k0x3 → k0x7 | 0 | 29 | recover | hit | 2 | hit | hit | event |
| fast | 17.192 | k0x7 → k0x8 | 0 | 32 | hit | hit | 0 | hit | hit | walkable |
| fast | 18.475 | k0x10 → k0x12 | 0 | 29 | hit | hit | 0 | hit | hit | walkable |
| fast | 19.208 | k0x12 → k0x16 | 0 | 26 | recover | hit | 66 | recover | hit | event |
| fast | 20.908 | hub0 → tomR | -1.5 | 26 | hit | hit | 43 | hit | hit | walkable |
| fast | 21.808 | tomR → kick | -1.5 | 27 | hit | miss | 66 | hit | hit | walk cost |
| fast | 22.792 | kick → snareL | -2 | 28 | recover | miss | 75 | hit | hit | height |
| fast | 23.675 | snareL → spillway | 0 | 23 | hit | hit | 15 | no launch | hit | walk cost |
| fast | 26.492 | crescendo → join2 | 0 | 23 | hit | hit | 0 | hit | other | walkable |
| fast | 27.908 | cadence1 → cadence2 | 0.23 | 24 | hit | hit | 0 | hit | hit | walkable |
| fast | 28.992 | cadence3 → cadence4 | 0.23 | 25 | hit | hit | 0 | hit | hit | walkable |
| fast | 31.850 | hub1 → elevator | 0 | 27 | hit | hit | 0 | boss | hit | walkable |

### Maxwell

| Route | Time s | Transfer | Rise m | Crew | Walk | Fill | Floor | Early | Late | Read |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| ordinary | 1.108 | runway → west | 1 | 16 | recover | miss | 91 | hit | hit | height |
| ordinary | 2.208 | west → ferry0 | 1 | 16 | recover | miss | 91 | hit | recover | height |
| ordinary | 3.108 | ferry0 → bank | 1 | 16 | recover | miss | 88 | miss | recover | height |
| ordinary | 4.142 | bank → ferry2 | 1 | 16 | miss | miss | 30 | hit | hit | height |
| ordinary | 5.375 | ferry2 → ferry3 | 0 | 16 | recover | miss | 55 | hit | miss | unresolved |
| ordinary | 6.175 | ferry3 → ferry4 | 1 | 16 | recover | miss | 71 | hit | miss | height |
| ordinary | 14.700 | tunnelExit → ferry5 | 1 | 20 | miss | miss | 26 | hit | hit | height |
| ordinary | 15.900 | ferry5 → ferry6 | 1 | 20 | recover | miss | 85 | hit | recover | height |
| ordinary | 16.700 | ferry6 → merge | 1 | 20 | recover | miss | 33 | other | recover | height |
| ordinary | 17.600 | merge → ferry8 | 1 | 24 | miss | miss | 19 | hit | hit | height |
| ordinary | 19.200 | ferry9 → dispatch | 1 | 24 | recover | miss | 45 | miss | recover | height |
| ordinary | 20.700 | dispatch → load0 | 0 | 24 | hit | hit | 0 | hit | hit | walkable |
| ordinary | 21.600 | load0 → load2 | 0 | 24 | recover | hit | 70 | recover | hit | mechanism |
| ordinary | 23.433 | join0 → loading | 0 | 24 | hit | hit | 0 | hit | hit | walkable |
| ordinary | 24.617 | loading → unloading | 0 | 24 | recover | hit | 25 | hit | hit | review |
| ordinary | 25.600 | unloading → join1 | 0 | 24 | hit | hit | 0 | hit | hit | walkable |
| ordinary | 26.900 | join1 → intake | 0 | 32 | hit | hit | 0 | hit | hit | walkable |
| ordinary | 27.667 | intake → kiln | 0 | 32 | recover | hit | 26 | recover | hit | timing |
| ordinary | 29.100 | kiln → join2 | 0 | 32 | hit | hit | 0 | hit | hit | walkable |
| ordinary | 30.000 | join2 → palletA | 0 | 32 | hit | hit | 3 | hit | hit | walkable |
| ordinary | 32.250 | join2 → palletA | 0 | 32 | hit | hit | 0 | hit | hit | walk cost |
| ordinary | 33.150 | palletA → palletB | 1.4 | 32 | recover | miss | 47 | miss | hit | height |
| ordinary | 33.800 | palletB → join3 | 0 | 32 | recover | hit | 47 | recover | hit | event |
| ordinary | 39.308 | foundry → join4 | 0 | 32 | hit | hit | 0 | hit | hit | walkable |
| ordinary | 52.100 | hub0 → elevator | 0 | 32 | hit | hit | 0 | hit | boss | walkable |
| fast | 1.008 | runway → east | 1 | 12 | recover | miss | 66 | hit | hit | height |
| fast | 2.300 | east → ferry0 | 1 | 16 | recover | miss | 82 | hit | hit | height |
| fast | 3.367 | ferry0 → ferry1 | 0 | 16 | recover | hit | 20 | hit | hit | mechanism |
| fast | 4.367 | ferry1 → ferry2 | 2 | 20 | recover | miss | 79 | other | recover | height |
| fast | 16.658 | tunnelExit → ferry5 | 1 | 32 | miss | miss | 30 | hit | miss | height |
| fast | 17.358 | ferry5 → ferry6 | 1 | 29 | miss | miss | 31 | hit | hit | height |
| fast | 18.258 | ferry6 → ferry7 | 0 | 29 | hit | hit | 0 | hit | hit | walkable |
| fast | 19.025 | ferry7 → merge | 1 | 24 | miss | miss | 39 | no launch | hit | height |
| fast | 20.025 | merge → ferry8 | 1 | 25 | recover | miss | 66 | hit | hit | height |
| fast | 20.717 | ferry8 → ferry9 | 0 | 23 | recover | miss | 47 | recover | hit | unresolved |
| fast | 21.725 | ferry9 → dispatch | 1 | 23 | recover | miss | 90 | hit | recover | height |
| fast | 51.442 | hub0 → elevator | 0 | 32 | hit | hit | 0 | hit | hit | walkable |

### Pascal

| Route | Time s | Transfer | Rise m | Crew | Walk | Fill | Floor | Early | Late | Read |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| ordinary | 0.775 | runway → west | 1 | 8 | miss | miss | 29 | miss | hit | height |
| ordinary | 2.142 | west → piston0 | 2.208 | 8 | recover | miss | 78 | hit | recover | height |
| ordinary | 2.825 | piston0 → piston1 | 4.586 | 8 | miss | miss | 0 | miss | hit | height |
| ordinary | 3.892 | piston1 → piston2 | 5.064 | 8 | miss | miss | 30 | hit | hit | height |
| ordinary | 5.292 | piston2 → ledge2 | 2.754 | 8 | miss | miss | 49 | hit | hit | height |
| ordinary | 10.192 | ledge2 → piston3 | 1.043 | 20 | recover | recover | 30 | hit | hit | height |
| ordinary | 11.358 | piston3 → piston4 | 5.218 | 20 | recover | miss | 41 | hit | hit | height |
| ordinary | 12.075 | piston4 → piston5 | 4.763 | 20 | miss | miss | 22 | miss | hit | height |
| ordinary | 13.208 | piston5 → ledge5 | 1.544 | 20 | miss | miss | 22 | miss | hit | height |
| ordinary | 14.442 | ledge5 → piston6 | 0.788 | 28 | recover | recover | 25 | hit | hit | height |
| ordinary | 15.475 | piston6 → piston7 | 5.342 | 28 | recover | miss | 55 | hit | recover | height |
| ordinary | 16.558 | piston7 → piston8 | 4.634 | 28 | miss | miss | 14 | hit | hit | height |
| ordinary | 17.658 | piston8 → ledge8 | 0.754 | 28 | miss | miss | 68 | hit | hit | height |
| ordinary | 18.658 | ledge8 → piston9 | 1.557 | 26 | recover | miss | 22 | hit | hit | height |
| ordinary | 19.542 | piston9 → piston10 | 4.589 | 26 | miss | miss | 45 | hit | hit | height |
| ordinary | 21.142 | piston10 → piston11 | 3.562 | 26 | recover | miss | 44 | hit | hit | height |
| ordinary | 23.975 | ledge8 → piston9 | 2.04 | 25 | miss | miss | 23 | hit | hit | height |
| ordinary | 24.842 | piston9 → piston10 | 4.628 | 25 | miss | miss | 34 | hit | miss | height |
| ordinary | 25.742 | piston10 → piston11 | 4.773 | 25 | miss | miss | 38 | hit | miss | height |
| ordinary | 26.692 | piston11 → dispatch | 1.076 | 25 | miss | miss | 68 | miss | hit | height |
| ordinary | 38.758 | skyCrane → dockR | -3.161 | 27 | miss | miss | 92 | hit | hit | height |
| ordinary | 39.708 | dockR → spillway | 0 | 27 | hit | hit | 0 | no launch | hit | walkable |
| ordinary | 43.358 | join3 → k0xjack0 | 1.295 | 26 | miss | miss | 27 | hit | hit | height |
| ordinary | 44.158 | k0xjack0 → k0xjack1 | 0.703 | 26 | miss | miss | 86 | hit | hit | height |
| ordinary | 45.558 | k0xjack1 → k0xjack2 | -0.69 | 27 | recover | miss | 91 | hit | recover | height |
| ordinary | 47.942 | join3 → k0xjack0 | 1.585 | 26 | recover | miss | 64 | hit | hit | height |
| ordinary | 49.042 | k0xjack0 → k0xjack1 | 1.407 | 27 | recover | miss | 83 | hit | hit | height |
| ordinary | 49.742 | k0xjack1 → k0xjack2 | 1.237 | 27 | recover | miss | 60 | hit | hit | height |
| ordinary | 50.542 | k0xjack2 → k0xjack3 | 1.007 | 21 | recover | miss | 86 | hit | hit | height |
| ordinary | 51.275 | k0xjack3 → k0xjack4 | 1.662 | 21 | miss | miss | 30 | hit | hit | height |
| ordinary | 51.900 | k0xjack4 → hub0 | -0.282 | 21 | miss | hit | 97 | no launch | hit | mechanism |
| ordinary | 53.625 | hub0 → elevator | 0 | 21 | hit | hit | 0 | boss | boss | walkable |
| fast | 1.008 | runway → west | 1 | 8 | recover | miss | 64 | hit | hit | height |
| fast | 7.467 | ledge5 → piston6 | 2.574 | 32 | miss | miss | 4 | glide | hit | height |
| fast | 8.400 | piston6 → piston7 | 4.693 | 32 | miss | miss | 7 | miss | miss | height |
| fast | 9.233 | piston7 → piston8 | 4.836 | 32 | miss | miss | 16 | miss | hit | height |
| fast | 10.217 | piston8 → ledge8 | 0.895 | 28 | miss | miss | 61 | hit | hit | height |
| fast | 11.383 | ledge8 → piston9 | 1.75 | 30 | miss | miss | 11 | miss | hit | height |
| fast | 12.367 | piston9 → piston10 | 5.152 | 30 | miss | miss | 21 | hit | hit | height |
| fast | 13.217 | piston10 → piston11 | 5.04 | 30 | miss | miss | 54 | miss | miss | height |
| fast | 15.100 | piston11 → dispatch | 4.961 | 30 | miss | miss | 50 | no launch | hit | height |
| fast | 22.558 | join2 → skyCrane | -0.75 | 27 | hit | hit | 40 | hit | hit | walkable |
| fast | 24.242 | skyCrane → dockR | -2.688 | 22 | miss | miss | 0 | recover | hit | height |
| fast | 25.175 | dockR → spillway | 0 | 24 | hit | hit | 0 | hit | hit | walkable |
| fast | 29.492 | join3 → k0xjack0 | 0.568 | 27 | recover | miss | 51 | hit | hit | height |
| fast | 30.292 | k0xjack0 → k0xjack1 | 1.714 | 27 | recover | miss | 74 | hit | hit | height |
| fast | 30.892 | k0xjack1 → k0xjack2 | 1.239 | 27 | miss | miss | 22 | hit | hit | height |
| fast | 31.992 | k0xjack2 → k0xjack3 | 2.057 | 28 | miss | miss | 68 | hit | hit | height |
| fast | 32.892 | k0xjack3 → k0xjack4 | -0.551 | 29 | recover | miss | 63 | hit | hit | height |
| fast | 33.792 | k0xjack4 → hub0 | 1.089 | 29 | recover | miss | 85 | hit | hit | height |
| fast | 34.892 | hub0 → elevator | 0 | 29 | hit | hit | 0 | hit | boss | walkable |

### Turing

| Route | Time s | Transfer | Rise m | Crew | Walk | Fill | Floor | Early | Late | Read |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| ordinary | 2.308 | slide1 → pulse0 | 0 | 16 | hit | hit | 0 | hit | hit | walkable |
| ordinary | 3.342 | pulse0 → east | 0 | 16 | hit | hit | 0 | other | hit | walkable |
| ordinary | 4.242 | east → join | 0 | 16 | hit | hit | 0 | hit | hit | walkable |
| ordinary | 8.233 | slide2 → pulse1 | 0 | 22 | hit | hit | 0 | other | hit | walkable |
| ordinary | 9.233 | pulse1 → bank1 | 0 | 20 | recover | hit | 43 | hit | recover | event |
| ordinary | 10.033 | bank1 → slide3 | -1.275 | 16 | recover | miss | 82 | hit | hit | height |
| ordinary | 12.692 | slide3 → pulse2 | 0 | 24 | recover | hit | 38 | hit | hit | slide |
| ordinary | 25.883 | pulse3 → bank3 | 0 | 21 | hit | hit | 0 | no launch | hit | walk cost |
| ordinary | 31.967 | slide5 → pulse4 | 0 | 23 | recover | hit | 44 | hit | hit | slide |
| ordinary | 32.767 | pulse4 → bank4 | 0 | 23 | hit | hit | 4 | hit | hit | walkable |
| ordinary | 37.867 | pulse5 → dispatch | 0 | 10 | hit | hit | 0 | hit | hit | walkable |
| ordinary | 40.933 | drawbridge → join0 | 0 | 12 | hit | hit | 2 | hit | hit | walkable |
| ordinary | 44.500 | blink → reset | 0 | 11 | recover | hit | 22 | hit | hit | event |
| ordinary | 46.600 | leftPulse → leftOutput | 0 | 11 | miss | hit | 24 | recover | hit | mechanism |
| ordinary | 47.833 | leftOutput → join2 | 0 | 11 | hit | hit | 0 | hit | hit | walkable |
| ordinary | 49.300 | join2 → bit | -1.5 | 11 | recover | miss | 87 | hit | hit | height |
| ordinary | 50.333 | bit → byte | -1.5 | 11 | recover | miss | 112 | hit | recover | height |
| ordinary | 52.633 | join3 → k0x0 | 0 | 11 | recover | hit | 77 | recover | hit | mechanism |
| ordinary | 53.517 | k0x0 → k0x2 | 0 | 12 | hit | hit | 0 | hit | hit | walk cost |
| ordinary | 54.417 | k0x2 → k0x4 | 0 | 12 | hit | hit | 0 | hit | hit | walkable |
| ordinary | 55.350 | k0x4 → k0x5 | 0 | 13 | hit | hit | 0 | hit | other | walkable |
| ordinary | 56.758 | k0x6 → k0x8 | 0 | 9 | recover | hit | 28 | recover | hit | event |
| ordinary | 58.833 | hub0 → race | 0 | 8 | hit | hit | 0 | hit | hit | walk cost |
| ordinary | 59.733 | race → pass | 0 | 7 | recover | miss | 89 | recover | hit | unresolved |
| ordinary | 60.633 | pass → join4 | 0 | 15 | hit | hit | 0 | hit | hit | walkable |
| ordinary | 73.650 | hub1 → elevator | 0 | 30 | hit | hit | 0 | hit | boss | walkable |
| fast | 2.450 | slide1 → pulse0 | 0 | 16 | hit | hit | 0 | hit | hit | walkable |
| fast | 3.517 | pulse0 → east | 0 | 16 | hit | hit | 0 | hit | hit | walkable |
| fast | 22.842 | slide4 → pulse3 | 0 | 29 | hit | hit | 0 | no launch | hit | walkable |
| fast | 27.108 | slide5 → pulse4 | -0.138 | 31 | miss | miss | 0 | hit | hit | slide |
| fast | 28.008 | pulse4 → bank4 | 0 | 31 | hit | hit | 13 | hit | hit | walkable |
| fast | 29.108 | bank4 → slide6 | -1.357 | 28 | recover | miss | 109 | hit | hit | height |
| fast | 31.875 | slide6 → pulse5 | 0 | 23 | hit | hit | 0 | recover | hit | walkable |
| fast | 32.775 | pulse5 → dispatch | 0 | 23 | hit | hit | 0 | hit | hit | walkable |
| fast | 36.750 | join0 → glitch | 0 | 26 | hit | hit | 0 | hit | hit | walkable |
| fast | 37.683 | glitch → blink | 0 | 26 | miss | miss | 19 | hit | miss | unresolved |
| fast | 38.450 | blink → join1 | 0 | 26 | recover | hit | 25 | recover | hit | mechanism |
| fast | 39.217 | join1 → leftPulse | 0 | 27 | hit | hit | 8 | no launch | hit | walkable |
| fast | 40.500 | leftPulse → leftOutput | 0 | 27 | recover | hit | 22 | hit | hit | mechanism |
| fast | 42.300 | join2 → bit | -1.5 | 29 | hit | miss | 33 | recover | hit | walkable |
| fast | 43.900 | bit → byte | -1.5 | 29 | hit | miss | 102 | hit | hit | walkable |
| fast | 45.800 | join3 → k0x0 | 0 | 32 | recover | hit | 12 | hit | hit | mechanism |
| fast | 47.200 | k0x1 → k0x3 | 0 | 32 | recover | hit | 37 | other | recover | timing |
| fast | 48.317 | k0x4 → k0x6 | 0 | 32 | recover | hit | 23 | other | hit | event |
| fast | 49.117 | k0x6 → k0x7 | 0 | 32 | recover | hit | 24 | hit | hit | event |
| fast | 49.917 | k0x7 → k0x8 | 0 | 32 | hit | hit | 0 | hit | hit | walkable |
| fast | 51.017 | hub0 → race | 0 | 32 | hit | hit | 0 | hit | hit | walk cost |
| fast | 53.117 | race → join4 | 0 | 26 | recover | miss | 104 | recover | recover | unresolved |
| fast | 66.450 | hub1 → elevator | 0 | 32 | hit | hit | 0 | hit | hit | walkable |

### Blackwell

| Route | Time s | Transfer | Rise m | Crew | Walk | Fill | Floor | Early | Late | Read |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| ordinary | 2.950 | bank → left | 1.6 | 20 | recover | miss | 82 | hit | recover | height |
| ordinary | 5.208 | bank → left | 1.6 | 18 | miss | miss | 31 | miss | hit | height |
| ordinary | 6.408 | left → pin1 | 1.4 | 24 | recover | miss | 50 | hit | recover | height |
| ordinary | 6.717 | pin1 → sync | 1.5 | 24 | miss | miss | 12 | no launch | hit | height |
| ordinary | 9.042 | bus → shiftA | 1 | 28 | recover | miss | 66 | hit | hit | height |
| ordinary | 9.825 | shiftA → shiftB | 1 | 22 | recover | miss | 66 | miss | hit | height |
| ordinary | 10.708 | shiftB → shiftC | 1 | 22 | recover | miss | 75 | hit | hit | height |
| ordinary | 22.275 | sprint → dispatch | 1.3 | 22 | recover | miss | 54 | hit | hit | height |
| ordinary | 26.308 | join0 → gravityA | 1.65 | 24 | recover | miss | 56 | hit | hit | height |
| ordinary | 27.108 | gravityA → gravityB | 1.9 | 24 | recover | miss | 54 | miss | hit | height |
| ordinary | 28.292 | gravityB → join1 | 0 | 24 | recover | hit | 30 | hit | hit | review |
| ordinary | 29.275 | join1 → violet | 1.4 | 24 | recover | miss | 42 | miss | hit | height |
| ordinary | 30.375 | violet → singularity | 1.6 | 24 | recover | miss | 46 | hit | hit | height |
| ordinary | 31.492 | singularity → join2 | 0 | 26 | recover | hit | 33 | hit | recover | event |
| ordinary | 44.533 | hub0 → elevator | 0 | 32 | hit | hit | 0 | hit | boss | walkable |
| fast | 2.950 | bank → right | 1.6 | 20 | recover | miss | 83 | hit | recover | height |
| fast | 3.892 | right → pin1 | 1.4 | 20 | recover | miss | 79 | hit | recover | height |
| fast | 4.592 | pin1 → sync | 1.5 | 24 | recover | miss | 82 | hit | recover | height |
| fast | 6.508 | bus → shiftA | 1 | 28 | recover | miss | 58 | hit | hit | height |
| fast | 7.442 | shiftA → shiftB | 1 | 26 | recover | miss | 86 | hit | miss | height |
| fast | 8.242 | shiftB → merge | 2 | 23 | recover | miss | 80 | miss | recover | height |
| fast | 18.117 | sprint → dispatch | 1.3 | 24 | recover | miss | 86 | hit | recover | height |
| fast | 21.683 | join0 → gravityA | 1.65 | 27 | miss | miss | 29 | hit | hit | height |
| fast | 22.333 | gravityA → gravityB | 1.9 | 27 | miss | miss | 41 | hit | hit | height |
| fast | 23.092 | gravityB → join1 | 0 | 27 | recover | hit | 20 | hit | hit | review |
| fast | 24.358 | join1 → violet | 1.4 | 29 | recover | miss | 53 | hit | hit | height |
| fast | 25.008 | violet → singularity | 1.6 | 29 | miss | miss | 17 | no launch | hit | height |
| fast | 25.992 | singularity → join2 | 0 | 29 | miss | hit | 39 | miss | hit | timing |
| fast | 39.208 | hub0 → elevator | 0 | 32 | hit | hit | 0 | hit | hit | walkable |

### Ada

| Route | Time s | Transfer | Rise m | Crew | Walk | Fill | Floor | Early | Late | Read |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| ordinary | 10.458 | merge → dispatch | 1 | 32 | recover | miss | 67 | hit | hit | height |
| ordinary | 11.825 | glass → silver | 0 | 26 | recover | hit | 56 | recover | hit | event |
| ordinary | 13.175 | silver → join0 | 0 | 26 | hit | hit | 0 | hit | hit | walkable |
| ordinary | 14.075 | join0 → red | 0 | 26 | hit | hit | 0 | hit | hit | walkable |
| ordinary | 14.875 | red → green | 1 | 26 | recover | miss | 50 | hit | hit | height |
| ordinary | 21.525 | orbitA2 → orbitB2 | -1.8 | 32 | miss | miss | 0 | hit | hit | height |
| ordinary | 22.458 | orbitB2 → orbitB0 | 0 | 32 | miss | miss | 0 | recover | hit | unresolved |
| ordinary | 23.358 | orbitB0 → spillway | -1.6 | 32 | miss | miss | 0 | hit | hit | height |
| ordinary | 30.192 | mirrorRail0 → k0x2 | 0 | 32 | hit | hit | 0 | hit | pulse | walkable |
| ordinary | 47.008 | hub1 → elevator | 0 | 32 | hit | hit | 0 | hit | hit | walkable |
| fast | 4.508 | sky → prism | -4 | 20 | hit | miss | 72 | hit | hit | walkable |
| fast | 9.725 | focus → merge | 1 | 32 | recover | miss | 88 | hit | hit | height |
| fast | 10.417 | merge → dispatch | 1 | 32 | miss | miss | 17 | no launch | hit | height |
| fast | 14.025 | glass → join0 | 0 | 32 | hit | hit | 0 | hit | hit | walkable |
| fast | 15.225 | red → green | 1 | 32 | recover | miss | 38 | hit | hit | height |
| fast | 16.408 | green → join1 | 1 | 32 | recover | miss | 87 | other | recover | height |
| fast | 19.275 | orbitA1 → orbitB1 | -1.8 | 32 | miss | miss | 0 | no launch | hit | height |
| fast | 20.150 | orbitB1 → orbitB2 | 0 | 28 | miss | miss | 0 | no launch | hit | unresolved |
| fast | 21.075 | orbitB2 → spillway | -1.6 | 29 | miss | miss | 0 | hit | hit | height |
| fast | 23.375 | jade → join2 | -2 | 32 | hit | miss | 82 | pulse | hit | walkable |
| fast | 44.325 | hub1 → elevator | 0 | 32 | hit | hit | 0 | hit | hit | walkable |
