import * as T from 'three'
import { add, black, box, bright, halo, hoop, world } from './geometry.ts'
import { HZ } from './course.ts'
import { courseLock, thread } from './lock-models.ts'
import { shotTravel, threadFlight, type LockKind, type ThreadLock } from './thread-locks.ts'
import type { Game } from './sim.ts'

const smooth = T.MathUtils.smoothstep
const axis = new T.Vector3(0, 1, 0)

function model(kind: LockKind) {
  const root = new T.Group()
  const animate = courseLock(root, kind)
  const { g: bot, eyes } = thread(root)
  const snap = kind === 'snap'
  const hint = add(root, new T.Group())
  const paint = bright(0xffbb39, 1.6)
  if (snap)
    for (const d of [-1, 1]) {
      box(hint, black, 0.83, 0.31, 0.16, d * 0.259, 0, 0, 0.058).rotation.z = d * 0.57
      box(hint, paint, 0.702, 0.173, 0.13, d * 0.259, 0, 0.079, 0.049).rotation.z = d * 0.57
    }
  const flash = halo(root, 0x3cfff6, 5, 0.65, 0, 1)
  const ring = hoop(root, bright(0x7affff), 1, 0.044, 0.26)
  const beam = add(root, new T.Mesh(new T.CylinderGeometry(0.098, 0.098, 1, 12), bright(0xedffff)))
  add(
    beam,
    new T.Mesh(
      new T.CylinderGeometry(0.24, 0.24, 1, 12),
      new T.MeshBasicMaterial({
        color: 0x15ffee,
        transparent: true,
        opacity: 0.32,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    ),
  )
  const balls = Array.from({ length: 3 }, () => {
    const ball = add(root, new T.Mesh(new T.SphereGeometry(0.21, 12, 8), bright(0xf1ffff)))
    halo(ball, 0x3cfff6, 2.1, 1.1)
    return ball
  })
  const dir = new T.Vector3()
  function update(g: Game, q: ThreadLock, reduced: boolean) {
    const age = q.opened === undefined ? -1 : Math.min(threadFlight, g.tick - q.opened)
    const t = reduced ? 0 : g.tick / HZ
    const up = smooth(age, 0, 18),
      back = smooth(age, 61, threadFlight)
    root.position.set(q.x, q.y + 0.075, -q.z)
    animate(smooth(age, 0, reduced ? 1 : 19), t)
    hint.visible = age < 0
    hint.position.y = 2.16 + Math.sin(t * 5) * 0.103
    bot.visible = age < threadFlight
    bot.position.set(-1.32 * up, snap ? 0.83 : 1.5, snap ? 0 : 0.066)
    bot.position.y += (3.22 - bot.position.y) * up + 0.45 * Math.sin(up * Math.PI)
    bot.position.z -= up * (1.9 + Math.max(0, g.p.z - q.z))
    if (back) bot.position.lerp(world(g.p).sub(root.position).addScalar(0.61), back)
    bot.rotation.set(
      (snap ? -0.52 : -0.16) * (1 - up) - 0.32 * up,
      0,
      reduced ? 0 : up * 0.19 * Math.sin(t * 7),
    )
    bot.scale.setScalar(0.85 - 0.41 * back)
    eyes.scale.y = reduced ? 1 : 1 - 0.93 * Math.max(0, Math.sin(t * 3) * 20 - 19)
    ring.visible = flash.visible = age >= 0 && age < 38 && !reduced
    ring.scale.setScalar(0.7 + age * 0.061)
    flash.material.opacity = 1 - smooth(age, 2, 38)
    beam.visible = false
    balls.forEach((ball, i) => {
      const shot = q.shots[i]
      const a = shot ? age - shot.start : -1
      ball.visible = !snap && a >= 0 && a < shotTravel
      if (a < 0 || a >= shotTravel + (snap ? 14 : 0)) return
      dir.set(shot.end.x, shot.end.y, -shot.end.z).sub(root.position).sub(bot.position)
      const u = Math.min(1, a / shotTravel)
      if (snap) {
        beam.visible = true
        beam.position.copy(bot.position).addScaledVector(dir, 0.5 * u)
        beam.scale.y = dir.length() * u
        beam.quaternion.setFromUnitVectors(axis, dir.normalize())
      } else {
        ball.position.copy(bot.position).addScaledVector(dir, u)
        ball.position.x += (i - 1) * Math.sin(Math.PI * u) * 1.69
        ball.position.y += Math.sin(Math.PI * u)
      }
    })
  }
  return { root, update }
}

export class ThreadLockView {
  root = new T.Group()
  private models = { snap: model('snap'), memory: model('memory') }
  constructor() {
    this.root.add(this.models.snap.root, this.models.memory.root)
  }
  update(g: Game, reduced: boolean) {
    this.models.snap.root.visible = this.models.memory.root.visible = false
    if (g.boss.entered) return
    for (const q of g.locks.list) {
      const dz = q.z - g.p.z
      if (
        dz > 65 ||
        (dz < -9 && g.tick - (q.opened ?? -Infinity) > threadFlight) ||
        Math.abs(g.p.y - q.y) > 18
      )
        continue
      const m = this.models[q.kind]
      m.root.visible = true
      m.update(g, q, reduced)
    }
  }
}
