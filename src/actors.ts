import { squad } from './relay-view.ts'
import { slot } from './sim.ts'
import { courses, type Power } from './levels.ts'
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
function student(extra = false) {
  const led = extra ? lime : aqua,
    shell = extra ? metal(0x87bf20) : blue
  const g = new T.Group()
  box(g, shell, 1.15, 0.88, 1, 0, 0.7, 0, 0.24)
  box(g, cream, 1.05, 0.75, 1, 0, 0.74, 0, 0.21)
  box(g, black, 0.96, 0.58, 0.22, 0, 0.72, 0.44, 0.12)
  box(g, shell, 0.76, 0.53, 0.17, 0, 0.73, -0.48, 0.08)
  for (const sign of [-1, 1]) {
    box(g, led, 0.104, 0.25, 0.06, sign * 0.204, 0.72, 0.565, 0.03)
    box(g, shell, 0.21, 0.53, 0.5, sign * 0.565, 0.71, 0, 0.08)
    box(g, led, 0.05, 0.22, 0.21, sign * 0.68, 0.72, 0)
    box(g, steel, 0.14, 0.42, 0.12, sign * 0.39, 1.24, 0, 0.05).rotation.z = -sign * 0.4
    box(g, led, 0.14, 0.14, 0.14, sign * 0.47, 1.45, 0, 0.05)
  }
  box(g, black, 0.58, 0.22, 0.63, 0, 0.22, 0, 0.1)
  box(g, led, 0.49, 0.09, 0.48, 0, 0.112, 0, 0.04)
  for (let n = 0; n < 2; n++) {
    const x = 0.145 - n * 0.29
    for (const s of [-1, 1]) {
      box(g, led, 0.205, 0.048, 0.03, x, 0.71 + s * 0.16, -0.58)
      const nine = extra && n === 1 && s === 1
      box(g, led, 0.046, nine ? 0.17 : 0.33, 0.03, x + s * 0.096, nine ? 0.79 : 0.71, -0.58)
    }
    if (n) box(g, led, 0.205, 0.045, 0.03, x, 0.71, -0.58)
  }
  hoop(g, led, 0.74, 0.03, 0.035)
  halo(g, extra ? 0x98ff23 : 0x28ebff, 2, 0.48, 0, 0.16)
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
  }
  halo(g, vacuum ? 0xc22cff : 0xff1525, 2, 0.45, 0, 0.18)
  batch(g)
  // Instances share geometry and materials, but each collector spins and
  // carries its own cargo independently.
  return () => {
    const bot = g.clone(),
      load = cargo.clone(),
      rotor = fan.clone()
    if (vacuum) bot.add(load, rotor)
    return { g: bot, cargo: load, fan: rotor }
  }
}
const kinds = ['clock', 'mega', 'tensor', 'clone', 'cache'] as const
const lime = bright(0xc9ff36, 1.3),
  sun = bright(0xff9d19, 1.5),
  purpleGlow = bright(0xc090ff, 1.65)
const lights = { mega: magenta, clock: aqua, cache: lime, tensor: sun, clone: purpleGlow }
function power(kind: Power['kind']) {
  const g = new T.Group(),
    light = lights[kind]
  box(g, black, 1.23, 1.23, 0.48, 0, 0, 0, 0.14).rotation.z = Math.PI / 4
  for (let j = 0; j < 4; j++) {
    const a = (tau * (j + 0.5)) / 4
    box(g, light, 1.21, 0.09, 0.1, 0.61 * Math.sin(a), 0.61 * Math.cos(a), 0.23, 0.046).rotation.z = -a
  }
  if (kind === 'cache') {
    for (const n of [-1, 1])
      for (const side of [-1, 1])
        box(g, light, 0.12, 0.43, 0.09, n * 0.2, side * 0.16, 0.28).rotation.z = side * 0.65
  } else if (kind === 'tensor') {
    for (let i = 0; i < 9; i++)
      box(g, light, 0.178, 0.178, 0.09, ((i % 3) - 1) * 0.233, (Math.floor(i / 3) - 1) * 0.233, 0.28)
  } else if (kind === 'clone') {
    for (const side of [-1, 1]) {
      box(g, light, 0.53, 0.53, 0.08, 0.14 * side, 0.14 * side, 0.33 + side * 0.07, 0.04)
      box(g, black, 0.33, 0.33, 0.03, 0.14 * side, 0.14 * side, 0.38 + side * 0.07)
    }
  } else if (kind === 'mega') {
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
  halo(g, light.color.getHex(), 4, 0.65)
  batch(g)
  return g
}
const pickups = kinds.map(power)
const dropout = enemy(false),
  collector = enemy(true)
export class Actors {
  speakingAt = -Infinity
  pupil = student()
  extra = student(true)
  bots = Array.from({ length: Math.max(...Object.values(courses).map((c) => c.enemies.length)) }, () => [
    dropout(),
    collector(),
  ])
  items = Array.from({ length: Math.max(...Object.values(courses).map((c) => c.powers.length)) }, () =>
    pickups.map((p) => p.clone()),
  )
  cube = new T.Group()
  echoes = new T.InstancedMesh(
    new T.BoxGeometry(0.37, 0.31, 0.36),
    new T.MeshBasicMaterial({ transparent: true, opacity: 0.67, depthWrite: false }),
    112,
  )
  // The shield splits in two as you line up a lock. Each half follows
  // its own casing out of the way, taking the purple copies with it.
  guard = new T.InstancedMesh(new T.BoxGeometry(), purpleGlow, 32)
  private shield(game: Game, reduced: boolean) {
    const { shieldHit, shattered, locks } = game.encounters.hazards
    const age = shattered && !game.clone ? (game.tick - shattered.tick) / HZ : 0
    const breaking = !!shattered && !game.clone && !reduced && age < 0.48
    this.guard.visible = game.clone || breaking
    if (!this.guard.visible) return
    const p = breaking ? shattered : game.p
    const lock = breaking
      ? locks.find((q) => q.impact?.tick === shattered.tick)
      : locks.find(
          (q) =>
            !q.broken && q.z >= p.z && q.z - p.z < 7 && Math.abs(q.x - p.x) < 5 && Math.abs(q.y - p.y) < 3,
        )
    const smooth = T.MathUtils.smoothstep
    const aim = !lock
      ? 0
      : breaking
        ? 1
        : (1 - smooth(lock.z - p.z, 1.25, 7)) * (1 - smooth(Math.abs(lock.x - p.x), 3.15, 5))
    const pulse = reduced || breaking ? 0 : Math.max(0, 1 - (game.tick - shieldHit) / (HZ * 0.26))
    this.guard.position.copy(world(p))
    this.guard.material = pulse > 0.58 ? aqua : purpleGlow
    const m = new T.Matrix4(),
      size = new T.Vector3()
    const fade = 1 - smooth(age, 0.18, 0.48)
    for (let i = 0; i < this.guard.count; i++) {
      const side = i % 2 ? 1 : -1
      const a = (i * tau) / this.guard.count + age * side * 4
      const r = 1.49 + 0.38 * pulse - 0.16 * aim + age
      const x = Math.sin(a) * r + aim * ((lock?.x ?? p.x) - p.x + side * (1.52 + age * 10))
      const y = 1.08 + Math.cos(a) * r * 0.85 + aim * ((lock?.y ?? p.y) - p.y) + age * (8 - 17 * age)
      const z = -0.75 + aim * (p.z - (lock?.z ?? p.z) + 1.85) - age * 5
      size.set(0.25 + 0.23 * aim, 0.1 + 0.13 * pulse + aim * 0.09, 0.24).multiplyScalar(fade)
      m.makeRotationZ(-a).scale(size).setPosition(x, y, z)
      this.guard.setMatrixAt(i, m)
    }
    this.guard.instanceMatrix.needsUpdate = true
    if (lock && aim > 0) return { lock, aim, age, fade }
  }
  aura = new T.Group()
  burst = new T.InstancedMesh(new T.BoxGeometry(), aqua, 32)
  activation(game: Game, reduced: boolean) {
    const { effect, since } = game.encounters
    const u = reduced ? 1 : Math.min(1, (game.tick - since) / (HZ * 0.68))
    this.burst.visible = !!effect && u < 1
    if (!effect || u === 1) return u
    this.burst.material = lights[effect]
    this.burst.position.copy(world(game.p))
    const m = new T.Matrix4(),
      scale = new T.Vector3()
    for (let i = 0; i < 32; i++) {
      const a = (i * tau) / 32,
        sin = Math.sin(a),
        cos = Math.cos(a),
        side = i % 2 ? 1 : -1
      const t = Math.max(0, u * 1.25 - (i % 4) / 12)
      const fade = Math.min(1, Math.max(0, 4 * (1 - t)))
      let x = 0,
        y = 0,
        z = 0
      switch (effect) {
        case 'mega': {
          const r = 0.55 + 2.7 * t
          x = sin * r
          z = cos * r
          y = 0.12 + Math.sin(Math.PI * t) * (0.3 + (i % 4))
          m.makeRotationY(a)
          scale.set(0.13, 0.6, 0.13)
          break
        }
        case 'clock': {
          const angle = a + 4 * t,
            r = 2.3 - 1.1 * t
          x = Math.sin(angle) * r
          z = Math.cos(angle) * r
          y = t * 2.7
          m.makeRotationY(angle)
          scale.set(0.12, 0.12, i % 4 ? 0.32 : 0.74)
          break
        }
        case 'tensor': {
          const r = 1 + 3 * (1 - t) ** 3
          x = ((i % 4) - 1.5) * 0.62 * r
          y = 1.36 + (((i >> 2) % 4) - 1.5) * 0.62 * r
          z = (i < 16 ? 1 : -1) * 1.1 * r
          m.makeRotationY(t * Math.PI)
          scale.setScalar(0.41)
          break
        }
        case 'cache':
          x = sin * 1.35
          y = 1.35 + cos * 1.35
          z = t * 7 - 1
          m.identity()
          scale.set(0.065, 0.065, 1.8)
          break
        case 'clone':
          x = side * 2.2 * Math.sin(t * Math.PI) + (((i >> 1) % 4) - 1.5) * 0.27
          y = 0.85 + ((i >> 3) - 1.5) * 0.34
          z = 2.2 * t
          m.makeRotationZ(t * side * 1.57)
          scale.setScalar(0.21)
      }
      this.burst.setMatrixAt(i, m.scale(scale.multiplyScalar(fade)).setPosition(x, y, z))
    }
    this.burst.instanceMatrix.needsUpdate = true
    return u
  }
  shards = new T.InstancedMesh(new T.BoxGeometry(0.24, 0.24, 0.24), eyes, 12)
  constructor(scene: T.Scene) {
    this.shards.frustumCulled = this.echoes.frustumCulled = false
    this.burst.frustumCulled = false
    this.guard.frustumCulled = false
    scene.add(this.cube, this.echoes, this.extra, this.burst, this.guard)
    box(this.cube, sun, 2.14, 2.14, 2.14)
    for (let i = 0; i < 64; i++) {
      const x = ((i % 4) - 1.5) * 0.57,
        y = ((Math.floor(i / 4) % 4) - 1.5) * 0.57,
        z = (Math.floor(i / 16) - 1.5) * 0.57
      box(this.cube, i % 3 ? steel : cream, 0.515, 0.515, 0.515, x, y, z, 0.055)
    }
    for (const s of [-1, 1]) box(this.cube, sun, 0.18, 0.38, 0.07, s * 0.27, 0.02, 1.125, 0.03)
    halo(this.cube, 0xff8822, 5, 0.54)
    batch(this.cube)
    scene.add(this.shards, this.pupil, this.aura, ...this.bots.flat().map((b) => b.g), ...this.items.flat())
    for (let n = 0; n < 3; n++) hoop(this.aura, magenta, 1.18 + n * 0.21, 0.025, 0.13 + n * 0.16)
    halo(this.aura, 0xff38ff, 5, 0.44, 0, 1.2)
  }
  update(game: Game, learner: Student | undefined, reduced: boolean, reserve?: Student) {
    const t = game.tick / HZ,
      enc = game.encounters
    if (learner) {
      const other = learner.game
      const idle = !game.tick
      const watching = learner.watching
      // Run beside 07, never on top. The player has to see their own feet.
      const beside = !idle && world(game.p).distanceToSquared(world(other.p)) < 6
      const escort = !idle && (watching || beside)
      this.pupil.scale.setScalar(escort ? 0.72 : 1)
      this.pupil.position.copy(world(watching ? game.p : other.p))
      if (idle) this.pupil.position.add(new T.Vector3(-1.89, 1.25, -1.23))
      else if (escort) {
        // Keep 08 on the outside of the sightline as 07 banks into a bend.
        const yaw = game.link ? Math.atan2(-game.v.x, game.v.z) : 0
        const reach = game.mega ? 3.2 : game.link ? 2.4 : game.branch ? 0 : 2.1
        this.pupil.position.copy(world(game.p))
        this.pupil.position.x -= Math.cos(yaw) * reach
        this.pupil.position.z += Math.sin(yaw) * reach + (game.branch ? 2.85 : 0.45)
        this.pupil.position.y += game.mega ? 3.5 : game.link ? 0.84 : 1.45
      }
      this.pupil.position.y += reduced ? 0 : Math.sin(t * 5) * 0.07
      this.pupil.rotation.y = idle ? -0.25 : watching ? 0.65 : Math.PI + Math.atan2(-other.v.x, other.v.z)
      this.pupil.rotation.z = reduced || !escort ? 0 : -0.08 + 0.06 * Math.sin(t * 5)
      // A quick double nod from the companion. Never move a racing opponent.
      const speech = (game.tick - this.speakingAt) / (HZ * 0.55)
      this.pupil.rotation.x =
        !reduced && watching && speech >= 0 && speech < 1
          ? 0.24 * Math.sin(tau * 2 * speech) * Math.sin(Math.PI * speech)
          : 0
    }
    this.pupil.visible =
      !!learner &&
      (learner.watching || !learner.out) &&
      // 08 fights its own copy of the boss. Its moves would point at the
      // wrong moth, or give the right one away.
      !(game.boss.active && game.level === 'turing') &&
      (!game.tunnel || (!learner.watching && learner.game.p.z > game.p.z + 4)) &&
      // A missed jump by a racing teammate should not look like a lost
      // follower tumbling down the center of the player's landing sight.
      (learner.watching || learner.game.p.y > game.p.y - 3 || Math.abs(learner.game.p.x - game.p.x) > 2.5)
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
        group.visible = !!q && !enc.used.has(i) && q.kind === kinds[n]
        if (group.visible) {
          group.position.copy(world(q))
          group.position.y += reduced ? 0 : Math.sin(4 * t + i) * 0.17
          group.rotation.y = reduced ? 0 : Math.sin(t * 3) * 0.33
        }
      })
    })
    const strike = this.shield(game, reduced)
    const u = this.activation(game, reduced)
    this.cube.visible = game.cube
    this.cube.scale.setScalar(0.12 + 0.88 * Math.min(1, u * 2.5))
    if (game.cube) {
      this.cube.position.copy(world(game.p)).y += 1.36
      this.cube.rotation.set(reduced ? 0 : -t * 4, reduced ? 0 : t * 2, 0)
    }
    let count = 0
    const m = new T.Matrix4(),
      color = new T.Color()
    const echo = (x: number, y: number, z: number, col: number, size: number) => {
      m.makeScale(size, size, size).setPosition(x, y, -z)
      this.echoes.setMatrixAt(count, m)
      this.echoes.setColorAt(count++, color.setHex(col))
    }
    if (learner?.racing && game.tick && this.pupil.visible && !game.boss.active) {
      const team = learner.game
      const p = team.p
      // Fade the other warp out as it closes in on 07.
      const apart = T.MathUtils.smoothstep(world(game.p).distanceTo(world(p)), 2.5, 7)
      for (let i = 1; i < team.lanes; i++) {
        const wide = slot(i, team.tight)
        const d = team.relay ? squad(team, i, wide, !reduced) : (team.split?.follower(i, wide) ?? wide)
        echo(
          (team.split && i % 2 ? team.split.right : p.x) + d.x * 0.72,
          p.y + 0.37 + d.y,
          p.z + d.z * 0.72,
          0x33efff,
          0.83 * apart,
        )
      }
    }
    this.extra.visible = !!reserve
    if (reserve) {
      const team = reserve.game,
        p = team.p
      this.extra.position.copy(world(p))
      const near =
        this.extra.position.distanceToSquared(world(game.p)) < 4 ||
        this.extra.position.distanceToSquared(this.pupil.position) < 4
      if (!game.tick || near) this.extra.position.add(new T.Vector3(2.2, 1.6, -0.6))
      this.extra.rotation.y = game.tick ? Math.PI + Math.atan2(-team.v.x, team.v.z) : 0.3
      if (game.tick)
        for (let i = 1; i < team.lanes; i++) {
          const wide = slot(i, team.tight),
            d = team.relay ? squad(team, i, wide, !reduced) : wide,
            pos = this.extra.position
          echo(pos.x + d.x * 0.62, pos.y + 0.4 + d.y, -pos.z + d.z * 0.62, 0xafff33, near ? 0.52 : 0.83)
        }
    }
    if (game.clone || strike) {
      for (let i = 0; i < game.lanes; i++) {
        const d = slot(i || 1, game.tight)
        let x = game.p.x + (i ? d.x : 0)
        let y = game.p.y + 0.6 + d.y
        let z = game.p.z - 2.2 * Math.min(1, u * 1.65) + (i ? d.z : 0)
        let size = i ? 1.5 : 2.6
        if (strike) {
          const { lock, aim, age, fade } = strike
          const side = i % 2 ? 1 : -1
          const blend = T.MathUtils.lerp
          x = blend(x, lock.x + side * (1.52 + age * 10) + (((i >> 1) % 4) - 1.5) * 0.45, aim)
          y = blend(y, lock.y + 1.1 + ((i >> 3) - 1.5) * 0.41 + age * (8 - 17 * age), aim)
          z = blend(z, lock.z - 1.1 + age * 5, aim)
          size = blend(size, 1.2, aim) * fade
        }
        echo(x, y, z, 0xc48cff, size)
      }
    }
    if (!reduced && (game.ride || enc.effect === 'cache')) {
      for (let i = 0; i < 14; i++) {
        const p = game.p,
          v = game.v,
          f = (i + 1) * 0.024
        echo(
          p.x - v.x * f,
          p.y + 0.85 - v.y * f,
          p.z - v.z * f,
          game.ride ? 0x34efff : 0xbdff21,
          (14 - i) * 0.21,
        )
      }
    }
    this.echoes.count = count
    this.echoes.instanceMatrix.needsUpdate = true
    if (this.echoes.instanceColor) this.echoes.instanceColor.needsUpdate = true
    this.aura.visible = game.mega
    this.aura.scale.setScalar(0.5 + 0.5 * Math.min(1, u * 2))
    this.aura.position.copy(world(game.p))
  }
}
