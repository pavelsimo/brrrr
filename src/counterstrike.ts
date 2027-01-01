import * as T from 'three'
import { add, gold, halo, mint } from './geometry.ts'
import { fanHitTicks, fanReturnTicks, type Boss } from './boss.ts'
import { thread } from './lock-models.ts'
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
  const fans: ReturnType<typeof rebound>[] = []
  const comet = ['fermi', 'maxwell', 'rubin'].includes(level)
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
  return (g: Game, reduced: boolean, head: T.Vector3) => {
    const b = g.boss
    for (const f of fans) f.root.visible = false
    b.fanFlights.forEach((q, i) => {
      const f = fans[i] ?? (fans[i] = rebound(arena))
      f.update(g, q, head, reduced)
    })
    group.visible = comet && b.act !== 2 && !reduced && b.replyTicks > 0 && b.contactAge < 0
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

// Use the same arena clock as the damage flash. Keep the whole arc analytic
// so a skipped frame, replay or a reduced-motion toggle needs no FX history.
function rebound(arena: T.Group) {
  const root = add(arena, new T.Group())
  const bot = thread(root).g
  const glow = halo(root, 0x24f9ff, 4, 0.85)
  const trail = add(
    root,
    new T.InstancedMesh(
      new T.IcosahedronGeometry(1, 1),
      new T.MeshBasicMaterial({
        color: 0x58fff4,
        transparent: true,
        opacity: 0.76,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
      14,
    ),
  )
  trail.frustumCulled = false
  const origin = new T.Vector3(),
    target = new T.Vector3(),
    home = new T.Vector3(),
    point = new T.Vector3()
  const matrix = new T.Matrix4()
  function sample(age: number) {
    if (age <= fanHitTicks) {
      const u = Math.max(0, age / fanHitTicks)
      point.lerpVectors(origin, target, u * u)
      point.y += Math.sin(Math.PI * u) * 2.55
    } else {
      const u = (age - fanHitTicks) / (fanReturnTicks - fanHitTicks)
      point.lerpVectors(target, home, u)
      point.y += Math.sin(Math.PI * u) * 2.64
      point.x += Math.sin(Math.PI * u) * 2.45
    }
    return point
  }
  function update(g: Game, q: Boss['fanFlights'][number], head: T.Vector3, reduced: boolean) {
    const b = g.boss,
      c = b.center,
      age = b.age - q.start
    root.visible = age >= 0 && age < fanReturnTicks
    if (!root.visible) return
    origin.set(q.x, q.y, -q.z)
    target.copy(head)
    if (b.act === 2 && (g.level === 'ampere' || g.level === 'turing')) target.set(0, 4.2, -8.5)
    target.y += 0.45
    target.z += 2.1
    home.set(g.p.x - c.x + 0.72, g.p.y - c.y + 0.66, c.z - g.p.z + 0.45)
    const back = T.MathUtils.smoothstep(age, fanHitTicks, fanReturnTicks)
    bot.position.copy(reduced ? (age < fanHitTicks ? origin : home) : sample(age))
    bot.rotation.set(
      -0.42,
      0.09,
      reduced ? 0 : Math.min(1, age / fanHitTicks) * 2 * Math.PI - 0.4 * Math.sin(back * Math.PI),
    )
    bot.scale.setScalar(1.05 - 0.67 * back)
    glow.position.copy(bot.position)
    glow.material.opacity = reduced ? 0.18 : 0.84 - 0.65 * back
    trail.visible = !reduced
    if (reduced) return
    for (let i = 0; i < trail.count; i++) {
      const r = (0.47 - 0.26 * back) * (1 - i / trail.count)
      matrix.makeScale(r, r, r).setPosition(sample(age - i * 0.72))
      trail.setMatrixAt(i, matrix)
    }
    trail.instanceMatrix.needsUpdate = true
  }
  return { root, update }
}
