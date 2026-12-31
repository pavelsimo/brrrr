import { rect, type Point, type Surface } from './course.ts'
import { shape, spanAt } from './contours.ts'
import type { Level } from './levels.ts'
import type { FoeKind, FoeSpec } from './foes.ts'
import type { Strip } from './track.ts'
import type { Beam } from './hazards.ts'

// Each section connects two 16 m checkpoints. Routes are authored in
// order, with the terrain, ring lines and enemy positions built together.
const routes = {
  tesla: [
    'runners',
    'sweep',
    'bridge',
    'hops',
    'beam',
    'braid',
    'stairs',
    'runners',
    'relay',
    'slalom',
    'bridge',
    'beam',
    'dash',
  ],
  hopper: [
    'bridge',
    'freight',
    'runners',
    'relay',
    'beam',
    'stairs',
    'braid',
    'bridge',
    'freight',
    'beam',
    'runners',
  ],
  volta: [
    'runners',
    'coil',
    'stairs',
    'bridge',
    'slalom',
    'beam',
    'sweep',
    'charge',
    'runners',
    'bridge',
    'coil',
    'beam',
  ],
  ampere: [
    'freight',
    'beam',
    'runners',
    'ram',
    'stairs',
    'bridge',
    'relay',
    'charge',
    'beam',
    'bridge',
    'ram',
    'runners',
  ],
  kepler: ['dash', 'runners', 'ice', 'bridge', 'beam', 'sweep', 'bridge', 'ice', 'runners', 'beam'],
  rubin: [
    'sweep',
    'bridge',
    'dash',
    'runners',
    'stairs',
    'beam',
    'braid',
    'relay',
    'dash',
    'bridge',
    'hops',
    'beam',
    'runners',
    'sweep',
    'dash',
  ],
  fermi: [
    'drums',
    'runners',
    'beam',
    'bridge',
    'slalom',
    'drums',
    'coil',
    'bridge',
    'beam',
    'drums',
    'runners',
  ],
  maxwell: [
    'freight',
    'bridge',
    'runners',
    'ram',
    'beam',
    'relay',
    'stairs',
    'sweep',
    'freight',
    'bridge',
    'charge',
    'runners',
    'braid',
    'ram',
    'beam',
    'slalom',
    'dash',
  ],
  pascal: [
    'stairs',
    'bridge',
    'beam',
    'hops',
    'runners',
    'braid',
    'stairs',
    'bridge',
    'beam',
    'relay',
    'runners',
  ],
  turing: [
    'runners',
    'slalom',
    'bridge',
    'pulse',
    'beam',
    'braid',
    'dash',
    'hops',
    'runners',
    'pulse',
    'bridge',
    'relay',
    'beam',
    'slalom',
    'stairs',
    'pulse',
    'runners',
    'sweep',
    'bridge',
    'beam',
    'dash',
  ],
  blackwell: [
    'braid',
    'runners',
    'bridge',
    'coil',
    'beam',
    'stairs',
    'relay',
    'sweep',
    'bridge',
    'ram',
    'beam',
    'braid',
    'charge',
    'runners',
  ],
  ada: [
    'pulse',
    'bridge',
    'runners',
    'braid',
    'beam',
    'slalom',
    'stairs',
    'relay',
    'pulse',
    'bridge',
    'sweep',
    'runners',
    'ram',
    'beam',
    'dash',
  ],
} as const satisfies Record<Level, readonly string[]>

// Pick attackers that have a model in this city. Alternate their roles on
// the second pass so dodging the first opponent can expose the next one.
const guards: Record<Level, FoeKind[]> = {
  tesla: ['interrupt', 'leak', 'scoreboard'],
  hopper: ['divergence', 'interrupt', 'scoreboard', 'leak'],
  volta: ['miss', 'leak', 'interrupt', 'scoreboard'],
  ampere: ['conflict', 'interrupt', 'scoreboard'],
  kepler: ['miss', 'interrupt', 'divergence', 'leak'],
  rubin: ['interrupt', 'scoreboard', 'miss'],
  fermi: ['divergence', 'scoreboard', 'interrupt'],
  maxwell: ['conflict', 'leak', 'scoreboard', 'interrupt'],
  pascal: ['scoreboard', 'interrupt', 'conflict', 'leak'],
  turing: ['conflict', 'divergence', 'interrupt', 'scoreboard'],
  blackwell: ['miss', 'conflict', 'leak', 'divergence', 'interrupt'],
  ada: ['divergence', 'leak', 'miss', 'scoreboard', 'conflict'],
}

// After the introductory pair, follow the city's profile. Pascal
// climbs, Blackwell sinks and Ada's two facets split vertically.
const railHeights: Record<Level, [number, number]> = {
  tesla: [0, 0],
  hopper: [0, 1.3],
  volta: [1.2, -0.8],
  ampere: [-0.9, -0.9],
  kepler: [-1.6, 0],
  rubin: [1.6, -1.2],
  fermi: [0.6, 1.2],
  maxwell: [0, -1.4],
  pascal: [1.85, 1.85],
  turing: [1.6, -1.6],
  blackwell: [-2.2, -2.2],
  ada: [-2, 2],
}

export type CrewKind = 'bridge' | 'runners' | 'beam'
export type Station = Point & { kind: CrewKind; deck: string; end: number; bend: number }
type Layout = {
  terrain: Surface[]
  checkpoints: string[]
  rings: Point[]
  beams: Beam[]
  foes: FoeSpec[]
}
export const sectorLength = 112
export function districts(level: Level, layout: Layout, entry: Point) {
  const { terrain, checkpoints, rings, beams, foes } = layout
  const stations: Station[] = []
  const strips: Record<string, Strip> = {}
  const sectors = []
  let { x, y, z } = entry
  let guard = 0
  const visits = new Map<string, number>()
  const angular = ['ada', 'turing', 'fermi', 'ampere'].includes(level)
  const width = level === 'tesla' ? 14 : level === 'pascal' ? 9 : 12
  for (const [index, kind] of routes[level].entries()) {
    const id = 'sector' + index
    const lap = visits.get(kind) ?? 0
    visits.set(kind, lap + 1)
    const sign = (lap + guards[level].length + routes[level].length) % 2 === 0 ? 1 : -1
    const offset = (v: number) => x + sign * v
    const at = (dx: number, dz: number, dy = 0) => ({ x: offset(dx), z: z + dz, y: y + dy })
    const ring = (dx: number, dz: number, dy = 1.05) => rings.push(at(dx, dz, dy))
    const deck = (name: string, start: number, end: number, w = width, dx = 0, dy = 0) => {
      const s = rect(id + name, offset(dx), z + (start + end) / 2, y + dy, w, end - start)
      terrain.push(s)
      return s
    }
    const curve = (name: string, start: number, end: number, rows: [number, number][], lane = false) => {
      const s = deck(name, start, end, Math.max(...rows.map(([dx, w]) => Math.abs(dx) * 2 + w)))
      shape(
        s,
        rows.map(([dx, w]) => [dx * sign, w]),
        angular,
      )
      if (lane)
        for (let dz = start + 6; dz < end - 2; dz += 9) {
          const row = spanAt(s, z + dz)
          rings.push({ x: row.x, y: y + 1.05, z: z + dz })
        }
      return s
    }
    const sentry = (dx: number, dz: number, enemy?: FoeKind) => {
      const roster = guards[level]
      const foe = enemy ?? roster[guard++ % roster.length]
      // Shield guards survive a collision. Keep their patrol in the middle
      // so both shoulders remain escape routes for a missed beam.
      if (kind === 'beam' && foe === 'conflict') foes.push({ ...at(0, dz), kind: foe, span: 0.8 })
      else foes.push({ ...at(dx, dz), kind: foe, span: foe === 'leak' ? 1.5 : undefined })
    }
    const light = (dx: number, dz: number, w: number) =>
      beams.push({ ...at(dx, dz), width: w, phase: (index * 73 + dz * 7) % 300 })
    const socket = (kind: CrewKind, deck: Surface, dz: number, end: number, bend = 0) => {
      stations.push({ ...at(0, dz), kind, deck: deck.id, end: z + end, bend })
    }
    const boost = (deck: Surface, dz: number, kind: Strip['kind'] = 'cache') => {
      strips[deck.id] = { kind, x: 0, z: z + dz - deck.z, radius: 1.75 }
    }
    sectors.push({ id, kind, x, y, z })
    switch (kind) {
      case 'bridge': {
        // An always-solid pair of stepping stones on the outside is the
        // slower route. The cyan pad is on the checkpoint itself.
        const lip = deck('Launch', 8, 40, 19)
        checkpoints.push(lip.id)
        socket('bridge', lip, 29, 64, sign * (lap ? 2.45 : 1.4))
        for (const dz of [13, 19]) ring(0, dz)
        for (const dz of [46.5, 57.5]) {
          deck('Pier' + dz, dz - 3.1, dz + 3.1, 5.6, -7.3)
          ring(-7.3, dz)
        }
        curve(
          'Land',
          64,
          104,
          [
            [0, 19],
            [0, 17],
            [3, 12],
            [0, 14],
          ],
          true,
        )
        break
      }
      case 'runners': {
        const road = curve('Spine', 8, 104, [
          [0, 16],
          [0, 12],
          [0, 8],
          [lap ? 1.6 : 0, 7],
          [0, 8],
          [0, 12],
          [0, 16],
        ])
        socket('runners', road, 18, 102)
        for (const side of [-1, 1]) {
          const height = lap ? railHeights[level][side < 0 ? 0 : 1] : 0
          const s = curve(side < 0 ? 'West' : 'East', 29, 89, [
            [side * 8.3, 4],
            [side * (lap ? 11.6 : 10.4), 4],
            [side * (lap ? (angular ? 8.8 : 12.5) : 9.5), 4.6],
            [side * (lap ? 11.6 : 10.5), 4],
            [side * 8.3, 4],
          ])
          s.y += height
          for (let i = 0; i < 8; i++) {
            const dz = 33 + i * 7.2 + (lap ? side * 1.6 : 0)
            rings.push({ x: spanAt(s, z + dz).x, y: s.y + 1.1 + 0.65 * Math.sin(i * 0.88) ** 2, z: z + dz })
          }
        }
        ring(0, 95)
        break
      }
      case 'beam':
      case 'ram': {
        const row = lap
          ? curve('Gallery', 8, 104, [
              [0, 16],
              [0, 14],
              [1, 19],
              [-1, 20],
              [1, 19],
              [0, 16],
            ])
          : deck('Gallery', 8, 104, 18)
        if (kind === 'beam') socket('beam', row, 18, 101)
        else boost(row, 21, 'mega')
        // Plenty of room along either shoulder. No enemy owns a gate.
        sentry(-2.6, 46)
        sentry(2.7, 54)
        sentry(0, 64)
        sentry(-3.2, 74)
        for (const dz of [28, 39, 50, 62, 74, 85, 94]) ring(lap ? 5.9 : -5.9, dz)
        break
      }
      case 'coil':
      case 'sweep':
      case 'dash': {
        const a = kind === 'coil' ? 8 : kind === 'dash' ? 5 : 7
        const w = kind === 'dash' ? 13 : width - 1
        const path = curve('Bend', 8, 104, [
          [0, 15],
          [0, 14],
          [a, w],
          [a * 0.7, w],
          [-a * 0.55, w],
          [-a, w],
          [0, 13],
          [0, 16],
        ])
        if (kind === 'dash') boost(path, 16)
        for (let d = kind === 'dash' ? 25 : 14; d < 103; d += 8) {
          const row = spanAt(path, z + d)
          rings.push({ x: row.x, y: y + 1.1, z: z + d })
        }
        if (kind === 'coil') {
          light(6, 43, 9)
          light(-6, 78, 9)
        } else if (kind === 'sweep') sentry(-5, 77)
        break
      }
      case 'braid': {
        // The outside loop has more rings. The inside lane is short and guarded.
        deck('Fork', 8, 23, 17)
        curve('Inside', 23, 89, [
          [-4, 7],
          [-5, 7],
          [-4.5, 8],
          [-4, 7],
        ])
        curve(
          'Outside',
          23,
          89,
          [
            [4, 7],
            [9, 9],
            [11, 7],
            [9, 8],
            [4, 7],
          ],
          true,
        )
        deck('Merge', 89, 104, 17)
        sentry(-4.5, 60)
        for (const dz of [31, 49, 76]) ring(-4.4, dz)
        break
      }
      case 'stairs':
      case 'hops': {
        const rise = kind === 'stairs' ? 1.25 : 0
        deck('Base', 8, 25)
        for (let i = 1; i <= 4; i++) {
          const start = 10 + i * 19
          const dx = (i % 2 === 1 ? 1 : -1) * (i === 4 ? 0 : kind === 'hops' ? 4 : 2.6)
          deck('Landing' + i, start, i === 4 ? 104 : start + 15, kind === 'stairs' ? 11 : 9, dx, i * rise)
          ring(dx * 0.5, start - 2, i * rise + 2.6)
          ring(dx, start + 7, i * rise + 1)
        }
        y += 4 * rise
        break
      }
      case 'ice':
      case 'drums': {
        deck('Lead', 8, 23)
        for (let i = 0; i < 5; i++) {
          const start = 26 + 15 * i
          const dx = [0, 3, -2.5, -4, 0][i]
          const s = deck('Key' + i, start, start + 12, 11, dx)
          s.mech =
            kind === 'ice'
              ? { kind: 'cache', ice: true }
              : { kind: 'cache', drum: [110, 165, 220, 196, 330][i] }
          ring(dx, start + 5)
        }
        deck('Tail', 98, 104)
        break
      }
      case 'freight':
      case 'relay': {
        deck('Input', 8, 24, 16)
        for (let i = 0; i < 3; i++) {
          const start = 24 + 22 * i
          const side = i % 2 ? 1 : -1
          for (const n of [-1, 1]) {
            const belt = deck('Belt' + i + (n < 0 ? 'L' : 'R'), start, start + 22, 7, n * 3.5)
            belt.mech = { kind: 'belt', x: 0, z: n === side ? 6 : -2.75 }
          }
          for (const dz of [6, 14]) ring(side * 3.5, start + dz)
          if (kind === 'relay') light(-side * 3.5, start + 9, 6.6)
        }
        deck('Out', 90, 104, 16)
        break
      }
      case 'slalom':
      case 'charge': {
        const s = deck('Alley', 8, 104, 16)
        for (let i = 0; i < 4; i++) {
          const dz = 27 + i * 20,
            side = i % 2 ? 1 : -1
          if (kind === 'slalom') light(-side * 3.3, dz, 9.3)
          else if (i % 2 === 0)
            sentry(
              -side * 2.7,
              dz + 5,
              i === 2 ? 'interrupt' : level === 'blackwell' ? 'divergence' : 'scoreboard',
            )
          ring(side * 4, dz - 5)
          ring(side * 4, dz + 2)
        }
        if (kind === 'charge') boost(s, 14)
        break
      }
      case 'pulse': {
        deck('Entry', 8, 25, 16)
        deck('Thread', 25, 88, 3.8)
        for (let i = 0; i < 3; i++) {
          const start = 25 + i * 21
          for (const n of [-1, 1]) {
            const leaf = deck('Leaf' + i + (n < 0 ? 'L' : 'R'), start, start + 21, 6, n * 5)
            leaf.mech = { kind: 'mask', when: n === (i % 2 ? 1 : -1) ? 'gather' : 'spread' }
            ring(n * 5, start + 10)
          }
        }
        deck('Return', 88, 104, 16)
        break
      }
    }
    z += sectorLength
    const hub = rect(id, x, z, y, 16, 16)
    terrain.push(hub)
    checkpoints.push(id)
    rings.push({ x, y: y + 1, z })
  }
  return { sectors, stations, strips, z, y }
}
