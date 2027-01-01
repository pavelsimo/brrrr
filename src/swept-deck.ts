import * as T from 'three'
import { black, steel, copper, box, drum, metal, bright } from './geometry.ts'
import { sweptFinish, sweptPlate, type Finish } from './deck.ts'
import { spanAt } from './contours.ts'
import { loft } from './loft.ts'
import { glaze } from './glacier.ts'
import type { Surface } from './course.ts'
import type { Level } from './levels.ts'

const brass = metal(0xe49e39, 0.68, 0.26),
  nickel = metal(0xb7d2e8, 0.64, 0.24)
const ceramic = metal(0x753685, 0.53, 0.2),
  safety = bright(0xffae35, 1.52)

export function sweptDeck(g: T.Group, s: Surface, rim: T.MeshBasicMaterial, level: Level) {
  const { d, z } = s
  // The left spillway return laps over the last metre of Kepler's fourth flume.
  const y = s.y + (s.id === 'spillShoe' ? 0.06 : 0)
  const segments = s.contour!.stations.length - 1
  const n = segments * Math.max(1, Math.ceil((d! * 1.5) / segments))
  const rows = Array.from({ length: n + 1 }, (_, i) => {
    const at = z + d! * (i / n - 0.5)
    return { ...spanAt(s, at), z: at }
  })
  const paint: Finish | undefined =
    level === 'tesla'
      ? 'copper'
      : level === 'ampere' || s.id === 'spillLip'
        ? 'casting'
        : level === 'maxwell'
          ? 'waterBlock'
          : undefined
  const ice = level === 'kepler' && !paint
  const trim =
    level === 'fermi' || level === 'pascal' || level === 'hopper' || level === 'volta'
      ? brass
      : level === 'rubin' || level === 'turing' || level === 'ada'
        ? ceramic
        : level === 'kepler' || level === 'blackwell' || level === 'maxwell'
          ? nickel
          : copper
  const top = loft(g, ice ? glaze : sweptFinish(paint), n, 2, (i, j) => {
    const row = rows[i]
    return [row.x + ((j - 1) * row.w) / 2, y, row.z, j - 1, row.z]
  })
  if (!ice) sweptPlate(top, d!, rim.color, rows, 2, z, level === 'tesla' ? s.id : '')
  const signal = s.id === 'spillLip' ? safety : rim
  for (const sign of [-1, 1]) {
    // Chamfered shoulder, luminous gasket, recessed conduit and lower flange.
    for (const [a, b, h, k, m] of [
      [0.16, 0.05, 0.024, 0.024, signal],
      [0.05, 0, 0.022, -0.08, trim],
      [0, 0, -0.08, -0.32, trim],
      [0, 0.14, -0.32, -0.46, steel],
      [0.14, 0.14, -0.46, -1.16, black],
      [0.13, 0.13, -0.58, -0.68, signal],
      [0.14, 0, -1.16, -1.23, steel],
      [0, 0, -1.23, -1.34, trim],
      [0, 0.3, -1.34, -1.52, steel],
    ] as const) {
      loft(g, m, n, 1, (i, j) => {
        const row = rows[i],
          right = sign === 1 ? j : 1 - j
        return [row.x + sign * (row.w / 2 - (right ? b : a)), y + (right ? k : h), row.z]
      })
    }
    for (let i = 2; i < n; i += 5) {
      const row = rows[i],
        x = row.x + sign * (row.w * 0.5 - 0.13)
      const dir = (j: number) => rows[j].x + sign * rows[j].w * 0.5
      const angle = -Math.atan2(dir(i + 1) - dir(i - 1), rows[i + 1].z - rows[i - 1].z)
      box(g, steel, 0.42, 1.38, 0.46, x, y - 0.66, -row.z, 0.06).rotation.y = angle
      box(g, trim, 0.34, 0.074, 0.25, x, y + 0.05, -row.z, 0.03).rotation.y = angle
    }
  }
  for (const i of [0, n]) {
    const row = rows[i]
    box(g, black, row.w - 0.12, 1.39, 0.24, row.x, y - 0.74, -row.z + (i ? 0.12 : -0.12), 0.09)
    box(g, trim, row.w - 0.06, 0.24, 0.31, row.x, y - 0.17, -row.z + (i ? 0.12 : -0.12), 0.07)
    for (let j = 1; j < Math.floor(row.w / 0.45); j++) {
      const x = row.x + (j - Math.floor(row.w / 0.45) / 2) * 0.45
      box(g, j % 6 ? trim : signal, 0.24, 0.44, 0.17, x, y - 0.84, -row.z)
    }
  }
  const mid = rows[Math.floor(n / 2)]
  const radius = Math.min(mid.w * 0.3, d! * 0.25, 2.1)
  if (!s.overpass && radius > 0.4) {
    for (const [r, h, depth, m] of [
      [1.14, 0.47, 1.54, steel],
      [1, 0.54, 1.98, trim],
      [0.94, 0.18, 2.34, signal],
      [0.85, 4.2, 4.53, black],
    ] as const)
      drum(g, m, radius * r, h, 0, 16).position.set(mid.x, y - depth, -z)
  }
  if (s.id === 'spillLip') {
    for (let i = 1; i <= 3; i++)
      for (const side of [-1, 1]) {
        box(g, safety, 1.84, 0.06, 0.36, s.x + side * 0.78, y + 0.062, -z - d! * 0.5 + i * 1.6).rotation.y =
          -side * 0.48
      }
  }
  return true
}
