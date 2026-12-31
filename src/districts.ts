import { disc, rect, type Point, type Surface } from './course.ts'
import { chute, section, type Slide } from './slides.ts'
import { shape, spanAt } from './contours.ts'
import type { Level } from './levels.ts'
import type { FoeKind, FoeSpec } from './foes.ts'
import type { Strip } from './track.ts'
import type { Beam } from './hazards.ts'

// Distances run from checkpoint centre to checkpoint centre. Mirror the
// turn explicitly so editing one encounter never flips an unrelated one.
const routes = {
  tesla: [
    ['sweep', 91.475],
    ['runners', 112],
    ['pinch', 80],
    ['beam', 100],
  ],
  hopper: [
    ['bridge', 100],
    ['braid', 115.55, -1],
    ['freight', 112],
  ],
  volta: [
    ['coil', 120],
    ['runners', 112],
    ['petals', 118.5],
  ],
  ampere: [
    ['freight', 112, -1],
    ['bridge', 98.2875, -1],
    ['ram', 128],
  ],
  kepler: [
    ['bank', 92],
    ['ice', 112],
    ['bank', 108, -1],
  ],
  rubin: [
    ['braid', 111],
    ['hops', 112, -1],
    ['beam', 98, -1],
    ['dash', 117.6875],
  ],
  fermi: [
    ['drums', 112],
    ['runners', 112],
    ['drums', 90.7, -1],
  ],
  maxwell: [
    ['freight', 112],
    ['beam', 100],
    ['braid', 90.9, -1],
    ['bridge', 88],
    ['relay', 112, -1],
  ],
  pascal: [
    ['runners', 112],
    ['stairs', 112],
    ['bridge', 98, -1],
  ],
  turing: [
    ['pulse', 112],
    ['slalom', 102],
    ['beam', 102],
    ['pulse', 112, -1],
    ['bridge', 92],
    ['dash', 79.9, -1],
  ],
  blackwell: [
    ['runners', 112],
    ['sweep', 98.9, -1],
    ['charge', 99],
    ['beam', 100, -1],
  ],
  ada: [
    ['bridge', 96, -1],
    ['pulse', 112],
    ['runners', 112],
    ['braid', 127.9],
  ],
} as const satisfies Record<Level, readonly [kind: string, length: number, direction?: -1][]>

// Approaching the summit, the crew climbs above the road. At the gravity
// well both lanes dive below it. Ada splits the two reflections vertically.
const railHeights: Partial<Record<Level, [number, number]>> = {
  tesla: [0, 0],
  volta: [1.2, -0.8],
  fermi: [0.6, 1.2],
  pascal: [1.85, 1.85],
  blackwell: [-2.2, -2.2],
  ada: [-2, 2],
} as const

export type CrewKind = 'bridge' | 'runners' | 'beam'
export type Station = Point & { kind: CrewKind; deck: string; end: number; bend: number }
type Layout = {
  slides: Slide[]
  terrain: Surface[]
  checkpoints: string[]
  rings: Point[]
  beams: Beam[]
  foes: FoeSpec[]
}
export function districts(level: Level, layout: Layout, entry: Point) {
  const { terrain, checkpoints, rings, beams, foes } = layout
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
    const light = (dx: number, dz: number, w: number) =>
      beams.push({ ...at(dx, dz), width: w, phase: (index * 73 + dz * 7) % 300 })
    const socket = (kind: CrewKind, deck: Surface, dz: number, end: number, bend = 0) => {
      stations.push({ ...at(0, dz), kind, deck: deck.id, end: z + end, bend })
    }
    const boost = (deck: Surface, dz: number, kind: Strip['kind'] = 'cache') => {
      strips[deck.id] = { kind, x: 0, z: z + dz - deck.z, radius: 1.75 }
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
            const dz = 33 + i * 7.2 + (tilted ? side * 1.6 : 0)
            rings.push({ x: spanAt(s, z + dz).x, y: s.y + 1.1 + 0.65 * Math.sin(i * 0.88) ** 2, z: z + dz })
          }
        }
        ring(0, 95)
        break
      }
      case 'beam':
      case 'ram': {
        const row = curve('Gallery', 8, end, [
          [0, 16],
          [0, 18],
          [0, 20],
          [0, 18],
          [0, 16],
        ])
        if (kind === 'beam') socket('beam', row, 18, end - 2)
        else boost(row, 21, 'mega')
        // Bring the last target within range of a shot taken at a standstill.
        // Leave both shoulders open if the player passes up the weapon.
        if (level === 'tesla') {
          sentry(-2.6, 46, 'interrupt')
          sentry(2.7, 54, 'leak')
          sentry(0, 62, 'scoreboard')
          sentry(-3.2, 70, 'interrupt')
        } else if (level === 'rubin') {
          sentry(0, 45, 'scoreboard')
          sentry(-3, 60, 'interrupt')
          sentry(3, 60, 'interrupt')
        } else if (level === 'maxwell' || level === 'ampere') {
          sentry(0, 46, 'conflict')
          sentry(-3, 56, 'scoreboard')
          sentry(3, 62, 'interrupt')
          sentry(0, kind === 'ram' ? 66 : 70, 'conflict')
        } else if (level === 'turing') {
          sentry(0, 45, 'divergence')
          sentry(0, 58, 'conflict')
          sentry(0, 70, 'scoreboard')
        } else {
          sentry(-2, 48, 'leak')
          sentry(2, 48, 'leak')
          sentry(0, 66, 'divergence')
        }
        for (let dz = 28; dz < end - 2; dz += 11) ring(-5.9, dz)
        break
      }
      case 'pinch': {
        // Give the charged Pop a wide landing and a target at the release.
        curve(
          'Trace',
          8,
          end,
          [
            [0, 14],
            [-2, 9],
            [-3, 5],
            [-2, 5],
            [0, 14],
            [0, 16],
          ],
          true,
        )
        sentry(1.8, 66, 'leak')
        break
      }
      case 'bank': {
        // Run directly off the gold lip onto solid ice. The second bank
        // turns further across the valley and carries speed into the lift.
        const slide = chute('slide' + id, x, x, z + 8, z + end, y, 10, sign * (index ? 14 : 10))
        slide.bank = sign * 3.8
        slide.drop = 2.5
        layout.slides.push(slide)
        for (let dz = 14; dz < end; dz += 8) {
          const q = section(slide, z + dz)
          rings.push({ x: q.x, y: q.y + 1, z: q.z })
        }
        y -= slide.drop
        break
      }
      case 'coil':
      case 'sweep':
      case 'dash': {
        const a = kind === 'coil' ? 8 : kind === 'dash' ? 5 : 7
        const w = kind === 'dash' ? 13 : width - 1
        const path = curve('Bend', 8, end, [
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
        for (let d = kind === 'dash' ? 25 : 14; d < end - 1; d += 8) {
          const row = spanAt(path, z + d)
          rings.push({ x: row.x, y: y + 1.1, z: z + d })
        }
        if (kind === 'coil') {
          light(6, 43, 9)
          light(-6, 78, 9)
        } else if (kind === 'sweep') sentry(-5, end - 19, 'interrupt')
        break
      }
      case 'braid': {
        // The outside loop has more rings. The inside lane is short and guarded.
        deck('Fork', 8, 23, 17)
        curve('Inside', 23, end - 15, [
          [-4, 7],
          [-5, 7],
          [-4.5, 8],
          [-4, 7],
        ])
        curve(
          'Outside',
          23,
          end - 15,
          [
            [4, 7],
            [9, 9],
            [11, 7],
            [9, 8],
            [4, 7],
          ],
          true,
        )
        deck('Merge', end - 15, end, 17)
        sentry(-4.5, length / 2, level === 'ada' || level === 'maxwell' ? 'leak' : 'interrupt')
        for (const dz of [30, length / 2, end - 21]) ring(-4.4, dz)
        break
      }
      case 'petals': {
        // Two pairs of flowers share a centre landing. Follow the rings
        // across the garden or stay on one side and make a shorter turn.
        deck('Stem', 8, 25)
        for (const [i, dz] of [36.5, 74.5].entries()) {
          for (const side of [-1, 1]) {
            const dx = side * 6.4
            terrain.push(disc(id + 'Petal' + i + side, offset(dx), z + dz, y, 6))
            ring(dx, dz)
            if (side === (i ? -1 : 1)) ring(dx, dz + 4)
          }
        }
        deck('Heart', 48, 63, 12)
        ring(0, 55)
        curve(
          'StemOut',
          86,
          end,
          [
            [0, 16],
            [0, 10],
            [0, 16],
          ],
          true,
        )
        break
      }
      case 'stairs':
      case 'hops': {
        const rise = kind === 'stairs' ? 1.25 : 0
        deck('Base', 8, 25)
        for (let i = 1; i <= 4; i++) {
          const start = 10 + i * 19
          const dx = (i % 2 === 1 ? 1 : -1) * (i === 4 ? 0 : kind === 'hops' ? 4 : 2.6)
          deck('Landing' + i, start, i === 4 ? end : start + 15, kind === 'stairs' ? 11 : 9, dx, i * rise)
          ring(dx * 0.5, start - 2, i * rise + 2.6)
          ring(dx, start + 7, i * rise + 1)
        }
        y += 4 * rise
        break
      }
      case 'ice':
      case 'drums': {
        deck('Lead', 8, 23)
        // Fermi answers the five opening notes with a short, mirrored phrase.
        const keys = kind === 'drums' && index > 0 ? [0, 3.5, 0] : [0, 3, -2.5, -4, 0]
        for (const [i, dx] of keys.entries()) {
          const start = 26 + 15 * i
          const s = deck('Key' + i, start, start + 12, 11, dx)
          s.mech =
            kind === 'ice'
              ? { kind: 'cache', ice: true }
              : { kind: 'cache', drum: [110, 165, 220, 196, 330][i] }
          ring(dx, start + 5)
        }
        deck('Tail', 23 + keys.length * 15, end)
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
        deck('Out', 90, end, 16)
        break
      }
      case 'slalom':
      case 'charge': {
        const s = deck('Alley', 8, end, 16)
        for (let i = 0; i < 4; i++) {
          const dz = 27 + i * 20,
            side = i % 2 ? 1 : -1
          if (kind === 'slalom') light(-side * 3.3, dz, 9.3)
          else if (i % 2 === 0) sentry(-side * 2.7, dz + 5, i === 2 ? 'interrupt' : 'divergence')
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
        deck('Return', 88, end, 16)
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
