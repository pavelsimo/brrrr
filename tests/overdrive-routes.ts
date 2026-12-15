import type { Level } from '../src/levels.ts'

// Full keyboard runs from the practice spawn, including bounce, braking and recovery.
// Each line uses ordinary input only. No mid-fight position or clock adjustments.
export const runs: Record<Level, string> = {
  rubin: '71 wd,25 w,112 g,101 a,104 j,102 d,200 g',
  hopper: '59 wa,21 wj,150,15 s,35,20 j,130,37 wdj,180',
  volta: '70 wa,140 g,56 wdg,56 dg,25,49 d,147 g,56 wag,56 ag,25,160 g,56 sdg,56 dg,180',
  ampere: '51 w,77 wa,10 s,75 sd,40 d,75 w,62 sa,73 s,150 w,120',
  blackwell: '30 w,173,54 aw,51 w,195,112 d,17 w,171,97 s,120',
  kepler: '40 wdg,95 wg,49 wag,115 wg,40 sg,194 sjg,120',
  maxwell: '32 w,72 wd,1 wdg,55,43 wa,19 a,1 ag,178,1 j,98,1 g,240',
  pascal: '60 wa,27 w,100 wd,27 ds,26 s,38 w,67 wa,55 s,96 wa,150',
  turing: '90 w,68,60 a,52,60 d,45,34 wj,101,46,60 d,164,120 j,43,60 a,52,60 a,55,120 j',
}
