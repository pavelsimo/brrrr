import * as T from 'three'
import { poison } from './chase.ts'
import { HZ } from './course.ts'
import { localLights } from './geometry.ts'
import type { Game } from './sim.ts'
import { Venom } from './venom.ts'

const { smoothstep } = T.MathUtils

function articulate(asset: T.Group) {
  const body = asset.getObjectByName('Toxhop')!
  const part = (name: string) => body.getObjectByName(name)!
  body.traverse((obj) => {
    if (obj instanceof T.Mesh) {
      obj.material.side = T.FrontSide
      obj.material.onBeforeCompile = localLights
    }
  })
  return {
    body,
    head: part('Mask'),
    jaw: part('Jaw'),
    sac: part('GularSac'),
    legs: ['L', 'R'].map((id, i) => ({
      sign: i ? 1 : -1,
      thigh: part('Spring' + id),
      arm: part('Arm' + id),
      wrist: part('Wrist' + id),
      eye: part('Lens' + id),
    })),
  }
}

export class Toxhop {
  private group = new T.Group()
  private rig?: ReturnType<typeof articulate>
  private mouth = new T.Vector3()
  private venom = new Venom(this.group)

  constructor(scene: T.Scene) {
    this.group.visible = false
    scene.add(this.group)
  }

  install(asset: T.Group) {
    this.rig = articulate(asset)
    this.group.add(this.rig.body)
  }

  update(g: Game, p: T.Vector3, reduced: boolean, low: boolean) {
    const { active, escape, entryZ } = g.chase
    const run = active ?? escape?.run
    const exit = escape ? (g.tick - escape.tick) / HZ : 0
    this.group.visible = run?.pursuer === 'Toxhop' && (!!active || (!reduced && exit < 0.66))
    if (!run || !this.group.visible) return
    const z = -p.z
    const gap = g.chase.gap(g)
    const dist = Math.max(0, z - entryZ)
    const t = reduced ? 0 : dist / run.speed
    // One large entry bound, then shorter bounds between spits. Fold
    // the hind legs as the hands plant and the vocal sac takes a breath.
    const entry = reduced ? 0 : 1 - smoothstep(dist, 0, 4.35)
    const phase = (t * 1.51 + 0.54) % 1
    const hop = reduced ? 0 : Math.max(0, Math.sin(phase * Math.PI * 1.56))
    const lunge = smoothstep(exit, 0, 0.26)
    const miss = smoothstep(exit, 0.23, 0.66)
    let fill = 0,
      spit = 0
    if (!reduced) {
      fill = entry
      spit = smoothstep(dist, 0.65, 2.6) * (1 - smoothstep(dist, 3.15, 5.4))
      for (const q of run.shots) {
        const d = q.z - z - poison.descent
        fill = Math.max(fill, (1 - smoothstep(d, 0, 5)) * smoothstep(d, -2.1, 0))
        spit = Math.max(spit, (1 - smoothstep(d, 0, 1.7)) * smoothstep(d, -4, -1))
      }
    }
    // The hit areas render independently while the course model loads.
    this.mouth.set(run.x, run.y + 3.55, -z + gap)
    if (this.rig) {
      const { body, head, jaw, sac, legs } = this.rig
      body.position.set(
        run.x + 0.76 * Math.sin(t * 2.7),
        run.y + entry * 1.8 + hop * 1.24 + 1.7 * lunge - 11 * miss,
        -z + gap + 4.2 + entry * 2.8 - 5.6 * lunge,
      )
      body.scale.y = 1 - 0.095 * (1 - hop) * (reduced ? 0 : 1) + 0.085 * fill
      body.rotation.set(
        -0.11 * entry + 0.07 * hop + 0.16 * lunge - 0.46 * miss,
        0,
        0.035 * Math.sin(6 * t) - 0.38 * miss,
      )
      head.rotation.x = 0.11 * spit - 0.055 * fill
      head.rotation.y = -0.061 * (p.x - body.position.x)
      jaw.rotation.x = -0.11 - 0.39 * spit - 0.22 * lunge
      sac.scale.set(1 + 0.18 * fill, 1 + 0.26 * fill - 0.21 * spit, 1 + 0.27 * fill)
      for (const { sign, arm, wrist, thigh, eye } of legs) {
        thigh.rotation.z = sign * (0.42 * hop + 0.17 * entry - 0.6 * miss)
        arm.rotation.x = 0.38 * entry - 0.43 * hop + 0.51 * lunge
        arm.rotation.z = sign * (0.24 * hop + 0.22 * entry + 0.65 * miss)
        wrist.rotation.x = 0.65 * hop - 0.27 * entry - 0.31 * lunge
        eye.rotation.y = -0.043 * (p.x - body.position.x)
      }
      jaw.localToWorld(this.mouth.set(0, 0.15, -2.78))
    }
    this.venom.update(g, run, z, this.mouth, exit, reduced, low)
  }

  frame(camera: T.PerspectiveCamera) {
    if (!this.group.visible || !this.rig) return
    this.rig.body.visible = camera.position.z < this.rig.body.position.z - 5
  }
}
