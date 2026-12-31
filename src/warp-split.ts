import { HZ, speed, type Point } from './course.ts'
import { approach } from './landing.ts'
import type { Game } from './sim.ts'

const ramp = (u: number) => {
  u = Math.max(0, Math.min(1, u))
  return u * u * (3 - 2 * u)
}
function height(z: number, pad: Point, crest: number, to: Point) {
  return pad.y + 14 * ramp(z < crest ? (z - pad.z) / (crest - pad.z) : (to.z - z) / (to.z - crest))
}

// A separate route above Hopper's fork. The stick steers the midpoint
// of both packs. Gather changes their separation without changing the aim.
export function splitRoute(g: Game) {
  const from = g.course.terrain.find((s) => s.id === 'dispatch')!
  const to = g.course.terrain.find((s) => s.id === 'join0')!
  const center = from.x + 1.65
  // Land on the right from sprint, clear of the straight run into Overclock.
  const pad = { x: from.x + 4.7, y: from.y, z: from.z - 1.5, w: 3.8, d: 4.4 }
  const crest = from.z + 25
  return {
    pad,
    to,
    center,
    crest,
    gates: [-1.6, 1.6, 0].map((offset, i) => {
      const z = crest + (i - 1) * 11
      return { x: center + offset, y: height(z, pad, crest, to), z, gather: i === 1 }
    }),
  }
}
type Route = ReturnType<typeof splitRoute>
export const spacing = (tight: number) => 5.9 - tight * 3.6
export const splitRadius = 1.15
export function onSplitPad(g: Game) {
  const pad = g.splitRoute?.pad
  return (
    pad &&
    !g.splitUsed &&
    g.lanes > 1 &&
    g.ground === 'dispatch' &&
    Math.abs(g.p.x - pad.x) < pad.w / 2 &&
    Math.abs(g.p.z - pad.z) < pad.d / 2
  )
}
export class WarpSplit {
  private start: Point
  readonly route: Route
  steer = 0
  next = 0
  hits = 0
  speed = 22
  jetTick = -Infinity
  right: number
  spread = 0
  constructor(g: Game, route: Route) {
    this.route = route
    this.start = { ...g.p }
    this.right = g.p.x
    g.splitUsed = true
    g.ground = ''
    g.v = { x: 0, y: 0, z: this.speed }
    g.buffer = g.coyote = g.flight = g.hold = 0
    g.emit('warpSplit')
  }
  // Shared by the player and the trained teammate. Coordinates are relative to the leader.
  follower(n: number, wide: Point) {
    const odd = n % 2 === 1,
      rank = n >> 1
    const column = Math.ceil((rank % 4) / 2)
    const side = rank % 2 ? 1 : -1
    const u = this.spread
    return {
      x: wide.x * (1 - u) + u * side * column * 0.63,
      y: wide.y * (1 - u) + u * Math.floor(rank / 4) * 0.13,
      z: wide.z * (1 - u) - u * ((odd ? 0 : 0.87) + Math.floor(rank / 4) * 0.79 + column * 0.23),
    }
  }
  get gate() {
    return this.route.gates[this.next]
  }
  aligned(g: Game) {
    const q = this.gate
    if (!q) return false
    const radius = spacing(+q.gather)
    return (
      Math.abs(g.p.x - (q.x - radius)) <= splitRadius && Math.abs(this.right - (q.x + radius)) <= splitRadius
    )
  }
  step(g: Game, x: number) {
    const before = g.p
    const { pad, to, center, gates, crest } = this.route
    // A full reversal takes about as long as folding the formation.
    this.steer = approach(this.steer, x * 1.6, 20 / HZ)
    const z = Math.min(to.z, g.p.z + this.speed / HZ)
    const open = ramp((z - this.start.z) / 8),
      close = ramp((z - to.z + 10) / 10)
    this.spread = open * (1 - close)
    const mid = this.start.x * (1 - open) + (center + this.steer) * this.spread + to.x * close
    const side = spacing(g.tight) * this.spread
    // Blend launches from either edge of the pad onto the same arc before the first gate.
    const y = height(z + (pad.z - this.start.z) * (1 - open), pad, crest, to)
    g.p = { x: mid - side, y, z }
    this.right = mid + side
    if (this.gate && z >= this.gate.z) {
      if (this.aligned(g)) {
        this.hits++
        this.jetTick = g.tick
        this.speed += this.hits === gates.length ? 8 : 4
        g.emit('jet', this.hits)
        g.wake(4)
      } else {
        this.speed = 19
        g.emit('splitMiss')
      }
      this.next++
    }
    g.v = { x: 0, y: (y - before.y) * HZ, z: this.speed }
    if (z === to.z) {
      g.split = undefined
      g.v.z = speed
      g.tight = 1
      g.land(to)
      if (this.hits === gates.length) g.shared = 4
      g.emit('rejoin', this.hits)
    }
    g.after(before)
  }
}
