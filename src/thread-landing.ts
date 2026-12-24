import { MathUtils } from 'three'
import { gravity, HZ, type Point, type Surface } from './course.ts'
import { solid } from './machinery.ts'
import type { follower } from './motion.ts'
import type { Game } from './sim.ts'
import { section, under } from './slides.ts'

const { smoothstep, lerp } = MathUtils
type Pilot = ReturnType<typeof follower>
const arc = (age: number, duration: number) =>
  age > 0 && age < duration ? Math.sin((Math.PI * age) / duration) : 0

// A pilot keeps its mannerisms from jump to jump. Which side reaches
// the floor first depends on steering, the rim and the moving deck.
const crew = Array.from({ length: 32 }, (_, n) => {
  const row = (n - 1) >> 3
  const col = ((n - 1) >> 1) % 4
  const pace = ((n * 17) % 31) / 31
  const bias = ((n * 11) % 29) / 14 - 1
  const delay = row * 0.028 + col * 0.021 + 0.048 * pace
  const rank = (n - 1) >> 2
  const berth = (7 - rank) * 0.118
  return { row, col, rank, berth, pace, bias, delay, side: n % 2 ? 1 : -1, style: (n * 3 + row) % 5 }
})

// Two staggered files per side fit inside the same narrow gate. Step
// down towards the camera so the rear pilots don't hide the front ones.
export function stack(n: number, d: Point, tight: number) {
  const { col, rank, berth, side, bias } = crew[n]
  d.x += tight * side * ((col % 2 ? 0.21 : -0.18) + 0.043 * bias)
  d.z -= tight * (0.32 + rank * 0.36 - col * 0.42 + (col % 2) * 0.17 + bias * 0.079)
  d.y += tight * (berth - crew[n].row * 0.43)
}

export class ThreadLandings {
  private start = -Infinity
  private age = Infinity
  private impact = 0
  private entered = new Float64Array(32)
  private overGap = new Uint8Array(32)
  private tops: Surface[] = []
  private slides?: Game['course']['slides']
  private ground = ''
  private launch = Infinity
  private speed = 0
  private ceiling = 0
  active = false

  // Keep a small set of real surfaces within reach of the formation.
  // Never borrow 07's height across a seam, a missing tile or a gap.
  sample(g: Game, landTime: number, impact: number, moving: boolean, launchTime = -Infinity) {
    this.active = !g.tunnel && !g.glide && !g.overclock && !g.split && g.rail < 0
    this.tops.length = 0
    this.slides = undefined
    const age = g.tick / HZ - landTime
    if (this.start !== landTime || age < this.age) {
      this.entered.fill(Infinity)
      this.overGap.fill(0)
    }
    this.start = landTime
    this.age = age
    this.ground = g.ground
    this.ceiling = g.p.y + (this.ground ? 0.7 : 0.07)
    this.launch = moving && !g.boss.active && g.v.y > 0 ? g.tick / HZ - launchTime : Infinity
    this.speed = g.v.y
    this.impact = moving && this.active && !g.ride && age >= 0 && age < 0.94 ? Math.min(impact, 1.2) : 0
    if (!this.active || g.boss.active) return
    // The car in arena-lift.ts includes a 3.2 m rear apron for the crew.
    // Its course surface stays at the bottom of the shaft.
    if (g.ascending) {
      const car = g.course.elevator
      this.tops.push({ ...car, y: g.p.y, z: car.z - 1.6, d: car.d! + 3.2 })
      return
    }
    this.slides = g.course.slides
    this.collect(g, g.course.terrain)
    this.collect(g, g.moving)
    this.collect(g, g.lifts)
  }

  private collect(g: Game, surfaces: readonly Surface[]) {
    for (const s of surfaces) {
      const dz = g.p.z - s.z
      const half = s.d ? s.d * 0.5 : s.r
      if (dz < -half - 1 || dz > half + 8 || Math.abs(g.p.x - s.x) > (s.w ? s.w * 0.5 : s.r) + 9) continue
      if (s.y < g.p.y - 2.8 || s.y > this.ceiling) continue
      if (!s.mech || solid(s, g.tick, g.tight, g.touched)) this.tops.push(s)
    }
  }

  // Course z is positive forward. Only a pilot with its centre over a
  // solid top can touch down. A rim just behind it can't support a squash.
  at(x: number, z: number) {
    let y = -Infinity
    for (const s of this.tops) {
      if (s.y <= y) continue
      const dx = x - s.x,
        dz = z - s.z
      if (s.w ? Math.abs(dx) <= s.w * 0.5 && Math.abs(dz) <= s.d! * 0.5 : dx * dx + dz * dz <= s.r * s.r)
        y = s.y
    }
    const ramp = under(this.slides, z)
    if (ramp) {
      const floor = section(ramp, z)
      // On a steep slide the rear rank is still up the hill from 07.
      if ((ramp.id === this.ground || floor.y <= this.ceiling) && Math.abs(x - floor.x) < ramp.width * 0.5)
        y = Math.max(y, floor.y)
    }
    return y
  }

  // Reach for the lip. The back row has to cover more ground and can
  // still be chasing the previous jump when 07 takes off again.
  pursue(n: number, f: Pilot, tight: number) {
    const t = this.age
    if (!this.impact || t >= 0.49) return
    const { delay, side, row, pace, bias } = crew[n]
    const chase = arc(t - delay * 0.43, 0.27 + 0.13 * pace)
    const room = 1 - 0.58 * tight
    f.back -= chase * room * (0.25 + 0.22 * row + 0.18 * bias)
    f.roll += side * chase * (0.21 + 0.19 * bias)
    f.swing += side * room * 0.75 * chase
  }

  // y is the world-space centre of the casing, including the pilot's
  // own bob, braking thrust, steering lag and any neighbouring recoil.
  arrive(n: number, f: Pilot, y: number, floor: number, size: number, tight: number) {
    const t = this.age
    const { berth, col, side, bias, pace, delay, style } = crew[n]
    const room = 1 - 0.64 * tight
    // Sample the rising arc a few ticks behind 07. On a chained jump
    // the rear pilots can still be over the old lip when 07 is airborne.
    if (this.launch >= 0 && this.launch < 0.38) {
      const lag = Math.min(this.launch, 0.01 + delay * 0.79)
      y -= lag * (this.speed + 0.5 * gravity * lag) * room * (1 - smoothstep(this.launch, 0.16, 0.38))
    }
    if (!this.impact) return y
    const height = y - floor - berth * tight
    const supported = (this.ground || this.launch < 0.18) && height < 1.8
    if (this.entered[n] === Infinity) {
      if (!supported) this.overGap[n] = 1
      else if (t <= 0.4) this.entered[n] = t
    }
    const late = !!this.overGap[n]
    const touchdown = Math.max(delay, this.entered[n] + (late ? 0.045 + 0.05 * pace : 0))
    const age = t - touchdown
    // Let an existing dodge or recoil take precedence over a touchdown.
    const calm = 1 - smoothstep(-f.cheer, 0, 0.54)
    const weight = this.impact * calm
    // Scramble up, look down, then throw the outside hand out. Waiting
    // pilots who never cross the rim fly straight on to the next jump.
    const wait =
      smoothstep(t, 0, 0.06) * (1 - smoothstep(t, 0.31, 0.53)) * (1 - smoothstep(age, -0.07, 0.035))
    if (wait > 0) {
      const flutter = Math.sin(t * (23 + 9 * pace) + n)
      const reach = wait * (late ? 1 : 0.36)
      const look = 1 - smoothstep(t, 0.055 + delay * 0.45, 0.21 + delay * 0.45)
      y += reach * room * (0.43 + pace * 0.55 + 0.19 * flutter)
      f.roll += reach * side * (0.6 * flutter - 0.31 * bias)
      f.pitch += reach * (0.77 * look - 0.52)
      f.yaw -= side * reach * (0.29 + 0.21 * bias)
      f.gaze = lerp(f.gaze, -side, reach)
      f.cheer = lerp(f.cheer, -1, reach)
      f.open = lerp(f.open, 1.23 - 0.48 * flutter, reach)
      f.jet = Math.max(f.jet, reach * (0.69 + 0.29 * flutter))
      f.arms += reach * (1.34 + 0.34 * bias) * room
      f.swing += reach * room * 1.12 * flutter
      f.flick += reach * side * (1.2 - 0.83 * flutter)
    }
    if (age <= 0 || age > 0.52) return y
    // Transfer weight only within reach of the deck. The high pilots
    // in a Gather keep flying, with their own arm and antenna follow-through.
    const quick = style === 1 || style === 4
    const release = (quick ? 0.052 : 0.105) + 0.042 * pace
    const press = supported
      ? weight *
        (1 - smoothstep(height, 0.69, 1.32)) *
        (1 - berth * tight) *
        smoothstep(age, 0, 0.035) *
        (1 - smoothstep(age, release, release + 0.075))
      : 0
    const rise = arc(age - release - 0.013, (quick ? 0.255 : 0.175) + 0.046 * pace)
    const hop = calm * rise * (style === 4 ? 1.07 : style === 2 ? 0.26 : 0.5 + 0.35 * pace)
    const wave = calm * arc(age - release, 0.34)
    const tilt = side * (0.43 + bias * 0.53)
    if (press) {
      y = lerp(y, floor + berth * tight + (0.5 + 0.04 * pace) * size, Math.min(1, press))
      f.stretch -= press * (0.18 + 0.14 * room)
      f.pitch = lerp(f.pitch, -0.31 + 0.09 * bias, press)
      f.roll -= 0.73 * press * Math.sin(f.roll)
      f.open *= 1 - 0.58 * press
      f.arms += press * 0.87 * room
      f.jet *= 1 - Math.min(1, press)
    }
    y += hop * room
    f.jet = Math.max(f.jet, hop * 0.83)
    f.stretch += hop * 0.19
    f.roll -= tilt * hop
    f.pitch -= hop * 0.29
    f.flick += side * (0.93 * press - 1.22 * hop + 0.35 * wave)
    // An exuberant pair, a one-handed wave, and quieter pilots checking
    // the stragglers behind them. Don't turn nearby alarm into a grin.
    if (f.cheer >= 0) {
      const joy = style === 2 ? 0 : style === 0 ? 0.37 : 1
      f.cheer = Math.max(f.cheer, joy * wave)
      f.gaze = lerp(f.gaze, -side * (col === 0 ? -1 : 1), wave)
      if (style === 2) f.open *= 1 - wave * 0.43
    }
    f.yaw += wave * (style === 2 ? -0.86 * side : bias * 0.55)
    f.arms += room * wave * (style === 4 ? 2.47 : style === 2 ? 0.29 : 1.21)
    f.swing += room * wave * (style === 4 ? 0 : side * (style === 1 ? 1.2 : -0.7))
    return y
  }
}
