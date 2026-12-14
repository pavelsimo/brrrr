import * as T from 'three'
import { type Rail } from './course.ts'
import { arrows } from './board.ts'
import {
  add,
  box,
  black,
  steel,
  copper,
  metal,
  bright,
  mint,
  world,
  halo,
  drum,
  hoop,
  tau,
} from './geometry.ts'

const glow = bright(mint, 1.65)
const enamel = metal(0xed6127, 0.39, 0.29)

const ceramic = metal(0xd95723, 0.47, 0.34)
const signal = bright(0xff6d31, 1.24)
const glass = metal(0x19547d, 0.35, 0.23)
const stripe = metal(0xc8dced, 0.2, 0.45)

// Braced electromagnets flank the outside of each bend. The lights on their
// guard rails provide a close reference for speed as the horizon swings by.
function transformer(g: T.Group, points: T.Vector3[], side: number, bend: number) {
  const end = points.length - 1
  const p = points[Math.round(end * bend)]
  const x = p.x + side * 7.6
  const { y, z } = p
  const h = y + 20
  box(g, black, 3.2, h, 3.7, x, y + 3.8 - h / 2, z, 0.32)
  for (const s of [-1, 1]) {
    const corner = x + s * 1.3
    box(g, glass, 0.61, h, 4, corner, y + 3.8 - h / 2, z)
    box(g, signal, 0.12, h - 0.6, 0.08, corner, y + 3.3 - h / 2, z + 2)
  }
  box(g, steel, 8.8, 0.63, 1.22, p.x + side * 3.4, y - 0.92, z)
  box(g, black, 2.43, 0.64, 0.82, p.x, y - 0.52, z, 0.1)
  box(g, signal, 2.05, 0.103, 0.14, p.x, y - 0.49, z + 0.41)
  box(g, ceramic, 7.9, 0.74, 0.85, p.x + side * 4.2, y - 3.74, z).rotation.z = -side * 0.74
  const hub = drum(g, ceramic, 2.54, 2, 0, 32)
  hub.rotation.z = Math.PI / 2
  hub.position.set(x - side * 1.22, y + 1.6, z)
  for (const [i, r] of [2.41, 1.97, 1.31].entries()) {
    const disk = drum(g, i === 1 ? copper : black, r, 0.42, 0, 32)
    disk.rotation.z = Math.PI / 2
    disk.position.set(x - side * (2.25 + i * 0.27), y + 1.6, z)
    const ring = hoop(g, i === 1 ? signal : glow, r, 0.064, 0, false)
    ring.rotation.y = Math.PI / 2
    ring.position.set(x - side * (2.48 + i * 0.27), y + 1.6, z)
  }
  for (let i = 0; i < 16; i++) {
    const a = (tau * i) / 16
    box(
      g,
      i % 4 ? steel : stripe,
      0.63,
      0.37,
      0.33,
      x - side * 1.68,
      y + 1.6 + 2.6 * Math.cos(a),
      z + 2.6 * Math.sin(a),
    ).rotation.x = a
  }
  // Project a pair of cantilevered arms over the rail, with a bright
  // underside that sweeps overhead as the camera banks.
  // Keep the taller chase camera clear on the runout to the deck.
  const length = bend < 0.5 ? 11 : 7.7
  box(g, black, 1.65, 5.1, 2.45, x, y + 5, z, 0.22)
  box(g, ceramic, 3.93, 0.93, 1.56, x - side * 1.27, y + 5.88, z).rotation.z = -side * 0.74
  for (const s of [-1, 1]) {
    const across = x - side * (length / 2 - 0.9)
    box(g, steel, length, 0.76, 0.64, across, y + 7.61, z + s * 0.77, 0.11)
    box(g, signal, length - 0.26, 0.12, 0.29, across, y + 7.23, z + s * 0.77)
    for (let n = 0; n < 6; n++) {
      box(
        g,
        n % 2 ? stripe : ceramic,
        0.43,
        0.75,
        0.68,
        x - side * (n * 0.51 + length - 4.16),
        y + 7.62,
        z + s * 0.77,
      ).rotation.z = side * 0.37
    }
  }
  box(g, ceramic, 1.43, 1.09, 2.48, x - side * (length - 1.12), y + 7.57, z, 0.16)
  box(g, glow, 0.84, 0.19, 1.86, x - side * (length - 1.12), y + 7.01, z)
  // Slim fins lead into the bank and trail away in pairs. Each fin has a
  // dark face and a pale edge so it stays legible at grazing angles.
  const path = []
  for (let i = -6; i <= 6; i++) {
    const q = points[Math.round(end * (bend + i * 0.027))]
    const dx = side * (4.72 + Math.abs(i) * 0.27)
    path.push(new T.Vector3(q.x + dx, q.y - 0.48, q.z))
    if (i % 2 || Math.abs(i) < 3) continue
    const u = q.x + dx
    const angle = -side * 0.23
    const height = i < 0 ? 5.2 : 3.6
    box(g, steel, 0.6, height, 0.55, u, q.y + 0.7, q.z, 0.07).rotation.z = angle
    box(g, ceramic, 0.74, height * 0.63, 0.72, u + side * 0.17, q.y + 1.43, q.z, 0.07).rotation.z = angle
    box(g, glow, 0.13, height * 0.79, 0.61, u - side * 0.21, q.y + 1.5, q.z).rotation.z = angle
    for (let j = 0; j < 3; j++)
      box(g, black, 0.45, 0.16, 0.75, u + side * (0.04 + j * 0.083), q.y + 0.73 + j * 0.36, q.z).rotation.z =
        side * 0.39
    box(g, stripe, 0.74, 0.36, 0.78, u + side * 0.23, q.y + 1.74, q.z).rotation.z = angle
  }
  for (const [m, r, dy] of [
    [black, 0.22, 0],
    [signal, 0.083, 0.21],
    [steel, 0.14, -0.38],
  ] as const) {
    add(g, new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(path), 24, r, 8), m), 0, dy)
  }
}

export function railArt(g: T.Group, rail: Rail) {
  const points = rail.path.map(world)
  const first = Math.sign(points[Math.round(points.length * 0.3)].x - points[0].x)
  transformer(g, points, first, 0.304)
  transformer(g, points, -first, 0.696)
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
