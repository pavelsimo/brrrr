import * as T from 'three'
import { type Rail } from './course.ts'
import { arrows } from './board.ts'
import { add, box, black, steel, copper, metal, bright, mint, world, halo } from './geometry.ts'

const glow = bright(mint, 1.65)
const enamel = metal(0xed6127, 0.39, 0.29)

export function railArt(g: T.Group, rail: Rail) {
  const points = rail.path.map(world)
  // Space the pipes along the horizontal normal even on the steepest slopes.
  const normals = points.map((p, i) => {
    const tangent = (points[i + 1] ?? p).clone().sub(points[i - 1] ?? p)
    return new T.Vector3(-tangent.z, 0, tangent.x).normalize()
  })
  for (const sign of [-1, 1]) {
    const centers = points.map((p, i) => p.clone().addScaledVector(normals[i], sign * 0.45))
    for (const [material, radius, y] of [
      [enamel, 0.19, -0.13],
      [glow, 0.078, 0.06],
    ] as const) {
      const curve = new T.CatmullRomCurve3(centers)
      add(g, new T.Mesh(new T.TubeGeometry(curve, points.length - 1, radius, 8), material), 0, y)
    }
  }
  for (let i = 4; i < points.length; i += 8) {
    const p = points[i]
    box(g, steel, 1.42, 0.16, 0.23, p.x, p.y - 0.27, p.z).rotation.y = -Math.atan2(normals[i].z, normals[i].x)
  }
  const start = rail.path[0]
  arrows(g, start.x, start.y, start.z - 0.7, 0, glow)
  for (const s of [-1, 1]) {
    box(g, copper, 0.38, 0.16, 3.8, start.x + s * 2, start.y, -start.z + 1.5)
    box(g, glow, 0.12, 0.06, 3.6, start.x + s * 2, start.y + 0.1, -start.z + 1.5)
  }
  halo(g, mint, 4, 0.4, start.x, start.y + 0.27, -start.z)
}

// Staggered banks of dark glass leave the switchbacks clear against the skyline.
export function skyline(g: T.Group, length: number, neon: T.Material) {
  const glass = metal(0x143650, 0.37),
    window = bright(0x55ccff, 0.47)
  for (const side of [-1, 1]) {
    for (let i = 0; i < length / 8; i++) {
      const z = i * 8 - 6
      const x = side * (24 + 3 * Math.sin(i * 2.7))
      const top = 21 + 13 * Math.sin(i * 4.3 + side)
      box(g, glass, 8, top + 16, 7.6, x, (top - 16) / 2, -z)
      box(g, black, 6, 2, 6, x, top + 1, -z)
      box(g, neon, 8.2, 0.14, 7.8, x, top - 0.45, -z)
      for (let j = 0; j < 10; j++) {
        const y = top - 1.6 - j * 2.3
        box(g, steel, 8.2, 0.27, 7.75, x, y, -z)
        box(g, j % 4 ? window : neon, 0.15, 0.32, j % 3 ? 3.5 : 1.4, x - side * 4, y - 0.9, -z + 1.3)
        box(g, window, 3.5, 0.28, 0.15, x - side * 1.6, y - 0.9, -z + 3.8)
      }
      if (i % 3 === 0) {
        box(g, copper, 0.26, 6, 0.26, x, top + 5, -z)
        box(g, neon, 0.32, 1, 0.32, x, top + 8, -z)
      }
    }
  }
}
