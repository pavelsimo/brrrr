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

const bends = {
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
  tesla: { style: 'carve', rail: 0x008dff, light: 0x52ffe7, turn: 5, crest: 0, bumps: 1 },
  hopper: { style: 'carve', rail: 0xff4b79, light: 0x56eaff, turn: 12, crest: 2, bumps: 1 },
  volta: { style: 'sweep', rail: 0x009d7c, light: 0xbdff34, turn: 9, crest: 0, bumps: 3 },
  ampere: { style: 'slalom', rail: 0x254eff, light: 0xff65de, turn: 3, crest: 0, bumps: 2 },
  kepler: { style: 'rollers', rail: 0x3664ff, light: 0xcfffff, turn: 3, crest: 3, bumps: 2 },
  rubin: { style: 'sweep', rail: 0xff3269, light: 0xffbe56, turn: 7, crest: 4, bumps: 1 },
  fermi: { style: 'rollers', rail: 0x13926f, light: 0xffea6a, turn: 5, crest: 2, bumps: 3 },
  maxwell: { style: 'slalom', rail: 0xdc2119, light: 0xff931e, turn: 4, crest: 2, bumps: 2 },
  pascal: { style: 'carve', rail: 0xfc792a, light: 0x99f1ff, turn: 7, crest: 3, bumps: 2 },
  turing: { style: 'rollers', rail: 0x7632ff, light: 0xff57be, turn: 6, crest: 4, bumps: 2 },
  blackwell: { style: 'sweep', rail: 0x5136c4, light: 0x00ffc4, turn: 11, crest: 0, bumps: 2 },
  ada: { style: 'slalom', rail: 0xcf42ff, light: 0x4cefff, turn: 2, crest: 4, bumps: 1 },
} as const satisfies Record<Level, unknown>

// The mesh, wheel contact and boost strips all use the same local coordinates.
// d runs forward from the fork, x measures distance across the curved floor.
export class Overclock {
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
  private slip = { x: 0, y: 0 }
  pace = speed
  boostTick = -Infinity
  flight?: { from: Point; start: number; duration: number; lift: number }

  constructor(g: { level: Level; course: { terrain: Surface[] } }) {
    this.level = g.level
    this.route = routes[g.level]
    this.entry = g.course.terrain.find((s) => s.id === 'mask0')!
    this.exit = g.course.terrain.find((s) => s.id === 'join1')!
    this.start = this.entry.z - this.entry.d! / 2
    this.side = Math.sign(this.entry.x - this.exit.x)
    const first = this.style === 'slalom' ? -this.side : this.side
    const second = this.style === 'sweep' ? first : -first
    this.strips = [
      { start: 3, end: 9, x: -this.side * 0.9, half: 2.45 },
      { start: 17, end: 26, x: first * 3.75, half: 1.65 },
      { start: 39, end: 49, x: second * 3.75, half: 1.65 },
      { start: 57, end: 63.5, x: 0, half: 2.85 },
    ]
  }
  center(d: number) {
    const path = this.level === 'hopper' ? bends.hopper : bends[this.style]
    return this.entry.x + this.side * this.route.turn * spline(path, d / this.lip)
  }
  private bow(d: number) {
    return spline(transition, d / 10) * (1 - 0.85 * spline(transition, (d - 53) / 11))
  }
  private roll(d: number) {
    return 0.24 * this.side * Math.sin(((d - 11) * Math.PI) / 23)
  }
  floor(d: number, x: number) {
    const wall = 0.042 * x ** 2 + 0.0031 * x ** 4 + this.roll(d) * x
    // Ease into the launch without changing the lip height or takeoff angle.
    const t = Math.min(1, Math.max(0, (d - 56) / 8))
    const ramp = 3.1 * t ** 3 * (2 - t)
    const { crest, bumps } = this.route
    const rollers = crest * spline(hills[bumps], d / 56)
    return this.entry.y + rollers + 11 * spline(climb, (d - 5) / 39) + wall * this.bow(d) + ramp
  }
  bank(d: number, x: number) {
    return Math.atan(this.bow(d) * (0.084 * x + 0.0124 * x ** 3 + this.roll(d)))
  }
  // Did a jump cross the road's surface anywhere before the ramp?
  catches(from: Point, to: Point) {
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
    this.pace = Math.max(17, g.v.z)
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
    // Missing the high banks bleeds speed. The mint route is faster than coasting.
    const misses = this.strips.filter((strip, i) => strip.end < d && !this.hits.has(i)).length
    const target = misses ? Math.max(6, 14 - 5 * misses) : 19 + 3 * this.hits.size
    this.pace = approach(this.pace, target + (rush ? 5 : 0), 26 / HZ)
    const next = Math.min(this.lip, d + this.pace / HZ)
    const bank = this.bank(d, this.offset)
    if (jump && !this.air) {
      this.rise = 11 + 4 * Math.abs(Math.sin(bank))
      this.lateral -= Math.sin(bank) * 7
      g.ground = ''
      g.emit('jump')
    }
    // Gravity pulls an unpowered carve down the wall. Jumping preserves
    // side speed so the player can cut across the bowl in the air.
    if (this.air || this.rise) {
      this.lateral = approach(this.lateral, steer * 15, 32 / HZ)
      this.rise -= 36 / HZ
    } else {
      this.lateral = approach(this.lateral, steer * 17 - Math.sin(bank) * 7, 90 / HZ)
    }
    this.offset = clamp(this.offset + this.lateral / HZ, 4.85)
    if (Math.abs(this.offset) === 4.85) this.lateral = 0
    const floor = this.floor(next, this.offset)
    if (this.air || this.rise) {
      // Follow the climb but clear the bowl in a ballistic arc. The opposite
      // bank catches the rider sooner than a landing down the middle.
      const climb = this.floor(next, 0) - this.floor(d, 0)
      this.air = Math.max(0, old.y - this.slip.y + climb + this.rise / HZ - floor)
      if (!this.air) {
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
        next < strip.start ||
        next > strip.end ||
        this.air > 0.2 ||
        Math.abs(this.offset - strip.x) > strip.half
      )
        continue
      this.hits.add(i)
      this.pace = Math.min(38, this.pace + 6)
      this.boostTick = g.tick
      if (!this.paid.has(i)) {
        this.paid.add(i)
        g.wake(2)
        g.emit('crystal', i === 1 || i === 2 ? 1 : 0)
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
