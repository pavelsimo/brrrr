import * as T from 'three'
import { HZ } from './course.ts'
import { diveTicks, diveWindup, type Foe } from './foes.ts'
import { bright } from './geometry.ts'
import type { Game } from './sim.ts'
import { diveSignals } from './threat-signals.ts'

const capacity = 20
const { smoothstep: ease, lerp } = T.MathUtils
const up = new T.Vector3(0, 1, 0)
const right = new T.Vector3(1, 0, 0)
const sides = [-1, 1]

// Every Miss, including the ones tumbling off the course, shares one
// instanced rig. Pose from simulation time so seeking doesn't reset a trail.
export class CacheMisses {
  private shells: T.InstancedMesh
  private vanes: T.InstancedMesh
  private eyes = new T.InstancedMesh(new T.BoxGeometry(0.255, 0.159, 0.04), bright(0xffffff), capacity * 8)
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

  constructor(root: T.Group, body: T.Mesh, wing: T.Mesh) {
    this.shells = new T.InstancedMesh(body.geometry, body.material, capacity)
    this.vanes = new T.InstancedMesh(wing.geometry, wing.material, capacity * 2)
    this.batches = [this.shells, this.vanes, this.eyes, this.signals]
    for (const mesh of this.batches) {
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.visible = false
      root.add(mesh)
    }
  }

  begin() {
    for (const mesh of this.batches) mesh.count = 0
  }

  finish() {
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
    if (ahead >= 43 || ahead < -12 || this.shells.count >= capacity) return
    if (f.dead && (reduced || hit > 0.64 || (low && hit > 0.32))) return

    const { at, pose, part, scale, path, rotation } = this
    const phase = slot * 1.77 + f.spec.z * 0.4 + (g.tick / HZ) * 7
    const bob = reduced ? 0 : Math.sin(phase)
    const lean = diving ? 1 - pull : ease(wind, 0.58, 0.98)
    const cock = reduced ? 0 : Math.sin(Math.PI * ease(wind, 0, 0.85))
    const roll = 0.11 * bob * (1 - lean) - side * (0.53 * cock - 0.16 * lean)
    const born = !reduced && g.boss.active && f.seen >= 0 ? ease(g.tick - f.seen, -1, 20) : 1
    // Keep the boss, floor lanes and sockets visible between two summons.
    const bodyScale = g.boss.active ? (captain ? 1.23 : 0.82) : captain ? 1.57 : 1.03
    let size = f.size * bodyScale * born * (1 - ease(ahead, 26, 43))
    let yaw = Math.atan2(f.dir.x, -f.dir.z)
    if (f.state === 'windup') yaw *= ease(wind, 0, 0.46)
    if (f.state === 'stun') yaw *= 1 - ease(age, 0, 36)
    let pitch = -0.37 - 0.32 * cock + 0.56 * lean - 0.25 * pull
    let bank = roll
    let squash = reduced ? 0 : 0.14 * cock - 0.18 * Math.sin(Math.PI * plunge)
    let flap = 0.77 + 0.18 * bob + 0.55 * cock - 0.72 * lean + 0.5 * pull
    const b = g.boss
    const height = p.y + (b.lift ? b.elevation(p.x - b.center.x, p.z - b.center.z) : 0)
    at.set(p.x, height + bob * 0.117 * (1 - lean), -p.z)

    if (f.dead) {
      // Throw the actual victim out of the racing line. The vanes lag the
      // roll and the body squashes for the first few frames of contact.
      const u = hit / (low ? 0.32 : 0.64)
      const fling = f.crashed ? 0.58 : 1
      const dx = (captain ? 14 : 9 + 1.7 * rank) * side
      const dy = (captain ? 18 : 10 + 2.45 * rank) * fling
      const dz = 9 + (slot + 2) * 1.3
      at.x += dx * hit
      at.y += (dy - 19 * hit) * hit
      at.z -= dz * hit
      size *= 1 - ease(u, 0.4, 1)
      squash = -0.36 * (1 - ease(hit, 0.01, 0.09))
      // Hold the crossed eyes just long enough to read before tumbling.
      const turn = Math.max(0, hit - 0.105)
      bank += side * (hit * 4 + turn * (13 + 2 * slot))
      pitch = lerp(pitch, -0.48, ease(hit, 0, 0.065)) - turn * (12 - slot)
      yaw = yaw * (1 - ease(hit, 0, 0.09)) + side * turn * 6
      flap = 0.63 + 0.64 * Math.cos(hit * 26)
      if (hit < 0.19 && !f.crashed) {
        const d = (captain ? 4.7 : 3.2) * ease(hit, -0.04, 0.08)
        part.makeScale(d, 1, 1).setPosition(p.x, height, -p.z)
        this.cue(3, hit / 0.19, 1)
      }
      if (!low && hit < 0.36) {
        const length = Math.min(hit, 0.11)
        path.set(-dx, -dy + 19 * (2 * hit - length), dz).multiplyScalar(length)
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
          .scale(scale.set(0.065, 1, 1))
          .setPosition(at)
        this.cue(1, locked, alpha)
      }
    }
    pose.makeRotationFromEuler(rotation.set(pitch, yaw, bank, 'YXZ'))
    pose.scale(scale.set(size * (1 - squash * 0.55), size * (1 + squash), size)).setPosition(at)
    this.shells.setMatrixAt(this.shells.count++, pose)

    const jets = diving && !f.dead && !low && !reduced && plunge > 0 && pull < 1
    if (jets) {
      path.set(f.previous.x - p.x, f.previous.y - p.y, p.z - f.previous.z)
      path.multiplyScalar(Math.min(age, 17)).clampLength(0, captain ? 5 : 3)
    }
    const blink = reduced ? 0 : Math.pow(Math.max(0, Math.cos(phase * 0.36)), 110)
    for (const s of sides) {
      if (jets) {
        this.nozzle.set(s * 0.631, -0.354, -0.05).applyMatrix4(pose)
        part
          .makeBasis(right, up, path)
          .scale(scale.set(captain ? 0.29 : 0.16, 1, 1))
          .setPosition(this.nozzle)
        this.cue(2, captain ? 0.52 : 0, 1 - pull)
      }
      part.makeRotationY(s === 1 ? 0.33 + lean : Math.PI - 0.33 - lean)
      part.multiply(this.temp.makeRotationZ(flap))
      part.setPosition(s * 0.52, 0.15, -0.023).premultiply(pose)
      this.vanes.setMatrixAt(this.vanes.count++, part)
      // The captain's gold feelers stand up on the wind-up and trail on the dive.
      if (captain) {
        const curl = 0.61 + 0.23 * cock + 0.11 * bob
        part.makeRotationZ(s * curl).premultiply(this.temp.makeRotationX(-0.49 - 0.8 * lean))
        part.setPosition(0.115 * s, 0.477, 0.195).premultiply(pose)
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
        const angle = f.dead ? (i ? -0.8 : 0.8) : s * lerp(0.2, 0.52, lean)
        const height = f.dead ? 0.49 : 1.13 - 0.36 * lean - 0.83 * blink * (1 - lean)
        part.makeRotationZ(angle).scale(scale.set(f.dead ? 0.89 : 1, height, 1))
        part.setPosition(s * 0.215, -0.008, 0.605).premultiply(pose)
        this.eyes.setMatrixAt(this.eyes.count, part)
        this.eyes.setColorAt(this.eyes.count++, this.color)
      }
    }
  }
}
