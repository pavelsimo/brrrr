# BRRRR 1000x — Assessment & Transformation Plan

> **Playtest baseline:** All 12 courses (`Hopper` through `Ada Lovelace`), Tutorial, Glider routes, Warp Split, and naive-player stress tests played live in hardware-accelerated WebGL Chromium alongside a full simulation and level-design audit.

---

## 1. Executive Verdict

**BRRRR looks like an indie gem and currently plays like a 12-page tax form.**

The core hook—**Thread 07 leading a 32-robot GPU warp that physically expands and contracts to fit platforms**—paired with crisp Astro-Bot-meets-silicon visuals, 120 Hz deterministic simulation, procedural WebAudio, and AI companion `08`, is genuinely special.

However, the current build was engineered to pass deterministic 120 Hz replay scripts rather than delight human players. That shows up as:
- **Extreme mechanic bloat** (18+ competing subsystems fighting for attention and HUD space).
- **An anti-fun overloaded `Shift` toggle** instead of tactile hold-to-gather physics.
- **Floaty, flat-speed, semi-automated movement** that steals agency and never builds real momentum.
- **Severe level-length whiplash** (26s snappy bangers vs. 73s–99s procedural `kernel.ts` marathons).
- **Copy-pasted bosses & dead-stop arena transitions** (6/12 bosses share the same floating eye disc; every run hits a 4.5s elevator + power-up stall).
- **Uninspiring benchmark-style scoring** (`0.44 threads/s`) instead of an addictive arcade/speedrun loop.

---

## 2. The 8 Core Gameplay & Design Problems

### P1. Mechanic Bloat ("Kitchen-Sink Syndrome")
Players currently face ~18 overlapping mechanics: Gather/Spread, 7s Coherence drain, Shared Memory docking, Perfect Gather, Warp Shuffle, Brake, PCIe Rail banking & early cuts, Glider Wing Pads (`primed` deck-tap), Warp Split, half-speed Bug Bash, Matrix `+4` dot-product floors, Breakers, NVLink + Peer Copy, 5 power-ups, 6 hazard/enemy types, Formation Pulses, Boss Parries + 0.4s whiff lockout + flywheel parries, and `08`/`09` Grid dock-recharge delays.
- **Symptom:** The HUD constantly fires Simon-Says text boxes (up to 14 distinct coaching popups in a single 47s Hopper run), `08` speech bubbles, toasts, and banners simultaneously.

### P2. Overloaded `Shift` Key & Toggle-First Gather
`Shift` simultaneously toggles Gather/Spread, drains coherence, primes Wing/Split pads (only if freshly tapped on that deck, producing *"Shift twice → Space"* prompts), switches Bug Bash squads, splits/merges Warp Split, parries boss volleys, catches/releases Arc Flash's orb, refracts Ada jumps, and folds Glider wings.
- **Symptom:** Players lose track of toggle state, accidentally bleed threads via Coherence decoupling, and fight awkward double-tap priming edge cases (`primed` in `src/sim.ts`).

### P3. Floaty, Flat-Speed, Semi-Automated Movement
- Cruise speed is capped flat at `12 u/s` (`src/course.ts`) with binary acceleration (`groundAccel = 88`), no variable jump height, no faster-fall gravity curve, and no hitstop/impact juice.
- Catapults (`02`/`06` on Hopper) and formation pulses (`rideStep()`) turn jumps into automated spline rides instead of physics-driven skill expression.
- Followers are cosmetic offsets (`slot(i, tight)`) that visually clip through hazards and edges without individual physical reactions.

### P4. Pacing & Level-Length Whiplash (`src/kernel.ts` Bloat)
Scripted frame-perfect clear times across the 12 courses:
- **Sweet spot (26–45s):** Tesla (26.1s), Fermi (30.4s), Ada (31.6s), Ampere (36.7s), Rubin (45.1s), Blackwell (45.4s), Hopper (47.7s).
- **Overstuffed marathons (50–99s):** Kepler (50.0s), Volta (57.2s, 6 finale sections), Pascal (66.4s, slow waiting pistons), Maxwell (73.4s, 10 waiting ferries + 7 finale sections + 2 forks), **Turing (99.2s scripted, 11 finale sections + 2 forks!)**.
- All 12 courses are unlocked up front with no difficulty ramp—Course 1 (`Hopper`) dumps the turntable trap, 3 opening routes, glider, warp split, bug bash, and a 3-phase boss on a brand-new player.

### P5. Copy-Pasted Boss Visuals & Waiting-Circle Pacing
- **6 of 12 bosses** (*Arc Flash*, *Blackout*, *Frostbite*, *Short Circuit*, *Discord*, *Mirage*) reuse the exact same giant floating orange eye disc with minor color/spoke changes.
- All 12 arenas share identical circular geometry, skybox, back gate, and a mandatory **4.5-second momentum kill** (1.5s elevator + 3s boss power-up pause).
- Multiple bosses force passive waiting on fixed phase timers (`lockTick`, `blastTick`, `shuffled`) and require obscure rules that forced a 3-tier failure hint system in `08` (`src/companion.ts`).

### P6. Broken Risk-Reward & Unexciting Scoring
- Headline score `threads / seconds` (`0.32–1.22 threads/s`) reads like telemetry, not an arcade score.
- Full 32/32 warp is reached early, after which extra rings barely matter, while `landingCap = 6` + Shared Memory + 6s recovery rings muddy the stakes of mistakes.
- Using **Shared Memory** (a reward earned by skillful play) silently **breaks Clean Chain** (`case 'shared': broken = true` in `src/chain.ts`).
- **Matrix Floors** (`+4` dot-product math) look great visually but aren't mentally parsed at platforming speed—players just step on yellow `+4` tiles.

### P7. Frozen-Time QTE Tutorial
`src/tutorial.ts` freezes the simulation midair until the exact key is pressed and forces `!forward && i.jump` on Deadlock's stomp—teaching unnatural muscle memory and hiding actual momentum/physics before skipping 70% of Hopper.

### P8. Visual Clutter & Depth Perception
- Multiple bright emissive languages (landing reticle, `08` hovering over 07's shoulder, pickups, rings, hazards, 32 bright cream bots, coaching boxes) compete simultaneously.
- Steep top-down camera pitch makes jump distances harder to read without the training-wheel landing reticle.

---

## 3. Level-by-Level Scorecard

| # | Course | Scripted Time | Rating | Key Notes |
| :-: | :--- | :---: | :---: | :--- |
| **T** | **Tutorial** | 17.2s | 5/10 | Frozen-time QTE breaks momentum feel; forces releasing W to stomp; skips core mechanics. |
| **01** | **Hopper** | 47.7s | 7/10 | Iconic GPU visuals & multi-route opening, but way too overloaded for Course 1. |
| **02** | **Volta** | 57.2s | 6.5/10 | Coils + NVLink are great; bloated by 6 `kernel.ts` finale segments + eye-disc boss. |
| **03** | **Ampere** | 36.7s | 7.5/10 | Snappy length & fun stream surfing; carrier waiting & repetitive Megacore boss. |
| **04** | **Blackwell** | 45.4s | 6.5/10 | Cool 3-warp concept; `Blackout` boss is pure waiting for lock timers. |
| **05** | **Kepler** | 50.0s | 7/10 | Distinct glacier slide feel; pack visually clips hazards; eye-disc boss (`Frostbite`). |
| **06** | **Maxwell** | 73.4s | 5/10 | Far too long; 10 waiting ferries + NVLink + 7 finale sections + 2 forks. |
| **07** | **Pascal** | 66.4s | 5.5/10 | 12 slow rising pistons create constant waiting downtime. |
| **08** | **Turing** | 99.2s | 4/10 | Massive marathon bloat (11 finale sections, 2 forks). Cool 3-moth boss trapped behind slog. |
| **09** | **Rubin** | 45.1s | 8/10 | Best overall flow; exhilarating rails + genuinely unique gyroscope boss (`Helix`). |
| **10** | **Tesla** | 26.1s | 8/10 | Punchy 26s arcade pacing; burst jump feels snappy; dragged down by eye-disc boss. |
| **11** | **Fermi** | 30.4s | 7.5/10 | Charming musical bank chords + great pacing; eye-disc boss (`Discord`). |
| **12** | **Ada** | 31.6s | 8/10 | Brilliant mid-air formation refraction; deserves a true finale boss instead of eye disc. |

---

## 4. The 1000x Transformation Roadmap

### Phase 1: Core Game Feel & Control Overhaul (Highest Leverage)
Make moving, jumping, gathering, and releasing feel *viscerally intoxicating* in the first 5 seconds.

- [x] **Hold-to-Gather default** (with Toggle option in Settings):
  - Holding `Shift` / `LT` / touch button pulls the 32-thread warp tight; releasing snaps them back out.
  - Remove `primed` double-tap requirement on Wing Pads and Warp Split pads (if gathered on pad + jump, launch immediately).
- [x] **Thermal Overclock / Warp Pop (replace nagging Coherence drain):**
  - Staying gathered builds **Thermal Pressure** (visible diegetically on 07's chassis/pack glow + audio pitch rise).
  - Releasing Gather in the sweet spot triggers a **Warp Pop**: outward shockwave + short speed burst + knockback against nearby bots.
  - Holding past redline triggers a safe thermal blow-off (forced spread + brief cooldown) instead of silently deleting threads.
- [x] **Variable Jump Height + Crisp Fall Gravity:**
  - Short hop on quick tap, full arc on hold; ~1.24x gravity on descent for snappy, non-floaty landings.
- [x] **Momentum & "BRRRR" Speed Flow:**
  - Dynamic speed ramp (`12 → 16 → 21 u/s`) rewarded by chaining clean landings, Warp Pops, rail banks, and rings.
  - Dynamic FOV kick, speed lines, rising harmonic synth layer, and live `BRRRR` speed/flow HUD.
- [x] **Hitstop & Impact Juice:**
  - 28–55ms hitstop freeze-frames, subtle camera punch/shake, and crisp particle bursts on stomps, lock shatters, Perfect Gathers, and boss hits.
- [x] **Fix Clean Chain & Shared Memory synergy:**
  - Shared Memory saves protect your Clean Chain instead of breaking it.
- [x] **Physicalize Followers & Declutter Visuals:**
  - Outward Warp Pop spring burst & expressive follower motion.
  - Move `08` cleanly out of 07's landing sightline.
  - Retire constant top-left Coaching box outside Tutorial in favor of diegetic world cues.

### Phase 2: Pacing, Campaign Arc & Level Surgery
Turn every course into a zero-filler adrenaline rush. *(The 30–50 second target proved too short. Phase 5 raises it to 65–120 seconds with new set pieces instead of repeated filler.)*

- [x] **Trim `src/kernel.ts` marathon bloat:**
  - Turing: 11 → 3 finale sections (cut redundant finale segments & second fork).
  - Maxwell: 7 → 3 finale sections (tighten ferry sync for zero-stop flow; cut second fork & filler).
  - Pascal: 4 → 3 finale sections (faster piston rhythm; eliminate dead waiting).
  - Volta & Kepler: trimmed to 3 snappy finale sections.
- [x] **Reinvent Bug Bash (Divergent Branch):**
  - Never cut speed in half (`speed / 2`). Turn Divergent Branches into high-speed rhythm gauntlets where alternating Spread/Gather *accelerates* you on each bash.
- [x] **Restructure 12 Courses into a 3-World Escalating Campaign:**
  - **World 1 (Core Mastery):** Tesla → Hopper → Volta → Ampere
  - **World 2 (High-Speed Spectacle):** Kepler → Rubin → Fermi → Maxwell
  - **World 3 (Warp Mastery):** Pascal → Turing → Blackwell → Ada Lovelace
- [x] **Rebuild Tutorial as a Real-Time Safe Playground:**
  - Zero midair simulation freezes. Continuous real-time runway teaching Jump, Hold-Gather, Warp Pop, narrow landing, and live stomp at real speed.

### Phase 3: Boss Reinvention
Transform bosses from repetitive waiting circles into fast, readable, unforgettable set pieces.

- [x] **Sculpt studio-grade 3D bosses in Blender 5.3 via Codex Astra 6.3 + Baku (`art/Guardians.blend` → `public/guardians.glb`):**
  - Modeled iconic 3D guardians for **Tesla (Short Circuit)**, **Fermi (Discord)**, and **Ada (Mirage)** and upgraded **Volta**, **Kepler**, and **Blackwell** (`1.64 MB` Meshopt GLB, 33/33 rig groups).
- [x] **Remove the 4.5-second Elevator + Power-Up dead stop & Giant Iris Cover:**
  - Cut elevator to `0.8s` (`liftTicks = 96`), boss power-up to `1.0s` (`powerUpTicks = 120`), and dissolved `aperture.ts` iris quickly so every unique 3D guardian is immediately visible.
- [x] **Make boss fights faster & player-paced:**
  - Tightened waiting timers across Blackout, Race Condition, Deadlock, Arc Flash, Short Circuit, and Helix.
- [ ] **Optional follow-up:** Convert select bosses (e.g., *Overheat*, *Deadlock*) into moving-track runway chase showdowns.

### Phase 4: Addictive Replay Loop, TFLOPS Scoring & UI Redesign
Make players retry 30 times in a row chasing mastery.

- [x] **Replace `threads/s` with TFLOPS Arcade Score + Medal Tiers:**
  - Display **TFLOPS** score alongside **BRRRR / Gold / Silver / Bronze** tiers and crisp arcade victory card.
- [x] **Live Gold Medal Pace Ghost + PB Ghost:**
  - Enabled by default (`ghost: true`) with an automatic live Gold Medal Pace Ghost gliding ahead from Run #1.
- [x] **Full UI / HUD / 3-World Course Picker / Settings / Victory Redesign (Codex Astra 6.3):**
  - Redesigned across desktop (`1440×900`), mobile portrait (`390×844`), and landscape (`667×375`) with zero layout collisions.
- [ ] **Optional follow-up:** Re-record all 12 legacy 120 Hz replay scripts in `tests/routes.ts` for the upgraded physics & trimmed layouts so `REPLAY=1 npm run smoke` passes end-to-end.

### Phase 5: Longer courses, real enemies, three-act guardians
Every idea is a GPU concept you act on, not a label.

- [x] **Four acts added per course** (`src/acts.ts`): ten set pieces (switching memory banks, cache lines that evict, predicate decks, conveyors, the roofline and more) in a different order on each course, with checkpoints partway through.
- [x] **Six enemies with six different answers** (`src/foes.ts`): Interrupt, Scoreboard, Divergence, Memory Leak, Bank Conflict and Cache Misses, plus Sync Barrier ambushes.
- [x] **The Memory Wall** (`src/chase.ts`): a runway chase with a rear-view mirror.
- [x] **Bosses in three acts** (`src/boss.ts`, `src/panic.ts`): signature fight, one of four Kernel Panic games, then Overdrive with a floor pattern per guardian.
- [ ] **Playtest with people.** All tuning so far comes from an autopilot. Watch Pascal's opening climb first. The autopilot falls there far more than anywhere else.
- [ ] Replace the remaining stale route recordings in the test suite.

---

## 5. Human Playtest Verification Checklist

After each phase, validate manually and with automated browser runs:
1. **First 30 seconds cold:** Can a new player play the real-time Tutorial and Course 1 (`Tesla`) without reading docs or pausing?
2. **Hold-Gather & Warp Pop:** Does squeezing and popping the 32-bot warp feel physically satisfying on keyboard, gamepad, and touch?
3. **Speed & Flow:** Does every course stay between 28–50s on a clean run with zero awkward waiting?
4. **Boss Readability:** Can a blind player understand and land hit #1 on every boss within 10 seconds without reading a paragraph?
5. **Replay Hook:** Does finishing a run immediately make you want to press `R` to beat the Gold Ghost / `08`?
6. **Regression Gate:** Keep `npm run typecheck`, `npm test`, `npm run build`, and `npm run smoke` green as routes and physics evolve.
