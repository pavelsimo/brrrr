import * as T from 'three'
import { add, black, box, bright, copper, steel } from './geometry.ts'
import { pistonBase, stroke } from './expansion.ts'
import { shoeReady, shoeSide, towerPistons } from './city-machines.ts'
import type { Surface } from './course.ts'
import type { Game } from './sim.ts'

// A pair of flush readouts leaves the center of the landing for the
// direction stencil. Their bezels travel with the batched lift body.
export function readouts(mesh: T.Group, s: Surface, keys: boolean) {
  for (const side of [-1, 1]) {
    if (!keys && towerPistons.some((i) => s.id === 'piston' + i && shoeSide(i) === side)) continue
    const x = side * (s.w! / 2 - 1.6)
    box(mesh, copper, 0.82, 0.057, 5.36, x, 0, 0, 0.026)
    box(mesh, black, 0.66, 0.056, 5.21, x, 0.018, 0)
    for (const end of [-1, 1]) box(mesh, steel, 0.49, 0.055, 0.16, x, 0.038, end * 2.46)
    if (keys) {
      for (let i = 0; i < 3; i++) {
        const active = i === Number(s.id.slice(4)) % 3
        box(mesh, active ? copper : steel, 0.59, 0.049, 1.39, x, 0.04, (1 - i) * 1.5)
      }
    } else {
      for (let n = -4; n <= 4; n++)
        box(mesh, steel, n % 2 ? 0.13 : 0.24, 0.05, 0.058, x + side * 0.24, 0.041, n * 0.54)
    }
  }
}

export function liftGauges(root: T.Group, level: 'fermi' | 'pascal', initial: Surface[]) {
  const keys = level === 'fermi'
  const indices = initial.flatMap((s, i) => ((keys ? /^bank\d+$/ : /^piston\d+$/).test(s.id) ? [i] : []))
  const lights = add(
    root,
    new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), bright(0xffffff), indices.length * (keys ? 6 : 2)),
  )
  lights.frustumCulled = false
  lights.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const pose = new T.Matrix4(),
    ink = new T.Color()
  // Keep the display in sync when a checkpoint restores an incomplete chord.
  return (g: Game) => {
    let n = 0
    for (const i of indices) {
      const s = g.lifts[i]
      const key = Number(s.id.slice(keys ? 4 : 6))
      for (const side of [-1, 1]) {
        if (!keys && towerPistons.some((i) => key === i && shoeSide(i) === side)) continue
        const x = s.x + side * (s.w! / 2 - 1.6)
        if (keys) {
          const bits = g.bankKeys >> (key - (key % 3))
          for (let j = 0; j < 3; j++) {
            const lit = bits & (1 << j)
            ink.setHex(lit ? 0x36ffbe : key % 3 === j ? 0xffbe40 : 0x16243c)
            pose.makeScale(0.43, 0.055, 1.21).setPosition(x, s.y + 0.06, -s.z + (1 - j) * 1.5)
            lights.setMatrixAt(n, pose)
            lights.setColorAt(n++, ink)
          }
        } else {
          const height = T.MathUtils.clamp((s.y - pistonBase(key)) / stroke, 0, 1)
          const bar = 0.16 + 4.33 * height
          pose.makeScale(0.32, 0.058, bar).setPosition(x - side * 0.074, s.y + 0.056, 2.25 - s.z - bar / 2)
          lights.setMatrixAt(n, pose)
          lights.setColorAt(n++, ink.setHex(shoeReady(s, pistonBase(key)) ? 0xffd12e : 0x80eefa))
        }
      }
    }
    lights.count = n
    lights.instanceMatrix.needsUpdate = true
    lights.instanceColor!.needsUpdate = true
  }
}
