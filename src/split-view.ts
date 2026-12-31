import * as T from 'three'
import { HZ } from './course.ts'
import { add, batch, black, box, bright, copper, halo, hoop } from './geometry.ts'
import type { Game } from './sim.ts'
import { onSplitPad, spacing } from './warp-split.ts'

const cyan = bright(0x53fff1, 1.8),
  sun = bright(0xffad33, 1.8),
  white = bright(0xfff9da, 1.55)
export function splitArt(root: T.Group, route: NonNullable<Game['splitRoute']>, deck: T.Group) {
  const { pad, gates } = route
  const launch = add(root, deck.clone(), pad.x, pad.y, -pad.z)
  const lights: T.MeshStandardMaterial[] = []
  launch.traverse((part) => {
    if (!(part instanceof T.Mesh)) return
    if (part.material.name === 'WarpGold' || part.material.name === 'WarpMint') lights.push(part.material)
  })
  const pairs = gates.map((q) => {
    const pair = add(root, new T.Group(), q.x, q.y + 0.86, -q.z)
    const lamp = q.gather ? cyan : sun
    const glows = []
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
      glows.push(halo(target, q.gather ? 0x33ffee : 0xff9a22, 4.2, 0.48))
      batch(target)
    }
    return { pair, glows }
  })
  // Both rims kick out sparks on the same tick, even when the warp is
  // already full and there are no new threads to show the hit.
  const burst = add(root, new T.InstancedMesh(new T.BoxGeometry(), white, 32))
  burst.frustumCulled = false
  const spark = new T.Object3D()
  return (g: Game, t: number) => {
    launch.visible = !g.splitUsed && g.lanes > 1 && Math.abs(g.p.z - pad.z) < 55
    if (launch.visible) {
      const glow = onSplitPad(g) ? (g.gatheredForLaunch ? 3 : 1.8) : 1 + 0.18 * Math.sin(t * 5)
      for (const light of lights) light.emissiveIntensity = glow
    }
    const split = g.split
    const aligned = split?.aligned(g)
    pairs.forEach(({ pair, glows }, j) => {
      pair.visible = !!split && j >= split.next && j <= split.next + 1
      if (!pair.visible) return
      for (const glow of glows) glow.material.opacity = aligned && j === split?.next ? 1 : 0.4
    })
    const age = split ? (g.tick - split.jetTick) / HZ : Infinity
    burst.visible = !!t && age < 0.23
    if (!burst.visible || !split) return
    const q = gates[split.next - 1]
    burst.material = q.gather ? cyan : sun
    burst.position.set(q.x, q.y + 0.86, -q.z)
    const fade = 1 - age / 0.23
    for (let i = 0; i < burst.count; i++) {
      const a = (i * Math.PI) / 8
      const r = 1.5 + age * (6 + ((i * 7) % 9))
      const x = (i < 16 ? -1 : 1) * spacing(+q.gather)
      spark.position.set(x + Math.cos(a) * r, Math.sin(a) * r, -age * (i % 5))
      spark.rotation.z = a
      spark.scale.set(0.82 * fade, 0.12 * fade, 0.12 * fade)
      spark.updateMatrix()
      burst.setMatrixAt(i, spark.matrix)
    }
    burst.instanceMatrix.needsUpdate = true
  }
}
