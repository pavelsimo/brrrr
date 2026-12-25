import { HZ, speed, type Point, type Surface } from './course.ts'
import { approach } from './landing.ts'
import type { Level } from './levels.ts'
import type { Game } from './sim.ts'

const clamp = (x: number, limit: number) => Math.min(limit, Math.max(-limit, x))
function ease(d: number, a: number, b: number) {
  const u = Math.min(1, Math.max(0, (d - a) / (b - a)))
  return u * u * (3 - 2 * u)
}

// The mesh, wheel contact and boost strips all use the same local coordinates.
// d runs forward from the fork, x measures distance across the curved floor.
export class Overclock {
  readonly entry: Surface
  readonly exit: Surface
  readonly start: number
  readonly side: number
  readonly lip = 64
  readonly style: 'carve' | 'sweep' | 'slalom' | 'rollers'
  readonly strips
  private paid = new Set<number>()
  hits = new Set<number>()
  offset = 0
  private lateral = 0
  private rise = 0
  private air = 0
  pace = speed
  boostTick = -Infinity
  flight?: { from: Point; start: number; duration: number; lift: number }

  constructor(g: { level: Level; course: { terrain: Surface[] } }) {
    this.style = (
      {
        tesla: 'carve',
        hopper: 'carve',
        volta: 'sweep',
        ampere: 'slalom',
        kepler: 'rollers',
        rubin: 'sweep',
        fermi: 'rollers',
        maxwell: 'slalom',
        pascal: 'carve',
        turing: 'rollers',
        blackwell: 'sweep',
        ada: 'slalom',
      } as const
    )[g.level]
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
    if (this.style === 'sweep') return this.entry.x + this.side * 9 * Math.sin((Math.PI * d) / this.lip) ** 2
    if (this.style === 'slalom') return this.entry.x + this.side * 2.8 * Math.sin((Math.PI * d) / 16)
    return (
      this.entry.x + this.side * (5.1 * ease(d, 6, 23) - 12 * ease(d, 23, 46) + 5.4 * ease(d, 46, this.lip))
    )
  }
  floor(d: number, x: number) {
    const bow = ease(d, 0, 10) * (1 - 0.85 * ease(d, 53, this.lip))
    const roll = this.side * Math.sin(((d - 11) * Math.PI) / 23)
    const wall = 0.042 * x ** 2 + 0.0031 * x ** 4 + 0.24 * roll * x
    const ramp = 3.1 * (Math.max(0, d - 56) / 8) ** 2
    const rollers = this.style === 'rollers' && d < 56 ? 2.9 * Math.sin((Math.PI * d) / 28) ** 2 : 0
    return this.entry.y + rollers + 11 * ease(d, 9, 40) + wall * bow + ramp
  }
  bank(d: number, x: number) {
    return Math.atan((this.floor(d, x + 0.05) - this.floor(d, x - 0.05)) * 10)
  }
  enter(g: Game) {
    this.hits.clear()
    this.flight = undefined
    this.boostTick = -Infinity
    this.air = this.rise = 0
    this.lateral = g.v.x
    this.offset = clamp(g.p.x - this.center(g.p.z - this.start), 4.85)
    this.pace = Math.max(17, g.v.z)
    g.buffer = g.coyote = g.flight = 0
    g.emit('overclock')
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
      this.air = Math.max(0, old.y + climb + this.rise / HZ - floor)
      if (!this.air) {
        g.emit('land', Math.abs(this.rise))
        g.ground = this.entry.id
        this.rise = 0
      }
    }
    g.p = { x: this.center(next) + this.offset, y: floor + this.air, z: this.start + next }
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
