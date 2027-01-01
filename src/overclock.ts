import { HZ, speed, type Point, type Surface } from './course.ts'
import { approach } from './landing.ts'
import type { Level } from './levels.ts'
import type { Game } from './sim.ts'

const clamp = (x: number, limit: number) => Math.min(limit, Math.max(-limit, x))

// Uniform cubic B-spline over forward distance. Three equal controls at
// each end join the flat decks with zero slope and curvature.
function spline(points: readonly number[], u: number) {
  const spans = points.length - 3
  const q = Math.min(1, Math.max(0, u)) * spans
  const i = Math.min(spans - 1, Math.floor(q))
  const t = q - i
  const v = 1 - t
  return (
    (points[i] * v ** 3 +
      points[i + 1] * (4 - 6 * t * t + 3 * t ** 3) +
      points[i + 2] * (4 - 6 * v * v + 3 * v ** 3) +
      points[i + 3] * t ** 3) /
    6
  )
}

// Position the lit takeoff key relative to the front of its gold landing strip.
export const takeoffKey = { lead: 6, half: 3 }

export const rim = 5.5

const bends = {
  wide: [0, 0, 0, 0.8, 1.24, 0.7, -0.7, -1.24, -0.8, 0, 0, 0],
  wall: [0, 0, 0, 0.18, 0.57, 0.96, 1.04, 0.96, 0.57, 0.18, 0, 0, 0],
  rhythm: [0, 0, 0, 0],
  stairs: [0, 0, 0, 0.5, 0.5, 0.5, 1, 1, 1, 0.6, 0, 0, 0],
  carve: [0, 0, 0, 0.56, 1.25, 0.75, -0.65, -1.24, -0.6, 0, 0, 0],
  sweep: [
    0, 0, 0, 0.14, 0.304, 0.5, 0.696, 0.86, 0.974, 1.013, 0.974, 0.86, 0.696, 0.5, 0.304, 0.14, 0, 0, 0,
  ],
  rollers: [0, 0, 0, 1.5, 0, -1.5, 0, 0, 0],
  slalom: [0, 0, 0, 1.4, 0.15, -1.55, 0.15, 1.4, 0, 0, 0],
  // Keep the outside arc wide until both Warp Split packs touch down.
  hopper: [0, 0, 0, 0.47, 1, 1.08, 1, 0.55, 0, 0, 0],
}
const hills = {
  1: [0, 0, 0, 1.5, 0, 0, 0],
  2: [0, 0, 0, 1.5, 0, 0, 1.5, 0, 0, 0],
  3: [0, 0, 0, 1.5, 0, 0, 1.5, 0, 0, 1.5, 0, 0, 0],
}
const climb = [0, 0, 0, 0.28, 0.72, 1, 1, 1]
const transition = [0, 0, 0, 0.28, 0.5, 0.72, 1, 1, 1]

// Each course has its own turns, crest profile and two-tone enamel.
// Rise is added above the common ramp so both handoffs stay level.
const routes = {
  tesla: { style: 'wide', rail: 0x99533e, light: 0x52ffe7, turn: 8.5, crest: 0, bumps: 1 },
  hopper: { style: 'carve', rail: 0xff4b79, light: 0x56eaff, turn: 12, crest: 2, bumps: 1 },
  volta: { style: 'wall', rail: 0x009d7c, light: 0xbdff34, turn: 16, crest: 0, bumps: 1 },
  ampere: { style: 'slalom', rail: 0xac3320, light: 0xff9052, turn: 3, crest: 0, bumps: 2 },
  kepler: { style: 'rollers', rail: 0x3664ff, light: 0xcfffff, turn: 3, crest: 3, bumps: 2 },
  rubin: { style: 'sweep', rail: 0xff3269, light: 0xffbe56, turn: 7, crest: 4, bumps: 1 },
  fermi: { style: 'rhythm', rail: 0x13926f, light: 0xbffff1, turn: 0, crest: 4, bumps: 3 },
  maxwell: { style: 'slalom', rail: 0x1f70ba, light: 0x56edf9, turn: 4, crest: 2, bumps: 2 },
  pascal: { style: 'stairs', rail: 0xfc792a, light: 0x99f1ff, turn: 9, crest: 0, bumps: 1 },
  turing: { style: 'rollers', rail: 0x7632ff, light: 0xff57be, turn: 6, crest: 4, bumps: 2 },
  blackwell: { style: 'sweep', rail: 0x5136c4, light: 0x00ffc4, turn: 11, crest: 0, bumps: 2 },
  ada: { style: 'slalom', rail: 0xcf42ff, light: 0x4cefff, turn: 2, crest: 4, bumps: 1 },
} as const satisfies Record<Level, unknown>

// The mesh, wheel contact and boost strips all use the same local coordinates.
// d runs forward from the fork, x measures distance across the curved floor.
export class Overclock {
  readonly enabled: boolean
  readonly entry: Surface
  readonly exit: Surface
  readonly start: number
  readonly side: number
  readonly lip = 64
  readonly route
  readonly level
  get style() {
    return this.route.style
  }
  readonly strips
  private paid = new Set<number>()
  hits = new Set<number>()
  offset = 0
  private lateral = 0
  private rise = 0
  private air = 0
  private hop?: { d: number; y: number; end: number; target: number }
  private slip = { x: 0, y: 0 }
  pace = speed
  boostTick = -Infinity
  flight?: { from: Point; start: number; duration: number; lift: number }

  constructor(g: { level: Level; course: { terrain: Surface[] } }) {
    this.level = g.level
    this.route = routes[g.level]
    const entry = g.course.terrain.find((s) => s.id === 'mask0')
    this.enabled = !!entry
    this.entry = entry ?? g.course.terrain.find((s) => s.id === 'dispatch')!
    this.exit = g.course.terrain.find((s) => s.id === 'join1')!
    this.start = this.entry.z - this.entry.d! / 2
    this.side = Math.sign(this.entry.x - this.exit.x)
    this.strips = this.enabled ? this.boosts() : []
  }
  private boosts() {
    const first = this.style === 'slalom' ? -this.side : this.side
    const second = this.style === 'sweep' ? first : -first
    const entry = { start: 3, end: 9, x: -this.side * 0.9, half: 2.45 }
    const exit = { start: 57, end: 63.5, x: 0, half: 2.85 }
    switch (this.style) {
      case 'wide':
        return [
          { start: 2, end: 10, x: -this.side * 0.9, half: 2.8 },
          { start: 14, end: 27, x: first * 3.2, half: 2.05 },
          { start: 37, end: 51, x: second * 3.2, half: 2.05 },
          { start: 55, end: 63.5, x: 0, half: 3.3 },
        ]
      case 'wall':
        return [
          entry,
          { start: 16, end: 27, x: first * 3.95, half: 1.4 },
          { start: 31, end: 44, x: first * 3.95, half: 1.4 },
          exit,
        ]
      case 'rhythm':
        return [
          { start: 1, end: 4, x: 0, half: 3.2 },
          ...[12, 30, 48].map((peak) => ({ start: peak + 1, end: peak + 7, x: 0, half: 2.9 })),
        ]
      case 'stairs':
        return [
          entry,
          { start: 17, end: 26, x: first * 3.85, half: 1.45 },
          { start: 36, end: 46, x: first * 3.85, half: 1.45 },
          exit,
        ]
      default:
        return [
          entry,
          { start: 17, end: 26, x: first * 3.75, half: 1.65 },
          { start: 39, end: 49, x: second * 3.75, half: 1.65 },
          exit,
        ]
    }
  }
  center(d: number) {
    const path = this.level === 'hopper' ? bends.hopper : bends[this.style]
    return this.entry.x + this.side * this.route.turn * spline(path, d / this.lip)
  }
  // Reserve the entire bend under a scenery mesh, including the lit rails.
  edge(side: number, z: number, halfDepth: number) {
    if (!this.enabled) return 0
    const d = z - this.start
    let edge = 0
    const end = Math.min(this.lip, Math.ceil(d + halfDepth))
    for (let at = Math.max(0, Math.floor(d - halfDepth)); at <= end; at++)
      edge = Math.max(edge, side * this.center(at) + rim)
    return edge
  }
  private bow(d: number) {
    return spline(transition, d / 10) * (1 - 0.85 * spline(transition, (d - 53) / 11))
  }
  private wall(d: number, x: number) {
    const outside = Math.max(0, this.side * x)
    switch (this.style) {
      case 'wide':
        return 0.035 * x ** 2 + 0.0016 * x ** 4
      case 'wall':
        return 0.002 * x ** 4 + 0.26 * outside ** 2 * spline(hills[1], d / this.lip)
      case 'rhythm':
        return 0.0016 * x ** 4
      case 'stairs': {
        // A flat shelf above a rounded shoulder, tapering back into the launch.
        const shelf = 2.4 * spline(climb, (d - 4) / 14) + 2.2 * spline(climb, (d - 23) / 14)
        return 0.0015 * x ** 4 + shelf * spline(climb, outside / 3) * (1 - spline(climb, (d - 44) / 14))
      }
      default:
        return 0.042 * x ** 2 + 0.0031 * x ** 4 + 0.24 * this.side * Math.sin(((d - 11) * Math.PI) / 23) * x
    }
  }
  private ascent(d: number) {
    if (this.style === 'stairs') return 5.5 * (spline(climb, (d - 4) / 14) + spline(climb, (d - 23) / 14))
    return 11 * spline(climb, (d - 5) / 39)
  }
  floor(d: number, x: number) {
    // Ease into the launch without changing the lip height or takeoff angle.
    const t = Math.min(1, Math.max(0, (d - 56) / 8))
    const ramp = 3.1 * t ** 3 * (2 - t)
    const { crest, bumps } = this.route
    const rollers = crest * spline(hills[bumps], d / (this.style === 'rhythm' ? 60 : 56))
    return this.entry.y + rollers + this.ascent(d) + this.wall(d, x) * this.bow(d) + ramp
  }
  bank(d: number, x: number) {
    // Sample the same cross section the wheels and mesh use, including the shelf shoulder.
    const slope = (this.wall(d, x + 0.001) - this.wall(d, x - 0.001)) / 0.002
    return Math.atan(this.bow(d) * slope)
  }
  // Keep the banks alongside mint until the camera passes under the bend.
  // On Warp Split the rising track would obscure the twin gate cues.
  inView(g: Game) {
    return this.enabled && !g.split && (g.p.z - this.start < 35 || !!g.overclock)
  }
  // Did a jump cross the road's surface anywhere before the ramp?
  catches(from: Point, to: Point) {
    if (!this.enabled) return false
    const height = (p: Point) => {
      const d = p.z - this.start
      const x = p.x - this.center(d)
      return d > 0 && d < 56 && Math.abs(x) <= 5.2 ? p.y - this.floor(d, clamp(x, 4.85)) : undefined
    }
    const after = height(to)
    if (after === undefined || after > 0) return false
    return (height(from) ?? -1) >= -0.05
  }
  enter(g: Game) {
    this.hits.clear()
    this.flight = undefined
    this.hop = undefined
    this.boostTick = -Infinity
    this.air = this.rise = 0
    this.lateral = g.v.x
    const d = g.p.z - this.start
    this.offset = clamp(g.p.x - this.center(d), 4.85)
    // The flat entry is wider and lower than the bowl. Blend onto the track.
    this.slip = {
      x: g.p.x - this.center(d) - this.offset,
      y: Math.min(0, g.p.y - this.floor(d, this.offset)),
    }
    this.pace = Math.max(this.style === 'rhythm' ? 23 : 17, g.v.z)
    g.buffer = g.coyote = g.flight = 0
    g.emit('overclock')
  }
  // Landing sets 07 on the flat entry. Keep the height where it met the road.
  meet(g: Game, y: number) {
    g.p.y = y
    this.slip.y = Math.min(0, y - this.floor(g.p.z - this.start, this.offset))
  }
  canCross(g: Game) {
    const d = g.p.z - this.start
    return g.hopper && !this.air && d > 7 && d < 16
  }
  step(g: Game, steer: number, jump: boolean) {
    const old = g.p
    if (this.flight) {
      // Keep steering live on the long jump. A centered landing collects the ring.
      const { from, start, duration, lift } = this.flight
      const u = (g.tick - start) / duration
      this.lateral = approach(this.lateral, steer * 10, 52 / HZ)
      this.offset = clamp(this.offset + this.lateral / HZ, 3.6)
      const x = this.exit.x + this.offset
      g.p = {
        x: from.x + (x - from.x) * u,
        y: from.y + (this.exit.y - from.y) * u + 4 * lift * u * (1 - u),
        z: from.z + (this.exit.z - from.z) * u,
      }
      this.velocity(g, old)
      if (u >= 1) {
        this.flight = undefined
        g.land(this.exit)
        g.v.x = 0
        g.v.z = speed + 5
      }
      return
    }

    const d = old.z - this.start
    const rush = g.tick - this.boostTick < HZ * 0.45
    // A missed bank costs its boost, without braking back to jogging speed.
    // Fermi's motors pull harder on the rising face of each roller.
    const rhythm = this.style === 'rhythm'
    const uphill = rhythm ? Math.max(0, Math.min(1, this.floor(d + 2, 0) - this.floor(d, 0))) : 0
    const target = 19 + 3 * this.hits.size + (rhythm ? 4 + 5 * uphill : 0)
    this.pace = approach(this.pace, target + (rush ? 5 : 0), (rhythm ? 44 : 26) / HZ)
    const next = Math.min(this.lip, d + this.pace / HZ)
    const bank = this.bank(d, this.offset)
    if (jump && !this.air) {
      this.rise = 11 + 4 * Math.abs(Math.sin(bank))
      this.lateral -= Math.sin(bank) * 7
      // Let the player push off the flat shelf even while carrying speed up it.
      if (this.style === 'stairs' && this.offset * this.side > 3 && steer * this.side < 0)
        this.lateral = steer * 9
      if (rhythm) {
        // The lit keys lead their landing strips by six metres. Measure the arc
        // along the road so a missed boost doesn't put the next beat out of reach.
        const pad = this.strips.find(
          (s, i) => i > 0 && Math.abs(s.start - takeoffKey.lead - d) <= takeoffKey.half,
        )
        if (pad) {
          const timing = d - (pad.start - takeoffKey.lead)
          const end = (pad.start + pad.end) / 2 + timing * 0.6
          this.hop = { d, y: old.y, end, target: this.floor(end, this.offset) }
        }
      }
      g.ground = ''
      g.emit('jump')
    }
    // Gravity pulls an unpowered carve down the wall. Jumping preserves
    // side speed so the player can cut across the bowl in the air.
    if (this.air || this.rise) {
      this.lateral = approach(this.lateral, steer * 15, 32 / HZ)
      if (!this.hop) this.rise -= 36 / HZ
    } else {
      this.lateral = approach(this.lateral, steer * 17 - Math.sin(bank) * 7, 90 / HZ)
    }
    this.offset = clamp(this.offset + this.lateral / HZ, 4.85)
    if (Math.abs(this.offset) === 4.85) this.lateral = 0
    const floor = this.floor(next, this.offset)
    let landed = false
    if (this.air || this.rise) {
      // Follow the climb but clear the bowl in a ballistic arc. The opposite
      // bank catches the rider sooner than a landing down the middle.
      if (this.hop) {
        const { d: start, y, end, target } = this.hop
        const u = (next - start) / (end - start)
        const height = y + (target - y) * u + 16 * u * (1 - u)
        this.air = Math.max(0, height - floor)
        this.rise = (height - old.y) * HZ
      } else {
        const climb = this.floor(next, 0) - this.floor(d, 0)
        this.air = Math.max(0, old.y - this.slip.y + climb + this.rise / HZ - floor)
      }
      if (!this.air) {
        landed = true
        this.hop = undefined
        g.emit('land', Math.abs(this.rise))
        g.ground = this.entry.id
        this.rise = 0
      }
    }
    this.slip.x = approach(this.slip.x, 0, 14 / HZ)
    this.slip.y = approach(this.slip.y, 0, 14 / HZ)
    g.p = {
      x: this.center(next) + this.offset + this.slip.x,
      y: floor + this.air + this.slip.y,
      z: this.start + next,
    }
    this.velocity(g, old)
    for (const [i, strip] of this.strips.entries()) {
      if (
        this.hits.has(i) ||
        (rhythm && i > 0 && !landed) ||
        next < strip.start ||
        next > strip.end ||
        this.air > 0.2 ||
        Math.abs(this.offset - strip.x) > strip.half
      )
        continue
      this.hits.add(i)
      this.pace = Math.min(rhythm ? 44 : 38, this.pace + 6)
      this.boostTick = g.tick
      if (!this.paid.has(i)) {
        this.paid.add(i)
        g.wake(2)
        g.emit('credits', i === 1 || i === 2 ? 5 : 2)
        g.emit('strip', this.hits.size)
      }
    }
    if (next === this.lip) {
      const perfect = this.hits.size === this.strips.length
      if (perfect) g.shared = 4
      // A lower exit (especially Rubin's rail descent) needs more airtime
      // and lift to keep the launch rising above the lip.
      const drop = Math.max(0, g.p.y - this.exit.y - 10)
      const seconds = (this.exit.z - g.p.z) / Math.max(23, this.pace) + drop / 60
      this.flight = {
        from: { ...g.p },
        start: g.tick,
        duration: Math.round(HZ * seconds),
        lift: 6 + this.hits.size * 0.75 + drop * 0.38,
      }
      this.offset *= 0.55
      this.lateral *= 0.4
      g.ground = ''
      g.emit('launchRamp', this.hits.size)
    }
  }
  private velocity(g: Game, old: Point) {
    g.v = { x: (g.p.x - old.x) * HZ, y: (g.p.y - old.y) * HZ, z: (g.p.z - old.z) * HZ }
  }
}
