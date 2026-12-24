import { MathUtils } from 'three'
import { HZ, type Point } from './course.ts'
import type { Game } from './sim.ts'
import type { follower } from './motion.ts'

const { smoothstep, lerp } = MathUtils
const pulse = (age: number, length: number) =>
  age > 0 && age < length ? Math.sin((Math.PI * age) / length) : 0

// Keep a pilot's reflexes consistent across a jump, even if Gather folds
// the formation halfway through. No random samples on the render clock.
const crew = Array.from({ length: 32 }, (_, n) => {
  const row = (n - 1) >> 3
  const col = ((n - 1) >> 1) % 4
  const pace = ((n * 19) % 31) / 31
  const lean = ((n * 13) % 29) / 14 - 1
  const late = row * 0.045 + col * 0.022 + pace * 0.073
  return { row, col, pace, lean, late, side: n % 2 ? 1 : -1 }
})

export class ThreadFlight {
  private last = -Infinity
  private returnAt = -Infinity
  private descent = 0
  private weight = 0
  private tight = 0
  private rim = 1
  private approach = 0
  private settle = 1
  private launch = 0
  private land = 0
  private returning = Infinity
  private active = false
  worry = 0

  // The checkpoint is a camera cut. Carry the last flight relative to 07
  // across that cut, never interpolate through the intervening scenery.
  recover(t: number) {
    this.returnAt = t > 0 && t >= this.last && t - this.last < 0.15 && this.worry > 0 ? t : -Infinity
    if (this.returnAt === -Infinity) this.weight = 0
  }

  sample(g: Game, enabled: boolean, support: boolean, launch: number, land: number) {
    const t = g.tick / HZ
    const dt = t - this.last
    this.last = t
    this.worry = 0
    this.active = false
    if (
      dt < 0 ||
      !enabled ||
      g.boss.active ||
      g.tunnel ||
      g.glide ||
      g.rail >= 0 ||
      g.split ||
      g.ride ||
      g.finished
    ) {
      this.weight = 0
      this.approach = 0
      this.returnAt = -Infinity
      return
    }
    const pipe = g.overclock
    this.launch = pipe?.flight ? (g.tick - pipe.flight.start) / HZ : launch
    this.land = land
    this.returning = t - this.returnAt
    if (!pipe && this.returning < 0.56) {
      this.approach = 0
      this.active = true
      this.worry = this.weight * (1 - smoothstep(this.returning, 0.08, 0.43))
      return
    }
    if (pipe || this.returnAt !== -Infinity) {
      this.weight = 0
      this.returnAt = -Infinity
      this.returning = Infinity
    }
    const speed = -g.v.y
    const dropping = !g.ground && speed > 0 && !g.flight && !g.railExit
    // A total miss has no individual risk bits. The forecast is shared
    // with the marker, but the reaction also works with hints disabled.
    // Walk-offs have no ballistic forecast, so wait for an unsupported drop.
    const forecast = dropping && !pipe ? g.landingVote : undefined
    const miss =
      dropping &&
      !pipe &&
      (forecast?.miss ??
        (!support &&
          speed > 10 &&
          g.p.y < g.anchor.y + 1 &&
          !g.course.rails.some((r) => r.from.id === g.anchor.id && r.to.y < r.from.y && g.p.y > r.to.y)))
    // Downward speed is a clock from the apex (roughly 40 m/s²). Hold
    // the last flare through contact, even on a one-tick spring landing.
    if (dropping) this.approach = speed / (pipe?.flight ? 160 : 40)
    else if (land >= 0.14) this.approach = 0
    this.settle = dropping ? 1 : 1 - smoothstep(land, 0, 0.14)
    if (miss) {
      if (!this.weight) this.rim = Math.sign(forecast ? forecast.x - g.p.x : -g.v.x) || 1
      this.descent = this.approach
      this.tight = g.tight
    }
    this.weight = MathUtils.clamp(this.weight + (miss ? 9 : -7) * dt, 0, 1)
    if (this.weight) this.worry = this.weight * smoothstep(this.descent, 0.02, 0.2)
    this.active = this.weight > 0 || dropping || (!g.ground && this.launch < 0.52) || land < 0.36
  }

  animate(n: number, d: Point, f: ReturnType<typeof follower>, lag: number, back: number, size: number) {
    if (!this.active) return
    const { row, col, side, late, lean, pace } = crew[n]
    // Separate ignition times. The last row hangs back, then fires hard
    // enough to pass its mark. Leave the projected lateral slots alone.
    if (this.land < 0.36) f.jet = pulse(this.land - late * 0.5, 0.21) * 0.74
    const room = smoothstep(size, 0.35, 0.71)
    const reachOut = 0.32 + 0.68 * room
    if (this.launch < 0.52) {
      const leap = this.launch - late * 0.68
      const push = pulse(leap, 0.18 + 0.08 * pace)
      const catchUp = pulse(leap - 0.08, 0.245)
      f.jet = Math.max(push, f.jet)
      f.arms += reachOut * (0.44 * push + 0.87 * catchUp)
      f.swing += side * reachOut * (0.91 * push - 0.37 * catchUp)
      f.y += push * (0.11 + 0.33 * pace) - 0.11 * catchUp
      f.back += (0.24 + 0.21 * lean) * (push - catchUp)
      f.roll += side * (0.25 + 0.29 * lean) * (push - catchUp * 0.76)
      f.pitch += 0.34 * push - 0.24 * catchUp
      f.flick -= side * (push - catchUp)
    }
    if (this.approach) {
      // Check the deck in turn. Some wait until the last instant to
      // flare, others pull up early and coast in with their eyes shut.
      const gaze = this.approach - late * 0.66
      const look = pulse(gaze, 0.17) * this.settle
      const flare = pulse(gaze - 0.085, 0.27) * this.settle
      f.back += flare * (0.32 - 0.36 * lean)
      f.y += flare * (0.31 + 0.29 * pace) - 0.13 * look
      f.pitch += 0.53 * look - 0.22 * flare
      f.roll -= side * flare * (0.17 + lean * 0.46)
      f.yaw += lean * look * 0.55
      f.open *= 1 - flare * pace * 0.62
      f.jet = Math.max(f.jet, flare * (0.38 + 0.36 * lean))
      f.arms += reachOut * (0.42 * look + (1.13 + 0.6 * lean) * flare)
      f.swing += side * reachOut * (0.57 * look - 0.49 * flare)
    }
    if (!this.weight) return

    // The scouts brake first. Those behind them still have forward
    // momentum. Some pass underneath, others go over a shoulder.
    const retry = this.returning < 0.56
    const near = side === this.rim
    const delay = late + (near ? 0 : 0.062)
    const age = this.descent + (retry ? this.returning : 0) - delay
    if (age <= 0) return
    const home = retry ? smoothstep(this.returning, delay * 0.43, 0.26 + delay * 0.84) : 0
    if (home >= 1) return
    const weight = this.weight * (1 - home)
    const read = weight * smoothstep(age, 0, 0.105)
    const tip = pulse(age, 0.185)
    const brake = pulse(age - 0.075, 0.215 + 0.055 * pace)
    const fan =
      weight *
      smoothstep(age, 0.05, 0.31) *
      (1 - 0.76 * this.tight * (1 - smoothstep(this.descent, 0.18, 0.4)))
    const front = !row && (col === 0 || (near && col < 3))
    const pass = front ? 0 : pulse(age - 0.105, 0.38 + 0.19 * pace)
    const kick = pulse(age - 0.32 - 0.13 * pace, 0.2)
    const coast = Math.sin(age * (12 + 6 * pace) + n)
    const reach = 1.22 + col * (1.07 - 0.13 * this.tight) + 0.27 * lean + 0.33 * (row % 2)
    let x = side * (reach + (front ? 0.26 * brake : (0.66 + 0.53 * lean) * pass) + 0.21 * coast)
    let y =
      2.24 -
      0.55 * row +
      0.32 * lean +
      0.24 * coast +
      (near ? 0.1 : -0.22) -
      (row === 0 && col % 2 ? 0.68 : 0) +
      (front ? 0.77 * brake : 0.54 * kick - 0.77 * pass)
    let z = 2.56 + row * 0.36 - 0.26 * lean + (front ? 0.68 * brake : -1.87 * pass)
    // One late arrival darts across the gap below the pilot. Its shorter
    // route home contrasts with the wide arcs of the outside ranks.
    const dart = !near && col === 0 && row === 1
    if (dart) {
      x = side * (1.38 - 2.53 * smoothstep(age, 0.18, 0.55))
      y = 0.72 + 0.46 * kick
      z = 3.38 + 0.42 * pass
    }
    if (retry) y = Math.max(0.35, y)
    f.x = lerp(f.x, x - d.x - lag, fan)
    f.back = lerp(f.back, z + d.z - back, fan)
    f.y = lerp(f.y, y - d.y, fan) - 0.2 * tip * read
    f.scale = lerp(f.scale, (0.72 - 0.115 * this.tight) / size, fan)

    const stumble = !front && !dart && n % 5 < 3
    const spin = stumble ? smoothstep(age, 0.21, 0.54 + 0.18 * pace) : 0
    // Continue through the rotation on the way home, never unwind a flip.
    const turn = 2 * Math.PI * (retry && stumble ? (spin * this.weight - 1) * (1 - home) : spin * this.weight)
    const snap = retry ? Math.sin(Math.PI * home) : 0
    f.pitch = lerp(f.pitch, 0.48 * tip - 0.71 * brake - 0.38 + 0.24 * coast, read)
    f.roll = lerp(f.roll, side * (0.64 * tip - 0.8 * brake + 0.93 * pass + 0.52 * coast), read)
    if (n % 3) f.roll += turn * (lean < 0 ? -1 : 1)
    else f.pitch += turn
    f.yaw = lerp(f.yaw, side * (-0.62 * tip + (dart ? -0.91 : 0.49) * pass + lean * 0.51), read)
    f.roll -= side * 0.71 * snap
    f.y += snap * (0.34 + 0.48 * pace)
    f.jet = Math.max(f.jet, read * (0.06 + 0.83 * brake + 0.62 * kick), snap * 0.61)
    f.arms = lerp(f.arms, 1.32 + 0.65 * brake + 0.42 * coast, read)
    f.swing = lerp(f.swing, front ? side * (0.74 - brake) : 1.05 * Math.sin(age * 29 + n), read)
    f.stretch = lerp(f.stretch, 0.22 * tip - 0.27 * brake + 0.19 * kick, read)
    f.flick = lerp(f.flick, side * (1.14 * coast - 0.62 * brake), read)
    f.open = lerp(f.open, 1.32 - 1.05 * brake - 0.64 * kick, read)
    f.gaze = lerp(f.gaze, -side * (1 - pass * 1.6), read)
    f.cheer = lerp(f.cheer, -1, read)
  }
}
