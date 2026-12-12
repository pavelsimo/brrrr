import * as T from 'three'
import { add, box, black, steel, metal, bright, cream, halo, batch, hoop, world, tau } from './geometry.ts'
import type { Game } from './sim.ts'
import type { Student } from './student.ts'
import { HZ } from './course.ts'
const red = metal(0xff293a, 0.12, 0.32),
  purple = metal(0x9c46ff, 0.12, 0.34),
  blue = metal(0x00b8e4, 0.2, 0.3)
const eyes = bright(0xffe682, 1.8),
  aqua = bright(0x47f8ff, 1.45),
  magenta = bright(0xfe6dff, 1.55)
const ruby = bright(0xff3949, 1.45)
function student() {
  const g = new T.Group()
  box(g, blue, 1.15, 0.88, 1, 0, 0.7, 0, 0.24)
  box(g, cream, 1.05, 0.75, 1, 0, 0.74, 0, 0.21)
  box(g, black, 0.96, 0.58, 0.22, 0, 0.72, 0.44, 0.12)
  box(g, blue, 0.76, 0.53, 0.17, 0, 0.73, -0.48, 0.08)
  for (const sign of [-1, 1]) {
    box(g, aqua, 0.104, 0.25, 0.06, sign * 0.204, 0.72, 0.565, 0.03)
    box(g, blue, 0.21, 0.53, 0.5, sign * 0.565, 0.71, 0, 0.08)
    box(g, aqua, 0.05, 0.22, 0.21, sign * 0.68, 0.72, 0)
    box(g, steel, 0.14, 0.42, 0.12, sign * 0.39, 1.24, 0, 0.05).rotation.z = -sign * 0.4
    box(g, aqua, 0.14, 0.14, 0.14, sign * 0.47, 1.45, 0, 0.05)
  }
  box(g, black, 0.58, 0.22, 0.63, 0, 0.22, 0, 0.1)
  box(g, aqua, 0.49, 0.09, 0.48, 0, 0.112, 0, 0.04)
  for (let n = 0; n < 2; n++) {
    const x = n * 0.29 - 0.145
    for (const s of [-1, 1]) {
      box(g, aqua, 0.205, 0.048, 0.03, x, 0.71 + s * 0.16, -0.58)
      box(g, aqua, 0.046, 0.33, 0.03, x + s * 0.096, 0.71, -0.58)
    }
    if (!n) box(g, aqua, 0.205, 0.045, 0.03, x, 0.71, -0.58)
  }
  hoop(g, aqua, 0.74, 0.03, 0.035)
  halo(g, 0x28ebff, 2, 0.48, 0, 0.16)
  batch(g)
  return g
}
function enemy(vacuum: boolean) {
  const g = new T.Group(),
    shell = vacuum ? purple : red,
    lamp = vacuum ? magenta : ruby
  const y = vacuum ? 0.98 : 0.78
  box(g, shell, 1.85, vacuum ? 1.55 : 1.04, 1.3, 0, y, 0, 0.27)
  box(g, black, 1.55, 0.59, 0.22, 0, y + 0.12, 0.6, 0.11)
  box(g, lamp, 1.15, 0.064, 0.42, 0, vacuum ? 1.755 : 1.31, 0)
  for (const s of [-1, 1]) {
    box(g, eyes, 0.45, 0.137, 0.09, s * 0.35, y + 0.14, 0.738, 0.04).rotation.z = s * 0.36
    box(g, steel, 0.4, 0.55, 0.72, s * 0.98, y, 0, 0.11)
    box(g, lamp, 0.23, 0.21, 0.17, s, 0.89, 0.38, 0.04)
    box(g, black, 0.65, 0.36, 1.03, s * 0.51, 0.17, 0.1, 0.11)
    box(g, lamp, 0.64, 0.08, 0.72, s * 0.51, 0.1, 0.31)
    if (!vacuum) box(g, cream, 0.17, 0.18, 0.1, s * 0.45, 0.48, 0.665, 0.04)
  }
  const cargo = new T.Group(),
    fan = new T.Group()
  if (vacuum) {
    box(g, black, 1.3, 0.57, 0.45, 0, 0.48, 0.72, 0.18)
    fan.position.set(0, 0.5, 1.03)
    for (let i = 0; i < 6; i++)
      box(
        fan,
        magenta,
        0.097,
        0.225,
        0.05,
        0.145 * Math.sin((tau * i) / 6),
        0.145 * Math.cos((tau * i) / 6),
      ).rotation.z = (-tau * i) / 6 + 0.5
    hoop(g, magenta, 0.31, 0.043, 0.5, false).position.z = 1.04
    for (const s of [-1, 1]) {
      box(cargo, cream, 0.52, 0.45, 0.4, s * 0.32, 1.98, 0, 0.09)
      box(cargo, black, 0.44, 0.32, 0.11, s * 0.32, 1.99, 0.2, 0.06)
      for (const a of [-1, 1]) box(cargo, eyes, 0.06, 0.17, 0.04, s * 0.32 + a * 0.09, 2, 0.27)
    }
    hoop(cargo, magenta, 0.72, 0.045, 2.25)
    batch(cargo)
    batch(fan)
    g.add(cargo, fan)
  }
  halo(g, vacuum ? 0xc22cff : 0xff1525, 2, 0.45, 0, 0.18)
  batch(g)
  return { g, cargo, fan }
}
function power(mega: boolean) {
  const g = new T.Group(),
    light = mega ? magenta : aqua
  box(g, black, 1.23, 1.23, 0.48, 0, 0, 0, 0.14).rotation.z = Math.PI / 4
  for (let j = 0; j < 4; j++) {
    const a = (tau * (j + 0.5)) / 4
    box(g, light, 1.21, 0.09, 0.1, 0.61 * Math.sin(a), 0.61 * Math.cos(a), 0.23, 0.046).rotation.z = -a
  }
  if (mega) {
    box(g, light, 0.87, 0.61, 0.09, 0, 0, 0.26, 0.1)
    for (const s of [-1, 1]) box(g, black, 0.12, 0.23, 0.05, s * 0.18, 0, 0.32)
  } else {
    const shape = new T.Shape()
    shape.moveTo(0.19, 0.57)
    shape.lineTo(-0.36, -0.09)
    shape.lineTo(-0.06, -0.09)
    shape.lineTo(-0.23, -0.56)
    shape.lineTo(0.38, 0.09)
    shape.lineTo(0.05, 0.09)
    add(g, new T.Mesh(new T.ShapeGeometry(shape), light), 0, 0, 0.28)
  }
  halo(g, mega ? 0xf047ff : 0x18eaff, 4, 0.65)
  batch(g)
  return g
}
export class Actors {
  pupil = student()
  bots = Array.from({ length: 10 }, () => [enemy(false), enemy(true)])
  items = Array.from({ length: 5 }, () => [power(false), power(true)])
  aura = new T.Group()
  shards = new T.InstancedMesh(new T.BoxGeometry(0.24, 0.24, 0.24), eyes, 12)
  constructor(scene: T.Scene) {
    this.shards.frustumCulled = false
    scene.add(this.shards, this.pupil, this.aura, ...this.bots.flat().map((b) => b.g), ...this.items.flat())
    for (let n = 0; n < 3; n++) hoop(this.aura, magenta, 1.18 + n * 0.21, 0.025, 0.13 + n * 0.16)
    halo(this.aura, 0xff38ff, 5, 0.44, 0, 1.2)
  }
  update(game: Game, learner: Student | undefined, reduced: boolean) {
    const t = game.tick / HZ,
      enc = game.encounters
    if (learner) {
      const other = learner.game
      const idle = !game.tick
      const watching = learner.watching
      this.pupil.scale.setScalar(watching ? 0.78 : 1)
      this.pupil.position.copy(world(watching ? game.p : other.p))
      if (idle) this.pupil.position.add(new T.Vector3(-1.89, 1.25, -1.23))
      else if (watching) {
        this.pupil.position.add(new T.Vector3(game.mega ? -3.2 : -2.25, game.mega ? 3.5 : 1.75, 1.05))
      } else if (this.pupil.position.distanceToSquared(world(game.p)) < 1.6) {
        this.pupil.position.y += game.mega ? 4.7 : 2.08
      }
      this.pupil.position.y += reduced ? 0 : Math.sin(t * 5) * 0.07
      this.pupil.rotation.y = idle ? -0.25 : watching ? 0.65 : Math.PI + Math.atan2(-other.v.x, other.v.z)
    }
    this.pupil.visible = !!learner && (learner.watching || !learner.out)
    const hit = enc.bots.find((b) => b.dead && game.tick - b.smashedAt < 45)
    this.shards.visible = !!hit && !reduced
    if (hit && this.shards.visible) {
      const u = (game.tick - hit.smashedAt) / 45,
        origin = world(hit.p)
      const m = new T.Matrix4(),
        size = new T.Vector3().setScalar(1 - u)
      for (let i = 0; i < 12; i++) {
        const a = (i * tau) / 12
        m.makeRotationX(a + u * 7)
          .scale(size)
          .setPosition(
            origin.x + Math.sin(a) * 3 * u,
            origin.y + 1 + u * (6 + (i % 4) - u * 11),
            origin.z + Math.cos(a) * 3 * u,
          )
        this.shards.setMatrixAt(i, m)
      }
      this.shards.instanceMatrix.needsUpdate = true
    }
    this.bots.forEach((pair, i) => {
      const bot = enc.bots[i]
      pair.forEach(({ g, cargo, fan }, n) => {
        g.visible = !!bot && !bot.dead && Number(bot.spec.kind === 'collector') === n
        if (!g.visible) return
        g.position.copy(world(bot.p))
        g.rotation.z = reduced ? 0 : Math.sin(t * 6 + i) * 0.08
        g.rotation.y = Math.atan2(game.p.x - bot.p.x, bot.p.z - game.p.z) * 0.62
        cargo.visible = !!bot.caught
        fan.rotation.z = reduced ? 0 : -t * 8
      })
    })
    this.items.forEach((pair, i) => {
      const q = enc.items[i]
      pair.forEach((group, n) => {
        group.visible = !!q && !enc.used.has(i) && Number(q.kind === 'mega') === n
        if (group.visible) {
          group.position.copy(world(q))
          group.position.y += reduced ? 0 : Math.sin(4 * t + i) * 0.17
          group.rotation.y = reduced ? 0 : Math.sin(t * 3) * 0.33
        }
      })
    })
    this.aura.visible = game.mega
    this.aura.position.copy(world(game.p))
  }
}
