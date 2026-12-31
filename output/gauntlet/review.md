# BRRRR • Twelve cities in the hands

[Open the board](index.html) · [Watch the inputs](skills.mp4) · [Compare the edits](comparison.mp4) · [Play the production build](BRRRR.zip) · [NVLink films](nvlink/README.md)

**Replay room.** Extract the ZIP and run `python3 play.py --replay`. Select Spawn for the entire recorded run, Crossing for the approach to a local feature or Guardian for the last three seconds before the first hit. Take control switches to keyboard play with hold-to-Gather. Scrubbing restores the tape. Shuffle A/B masks the selectors. City scenery remains visible. This silent viewer uses the two separate simulation snapshots, a simplified display and the current art files. It does not save outcomes. [Build and verification steps](README.md).

**Try Hopper first.** Enter Free Play with F. At the station, run onto the back of the express. When the car turns left, jump right along the gems onto the clock. Cut back left from the far half of the dial. The engine is still on the same timetable. A catch wakes up to four friends and adds speed. A miss drops you onto the local line. Compare [the catch](shortcuts/hopper.mp4) and [the miss](shortcuts/hopper-local.mp4).

## What changed

The baseline is e4fc4f9. Both snapshots have a slower comparison route and a faster approach to the first successful guardian strike. Each input tape starts at spawn with four crew members, finishes the fight and brings home 32. The figures below use ordinary runs up to the first strike. The jumps are simulated launches, including optional jumps. Select Fast on the board to compare the quicker lines.

| City | Seconds | Jumps | Cut | Kept and extended |
| --- | ---: | ---: | --- | --- |
| [Tesla](shortcuts/tesla.mp4) | 42.2 → 43.0 | 21 → 21 | A staircase between the charge and the release | Run the continuous copper trace or jump to two outer contacts. Pop at the shield. |
| [Hopper](shortcuts/hopper.mp4) | 58.2 → 42.9 | 38 → 25 | The eviction sequence, ambush and obstructing station roof | Keep the opening rail choice. Leave one car and catch the other via the clock. |
| [Volta](shortcuts/volta.mp4) | 62.5 → 38.7 | 39 → 23 | A bank, cage and cache sequence | Charge the canopy with your landing. Chain four rows above the understory. |
| [Ampere](shortcuts/ampere.mp4) | 58.7 → 46.0 | 37 → 26 | Repeated ferries and a stop for combat | Time a double Pop down the middle or cross left to right and lock two rows of presses. |
| [Kepler](shortcuts/kepler.mp4) | 59.9 → 31.3 | 44 → 13 | Interrupted banks and gaps at the docks | Steer through all five walls or jump for two floes across the Collector’s bend. |
| [Rubin](shortcuts/rubin.mp4) | 82.7 → 58.2 | 48 → 23 | An automatic catch and a repeat roof section | Leave at the ridge for a moving roof, stay high for the motor or ride down below traffic. |
| [Fermi](shortcuts/fermi.mp4) | 56.3 → 36.6 | 47 → 29 | Combat gate and repeat formation tiles | Strike the drum to raise the keys. Play the last octave on foot or vault to the downbeat. |
| [Maxwell](shortcuts/maxwell.mp4) | 96.5 → 54.9 | 57 → 33 | Second convoy, mandatory fights and halfpipe | Keep the moving water. Cross three crane loads on foot, on the clear side of the guard. |
| [Pascal](shortcuts/pascal.mp4) | 79.5 → 57.3 | 60 → 47 | Roof and cache rooms | Jump from the inner shoe at the top of the stroke to skip a floor. A low arc keeps the next girder. |
| [Turing](shortcuts/turing.mp4) | 88.6 → 77.0 | 54 → 41 | Four interrupted chute exits and a repeated branch | Gather through a closing spine and release over the far lip. The side leaves are real ground. |
| [Blackwell](shortcuts/blackwell.mp4) | 72.6 → 48.1 | 42 → 25 | Two forced fights and a roof detour | Choose the broad orbit or take the gold tangent for speed through the next docks. |
| [Ada Lovelace](shortcuts/ada.mp4) | 91.6 → 49.6 | 58 → 18 | Registers and another roof gauntlet | Change formation early in flight to raise the roof leaves. The next reflection reverses the high side. |

All 24 forced air rides and their rooftop returns are gone. Six cities retain Overclock and six glider routes remain across the campaign, down from 17. The assembled courses shed 11 mandatory combat rooms and eight timed cages. There are 58 authored enemy origins, down from 177. Each remaining placement has a reason beside its position on the board. The early target practice and the seven pursuers still have work to do.

## How the rhythm changed

| Route | Mean to first hit | First third jumps | Middle third | Last third | Full-run falls |
| --- | ---: | ---: | ---: | ---: | ---: |
| Ordinary | 70.77 → 48.63 s | 193 → 110 | 199 → 128 | 153 → 86 | 47 → 16 |
| Fast | 63.38 → 44.45 s | 145 → 91 | 167 → 101 | 140 → 76 | 18 → 0 |

Core Mastery moves from a timed release to a moving catch, airborne aiming and control of the floor. High-Speed Spectacle opens with a sustained descent, follows it with rail exits and the drum climb, then asks the player to choose a departure time on the waterfront. Warp Mastery moves from spending height to changing width, carrying speed and changing a landing in flight.

**The middle still has the most jumping.** Try Pascal and Turing back to back. Pascal’s ordinary run still jumps 47 times and Turing has the longest approach at 77 seconds. Turing and Blackwell both cost more ordinary retries than before. Tesla takes 0.73 seconds longer on the ordinary tape and 2.63 seconds longer on the fast tape. We kept the trace for its deliberate release and optional outer line. The board measures the combined effect of layout, choices and pilot skill. It cannot isolate geometry or predict novice times.

## Independent screenings

Three GPT-6.3 Astra judges saw anonymous material without the design pitch. They inspected recordings or motion data. No human played these comparisons.

- **Initial shuffled pairs.** The visual judge preferred the new clip in four of twelve pairs. Kepler’s left cut at 1.67–2.67 s, Rubin’s narrow line at 2.67–4 s, Pascal’s gate at 0.67–1.67 s and Turing’s center crossing at 1.33–2.67 s made the clearer decisions. The other eight went to the old clips. Lost attractions included the ambush burst, banked speed, colored pads and rotating hub. These were short samples at comparable progress, sometimes showing different mechanics. The films linked here include subsequent revisions.
- **Corrections.** An overhead clock blocked Hopper from 0.08–0.42 s. Removing the old hall cleared the opening frames on reinspection. The judge wanted a conflicting reward on Tesla at 1.42–2.58 s. The two outside contacts now compete with the trace. Volta’s dormant vines looked like rails, so only charged branches appear. Fermi’s pulse became simpler. A Blackwell miss near 5.67 s led to a better pilot approach. That last fix says little about what a first-time player sees.
- **Maxwell controlled pair.** Identical forward input, tick 540 and full crew. The judge preferred [the moving loads](variants/loads/maxwell.mp4) over [flat quay](variants/quay/maxwell.mp4), pointing to the guard at 2.46 s. Rough seams and a cable in the camera at 3.58 s prompted a second pass. [Final crossing](shortcuts/maxwell.mp4). The earlier banked boost line still won when compared with an already aligned straight run.
- **Fresh seven-pair screen.** A second judge preferred the revised Tesla outer jump at 1.75 s and Hopper’s dial at 1.75–2.5 s. The old Fermi, Ada, Ampere, Volta and Maxwell clips won the other five. The new clips used prepared starts. These votes describe which actions looked inviting. They are separate from the initial screen.
- **Ampere follow-up.** The judge initially saw a straight corridor. We added two optional presses with mint switches. In a shuffled comparison from the same stroke and speed, the judge preferred [taking both switches](shortcuts/ampere.mp4) over [running straight](shortcuts/ampere-center.mp4). They saw the first cue at 0.5 s and the row change at 1.25 s. The rescue payout remained unclear with 32 crew. [Start with eight](shortcuts/ampere-rescue.mp4) to see both payouts, or compare [Fermi’s recovery](shortcuts/fermi-rescue.mp4). The first crystal raises eight to twelve on the first frame.
- **Movement alone.** A separate judge got anonymous 10 Hz traces. The climb, downhill and orbital burst stood out. Ampere and Fermi still shared short hops. Seven flat, sustained evasions were easy to group, especially Turing, Maxwell and Blackwell. These are the seven protected chases. The judge did not identify twelve cities by name. An early Pascal tape lost about ten seconds to retries around 12.9 and 16.7 s. Its replacement keeps the fast climb clean.

## Evidence and limits

- [Board](index.html) and [baseline](before.json) / [current](after.json) contain 48 complete scripted clears. The films show excerpts. Each clip in [Moves and inputs](skills.mp4) identifies its start. The overlays sample direction, Brake and Gather at 24 fps and stretch each Jump press to 150 ms. In-engine physics runs at 120 Hz. Film sound is off.
- The [jump audit](jumps.md) replays 476 normal launches including 89 same-deck jumps. Its 387 transfers cover 277 deck pairs. The [first pass](gap-trial.md) suggested five joins. We joined Hopper twice and Volta, Maxwell and Blackwell once each. At each join the tests use four and 32 crew and two speeds. The final audit leaves eight unresolved comparisons. A pilot can jump when walking is already possible. Special launches, unsampled routes, boss combat and complete camera visibility are outside that audit.
- All seven pursuers stayed in their cities. Tesla keeps Memory Wall, Ampere Firehawk, Rubin Stingwing, Maxwell Railjaw, Turing Pulseclaw, Blackwell Nullkraken and Ada Prismfang. The opening runway gives the camera time to turn before the first dodge. The [four NVLinks](nvlink/README.md) include all 32 sequences of Blackwell port choices in simulation.
- A ten-second, 40 Hz patrol sweep caught two Maxwell placements outside their decks. It checks support. It does not prove every attack phase safe from every arrival. Tests sample alternate routes, retries, reduced crews, boosts, docking and guardian practice. Finishing with 32 can involve losing and rescuing friends.
- [Browser replays](browser-replays.txt) cover alternate openings, a rematch, both Blackwell exits and the 96-thread finale. Gold times were recalibrated against revised clears. Scores and settings survive the layout change. Incompatible older race traces are hidden. [Draw timings](performance.txt) cover all cities on one RTX 5090. Browser input checks use keyboard events, simulated gamepads, Chromium touch points and reduced motion.
- No physical controller, phone, low-end system, ten-minute human recall test or exhaustive combination of arrival angle, speed, formation, checkpoint and attack cycle was available. The [reference log](references.md) distinguishes inspected gameplay stills and written guides from linked video chapters. Use the mixed verdicts above when deciding what to test with people.
