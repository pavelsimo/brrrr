import { rect, type Point, type Surface } from './course.ts'
import { shape, spanAt } from './contours.ts'
import type { Level } from './levels.ts'
import { beamStation } from './crew-powers.ts'
import type { CrewKind, Station } from './crew-powers.ts'
import type { Strip } from './track.ts'
import type { Layout } from './acts.ts'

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
        if (level === 'hopper') layout.blockers.push({ ...at(-0.5, 16), range: 0 })
        if (level === 'ada') layout.blockers.push({ ...at(3.5, 80), range: 0.7 })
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
          layout.beams.push(
            { ...at(-3.25, 10), width: 6.5, phase: 220 },
            { ...at(2.2, 32), width: 4.6, phase: 55 },
            { ...at(-0.6, 50), width: 3.5, phase: 150 },
            { ...at(2.75, 106), width: 6, phase: 60 },
          )
          layout.blockers.push({ ...at(-2.25, 76), range: 0 }, { ...at(3.75, 88), range: 0.35 })
        } else {
          // Jump the first fence, dodge the dive and pass the Collector before the second.
          layout.beams.push({ ...at(0, 33), width: 8.5, phase: 0 }, { ...at(0, 93), width: 10, phase: 90 })
          layout.enemies.push({ ...at(-0.5, 57), kind: 'collector', range: 0.6 })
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
        const wall = (row: Surface, id: string, pad: number, dz: number, width: number) =>
          stations.push(beamStation(layout.syncs, at(0, pad), row.id, id, at(0, dz), width))
        if (level === 'blackwell') {
          // The wall hides the split. Leave a run-up to the first jump.
          // Follow the airborne rings or take either shoulder.
          const row = deck('Gallery', 8, 41, 18)
          wall(row, 'gravitySeal', 16, 35, 18)
          deck('WestLip', 41, 45, 7.5, 5.25)
          deck('EastLip', 41, 45, 5, -6.5)
          curve('Shutter', 45, 74, [
            [0, 18],
            [1, 16],
            [0, 20],
            [0, 20],
          ])
          deck('WestFin', 74, 78.5, 9.5, 5.25)
          deck('EastFin', 74, 78.5, 5, -7.5)
          deck('Catch', 78.5, end, 18)
          for (const dz of [28, 50, 61, 83]) ring(-5.9, dz)
          for (const dz of [43, 76.25]) {
            ring(-1, dz - 4, 2)
            ring(-1, dz, 3.5)
            ring(-1, dz + 4, 2)
          }
          // Stagger the tethers beyond the firing line. Cross to the
          // opposite shoulder between them or jump the second pair.
          ring(-1, 102, 3.5)
          foes.push({ ...at(5.4, 89), kind: 'divergence', span: 0.3 })
          foes.push({ ...at(-3.6, 102), kind: 'divergence', span: 0.3 })
          break
        }
        if (level === 'ampere') {
          // Jump the casting gap or stay on either solid shoulder.
          const row = deck('Gallery', 8, 41, 18)
          wall(row, 'castingWall', 13, 35, 18)
          for (const side of [-1, 1]) deck('Flank' + side, 41, 45, 5, side * 6.5)
          deck('Pour', 45, end, 18)
          layout.heat.push(at(0, 67))
          for (const dz of [28, 39, 50, 61, 72, 83]) ring(-5.9, dz)
          break
        }
        const row = curve('Gallery', 8, end, [
          [0, 16],
          [0, 18],
          [0, 20],
          [0, 18],
          [0, 16],
        ])
        wall(row, 'freightWall', 13, 38, 20)
        // Weave right of the inbound crane and back left for the tile pad.
        layout.blockers.push({ ...at(-0.5, 44), range: 1 }, { ...at(3, 78), range: 1.25 })
        layout.beams.push({ ...at(0, 91), width: 9, phase: 90 })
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
