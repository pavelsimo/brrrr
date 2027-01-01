import { CatmullRomCurve3, MathUtils, PerspectiveCamera, Vector3 } from 'three'
import { HZ, type Point } from './course.ts'
import { type Waypoint } from './levels.ts'
import { Game } from './sim.ts'

// Ramp speed up and down over the first and last fifths of the tour.
function distanceFraction(p: number) {
  const ramp = 0.2
  if (p < ramp) return p ** 2 / (2 * ramp * (1 - ramp))
  if (p > 1 - ramp) return 1 - (1 - p) ** 2 / (2 * ramp * (1 - ramp))
  return (p - ramp / 2) / (1 - ramp)
}

export class CoursePreview {
  readonly preview: Game
  private startBots: Point[]
  private elapsed = 0
  readonly seconds: number

  constructor(game: Game, seconds: number) {
    this.seconds = seconds
    this.preview = new Game(game.level)
    this.startBots = game.encounters.bots.map((bot) => bot.p)
    this.advance(0)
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
}

export class Flythrough extends CoursePreview {
  private framed = false
  private camera = new PerspectiveCamera()
  private path = new CatmullRomCurve3()
  private direction = new CatmullRomCurve3()

  constructor(game: Game) {
    const { course } = game
    super(game, Math.min(5.5, course.flythrough.seconds * 0.65))
    const landmarks = [...course.terrain, ...this.preview.lifts]
    const shots: Waypoint[] = [{ at: 'dispatch', side: -4 }, ...course.flythrough.via]
    for (const { at, side = 0, height = 9, back = 15 } of shots) {
      const point = typeof at === 'string' ? landmarks.find((s) => s.id === at) : at
      if (!point) throw new Error(`Unknown flythrough landmark on ${course.name}: ${at}`)
      this.path.points.push(new Vector3(point.x + side, point.y + height, back - point.z))
      this.direction.points.push(new Vector3(-side, 1 - height, -back).normalize())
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
    const progress = this.progress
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
