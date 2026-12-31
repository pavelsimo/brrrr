import { spanAt } from './contours.ts'
import { dist, rect, type Point, type Surface } from './course.ts'
import type { Level } from './levels.ts'
import type { Ride } from './pulse.ts'
import { section } from './slides.ts'
import type { Game } from './sim.ts'

export function dockRadius(s: Surface) {
  return Math.min(3, s.w ? Math.min(s.w, s.d!) / 2 - 0.28 : s.r - 0.25)
}

// Docking uses the whole landing. If its centre already carries a launch
// or pickup, signal the race and recharge at the edges instead.
export function dockLights(g: Game, s: Surface) {
  const launcher = g.course.pulses?.[s.id] || g.paths.some((path) => path.from === s)
  const pickup = (q: Point) => Math.abs(q.y - s.y) < 2 && dist(q, s) < dockRadius(s) + 0.7
  if (!launcher && !g.course.rings.some(pickup) && !g.course.powers.some(pickup)) return
  if (s.contour) {
    const z = s.d! / 2 - 1.2
    const row = spanAt(s, s.z - z)
    const half = row.w / 2 - Math.abs(row.x - s.x)
    const scale = Math.min(1, half / 3)
    return { x: half - 1.6 * scale, z, scale }
  }
  return s.w
    ? { x: s.w / 2 - 1.9, z: s.d! / 2 - 1.2, scale: 1 }
    : { x: s.r * 0.7, z: s.r * 0.25, scale: s.r * 0.18 }
}

const column = [0.3, 0.62, 0.94]
const roofLanes = [-2.7, 2.7]
const ringsPerFan = column.length + roofLanes.length

// Use the shoulders of permanent decks. Only Kepler's first fan occupies
// an entire SM dock. The return is a separate ride from the roof's lip.
type Site = [deck: string, side: -1 | 0 | 1, exit: string, forward?: number]
const sites: Record<Level, [Site, Site]> = {
  tesla: [
    ['buffer', -1, 'runout'],
    ['join2', 1, 'k0x2'],
  ],
  hopper: [
    ['join0', -1, 'join1'],
    ['hub1', 1, 'join2', 3],
  ],
  volta: [
    ['sync', 1, 'merge'],
    ['hub1', -1, 'join3'],
  ],
  ampere: [
    ['join0', -1, 'join1'],
    ['spillway', 1, 'join2'],
  ],
  kepler: [
    ['west', 0, 'slide2'],
    ['hub1', 1, 'join3'],
  ],
  rubin: [
    ['valley', 1, 'launch', 4],
    ['spillway', -1, 'join3'],
  ],
  fermi: [
    ['treble', -1, 'chord'],
    ['join1', 1, 'k0x8'],
  ],
  maxwell: [
    ['join2', 1, 'join3'],
    ['join4', -1, 'k2x2'],
  ],
  pascal: [
    ['join1', 1, 'join2'],
    ['join3', -1, 'k2x4'],
  ],
  turing: [
    ['bank3', 1, 'slide5'],
    ['hub1', -1, 'join4'],
  ],
  blackwell: [
    ['tunnelExit', -1, 'peak'],
    ['hub1', 1, 'join2'],
  ],
  ada: [
    ['join1', -1, 'k0x4'],
    ['hub4', 1, 'k5x5'],
  ],
}
export const extraRingSlots = Math.max(...Object.values(sites).map((s) => s.length)) * ringsPerFan

export function updrafts(level: Level, course: Game['course']) {
  return sites[level].map((site, index) => new Updraft(course, site, index))
}

export class Updraft {
  readonly deck: Surface
  readonly onDock: boolean
  readonly fan: { x: number; y: number; z: number; radius: number }
  readonly roof: Surface
  readonly exit: Surface
  private firstRing?: number

  constructor(course: Game['course'], [from, side, to, forward = 0]: Site, index: number) {
    const deck = (id: string) => course.terrain.find((s) => s.id === id)!
    this.deck = deck(from)
    this.onDock = side === 0
    const { x, y, z, w } = this.deck
    this.fan = { x: x + side * (w! / 2 - 2.6), y, z: z + forward, radius: side ? 2.1 : dockRadius(this.deck) }
    const slide = course.slides?.find((s) => s.id === to)
    this.exit = slide ? section(slide, slide.end - 7.5) : deck(to)
    const top = Math.max(y + 8, this.exit.y + 4)
    this.roof = rect('fanRoof' + index, this.fan.x, this.fan.z + 3.5, top, 14, 17)
  }

  lifting(g: Game) {
    return g.ride?.kind === 'updraft' && g.ride.to.id === this.roof.id ? g.ride : undefined
  }

  // The roof is a moving floor, solid only once both halves meet.
  // It starts opening on approach to clear the view of the fan.
  opening(g: Game) {
    const ride = this.lifting(g)
    if (ride) {
      const u = (g.tick - ride.start) / ride.duration
      return Math.max(0, Math.min(1, (0.87 - u) / 0.31))
    }
    if (g.p.y >= this.roof.y - 1) return 0
    return Math.max(0, Math.min(1, (g.p.z - this.fan.z + 13) / 7))
  }

  solid(g: Game) {
    return g.ground === this.roof.id || (!!this.lifting(g) && this.opening(g) === 0)
  }

  onFan(g: Game) {
    return g.ground === this.deck.id && dist(g.p, this.fan) <= this.fan.radius + 0.28
  }

  contact(g: Game): Ride | undefined {
    if (g.gathering || !this.onFan(g)) return
    // Give a stationary pilot at the checkpoint time to choose the low route.
    if (this.firstRing !== undefined && g.currentSpeed === 0 && !g.events.some((e) => e.type === 'land'))
      return
    const { roof } = this
    const { x, y, z } = g.p
    // A retry can enter at a different point. Move the column but reuse
    // its indices so previously collected rings stay collected.
    this.firstRing ??= g.rings.length
    for (const [i, fraction] of column.entries())
      g.rings[this.firstRing + i] = { x, z, y: y + 1 + (roof.y - y) * fraction }
    for (const [i, dx] of roofLanes.entries())
      g.rings[this.firstRing + column.length + i] = { x: roof.x + dx, z: roof.z + 3.5, y: roof.y + 1 }
    return { kind: 'updraft', from: { x, y, z }, to: roof, start: g.tick, duration: 136, height: 4.5 }
  }

  departure(g: Game, jump: boolean): Ride | undefined {
    const { roof, exit } = this
    if (g.ground !== roof.id || (!jump && g.p.z < roof.z + roof.d! / 2 - 0.8)) return
    return {
      kind: 'downdraft',
      from: { ...g.p },
      to: exit,
      start: g.tick,
      duration: Math.max(100, Math.round((exit.z - roof.z) * 3.7)),
      height: (roof.y - exit.y) / 4,
    }
  }
}
