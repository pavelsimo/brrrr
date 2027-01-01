import { rect, type Point, type Surface } from './course.ts'
import { shape, spanAt } from './contours.ts'
import type { Level } from './levels.ts'
import type { FoeKind, FoeSpec } from './foes.ts'
import type { CrewKind, Station } from './crew-powers.ts'
import type { Strip } from './track.ts'
import type { Beam } from './hazards.ts'

// Distances run from checkpoint centre to checkpoint centre. Mirror the
// turn explicitly so editing one encounter never flips an unrelated one.
const routes = {
  tesla: [],
  hopper: [['bridge', 96]],
  volta: [['runners', 112]],
  ampere: [['beam', 96]],
  kepler: [],
  rubin: [],
  fermi: [],
  maxwell: [
    ['beam', 96],
    ['bridge', 88],
  ],
  pascal: [],
  turing: [],
  blackwell: [
    ['runners', 112],
    ['beam', 96, -1],
  ],
  ada: [['bridge', 92, -1]],
} as const satisfies Record<Level, readonly [kind: string, length: number, direction?: -1][]>

// Approaching the summit, the crew climbs above the road. At the gravity
// well both lanes dive below it.
const railHeights: Partial<Record<Level, [number, number]>> = {
  tesla: [0, 0],
  volta: [1.2, -0.8],
  fermi: [0.6, 1.2],
  pascal: [1.85, 1.85],
  blackwell: [-2.2, -2.2],
} as const

export type { CrewKind, Station } from './crew-powers.ts'
type Layout = {
  terrain: Surface[]
  checkpoints: string[]
  rings: Point[]
  beams: Beam[]
  foes: FoeSpec[]
}
export function districts(level: Level, layout: Layout, entry: Point) {
  const { terrain, checkpoints, rings, foes } = layout
  const stations: Station[] = []
  const strips: Record<string, Strip> = {}
  const sectors = []
  let { x, y, z } = entry
  const angular = ['ada', 'turing', 'fermi', 'ampere'].includes(level)
  const width = level === 'tesla' ? 14 : level === 'pascal' ? 9 : 12
  for (const [index, [kind, length, sign = 1]] of routes[level].entries()) {
    const id = 'sector' + index
    const end = length - 8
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
    const sentry = (dx: number, dz: number, foe: FoeKind) => {
      // Shield guards survive a collision. Keep their patrol in the middle
      // so both shoulders remain escape routes for a missed beam.
      if (kind === 'beam' && foe === 'conflict') foes.push({ ...at(0, dz), kind: foe, span: 0.8 })
      else foes.push({ ...at(dx, dz), kind: foe, span: foe === 'leak' ? 1.5 : undefined })
    }
    const socket = (kind: CrewKind, deck: Surface, dz: number, end: number, bend = 0) => {
      stations.push({ ...at(0, dz), kind, deck: deck.id, end: z + end, bend })
    }
    sectors.push({ id, kind, x, y, z, length })
    switch (kind) {
      case 'bridge': {
        // An always-solid pair of stepping stones on the outside is the
        // slower route. The cyan pad is on the checkpoint itself.
        const lip = deck('Launch', 8, 40, 19)
        // The later pier route bends away from the tiles, then cuts
        // back towards the landing. The pad remains on the direct line.
        const outer = level === 'ada' || level === 'pascal' || level === 'turing'
        checkpoints.push(lip.id)
        socket('bridge', lip, 29, 64, sign * (level === 'hopper' ? 1.4 : 2.45))
        for (const dz of [13, 19]) ring(0, dz)
        for (const dz of [46.5, 57.5]) {
          const dx = outer && dz < 50 ? -10 : -7.3
          deck('Pier' + dz, dz - 3.1, dz + 3.1, 5.6, dx)
          ring(dx, dz)
        }
        curve(
          'Land',
          64,
          end,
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
        const tilted = level !== 'tesla'
        const heights = railHeights[level] ?? [0, 0]
        const road = curve('Spine', 8, end, [
          [0, 16],
          [0, 12],
          [0, 8],
          [tilted ? 1.6 : 0, 7],
          [0, 8],
          [0, 12],
          [0, 16],
        ])
        socket('runners', road, 18, end - 2)
        // Chase the inner edge of the gravity well for a speed boost
        // while the team collects the two banks of rings below.
        if (level === 'blackwell') {
          strips[road.id] = { kind: 'cache', x: 3.2, z: 0, radius: 1.75 }
        }
        for (const side of [-1, 1]) {
          const height = heights[side < 0 ? 0 : 1]
          const s = curve(side < 0 ? 'West' : 'East', 29, 89, [
            [side * 8.3, 4],
            [side * (tilted ? 11.6 : 10.4), 4],
            [side * (tilted ? (angular ? 8.8 : 12.5) : 9.5), 4.6],
            [side * (tilted ? 11.6 : 10.5), 4],
            [side * 8.3, 4],
          ])
          s.y += height
          for (let i = 0; i < 8; i++) {
            const dz = 31 + i * 7.2 + (tilted ? side * 1.6 : 0)
            rings.push({ x: spanAt(s, z + dz).x, y: s.y + 1.1 + 0.65 * Math.sin(i * 0.88) ** 2, z: z + dz })
          }
        }
        ring(0, 95)
        break
      }
      case 'beam': {
        const row = curve('Gallery', 8, end, [
          [0, 16],
          [0, 18],
          [0, 20],
          [0, 18],
          [0, 16],
        ])
        socket('beam', row, 18, end - 2)
        // Bring the last target within range of a shot taken at a standstill.
        // Leave both shoulders open if the player passes up the weapon.
        if (level === 'maxwell') {
          sentry(0, 48, 'conflict')
          sentry(0, 64, 'scoreboard')
        } else if (level === 'ampere') {
          sentry(0, 48, 'conflict')
          sentry(0, 64, 'interrupt')
        } else {
          sentry(0, 48, 'leak')
          sentry(0, 64, 'divergence')
        }
        for (let dz = 28; dz < end - 2; dz += 11) ring(-5.9, dz)
        break
      }
    }
    z += length
    const hub = rect(id, x, z, y, 16, 16)
    terrain.push(hub)
    checkpoints.push(id)
    rings.push({ x, y: y + 1, z })
  }
  return { sectors, stations, strips, z, y }
}
