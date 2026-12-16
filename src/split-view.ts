import * as T from 'three'
import { add, batch, black, box, bright, copper, halo, hoop, steel } from './geometry.ts'
import type { Game } from './sim.ts'
import { spacing } from './warp-split.ts'

const cyan = bright(0x53fff1, 1.8),
  sun = bright(0xffad33, 1.8),
  white = bright(0xfff9da, 1.55)
export function splitArt(root: T.Group, route: NonNullable<Game['splitRoute']>) {
  const { pad, gates } = route
  const launch = add(root, new T.Group(), pad.x, pad.y, -pad.z)
  box(launch, black, 3.8, 0.17, 4.4, 0, 0.08, 0, 0.08)
  for (const s of [-1, 1]) {
    const light = s < 0 ? sun : cyan
    box(launch, light, 0.12, 0.04, 4.3, 1.79 * s, 0.19)
    box(launch, light, 0.25, 0.04, 2.4, s * 0.68, 0.19, 0.1).rotation.y = -s * 0.5
    for (const dir of [-1, 1])
      box(launch, light, 0.27, 0.05, 1.11, 1.06 * s + dir * 0.32, 0.2, -1.15).rotation.y =
        dir * 0.77 - s * 0.35
    for (const z of [-1.9, 1.9]) {
      box(launch, steel, 0.4, 0.5, 0.6, s * 1.94, 0.24, z, 0.08)
      box(launch, light, 0.31, 0.08, 0.38, s * 1.94, 0.5, z)
    }
  }
  batch(launch)
  const pairs = gates.map((q) => {
    const pair = add(root, new T.Group(), q.x, q.y + 0.86, -q.z)
    const lamp = q.gather ? cyan : sun
    for (const s of [-1, 1]) {
      const target = add(pair, new T.Group(), s * spacing(+q.gather))
      hoop(target, black, 1.54, 0.19, 0, false)
      hoop(target, copper, 1.68, 0.064, 0, false)
      hoop(target, lamp, 1.5, 0.105, 0, false).position.z = 0.16
      for (let j = 0; j < 8; j++) {
        const a = (j * Math.PI) / 4
        box(target, white, 0.23, 0.29, 0.14, 1.52 * Math.sin(a), 1.52 * Math.cos(a), 0.23).rotation.z = -a
      }
      const dir = q.gather ? -s : s
      for (const sign of [-1, 1]) {
        box(target, lamp, 0.21, 0.83, 0.15, 0, sign * 0.27, 0.09).rotation.z = dir * sign * 0.68
      }
      halo(target, q.gather ? 0x33ffee : 0xff9a22, 4.2, 0.48)
      batch(target)
    }
    return pair
  })
  return (g: Game) => {
    launch.visible = !g.splitUsed && g.lanes > 1 && Math.abs(g.p.z - pad.z) < 55
    pairs.forEach((pair, j) => (pair.visible = !!g.split && j >= g.split.next))
  }
}
