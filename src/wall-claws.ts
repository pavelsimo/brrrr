import * as T from 'three'
import { ArmourBatch } from './armour-batch.ts'
import type { Grip } from './chase.ts'
import { beamPhase, live, type Beam } from './hazards.ts'
import type { Game } from './sim.ts'

const { smoothstep: ease, lerp } = T.MathUtils
const sides = [-1, 1]
const glintAngles = [0.24, 1.81]
const maxRunup = 24
const clearDeck = 3.35
const recovery = 6
const sparkCount = 9
const up = new T.Vector3(0, 1, 0)
const part = new T.Matrix4(),
  joint = new T.Matrix4(),
  partFlip = new T.Matrix4().makeRotationX(Math.PI)
const shoulder = new T.Vector3(),
  elbow = new T.Vector3(),
  wrist = new T.Vector3()
const length = new T.Vector3()
const tooth = new T.Vector3()

// Braking holds the wind-up. A cut across the lane always finishes
// beneath the jump, even for a runner taking the very last coyote tick.
class Reach {
  extension = 0
  spread = 0
  tilt = 0
  x = 0
  y = 0
  slam = 0
  wind = 0
  glint = 0
  tracking = 0

  pose(d: number, paired: boolean, scoop: boolean, reduced: boolean, runup: number) {
    // Lengthen the anticipation where this hand has room. Hold the
    // actual cut in sync, even on the last asymmetric approach.
    const u = d < -6 ? -6 + (10 * (d + 6)) / (runup - 6) : d
    const advance = ease(u, -16, -12.4)
    const rise = ease(u, -13.1, -8.7)
    const drop = ease(d, 0.63, clearDeck)
    const arm = rise * (1 - drop)
    const swing = ease(d, -6.12, -1.43)
    const pinch = ease(d, -3.93, -1.68)
    const open = ease(u, -12.1, -8.4) * (1 - pinch)
    const wind = ease(u, -12.6, -8.5) * (1 - swing)
    const pull = ease(u, -8.6, -5.9) * (1 - swing)
    const spring = reduced ? 0 : ease(d, -1.72, -0.84) * (1 - ease(d, -0.84, 0.89))
    // Withdraw laterally first. Sliding back toward the wall while the
    // wrist is still in the gap would sweep it through the takeoff deck.
    this.extension = advance * (1 - ease(d, clearDeck, recovery))
    this.wind = wind
    this.glint = reduced ? 0 : ease(d, -9.5, -7.65) * (1 - ease(d, -7.65, -5.8))
    this.slam = swing * (1 - ease(d, 1, 5.65))
    this.tracking = swing * arm
    this.x = lerp(10.15, 8.04, arm) - (paired ? 3.22 : 5.35) * this.tracking + pull * 0.87
    this.y =
      0.65 -
      4.1 * (this.extension - arm) -
      2.64 * swing * arm -
      spring * 0.37 +
      (reduced ? 0 : scoop ? 0.52 * wind + 0.81 * pull : 2.05 * wind - 0.57 * pull)
    this.tilt =
      -1.53 * (1 - arm) + (reduced ? 0 : scoop ? -0.31 * wind + 0.24 * pull : 0.33 * wind - 0.26 * pull)
    this.spread = 0.04 * (1 - arm) + (reduced ? 0.22 : 0.6) * open
  }

  // Continue straight from the last cut to the emitter posts. The
  // jaws close against the contacts and kick apart if the circuit trips.
  latch(g: Game, beam: Beam, last: number) {
    const d = g.p.z - beam.z
    const advance = ease(g.p.z - last, clearDeck, 7.6)
    const withdraw = ease(d, 1.5, 6.9)
    const dock = ease(d, -8.8, -4.6) * (1 - ease(d, 0.1, 3.6))
    const phase = beamPhase(beam, g.tick)
    const charge =
      g.chase.shortedAt >= 0
        ? 1 - ease(g.tick - g.chase.shortedAt, 0, 14)
        : live(beam, g.tick)
          ? 1
          : 1 - ease(phase, 0.5, 0.59) + ease(phase, 0.82, 1)
    const contact = dock * charge
    // Swing up outside the lip before sliding the tips onto the contacts.
    this.x = lerp(10.15, beam.width / 2 + 5.94, dock) - 0.85 * contact * ease(dock, 0.91, 1)
    this.y = 0.65 - 4.1 * (1 - withdraw) + 4.84 * dock - 0.52 * contact
    this.tilt = -1.53 * (1 - dock)
    this.spread = lerp(0.04, 0.48, dock) - 0.45 * contact
    this.wind = dock - contact
    this.slam =
      1 - ease(g.p.z - last, 1, 5.65) + contact * 0.58 + 0.37 * ease(d, -3.4, 0) * (1 - ease(d, 0, 4.7))
    this.glint = 0
    this.tracking = 0
    return lerp(lerp(last, beam.z, advance), g.chase.z + 2.45, withdraw)
  }
}

// One batch for both linked arms, including the spray off their teeth.
export class WallClaws {
  private batch: ArmourBatch
  private reach = new Reach()
  surge = 0
  wind = 0
  lean = 0

  constructor(root: T.Group, parts: T.BufferGeometry[], material: T.Material) {
    // Per hand: two blades, wrist, elbow, two cylinders, collar. The
    // glint and the impact sparks never occupy the batch together.
    this.batch = new ArmourBatch(root, parts, material, 2 * (7 + sparkCount))
  }

  private cylinder(id: number, a: T.Vector3, b: T.Vector3) {
    const span = a.distanceTo(b)
    part.identity().lookAt(b, a, up)
    if (id === 3 && span > 3) {
      // The collar travels with the ram, then settles against the stop.
      const stroke = Math.min(1, (span - 3) / 3)
      part.setPosition(length.lerpVectors(b, a, (1.3 + 2.7 * stroke) / span))
      this.batch.place(6, part)
    }
    part.scale(length.set(1, 1, span))
    part.setPosition((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)
    this.batch.place(id, part)
  }

  update(g: Game, reduced: boolean, low: boolean) {
    const c = g.chase.active
    const batch = this.batch
    batch.begin()
    this.surge = this.lean = this.wind = 0
    if (!c) return batch.finish()
    // Both arms aim under 07's line. Using the same offset for both
    // hinges keeps the tips apart even during a hard swerve.
    const aim = 1.87 * Math.tanh((g.p.x - c.x) * 0.45)
    const last = c.grips[c.grips.length - 1].z
    for (const side of sides) {
      let target: Grip | undefined
      let d = -maxRunup,
        scoop = false,
        previous = -Infinity,
        runup = maxRunup
      // The free hand can start winding up while its partner recovers.
      for (let i = 0; i < c.grips.length; i++) {
        const grip = c.grips[i]
        if (grip.side && grip.side !== side) continue
        const delta = g.p.z - grip.z
        if (delta >= recovery) {
          previous = grip.z
          continue
        }
        runup = Math.min(maxRunup, grip.z - previous - recovery)
        if (delta <= -runup) break
        target = grip
        d = delta
        scoop = i === 1 || i === 3
        break
      }
      const q = this.reach
      let z = g.chase.z + 2.45
      if (g.p.z >= last + clearDeck) {
        z = q.latch(g, c.terminal, last)
      } else {
        q.pose(d, target?.side === 0, scoop, reduced, runup)
        if (target) z = lerp(z, target.z, q.extension)
      }
      this.surge = Math.max(this.surge, q.slam)
      this.wind = Math.max(this.wind, q.wind)
      this.lean += side * (q.wind - q.slam)
      const flex = reduced ? 0 : q.wind * Math.sin(g.tick * 0.089 + side)
      // Keep the folded claw clear of the piston. Dip the elbow on the
      // way up, then carry its momentum past the wrist on the downstroke.
      const lift = reduced ? 0 : -1.65 * q.wind + 1.84 * q.slam
      shoulder.set(c.x + side * 10.74, c.y + 1.54, -g.chase.z)
      elbow.set(c.x + side * Math.max(q.x + 2.31, 12.46), c.y + q.y + lift, -z)
      wrist.set(c.x + side * q.x + aim * q.tracking, c.y + q.y + 0.12 * flex, -z)
      this.cylinder(3, shoulder, elbow)
      this.cylinder(4, elbow, wrist)
      batch.place(2, part.makeTranslation(elbow.x, elbow.y, elbow.z))
      joint.makeRotationY(side < 0 ? 0 : Math.PI).setPosition(wrist)
      joint.multiply(part.makeRotationZ(q.tilt))
      batch.place(1, joint)
      for (const sign of sides) {
        part.makeRotationZ((q.spread + 0.045 * flex) * sign)
        if (sign < 0) part.multiply(partFlip)
        batch.place(0, part.premultiply(joint))
        if (sign > 0 && !low && q.glint > 0) {
          tooth.set(4.49, 0.15, -side * 0.59).applyMatrix4(part)
          for (const a of glintAngles) {
            part.makeRotationZ(a).setPosition(tooth)
            part.scale(length.set(0.081, a < 1 ? 0.84 : 0.56, 0.081).multiplyScalar(q.glint))
            batch.place(5, part)
          }
        }
      }
      if (target && !reduced && !low && d >= -1.73 && d < 4.6) {
        const t = (d + 1.73) / 6.33
        for (let i = 0; i < sparkCount; i++) {
          const a = i * 2.4 + side * 0.51
          const v = 2.3 + (i % 3) * 0.72
          const x = c.x + aim + side * ((target.side ? -0.86 : 1.1) + v * Math.cos(a) * t)
          const y = c.y - 1.27 + t * (9 + 2.1 * Math.sin(a) - 7 * t)
          part.makeRotationZ(-side * Math.cos(a) * (0.32 + t))
          const size = 1 - t * t
          part.scale(length.set(0.073 * size, 0.43 * size, 0.077 * size))
          batch.place(5, part.setPosition(x, y, -target.z + 0.54 * Math.sin(a)))
        }
      }
    }
    batch.finish()
  }
}
