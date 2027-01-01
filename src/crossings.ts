import { HZ, rect, type Point, type Surface } from './course.ts'
import { shape } from './contours.ts'
import type { Course, Level } from './levels.ts'

// Replace the halfpipe at dispatch where a second traversal mode would
// interrupt the local rhythm. Every joint is flush with both landings.
type Crossing = Pick<Course, 'terrain' | 'rings' | 'enemies'> & {
  moving: ((tick: number) => Surface)[]
}

export function crossingAt(level: Level, c: Crossing, { x, y, z }: Point) {
  const ring = (dx: number, dz: number) => c.rings.push({ x: x + dx, y: y + 1, z: z + dz })
  function road(id: string, stations: [number, number][], angular = false) {
    const s = rect(id, x, z + 24, y, Math.max(...stations.map(([dx, w]) => 2 * Math.abs(dx) + w)), 32)
    shape(s, stations, angular)
    c.terrain.push(s)
  }
  switch (level) {
    case 'maxwell': {
      // The cranes have a long overlap near the turn of their strokes.
      // The outgoing load moves first, pulling a runner toward the quay.
      const depth = 32 / 3
      for (let i = 0; i < 3; i++) {
        const side = i === 1 ? -1 : 1
        const base = rect('load' + i, x, z + 8 + (i + 0.5) * depth, y, 13.8, depth)
        base.travel = { center: x + side * 4, range: 5 }
        c.moving.push((t) => ({
          ...base,
          x: x + side * (4 - 5 * Math.cos((t / HZ) * 1.06 - i * 0.48)),
        }))
      }
      // A guard paces the far side of the middle load. Its near edge
      // remains clear through the entire cycle, including on a retry.
      c.enemies.push({ kind: 'collector', platform: 'load1', x: -3.8, z: z + 26, y, range: 1.05 })
      ring(1.5, 14)
      ring(1, 35)
      return true
    }
    case 'blackwell':
      // The inner scoop and the wide orbit share two tangent points.
      road('outerArc', [
        [4, 10],
        [7, 10],
        [10, 11],
        [7, 10],
        [4, 10],
      ])
      road('sling', [
        [-3.6, 5],
        [-5, 4],
        [-5.6, 4],
        [-5, 4],
        [-3.6, 5],
      ])
      ring(6, 15)
      ring(10, 24)
      ring(6, 33)
      ring(-5, 16)
      ring(-5, 32)
      return true
    case 'kepler':
      road('moraine', [
        [0, 12],
        [-3, 11],
        [-6, 9],
        [-3, 10],
        [0, 12],
      ])
      ring(-3, 15)
      ring(-6, 24)
      ring(-3, 33)
      return true
    case 'turing': {
      const bridge = rect('drawbridge', x, z + 24, y, 12, 32)
      bridge.full = { w: 12, d: 32 }
      c.moving.push((t) => ({ ...bridge, w: foldWidth(t, 0.65) }))
      ring(0, 14)
      ring(0, 24)
      ring(0, 34)
      return true
    }
    case 'ada':
      for (const sign of [-1, 1]) {
        road(
          sign === -1 ? 'silver' : 'glass',
          [
            [sign * 3.5, 7],
            [sign * 8, 6],
            [sign * 3.5, 7],
          ],
          true,
        )
        ring(sign * 8, 24)
      }
      return true
    case 'ampere':
      road('forge', [
        [0, 12],
        [-2, 11],
        [0, 16],
        [0, 16],
      ])
      ring(-1, 15)
      ring(0, 33)
      return true
    default:
      return false
  }
}

// Ease into each end stop. The centre never goes away.
export function foldWidth(tick: number, phase: number) {
  const u = 0.5 + 0.5 * Math.cos((tick / HZ) * 1.85 + phase)
  return 3.6 + 8.4 * u * u * (3 - 2 * u)
}
