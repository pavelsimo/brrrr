import { HZ, speed, type Point } from './course.ts'
import type { Game } from './sim.ts'

// A separate route above Hopper's fork. The stick steers the midpoint
// of both packs. Gather changes their separation without changing the aim.
export function splitRoute(g: Game) {
  const from = g.course.terrain.find((s) => s.id === 'dispatch')!
  const to = g.course.terrain.find((s) => s.id === 'join0')!
  const center = from.x + 1.65
  return {
    // Land on the right from sprint, clear of the straight run into Overclock.
    pad: { x: from.x + 4.7, y: from.y, z: from.z - 1.5, w: 3.8, d: 4.4 },
    to,
    center,
    gates: [-1.6, 1.6, 0].map((offset, i) => ({
      x: center + offset,
      y: from.y + 16,
      z: from.z + 14 + i * 10,
      gather: i === 1,
    })),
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
const ramp = (u: number) => {
  u = Math.max(0, Math.min(1, u))
  return u * u * (3 - 2 * u)
}
export class WarpSplit {
  private start: Point
  readonly route: Route
  steer = 0
  next = 0
  hits = 0
  speed = 13
  right: number
  spread = 0
  constructor(g: Game, route: Route) {
    this.route = route
    this.start = { ...g.p }
    this.right = g.p.x
    g.splitUsed = true
    g.ground = ''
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
    const { to, center, gates } = this.route
    this.steer += Math.max(-8 / HZ, Math.min(8 / HZ, x * 1.6 - this.steer))
    const z = Math.min(to.z, g.p.z + this.speed / HZ)
    const open = ramp((z - this.start.z) / 8),
      close = ramp((z - to.z + 10) / 10)
    this.spread = open * (1 - close)
    const mid = this.start.x * (1 - open) + (center + this.steer) * this.spread + to.x * close
    const side = spacing(g.tight) * this.spread
    const climb = ramp((z - this.start.z) / (gates[0].z - this.start.z))
    const descent = ramp((z - to.z + 12) / 12)
    g.p = { x: mid - side, y: to.y + (gates[0].y - to.y) * climb * (1 - descent), z }
    this.right = mid + side
    g.v = { x: 0, y: (g.p.y - before.y) * HZ, z: this.speed }
    if (this.gate && z >= this.gate.z) {
      if (this.aligned(g)) {
        this.hits++
        this.speed = 16
        g.emit('jet', this.hits)
        g.wake(4)
      } else {
        this.speed = 7
        g.emit('splitMiss')
      }
      this.next++
    }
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
