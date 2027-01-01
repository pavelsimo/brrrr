import * as T from 'three'
import type { View } from '../view.ts'
import type { Launch } from './entrance.ts'
import { crew, cut, launch, duration, path, pose } from './trajectory.ts'
import { Effects } from './effects.ts'

const { smoothstep } = T.MathUtils

// Only pose the real meshes between the normal spawn update and the draw.
// The simulation, collision bodies, camera and the player's recording stay put.
export class LaunchView {
  private launchFX: Effects

  constructor(scene: T.Scene) {
    this.launchFX = new Effects(scene)
  }
  private hiddenHalos: T.Sprite[] = []
  private landing = new T.Vector3()
  private local = new T.Vector3()
  private matrix = new T.Matrix4()
  private scale3 = new T.Vector3()
  private attitude = new T.Quaternion()
  private turn = new T.Quaternion()
  private angles = new T.Euler()

  update(view: View, shot?: Launch, lens?: T.PerspectiveCamera) {
    const close = shot && shot.progress * duration < cut
    if (close && !this.hiddenHalos.length) {
      for (const pilot of [view.hero, view.actors.pupil]) {
        pilot.traverseVisible((part) => {
          if (part instanceof T.Sprite) this.hiddenHalos.push(part)
        })
      }
      for (const halo of this.hiddenHalos) halo.visible = false
    } else if (!close && this.hiddenHalos.length) {
      for (const halo of this.hiddenHalos) halo.visible = true
      this.hiddenHalos.length = 0
    }
    this.launchFX.root.visible = !!shot
    if (!shot || !lens) return
    const t = shot.progress * duration
    const home = shot.origin
    const fx = this.launchFX
    fx.start(t, home)
    for (let i = 0; i < crew.length; i++) {
      const actor = i === 0 ? view.hero : i === 4 ? view.actors.pupil : undefined
      if (actor) {
        this.landing.copy(actor.position)
        this.attitude.copy(actor.quaternion)
        this.scale3.copy(actor.scale)
      } else {
        view.lanes.getMatrixAt(i - 1, this.matrix)
        this.matrix.decompose(this.landing, this.attitude, this.scale3)
      }
      this.landing.sub(home)
      const p = pose(i, t)
      path(this.local, i, t, this.landing)
      this.local.y += p.bounce
      fx.flight(i, t, this.landing, lens, p)
      this.local.add(home)
      if (i === 0) {
        view.hull.rotation.z += p.roll
        view.hull.rotation.x += p.tilt
        view.glow.position.copy(this.local)
        view.glow.position.y += 0.36
        view.glow.intensity += 4 * smoothstep(p.age, -0.42, 0) * (1 - smoothstep(p.impact, 0, 0.24))
        view.shadow.position.copy(this.local)
        view.shadow.position.y = home.y + 0.074 + (p.u < 0.5 ? launch.y : 0)
        view.shadow.material.opacity *= 1 - smoothstep(Math.sin(p.u * Math.PI), 0, 0.41)
        if (view.eye)
          view.eye.scale.y *= 1 - 0.88 * smoothstep(t, 0.39, 0.45) * (1 - smoothstep(t, 0.45, 0.54))
      }
      const yaw = i === 0 ? -0.41 : Math.PI - 0.41
      this.turn.setFromEuler(this.angles.set(i === 0 ? 0 : p.tilt, yaw, i === 0 ? 0 : p.roll, 'YXZ'))
      this.attitude.slerp(this.turn, p.facing)
      const squash = 1 + p.stretch
      this.scale3.x /= Math.sqrt(squash)
      this.scale3.y *= squash
      this.scale3.z /= Math.sqrt(squash)
      if (actor) {
        actor.position.copy(this.local)
        actor.scale.copy(this.scale3)
        actor.quaternion.copy(this.attitude)
      } else {
        this.matrix.compose(this.local, this.attitude, this.scale3)
        view.lanes.setMatrixAt(i - 1, this.matrix)
      }
    }
    view.lanes.instanceMatrix.needsUpdate = true
    view.exhaust.clear()
  }
}
