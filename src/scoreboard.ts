import * as T from 'three'
import type { Level } from './levels.ts'
import { ArmourBatch } from './armour-batch.ts'
import { HZ } from './course.ts'
import { chargeTicks, packetReturnSpeed, packetVelocity, reload, type Foe } from './foes.ts'
import type { Game } from './sim.ts'
import { cannonSignals } from './threat-signals.ts'

const { smoothstep: ease, lerp } = T.MathUtils
const sides = [-1, 1]
// Footprint of the rail bogies, skates, pedals, spoilers and outriggers.
// The two ends of each leg still meet the boot and carriage pivots.
const stance: Partial<Record<Level, [number, number]>> = {
  hopper: [0.77, 0.91],
  kepler: [0.96, 1.1],
  fermi: [0.82, 0.81],
  rubin: [1.12, 0.77],
  pascal: [0.91, 1.13],
}
const square = [1, 1]
const sightStart = reload - 74
const part = new T.Matrix4(),
  joint = new T.Matrix4()
const scale = new T.Vector3(),
  muzzle = new T.Vector3()
const velocity = { x: 0, y: 0, z: 0 }
const tint = new T.Color()

// Do not hide the warning for a second shot that can beat the return.
// Allow for a moving gate guard closing the gap or backing away.
function incoming(g: Game, f: Foe, age: number) {
  if (f.dead) return f.strike?.move === 'return' ? 1 : 0
  for (const q of g.encounters.foes.packets) {
    if (q.owner !== f || !q.returned) continue
    const distance = Math.hypot(q.p.x - f.p.x, q.p.y - f.p.y - 1.2, q.p.z - f.p.z)
    const speed = f.spec.wave ? packetReturnSpeed - 6 : packetReturnSpeed
    if (distance * HZ < (speed * (reload - age) * chargeTicks(f)) / reload) return ease(g.tick - q.born, 0, 9)
  }
  return 0
}

// A gun and its pedestal can come apart on impact. The rest of the armour
// stays relative to one of these pivots, including on the knockout frames.
export class Gun {
  readonly body = new T.Group()
  readonly base = new T.Group()
  readonly head = new T.Group()
  age = 0
  windup = 0
  sinceShot = Infinity
  brace = 0
  draw = 0
  kick = 0
  wake = 0
  dead = false
  alarm = 0
  knocked = 0
  distance = 0
  stride = 0
  stepX = 0
  stepZ = 0
  side = 1

  constructor() {
    this.base.name = 'scoreboard_base'
    this.head.name = 'scoreboard_head'
    this.head.rotation.order = 'YXZ'
    this.body.add(this.base, this.head)
  }

  pose(g: Game, f: Foe, reduced: boolean) {
    const tick = f.dead ? f.burstAt : g.tick
    const rate = reload / chargeTicks(f)
    const age = f.seen < 0 || f.state === 'stun' ? 0 : Math.min(reload, (tick - f.since) * rate)
    const shot = f.shot ? tick - f.shot.tick : Infinity
    const reset = f.cancelled
    // Fold back through the same poses when someone jumps out of range.
    // The projected sight and hot caps vanish at the instant of cancellation.
    const windup = reset ? Math.max(age, reset.age * rate * (1 - ease(tick - reset.tick, 0, 31))) : age
    const ready = f.seen < 0 ? 0 : ease(tick - f.seen, 0, 26)
    const brace = Math.max(ease(windup, 38, 104), 1 - ease(shot, 11, 48))
    const pull = Math.max(ease(windup, 62, 142), 1 - ease(shot, 6, 30))
    const kick = reduced ? 0 : ease(shot, 0, 7) * (1 - ease(shot, 7, 29))
    const bob = reduced ? 0 : Math.sin(tick * 0.053 + f.spec.x)
    const rise = reduced ? 0 : Math.sin(Math.PI * ready)
    const track = Math.max(ease(windup, 43, 95), 1 - ease(shot, 10, 38))
    const target = f.strike ?? g.p
    const dx = target.x - f.p.x,
      dz = target.z - f.p.z
    this.age = age
    this.windup = windup
    this.sinceShot = shot
    this.brace = brace
    this.draw = pull
    this.kick = kick
    this.wake = ready
    this.dead = f.dead
    this.side = f.spec.x < 0 ? -1 : 1
    this.distance = Math.hypot(dx, dz)
    const walking = !reduced && !f.dead && f.seen >= 0 && f.spec.wave
    this.stride = (tick * Math.PI) / 16
    this.stepX = walking ? f.p.x - f.previous.x : 0
    this.stepZ = walking ? f.previous.z - f.p.z : 0
    const v = packetVelocity(g, f.previous, velocity)
    // Freeze the barrel on contact. It can be far from the player by
    // the time its knocked-out face swings into view.
    if (f.dead) {
      v.x = dx
      v.y = target.y - f.p.y - 0.5
      v.z = dz
    }
    if (f.shot && shot < 38) {
      const hold = 1 - ease(shot, 10, 38)
      const fired = f.shot.velocity
      v.x = lerp(v.x, fired.x, hold)
      v.y = lerp(v.y, fired.y, hold)
      v.z = lerp(v.z, fired.z, hold)
    }
    this.knocked = f.dead ? g.tick - f.burstAt : 0
    this.alarm = incoming(g, f, age)
    const alarm = reduced ? 0 : this.alarm
    const yaw = Math.atan2(lerp(dx, v.x, track), -lerp(dz, v.z, track))
    const pitch = Math.atan2(-v.y, Math.hypot(v.x, v.z))
    const head = this.head
    const pre = (1 - ready) * 0.18 * bob
    head.rotation.set(
      ready * lerp(-0.19, pitch, track) - 0.43 * kick - 0.36 * rise - 0.21 * alarm,
      yaw * ready + pre,
      (1 - brace) * bob * 0.049 + this.side * alarm * 0.29,
      'YXZ',
    )
    // A surveillance head indexes mechanically. The plants and loading
    // cranes sway from their mounts. Settle before the sight comes on.
    if (!reduced && !f.dead) {
      const idle = (1 - track) * (1 - alarm)
      switch (g.level) {
        case 'volta':
          head.rotation.z += 0.27 * bob * idle + 0.15 * kick
          head.rotation.x -= 0.12 * Math.cos(tick * 0.053 + f.spec.x) * idle
          break
        case 'rubin':
          head.rotation.y += 0.21 * Math.tanh(bob * 6) * idle
          head.rotation.z += 0.18 * Math.sin(shot < 32 ? shot * 0.55 : 0) * kick
          break
        case 'fermi':
          head.rotation.x -= 0.18 * idle * Math.abs(bob)
          head.rotation.z += this.side * 0.23 * kick
          break
        case 'hopper':
        case 'maxwell':
          head.rotation.z += idle * (g.level === 'maxwell' ? 0.19 * bob : 0.095 * Math.sign(bob) * bob ** 2)
          break
        case 'turing':
          head.rotation.z += 0.31 * Math.tanh(bob * 4) * idle
          break
        case 'kepler':
          head.rotation.x += 0.13 * idle * bob
          break
      }
    }
    // Slide along the bore, not world Z. The shot leaves at y = 1.3,
    // independent of the size of the model.
    const slide = 1.17 + 0.55 * ready - pull * 1.18 - kick * 0.31 - 0.37 * alarm
    head.position.set(0, 0, slide).applyEuler(head.rotation)
    head.position.y +=
      1.3 / f.size + (1 - brace) * (0.59 * ready + 0.076 * bob) + 0.41 * rise + 0.18 * kick + 0.22 * alarm
    head.scale.setScalar(1)
    this.base.scale.setScalar(1)
  }
}

// Four legs, two moving barrel sections and six independently folding
// radiator lamps. The entire gun pool uses a single opaque batch.
export class Scoreboards {
  private batch: ArmourBatch
  private offset = 0
  private level?: Level
  private variants: Map<Level, number>
  readonly signals: ReturnType<typeof cannonSignals>

  constructor(
    root: T.Group,
    parts: T.BufferGeometry[],
    material: T.Material,
    capacity: number,
    variants = new Map<Level, number>(),
  ) {
    this.variants = variants
    this.batch = new ArmourBatch(root, parts, material, 18 * capacity)
    this.signals = cannonSignals(2 * capacity)
    root.add(this.signals)
  }

  begin(level?: Level) {
    this.level = level
    this.offset = level ? (this.variants.get(level) ?? 0) : 0
    this.batch.begin()
    this.signals.count = 0
  }

  finish() {
    this.batch.finish()
    const q = this.signals
    q.visible = q.count > 0
    if (!q.visible) return
    q.instanceMatrix.needsUpdate = true
    q.instanceColor!.needsUpdate = true
  }

  private cue(type: number, progress: number, intensity: number) {
    const q = this.signals
    q.setMatrixAt(q.count, part)
    q.setColorAt(q.count++, tint.setRGB(type, progress, intensity))
  }

  draw(gun: Gun, reduced: boolean, low: boolean) {
    const { age, windup, sinceShot: shot, head, base, brace, draw, kick, dead } = gun
    const alarm = reduced ? 0 : gun.alarm
    gun.body.updateWorldMatrix(true, true)
    const mount = base.matrixWorld,
      aim = head.matrixWorld
    const batch = this.batch
    const height = 0.92 + gun.wake * 0.55 - 0.63 * brace + 0.16 * kick + 0.22 * alarm
    part.makeScale(1, height, 1).premultiply(mount)
    batch.place(this.offset, part)

    // An ambush guard can scuttle after a runner who has passed it.
    // Diagonal feet lift together, opposite feet push off the deck.
    const moving = gun.stepX !== 0 || gun.stepZ !== 0
    const swing = moving ? Math.sin(gun.stride) * 6 : 0
    const bounce = moving ? Math.cos(gun.stride) * 0.23 : 0
    const [across, along] = (this.level && stance[this.level]) ?? square
    // Stamp the feet in two beats, then hold them still through recoil.
    for (const s of sides) {
      const start = gun.side === s ? 31 : 48
      const step = reduced ? brace : Math.max(ease(windup, start, start + 35), 1 - ease(shot, 12, 48))
      const stamp = reduced ? 0 : Math.sin(Math.PI * step) * 0.23
      for (const d of sides) {
        const stride = swing * s * d
        const lift = stamp + Math.max(0, bounce * s * d)
        const x = s * across * (0.635 + 0.56 * step) + stride * gun.stepX
        const z = d * along * (0.511 + 0.29 * step) + stride * gun.stepZ
        const dx = x - 0.27 * s,
          dz = z - 0.174 * d,
          dy = 0.355 + lift - 0.617 * height
        part.makeRotationY(Math.atan2(-dz, dx))
        part.multiply(joint.makeRotationZ(Math.atan2(dy, Math.hypot(dx, dz))))
        part.scale(scale.set(Math.hypot(dx, dy, dz), 1, 1))
        part.setPosition(0.27 * s, 0.617 * height, 0.174 * d).premultiply(mount)
        batch.place(this.offset + 1, part)
        part.makeRotationY(Math.atan2(-z, x)).setPosition(x, lift, z).premultiply(mount)
        batch.place(this.offset + 2, part)
      }
    }

    const slide = 1.37 - 0.615 * draw - 0.26 * alarm
    part.makeTranslation(0, 0, -slide).premultiply(aim)
    batch.place(this.offset + 3, part)
    batch.place(this.offset + 4, aim)
    if (!dead) {
      let size = lerp(0.51 + 0.23 * gun.wake + 0.38 * draw - 0.4 * kick, 0.36, alarm)
      let roll = reduced ? 0.785 : 0.785 + 1.57 * ease(windup, 41, 143)
      if (!reduced && this.level === 'rubin') {
        // Two short focus pulls and a final, still lock.
        size *=
          1 -
          0.26 * Math.sin(Math.PI * ease(windup, 48, 85)) -
          0.18 * Math.sin(Math.PI * ease(windup, 85, 112))
        roll = 0.785 * Math.round(roll / 0.785)
      }
      part
        .makeRotationZ(roll)
        .scale(scale.set(size, size, 1))
        .premultiply(aim)
      batch.place(this.offset + 5, part)
    }

    // Open from the outsides in. Each lamp lights on its mechanical stop.
    for (let i = 0; i < 6; i++) {
      const s = i % 2 ? -gun.side : gun.side
      const row = i >> 1
      const stop = ((i + 1) * reload) / 7
      const opening = ease(windup, stop - 24, stop)
      const falling = 1 - ease(shot, 4 + row * 3, 26 + row * 4)
      // Spring upright in surprise, then fold over in a ripple as
      // the barrel separates. A stomp instead flattens the whole fan.
      const flop = reduced ? 0 : ease(gun.knocked, 8 + row * 4, 25 + row * 4)
      const fan = Math.max(opening, falling, alarm) * (1 - flop)
      const level = this.level
      const flick = reduced ? 0 : 0.21 * Math.sin(Math.PI * fan) + 0.32 * kick
      if (level === 'tesla' || level === 'ampere' || level === 'fermi' || level === 'pascal') {
        // Vertical mechanisms. The organ keys jump off their stops, the
        // lift ratchets up one floor at a time, the forge pistons compress.
        let rise = fan
        if (!reduced) {
          if (level === 'fermi') rise += 0.24 * Math.sin(fan * Math.PI) + kick * 0.16
          if (level === 'pascal') rise = Math.round(fan * 4) / 4
          if (level === 'ampere') rise -= 0.26 * kick
        }
        part.makeRotationX(level === 'tesla' ? -1.28 * (1 - fan) + flick : -0.33 * (1 - fan) + 0.4 * flick)
        part.scale(scale.set(1, (0.73 + 0.21 * row) * (0.41 + 0.59 * rise), 1))
        part.setPosition(s * (0.89 - 0.34 * row), 0.29, -slide - 0.2)
      } else if (level === 'volta' || level === 'ada' || level === 'turing' || level === 'kepler') {
        // Articulate each petal around its root. The mirror facets turn
        // edge-on while the blossom folds back into a tight bud.
        const angle = 1.97 - 0.795 * row + alarm * fan * 0.2
        let lift = -1.39 + (1.54 - 0.1 * row) * fan + flick
        if (level === 'ada') lift = -0.95 + fan + 0.5 * flick
        if (level === 'kepler') lift = -0.82 + 0.77 * fan - 0.2 * kick
        part.makeRotationZ(-s * angle).multiply(joint.makeRotationX(lift))
        if (level === 'turing' || level === 'ada')
          part.multiply(joint.makeRotationY(s * (1 - fan) * (level === 'ada' ? 1.25 : 0.85)))
        part.setPosition(s * 0.55 * Math.sin(angle), 0.55 * Math.cos(angle), -slide)
      } else {
        // Signal arms, traffic shutters and a folding deck crane.
        const swing = level === 'rubin' ? ease(fan, 0.61, 0.92) : fan
        const angle = 0.82 - 0.32 * row + (level === 'hopper' ? 0.45 * (1 - swing) : 0)
        part
          .makeRotationZ(-s * angle)
          .multiply(joint.makeRotationX(-1.27 + (1.42 - 0.11 * row) * swing + flick))
        part.setPosition(s * (0.69 - 0.24 * row), 0.32 + 0.105 * row, -slide - 0.17)
      }
      part.premultiply(aim)
      batch.place(this.offset + (!dead && gun.alarm < 0.5 && (age >= stop || shot < 4) ? 7 : 6), part)
    }
    if (dead || gun.alarm > 0) return

    muzzle.set(0, 0, 0.16).applyMatrix4(aim)
    const lock = ease(age, sightStart, reload - 37)
    if (lock > 0) {
      const length = Math.min(11.2, Math.max(0, gun.distance - 1.6)) * lock
      if (length > 0.2) {
        part.copy(aim).setPosition(muzzle)
        const unit = scale.setFromMatrixColumn(aim, 2).length()
        part.scale(scale.set(1, 1, length / Math.max(unit, 0.001)))
        this.cue(0, lock, reduced ? 0 : ease(age, sightStart, reload))
      }
      if (!reduced && !low) {
        part.makeScale(4.05, 1, 1).setPosition(muzzle)
        this.cue(1, ease(age, reload - 44, reload - 6), lock)
      }
    } else if (shot < 18 && !reduced) {
      part.makeScale(3.2, 1, 1).setPosition(muzzle)
      this.cue(2, shot / 18, low ? 0.63 : 1)
    }
  }
}
