import * as T from 'three'
import { add, gold, halo, mint } from './geometry.ts'
import type { Boss } from './boss.ts'
import type { Game } from './sim.ts'

// Helix's returning rim and the head of the comet share one trajectory.
export function returnPosition(out: T.Vector3, b: Boss, head: T.Vector3, t: number) {
  const q = b.impact
  const side = Math.abs(q.x) > 2 ? Math.sign(q.x) : b.hits % 2 ? 1 : -1
  const arc = 4 * t * (1 - t)
  return out.set(
    q.x * (1 - t) + head.x * t + side * arc * 1.94,
    q.y + (head.y + 0.45 - q.y) * t + 2.15 * arc,
    -q.z * (1 - t) + (head.z + 2.1) * t,
  )
}

// A single curved comet carries a distant hit back to the visor. Sample its
// tail analytically so skipping frames or restarting cannot leave a streak.
export function counterstrike(arena: T.Group, { level }: Game) {
  if (['hopper', 'volta', 'ampere', 'pascal', 'turing'].includes(level)) return () => {}
  const color =
    level === 'kepler' ? 0x55dfff : level === 'maxwell' ? 0x37eeff : level === 'rubin' ? mint : gold
  const group = add(arena, new T.Group())
  const streak = add(
    group,
    new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshBasicMaterial(), 26),
  )
  streak.frustumCulled = false
  const glow = halo(group, color, 5, 0.96)
  const matrix = new T.Matrix4()
  const position = new T.Vector3()
  const tint = new T.Color(color)
  const core = new T.Color(0xfffce4)
  for (let i = 0; i < streak.count; i++)
    streak.setColorAt(
      i,
      tint
        .clone()
        .lerp(core, Math.max(0, 1 - i / 7))
        .multiplyScalar(1.7),
    )
  return (b: Boss, reduced: boolean, head: T.Vector3) => {
    group.visible = !reduced && b.replyTicks > 0 && b.contactAge < 0
    if (!group.visible) return
    const age = b.age - b.lastHit
    for (let i = 0; i < streak.count; i++) {
      const t = Math.max(0, (age - i * 0.57) / b.replyTicks)
      returnPosition(position, b, head, t)
      const size = 0.55 * (1 - i / streak.count)
      matrix.makeScale(size, size, size).setPosition(position)
      streak.setMatrixAt(i, matrix)
      if (!i) glow.position.copy(position)
    }
    streak.instanceMatrix.needsUpdate = true
  }
}
