import type { Surface } from './course.ts'
import type { FoeKind, FoeSpec } from './foes.ts'
import type { Level } from './levels.ts'

// Local to the deck, so guards move with their lane when a fork is regraded.
// Fire across approaches from the shoulders. Leave the opposite side open
// for a dodge, or a straight line to the gun for a Gather return.
type Post = [deck: string, dx: number, dz?: number, kind?: FoeKind]
const posts: Record<Level, Post[]> = {
  tesla: [
    ['buffer', -5],
    ['dispatch', 5],
    ['busbar', -6],
    ['join2', 5],
    ['k0x1', -4, 0, 'interrupt'],
    ['k0x4', 3],
  ],
  hopper: [
    ['merge', -5],
    ['dispatch', -5],
    ['localLine', 6, 10],
    ['trackBed', 5],
    ['platformNine', 4],
  ],
  volta: [
    ['bank', -5, 3],
    ['sprint', 4],
    ['understory', -7, -21],
    ['understory', 6, 30],
    ['hub0', -5],
  ],
  ampere: [
    ['sync', 5],
    ['merge', -5],
    ['northBus', 3],
    ['spillway', 5],
  ],
  kepler: [
    ['bank3', 2.6, 3],
    ['dispatch', 5],
    ['join2', 5, 0, 'miss'],
    ['iceBasin', 6],
  ],
  rubin: [
    ['ridge', -5, 4],
    ['valley', -4, 0, 'interrupt'],
    ['dispatch', -5],
    ['skyLocal', -5, -4],
    ['underground', 7, -21],
    ['skyTerminal', -4],
  ],
  fermi: [
    ['chord', 5],
    ['octave', -5, 0, 'interrupt'],
    ['spillway', 5],
    ['pickupBar', -6],
    ['pedalTone', 5],
    ['manual4', -3],
  ],
  maxwell: [
    ['bank', 5],
    ['dispatch', -5],
    ['join1', 5],
    ['foundry', 5, 0, 'interrupt'],
    ['quayHead', 7],
  ],
  pascal: [
    ['ledge2', 5],
    ['ledge8', -5],
    ['winding', 5],
    ['belvedere', -5],
    ['spillway', 5],
  ],
  turing: [
    ['bank1', -4],
    ['bank3', -4],
    ['bank4', 4],
    ['glitch', -4],
    ['irisLock', -6],
    ['join2', 5],
  ],
  blackwell: [
    ['sync', -5],
    ['sprint', 4],
    ['join2', -5],
    ['orbitalArray', -2, 6],
  ],
  ada: [
    ['prism', 5],
    ['merge', -5],
    ['join1', 5],
    ['k0x2', -6],
    ['mirrorRoof1', 3],
  ],
}

export function patrols(level: Level, deckOf: (id: string) => Surface): FoeSpec[] {
  return posts[level].map(([id, dx, dz = 0, kind = 'scoreboard']) => {
    const deck = deckOf(id)
    return { kind, x: deck.x + dx, y: deck.y, z: deck.z + dz, sentry: kind === 'scoreboard' }
  })
}
