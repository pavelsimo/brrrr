import { optics, wingBeat } from './threat-motion.ts'
import * as T from 'three'
import type { Level } from './levels.ts'
import { ArmourBatch } from './armour-batch.ts'
import { HZ } from './course.ts'
import { diveTicks, diveWindup, type Foe } from './foes.ts'
import type { Game } from './sim.ts'
import { diveSignals } from './threat-signals.ts'

const capacity = 20
const { smoothstep: ease, lerp } = T.MathUtils
const up = new T.Vector3(0, 1, 0)
const right = new T.Vector3(1, 0, 0)
const sides = [-1, 1]

// Eject a jaw upwards first. Flaring sideways immediately would cover the
// incoming skates for the last few frames before they reach the player.
function drift(rank: number, hit: number) {
  return rank === 1 ? hit * ease(hit, 0.058, 0.33) : hit
}

// Break away on the captain's cue, then bank in for the actual attack.
// The openers alternate between a high V, raised pincers and an echelon.
function formUp(g: Game, f: Foe, at: T.Vector3, age: number, reduced: boolean) {
  const { slot, origin, mark } = f.flight!
  const plunge = f.state === 'charge' ? Math.min(1, age / diveTicks) : 0
  const outer = Math.abs(slot) === 2
  const side = Math.sign(slot)
  const formation = f.spec.wave ? 0 : g.course.foes.indexOf(origin) % 3
  const high = formation === 0 ? outer : formation === 1 ? !outer : slot > 0
  const stagger = formation === 2 ? slot * 0.52 : 0
  // Even the far corner of an expanded sweep and a Warp Pop are within
  // five metres. Return to the simulation before either can touch a wing.
  const range = Math.hypot(g.p.x - at.x, g.p.z + at.z)
  const clear = ease(range, 5.1, 9.5)
  const turn = f.state === 'stun' ? ease(age, 0, 27) : 1
  const spread = clear * turn * (1 - ease(plunge, 0, 0.68))
  const sweep =
    f.state === 'charge' ? 1 : f.state === 'windup' ? ease(age, outer ? 6 : 0, outer ? 57 : 42) : 0
  // With reduced motion, hold the open formation from the start. The
  // captain still needs the clear lane that the banking motion creates.
  const fan = reduced ? 1 : sweep
  const arc = reduced ? 0 : Math.sin(Math.PI * fan)
  let width = (outer ? 2.14 : 1.22) + (formation === 1 ? 3.38 : 1.82) * fan
  if (f.spec.wave) {
    // At a double gate, leave the central seam free. The returning skates
    // perch above the jaws even when a post clamps them to the same point.
    const gate = f.flight!.gate ?? g.course.syncs.find((s) => s.id === f.spec.wave)
    const outside = side === Math.sign(origin.x - (gate?.x ?? 0))
    const twin =
      !outside && g.course.foes.some((q) => q.kind === 'miss' && q.wave === f.spec.wave && q !== origin)
    const room = outside && gate ? ease(gate.z + at.z, 3.5, 7.5) : 1
    if (outside) width = (outer ? 1.91 : 0.74) + 1.25 * fan
    if (twin) width = outer ? Math.min(0.15, side * ((gate?.x ?? 0) - at.x) - 2.34) : 0.46
    width = 0.17 + room * width
  }
  at.x += side * width * spread
  at.y += spread * ((high ? 2.22 : 0.18) + stagger + (high ? 0.82 : -0.29) * arc)
  let bank = spread * ((high ? -0.34 : 0.21) + arc * (outer ? 0.95 : 0.58))
  // A skate well wide of the runner glides above the withdrawing jaws.
  if (outer && plunge > 0) {
    const glide = ease(range, 5.1, 10) * ease(plunge, 0.24, 0.71) * (1 - ease(age, diveTicks, diveTicks + 30))
    at.y += 1.96 * glide
    bank -= 0.52 * glide
  }
  // Snapping a captain's mark to a split deck can send it across a
  // snapper's flight path. Vault that jaw over its leader, then bite down.
  if (!outer && plunge > 0 && plunge < 1 && range > 5.1) {
    for (const q of g.encounters.foes.list) {
      if (q.flight?.slot !== 0 || q.flight.origin !== origin) continue
      if (side * (mark.x - q.flight.mark.x) < 0.85) {
        const leap = ease(plunge, 0, 0.43) * (1 - ease(plunge, 0.55, 0.97)) * ease(range, 5.1, 7.65)
        at.y += 2.61 * leap
        bank += 0.71 * leap
      }
      break
    }
  }
  return reduced ? 0 : side * bank
}

// The squad shares one baked armour material. Each active flyer uses a
// body and two hinged parts. The snapper has a tracking eye as well.
export class CacheMisses {
  private rig: ArmourBatch
  private variants: Map<Level, number>
  private flyers = 0
  private eyes = new T.InstancedMesh(
    new T.BoxGeometry(0.255, 0.159, 0.04),
    new T.MeshBasicMaterial({ fog: false }),
    capacity * 8,
  )
  private signals = diveSignals(capacity * 3)
  private pose = new T.Matrix4()
  private part = new T.Matrix4()
  private temp = new T.Matrix4()
  private scale = new T.Vector3()
  private at = new T.Vector3()
  private nozzle = new T.Vector3()
  private path = new T.Vector3()
  private color = new T.Color()
  private rotation = new T.Euler(0, 0, 0, 'YXZ')
  private batches: T.InstancedMesh[]

  constructor(
    root: T.Group,
    parts: T.BufferGeometry[],
    material: T.Material,
    variants = new Map<Level, number>(),
  ) {
    this.variants = variants
    this.rig = new ArmourBatch(root, parts, material, capacity * 4)
    this.batches = [this.eyes, this.signals]
    for (const mesh of this.batches) {
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.visible = false
      root.add(mesh)
    }
  }

  begin() {
    this.flyers = 0
    this.rig.begin()
    for (const mesh of this.batches) mesh.count = 0
  }

  finish() {
    this.rig.finish()
    for (const mesh of this.batches) {
      mesh.visible = mesh.count > 0
      if (!mesh.visible) continue
      if (mesh.frustumCulled) mesh.computeBoundingSphere()
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
  }

  private cue(type: number, u: number, intensity: number) {
    const mesh = this.signals
    mesh.setMatrixAt(mesh.count, this.part)
    mesh.setColorAt(mesh.count++, this.color.setRGB(type, u, intensity))
  }

  draw(g: Game, f: Foe, reduced: boolean, low: boolean) {
    const { p } = f
    const { slot, mark, side, delay, slope } = f.flight!
    const rank = Math.abs(slot)
    const captain = slot === 0
    const age = g.tick - f.since
    const wind = f.state === 'windup' ? Math.max(0, (age - delay) / diveWindup) : 0
    const diving = f.state === 'charge'
    const plunge = diving ? Math.min(1, age / diveTicks) : 0
    const pull = diving ? ease(age, diveTicks, diveTicks + 25) : 0
    const hit = (g.tick - f.burstAt) / HZ
    const ahead = p.z - g.p.z
    const duration = low ? 0.32 : captain ? 0.64 : rank === 1 ? 0.46 : 0.51
    if (ahead >= 43 || ahead < -12 || this.flyers >= capacity) return
    if (f.dead && (reduced || hit >= duration)) return
    this.flyers++

    const { at, pose, part, scale, path, rotation } = this
    const phase = slot * 1.77 + f.spec.z * 0.4 + (g.tick / HZ) * 7
    const bob = reduced ? 0 : Math.sin(phase)
    const lean = diving ? 1 - pull : ease(wind, 0.58, 0.98)
    const cock = reduced ? 0 : Math.sin(Math.PI * ease(wind, 0, 0.85))
    const roll = 0.11 * bob * (1 - lean) - side * (0.53 * cock - 0.16 * lean)
    const born = !reduced && g.boss.active ? (f.seen < 0 ? 0 : ease(g.tick - f.seen, -1, 20)) : 1
    // Keep the boss, floor lanes and sockets visible between two summons.
    const bodyScale = g.boss.active ? (captain ? 1.23 : 0.82) : captain ? 1.57 : rank === 1 ? 1.11 : 1.08
    let size = f.size * bodyScale * born * (1 - ease(ahead, 26, 43))
    let yaw = Math.atan2(f.dir.x, -f.dir.z)
    if (f.state === 'windup') yaw *= ease(wind, 0, 0.46)
    if (f.state === 'stun') yaw *= 1 - ease(age, 0, 36)
    let pitch = -0.37 - 0.32 * cock + (captain ? 0.56 : 0.29) * lean - 0.25 * pull
    let bank = roll
    let squash = reduced ? 0 : 0.14 * cock - 0.18 * Math.sin(Math.PI * plunge)
    let flap = 0.77 + 0.18 * bob + 0.55 * cock - 0.72 * lean + 0.5 * pull
    const b = g.boss
    const height = p.y + (b.lift ? b.elevation(p.x - b.center.x, p.z - b.center.z) : 0)
    at.set(p.x, height + bob * 0.117 * (1 - lean), -p.z)

    if (!captain && !b.active && !f.dead) bank += formUp(g, f, at, age, reduced)

    if (f.dead) {
      // Throw the actual victim out of the racing line. The vanes lag the
      // roll and the body squashes for the first few frames of contact.
      const u = hit / duration
      const fling = f.crashed ? 0.58 : 1
      const dx = (captain ? 14 : rank === 1 ? 9.4 : 25.6) * side
      const dy = (captain ? 18 : rank === 1 ? 15.2 : 5.9) * fling
      const dz = captain ? 11.6 : rank === 1 ? 7 : 12
      const travel = drift(rank, hit)
      at.x += dx * travel
      at.y += (dy - 19 * hit) * hit
      at.z -= dz * hit
      size *= 1 - ease(u, 0.4, 1)
      squash = -0.36 * (1 - ease(hit, 0.01, 0.09))
      // Hold the crossed eyes just long enough to read before tumbling.
      const turn = Math.max(0, hit - (rank === 1 ? 0.147 : 0.105))
      if (captain) bank += side * (hit * 4 + turn * 13)
      else bank = bank * (1 - ease(hit, 0, 0.06)) + side * (hit * 1.14 + turn * (rank === 2 ? 24 : 13))
      pitch = lerp(pitch, -0.48, ease(hit, 0, 0.065)) - turn * (rank === 2 ? 3 : 12)
      yaw = yaw * (1 - ease(hit, 0, 0.09)) + side * turn * (rank === 1 ? 21 : 6)
      flap = 0.63 + 0.64 * Math.cos(hit * 26)
      if (hit < 0.19 && !f.crashed) {
        const d = (captain ? 4.45 : 2.75) * ease(hit, -0.04, 0.08)
        part.makeScale(d, 1, 1).setPosition(p.x, height, -p.z)
        this.cue(3 + rank, hit / 0.19, 1)
      }
      if (!low && hit < 0.36) {
        const length = Math.min(hit, 0.11)
        path.set(
          dx * (drift(rank, hit - length) - travel),
          (19 * (2 * hit - length) - dy) * length,
          dz * length,
        )
        part
          .makeBasis(right, up, path)
          .scale(scale.set(0.21, 1, 1))
          .setPosition(at)
        this.cue(2, 1, 1 - hit / 0.36)
      }
    } else if (captain && (wind > 0 || (diving && age < diveTicks + 8))) {
      const locked = diving || reduced ? 1 : ease(wind, 0.2, 0.92)
      const alpha = diving ? 1 - ease(age, diveTicks - 4, diveTicks + 8) : ease(wind, 0, 0.18)
      // The centre of a painted ring can sit beside a rising plate. Clear
      // the high lip too so the whole sight remains visible.
      let floor = mark.y
      if (b.lift) {
        const x = mark.x - b.center.x,
          z = mark.z - b.center.z
        floor += Math.max(
          b.elevation(x, z),
          b.elevation(x - 1.3, z),
          b.elevation(x + 1.3, z),
          b.elevation(x, z - 1.3),
          b.elevation(x, z + 1.3),
        )
      }
      part.makeRotationX(-Math.PI / 2 + slope).scale(scale.set(3.55, 3.55, 1))
      part.setPosition(mark.x, floor + 0.112, -mark.z)
      this.cue(0, locked, alpha)
      if (!low && !diving) {
        path.set(mark.x - at.x, floor + 0.14 - at.y, -mark.z - at.z)
        part
          .makeBasis(right, up, path)
          .scale(scale.set(0.11, 1, 1))
          .setPosition(at)
        this.cue(1, locked, alpha)
      }
    }
    pose.makeRotationFromEuler(rotation.set(pitch, yaw, bank, 'YXZ'))
    pose.scale(scale.set(size * (1 - squash * 0.55), size * (1 + squash), size)).setPosition(at)
    const city = this.variants.get(g.level)
    const shape = city ?? rank * 2
    const snapper = city === undefined && rank === 1
    const [gap, liftY, wide, tall, tilt] = optics[g.level]
    const visor = city !== undefined ? 0.614 : captain ? 0.605 : 0.556
    this.rig.place(shape, pose)

    const jets = diving && !f.dead && !low && !reduced && plunge > 0 && pull < 1
    if (jets) {
      // Sample the previous pose too so a wake follows the bank or vault.
      if (!captain && !b.active && age <= diveTicks) {
        path.set(f.previous.x, f.previous.y, -f.previous.z)
        formUp(g, f, path, age - 1, reduced)
        path.sub(at)
      } else path.set(f.previous.x - p.x, f.previous.y - p.y, p.z - f.previous.z)
      path.multiplyScalar(Math.min(age, 17)).clampLength(0, captain ? 5 : 3)
    }
    const blink = reduced ? 0 : Math.pow(Math.max(0, Math.cos(phase * 0.36)), 110)
    if (snapper && !f.dead) {
      part.makeScale(1 + 0.18 * lean, (1 - 0.55 * lean) * (1 - blink * 0.84), 1)
      part.setPosition(-0.078 * Math.tanh(p.x - g.p.x) * (1 - lean), 0.09, 0.509)
      this.rig.place(6, part.premultiply(pose))
    }
    for (const s of sides) {
      if (jets) {
        if (captain) this.nozzle.set(s * 0.631, -0.354, -0.05)
        else this.nozzle.set(s * (rank === 1 ? 0.145 : 0.326), 0, -0.63)
        this.nozzle.applyMatrix4(pose)
        part
          .makeBasis(right, up, path)
          .scale(scale.set(captain ? 0.29 : 0.16, 1, 1))
          .setPosition(this.nozzle)
        this.cue(2, captain ? 0.52 : rank === 1 ? 0.89 : -1, 1 - pull)
      }
      if (snapper) {
        // Wind the jaws open, hold them there and snip just before contact.
        const open = f.dead
          ? 0.05 + 0.98 * ease(hit, 0.035, 0.117) + 0.25 * Math.sin(hit * 37)
          : 0.12 +
            (0.18 + bob * 0.092) * (1 - lean) +
            0.81 * (diving ? 1 - ease(plunge, 0.46, 0.8) : ease(wind, 0.08, 0.56))
        part.makeRotationY(s === 1 ? -0.14 : Math.PI + 0.14)
        part.multiply(this.temp.makeRotationZ(open))
        part.setPosition(s * 0.48, 0.014, 0.249).premultiply(pose)
      } else {
        // Skates sweep their tips back into a dart on the approach.
        const sweep = captain
          ? 0.33 + lean
          : f.dead
            ? 1.22 - 1.07 * ease(hit, 0.018, 0.109)
            : 0.51 - 0.4 * cock + 0.74 * lean
        let lift = captain
          ? flap
          : f.dead
            ? -0.5 * Math.sin(hit * 23)
            : 0.23 * bob - 0.24 * lean + 0.39 * cock
        if (city !== undefined && !reduced && !f.dead) {
          const beat = wingBeat(g.level, phase, s)
          const sail = g.level === 'blackwell' ? beat : beat * (1 - lean)
          lift += sail - (captain ? 0.38 + 0.18 * bob : 0.23 * bob) * (1 - lean)
        }
        part.makeRotationY(s === 1 ? sweep : Math.PI - sweep)
        part.multiply(this.temp.makeRotationZ(lift))
        part.setPosition(s * (captain ? 0.52 : 0.417), captain ? 0.15 : 0, -0.023).premultiply(pose)
      }
      this.rig.place(shape + 1, part)
      if (snapper) {
        if (!f.dead) continue
        part.makeRotationZ(s * 0.79).scale(scale.set(1.81, 0.64, 1))
        part.setPosition(0, 0.09, 0.514)
        this.eyes.setMatrixAt(this.eyes.count, part.premultiply(pose))
        this.eyes.setColorAt(this.eyes.count++, this.color.setRGB(2.45, 1.48, 0.15))
        continue
      }
      if (!captain && !f.dead) {
        part
          .makeRotationZ(s * lerp(tilt, 0.51, lean))
          .scale(scale.set(wide, lerp(tall * 0.84, 0.65, lean) * (1 - blink * 0.75), 1))
        part.setPosition(s * gap, liftY, visor).premultiply(pose)
        this.eyes.setMatrixAt(this.eyes.count, part)
        this.eyes.setColorAt(this.eyes.count++, this.color.setRGB(2.4, 0.71, 1.41))
        continue
      }
      // The captain's gold feelers stand up on the wind-up and trail on the dive.
      if (captain) {
        const curl = 0.61 + 0.23 * cock + 0.11 * bob
        part.makeRotationZ(s * curl).premultiply(this.temp.makeRotationX(-0.49 - 0.8 * lean))
        part
          .setPosition(0.115 * s, city !== undefined && g.level === 'pascal' ? 0.301 : 0.477, 0.195)
          .premultiply(pose)
        this.temp
          .makeScale(1.43, 0.43, 2)
          .setPosition(0.171 * s, 0, 0)
          .premultiply(part)
        this.eyes.setMatrixAt(this.eyes.count, this.temp)
        this.eyes.setColorAt(this.eyes.count++, this.color.setRGB(1.5, 0.43, 0.015))
        this.temp
          .makeScale(0.47, 0.75, 3)
          .setPosition(0.37 * s, 0, 0)
          .premultiply(part)
        this.eyes.setMatrixAt(this.eyes.count, this.temp)
        this.eyes.setColorAt(this.eyes.count++, this.color.setRGB(2.4, 1.58, 0.44))
      }
      this.color.setRGB(2.4, captain ? 1.37 : 0.57 + lean * 0.89, 0.06)
      for (let i = 0; i < (f.dead ? 2 : 1); i++) {
        const angle = f.dead ? (i ? -0.8 : 0.8) : s * lerp(tilt, 0.56, lean)
        const height = f.dead ? 0.49 : lerp(tall * (1 - 0.79 * blink), 0.72, lean)
        part.makeRotationZ(angle).scale(scale.set(f.dead ? 0.89 : wide, height, 1))
        part.setPosition(s * gap, liftY, visor).premultiply(pose)
        this.eyes.setMatrixAt(this.eyes.count, part)
        this.eyes.setColorAt(this.eyes.count++, this.color)
      }
    }
  }
}
