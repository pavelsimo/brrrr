import { CatmullRomCurve3, MathUtils, PerspectiveCamera, Vector3 } from 'three'
import { HZ, type Point } from './course.ts'
import { levels, type Waypoint } from './levels.ts'
import { Game } from './sim.ts'

// Ramp speed up and down over the first and last fifths of the tour.
function distanceFraction(p: number) {
  const ramp = 0.2
  if (p < ramp) return p ** 2 / (2 * ramp * (1 - ramp))
  if (p > 1 - ramp) return 1 - (1 - p) ** 2 / (2 * ramp * (1 - ramp))
  return (p - ramp / 2) / (1 - ramp)
}

export class Flythrough {
  readonly preview: Game
  readonly seconds: number
  private startBots: Point[]
  private elapsed = 0
  private framed = false
  private camera = new PerspectiveCamera()
  private path = new CatmullRomCurve3()
  private direction = new CatmullRomCurve3()

  constructor(game: Game) {
    const { course } = game
    this.preview = new Game(game.level)
    this.startBots = game.encounters.bots.map((bot) => bot.p)
    this.seconds = Math.min(5.5, course.flythrough.seconds * 0.65)
    const landmarks = [...course.terrain, ...this.preview.lifts]
    const shots: Waypoint[] = [{ at: 'dispatch', side: -4 }, ...course.flythrough.via]
    for (const { at, side = 0, height = 9, back = 15 } of shots) {
      const point = typeof at === 'string' ? landmarks.find((s) => s.id === at) : at
      if (!point) throw new Error(`Unknown flythrough landmark on ${course.name}: ${at}`)
      this.path.points.push(new Vector3(point.x + side, point.y + height, back - point.z))
      this.direction.points.push(new Vector3(-side, 1 - height, -back).normalize())
    }
    this.advance(0)
  }

  get opening() {
    return Math.min(1.35, this.seconds * 0.16)
  }
  get progress() {
    return Math.min(1, this.elapsed / this.seconds)
  }

  advance(dt: number) {
    this.elapsed += dt
    // Animate obstacles on a private timeline that reaches the starting phase at handoff.
    const ticks = (this.progress - 1) * this.seconds * HZ
    const g = this.preview
    g.lifts = g.course.lifts(ticks)
    g.encounters.advance(ticks, g.lifts)
    // The idle formation can differ from the first running frame.
    const settle = MathUtils.smoothstep(ticks, -0.5 * HZ, 0)
    for (const [i, { p }] of g.encounters.bots.entries()) {
      p.x = MathUtils.lerp(p.x, this.startBots[i].x, settle)
      p.y = MathUtils.lerp(p.y, this.startBots[i].y, settle)
    }
  }

  cameraFor(chase: PerspectiveCamera) {
    // Capture the real spawn framing once. The gameplay camera remains untouched, even on skip.
    if (!this.framed) {
      this.framed = true
      this.path.arcLengthDivisions = 1000
      this.path.points.push(chase.position.clone())
      this.direction.points.push(chase.getWorldDirection(new Vector3()))
    }
    const camera = this.camera.copy(chase, false)
    if (this.elapsed < this.opening) {
      // A low reverse shot across the crew, then a cut to the route.
      const id = levels.indexOf(this.preview.level)
      const u = this.elapsed / this.opening
      const { x, y, z } = this.preview.p
      const side = id % 2 ? 1 : -1
      camera.position.set(
        x + side * (2.9 + 0.32 * (id % 3) - 3.4 * u),
        y + 1.25 + (id % 4) * 0.43 + 0.64 * u,
        -z - 4.6 - 0.42 * (id % 3) + u,
      )
      camera.lookAt(x, y + 0.8, -z)
      return camera
    }
    const progress = (this.elapsed - this.opening) / (this.seconds - this.opening)
    // Share an arc-length parameter so short gaps between landmarks don't slow the shot down.
    const t = this.path.getUtoTmapping(distanceFraction(Math.min(1, progress)), 0)
    this.path.getPoint(t, camera.position)
    camera.lookAt(this.direction.getPoint(t).add(camera.position))
    // Look past overhead struts and bank gently into the moving skyline.
    // Settle all the way back onto the live lens before the handoff.
    const wide = 1 - MathUtils.smoothstep(this.progress, 0.76, 1)
    camera.near = MathUtils.lerp(chase.near, 5.2, wide)
    camera.rotateX(0.134 * wide)
    camera.rotateZ(0.044 * wide * Math.sin(this.progress * Math.PI * 3))
    camera.updateProjectionMatrix()
    return camera
  }
}
