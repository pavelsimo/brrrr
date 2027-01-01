import * as T from 'three'
import { CoursePreview } from '../flythrough.ts'
import type { Game } from '../sim.ts'
import { takeoff, cut, launch, duration, flight } from './trajectory.ts'

const { smoothstep, lerp } = T.MathUtils
// Reuse the game's private preview clock, pause, skip and reduced-motion handling.
export class Launch extends CoursePreview {
  readonly origin: T.Vector3
  private readonly lens = new T.PerspectiveCamera()
  private readonly aim = new T.Vector3()

  constructor(game: Game) {
    super(game, duration)
    this.origin = new T.Vector3(game.p.x, game.p.y, -game.p.z)
  }

  override advance(dt: number) {
    // Shader compilation on a cold course can otherwise eat the opening pose.
    super.advance(this.progress < 0.04 ? Math.min(dt, 0.05) : dt)
  }

  get caption() {
    return smoothstep(this.progress, 0.33, 0.41) * (1 - smoothstep(this.progress, 0.85, 0.96))
  }

  cameraFor(chase: T.PerspectiveCamera) {
    const t = this.progress * duration
    const cam = this.lens.copy(chase, false)
    const narrow = 1 - smoothstep(chase.aspect, 0.48, 1.52)
    if (t < cut) {
      const push = smoothstep(t, 0, takeoff)
      this.aim.copy(this.origin).add(launch)
      cam.position
        .copy(this.aim)
        .add(new T.Vector3(1.48 - 0.53 * push, 1.92 - 0.62 * push, -4.95 + 1.23 * push - 3.25 * narrow))
      this.aim.y += 0.88 - 0.2 * push
      this.aim.x += 0.04
      cam.lookAt(this.aim)
    } else {
      const u = (t - takeoff) / flight
      const follow = smoothstep(u, 0.16, 1.05)
      const settle = smoothstep(u, 0.68, 1.1)
      cam.position.set(7.85, 6.45, 17.4)
      cam.position.x -= 1.4 * narrow
      cam.position.z += narrow * 8.6
      cam.position.add(this.origin).lerp(chase.position, follow)
      cam.position.y += 1.75 * Math.sin(follow * Math.PI)
      const width = narrow * smoothstep(u, 0.18, 0.59) * (1 - smoothstep(u, 0.79, 1.14))
      cam.position.z += width * 4.8
      this.aim
        .set(lerp(-2.2, 0, follow), 3.38 + 1.6 * Math.sin(follow * Math.PI), lerp(6.6, 0, follow))
        .add(this.origin)
      this.aim.x -= width * 0.91
      cam.lookAt(this.aim)
      cam.quaternion.slerp(chase.quaternion, settle)
      cam.fov += (4 + 8 * narrow) * (1 - settle)
      cam.updateProjectionMatrix()
    }
    return cam
  }
}
