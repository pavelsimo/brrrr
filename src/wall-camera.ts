import * as T from 'three'
import { HZ } from './course.ts'
import type { Game } from './sim.ts'
import type { Level } from './levels.ts'

const { lerp, smoothstep, clamp, radToDeg } = T.MathUtils

// Spend 1.5 seconds facing the Wall, then give the steering view the
// same 12.7 m of clear runway at full speed, even on the fastest courses.
const hold = 0.3
const stretch = 5
const settled = 13.3

function sweepProgress(g: Game, z: number) {
  const { active, entryZ } = g.chase
  if (!active || entryZ - active.z > 4) return 1
  const start = entryZ + hold * active.speed
  return clamp((z - start) / (active.z + settled - start), 0, 1)
}

// Play the same safe stretch of deck at half speed. The two escape animations
// and the look back now take 1.3 seconds without carrying the shot into the lift.
function lookingBack(g: Game, reduced: boolean) {
  const { escape } = g.chase
  return !!escape && !reduced && !!g.ground && !g.ascending && g.tick - escape.tick < 0.65 * HZ
}

// Real time per simulation tick. The recorded run still uses fixed ticks.
export function wallTickLength(g: Game, reduced: boolean) {
  if (!g.chase.active) return lookingBack(g, reduced) ? 2 : 1
  if (reduced) return 1
  return 1 + (stretch - 1) * (1 - sweepProgress(g, g.p.z)) ** 2
}

// Mirror the crane move, vary how high it clears the intake, and give
// faster courses a longer view down the runway.
const shots: Partial<Record<Level, { side: number; lift: number; ahead: number }>> = {
  tesla: { side: 1, lift: 2.4, ahead: 6.2 },
  ampere: { side: -1, lift: 1.6, ahead: 6.8 },
  rubin: { side: 1, lift: 4.1, ahead: 6.5 },
  maxwell: { side: -1, lift: 3.6, ahead: 7 },
  turing: { side: 1, lift: 1.8, ahead: 7.1 },
  blackwell: { side: -1, lift: 2.8, ahead: 7.2 },
  ada: { side: 1, lift: 4.6, ahead: 7.4 },
}

// Use an independent lens: the ordinary follow camera keeps tracking the
// landing throughout the shot and is already in position when it cuts back.
export class WallCamera {
  private lens = new T.PerspectiveCamera()
  private target = new T.Vector3()
  private lean = 0
  blur = 0

  frame(g: Game, p: T.Vector3, base: T.PerspectiveCamera, reduced: boolean, dt: number) {
    this.blur = 0
    const { active, escape, entryZ } = g.chase
    const run = active ?? escape?.run
    const shot = shots[g.level]
    if (!run || !shot) {
      this.lean = 0
      return
    }
    const frog = run.pursuer === 'Toxhop'
    const bird = run.pursuer === 'Firehawk'
    const exit = escape ? (g.tick - escape.tick) / HZ : 0
    if (!active && !lookingBack(g, reduced)) return
    const lens = this.lens.copy(base, false)
    const aspect = Math.max(0.3, base.aspect)
    const portrait = clamp(0.63 / aspect, 1, 1.9)
    const x = p.x - run.x
    const { side, lift, ahead } = shot
    const t = g.tick / HZ
    if (!active) {
      // Track the pursuer as 07 clears the last shutter.
      const fall = smoothstep(exit, 0, 0.62)
      const impact = bird || frog ? 0 : Math.exp(-Math.abs(exit - 0.34) * 19)
      lens.position.set(p.x + side * (1.8 + fall), run.y + 3.3 + fall * 1.8 + impact * 0.22, p.z - 8.8)
      this.target.set(
        p.x - x * 0.24,
        run.y + (frog ? 2.68 - fall : bird ? 2.6 + fall * 1.6 : 1.45 - 0.82 * fall),
        p.z + 1.7,
      )
      lens.lookAt(this.target)
      lens.rotateZ(side * 0.017 * impact)
      lens.fov = Math.max(62 + 5 * fall, radToDeg(2 * Math.atan((frog ? 0.56 : 0.48) / aspect)))
    } else {
      const u = reduced ? 1 : sweepProgress(g, -p.z)
      // Integrate the quadratic tick length so the orbit eases in real time.
      const elapsed = u + ((stretch - 1) * (1 - (1 - u) ** 3)) / 3
      const turn = smoothstep(elapsed, 0, 1 + (stretch - 1) / 3)
      const push = (1 - turn) * (1 - smoothstep(-p.z - entryZ, 0, hold * run.speed))
      const arc = Math.sin(turn * Math.PI)
      const face = Math.cos(turn * Math.PI)
      const forward = smoothstep(turn, 0.53, 1)
      const afterBite = (g.tick - g.chase.caught) / HZ
      const gap = lerp(1.4, g.chase.gap(g), smoothstep(afterBite, 0, 0.38))
      const pressure = reduced ? 0 : 1 - smoothstep(gap, 2, 10)
      const rush = reduced ? 0 : smoothstep(g.v.z, 9, 17)
      const shake = pressure ** 2 * 0.044
      const pivot = run.x + x * lerp(0.88, 0.16, turn)
      const rise = lerp(bird ? 3.85 : 3.15, 10.6 + 0.5 * (ahead - 6), turn) + lift * arc
      lens.position.set(
        pivot + side * arc * (8 - side * (pivot - run.x) * 0.8) + shake * Math.sin(t * 79),
        run.y + rise * portrait + shake * Math.cos(t * 93),
        p.z - (9 + 1.25 * push) * face * lerp(1, portrait, forward),
      )
      this.target.set(
        pivot - x * 0.12 * (1 - turn),
        run.y + lerp(frog ? 2.57 : bird ? 2.95 : 1.38, 0.53, turn),
        p.z + 1.6 * (1 - turn) - ahead * forward,
      )
      lens.lookAt(this.target)
      const bank = reduced ? 0 : clamp(g.v.x / 13, -1, 1)
      this.lean += (bank - this.lean) * (1 - Math.exp(-dt * 8))
      lens.rotateZ(reduced ? 0 : side * arc * 0.045 + forward * this.lean * 0.035)
      lens.fov = Math.max(
        62 +
          turn * (3 + 4 * rush + pressure * 4) +
          arc * (bird ? 11 : 5) -
          (bird ? 12 : frog ? 10 : 0) * (1 - turn),
        radToDeg(2 * Math.atan(0.51 / aspect)),
      )
      this.blur = forward * rush * (0.48 + 0.52 * pressure) * smoothstep(aspect, 0.65, 1.2)
    }
    lens.updateProjectionMatrix()
    return lens
  }
}
