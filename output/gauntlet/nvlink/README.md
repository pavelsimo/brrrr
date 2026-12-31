# NVLink at speed

[Original routes](before.mp4) · [New mint routes](mint.mp4) · [All bonuses](gold.mp4) · [Four views without the HUD](stills.jpg)

The four gameplay cameras start half a second before control transfers to 07. Read left to right across each row. The key strip shows the actual directional inputs to the simulation. A grey segment means the pilot released the controls. Jump taps stay lit for 0.15 seconds so they are visible at 24 fps. Each panel holds its landing while the other pilots finish.

| City | Mint | All bonuses | Steering on the mint route |
| --- | ---: | ---: | --- |
| [Volta](volta.jpg) | 6.50 s | 5.76 s | Hold left 4.25 s to ride the copper winding. Release through the flower. |
| [Maxwell](maxwell.jpg) | 7.25 s | 6.29 s | Stay low for 4 s through three moving doors. Climb through the final two. |
| [Turing](turing.jpg) | 7.75 s | 6.57 s | Dive, release for two consecutive openings, then climb and reverse diagonals. |
| [Blackwell](blackwell.jpg) | 6.20 s | 5.43 s | Choose a side of the mass five times. Gold rotates the next mint port clockwise. |

The old mint routes asked for four to six separate directions per city. The first redesign kept alternating diagonals for the bonus packets. A second pass put all four Volta packets on one high line and grouped Maxwell’s packets by depth. In Turing, a bend concealed the second iris for part of its turn. The revised path leaves a full second to see the moving opening before an unboosted crossing.

All eight new runs had zero misses. The fast pilots scored 4, 5, 6 and 5 copies respectively. [Simulation tests](../../../tests/tunnel.test.ts) exercise all 32 combinations of Blackwell switches, recovery after a miss, the two sustained bonus lines and camera clearance. [Peer copy tests](../../../tests/peer-copy.test.ts) cover bonuses and 08’s replay.

These are scripted runs in the Three.js game, rendered in Chromium. Each starts at spawn with a [campaign recording](../../../tests/pilot/clears.json), then steers through NVLink at 120 Hz. The comparison overlays replace the normal HUD. The recordings contain no audio. They measure steering and crossing time and do not establish human preferences.

Run `bash output/gauntlet/nvlink/reels.sh` from the project root to regenerate the new recordings and stills. Pass a path to the original source tree as the first argument to capture the baseline too. The script uses the project's Vite and Playwright dependencies plus FFmpeg. Frames and timing data go to `test-results/nvlink/`.
