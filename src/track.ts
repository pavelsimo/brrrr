import { HZ } from './course.ts'
import type { Level } from './levels.ts'

// Local to the deck, so a moving strip and its contact patch travel together.
export const drives = {
  cache: { name: 'Warp Boost', ticks: Math.round(1.55 * HZ), hint: 'Speed up' },
  mega: { name: 'Thread Block', ticks: 4 * HZ, hint: 'Ram the target' },
}
export type Drive = keyof typeof drives
export type Strip = { kind: Drive; x: number; z: number; radius: number }
const boost = (x: number, z: number, radius = 1.35): Strip => ({ kind: 'cache', x, z, radius })

// Strip centres are offsets from the named surface. On paired springs the
// boost belongs to the second coil so it cannot change the first jump.
export const strips: Record<Level, Record<string, Strip>> = {
  tesla: {},
  hopper: { eastBend1: boost(-1.1, -0.4), express: boost(0, -14) },
  volta: { coilD: boost(0, 0, 3.6) },
  ampere: {
    cacheIn: boost(1.5, -5.6),
    cacheBend: boost(-1, -5),
    cacheTurn: boost(1, -3.5),
    forge: { kind: 'mega', x: 2.6, z: -10, radius: 1.6 },
    feedBelt: { kind: 'mega', x: -2, z: 4, radius: 2 },
    ram: boost(0, -14),
  },
  kepler: { serac: boost(0, 0), spillShoe: boost(0.6, -1), blueRun: boost(0, -14) },
  rubin: { marquee0: boost(0, 0), throat: boost(0, -0.5) },
  fermi: { manual2: boost(0, 0), bassOut: boost(0, -3.5) },
  maxwell: {
    craneWalk: boost(0, 0),
    palletB: boost(-2, -2.5),
    gantry: boost(0.7, -1),
    smelter: boost(0, -14),
  },
  pascal: { winch2: boost(0, 0, 3.5), hoist2: boost(0, 0, 3.5) },
  turing: { cut1: boost(0, -3.5), cut4: boost(0, -3.5), glitch: boost(0, -3) },
  blackwell: { orbitB: boost(0, 0, 3.8), eclipse: boost(0.6, -2.5) },
  ada: {},
}
