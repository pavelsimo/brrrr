import { HZ, dist, rect, type Point, type Surface } from './course.ts'
import type { SyncSpec } from './foes.ts'
import type { Game } from './sim.ts'

export type CrewKind = 'bridge' | 'runners' | 'beam'
// End is absolute course Z. A bridge reaches it after span metres and rise
// vertical metres. Runner envelopes follow the pilot, beam slope is dy/dz.
export type Station = Point & {
  kind: CrewKind
  deck: string
  end: number
  endX?: number
  bend?: number
  span?: number
  rise?: number
  height?: number
  ahead?: number
  behind?: number
  length?: number
  wall?: string
  slope?: number
}
// Keep the socket and its wall together, including on routes with a separate
// Sync fight behind the wall. The upper freight line passes over the casing.
export function beamStation(
  syncs: SyncSpec[],
  pad: Point,
  deck: string,
  id: string,
  wall: Point,
  width: number,
): Station {
  syncs.push({ ...wall, id, width, height: 10, depth: 12, destructible: true })
  return { ...pad, kind: 'beam', deck, end: wall.z, wall: id }
}

export const crewNames = { bridge: 'Tile Bridge', runners: 'Ring Runners', beam: 'Reduction Beam' }
export const spinTicks = Math.round(0.72 * HZ)
export const shotTicks = Math.round(0.56 * HZ)
export const span = 24
export const tileCount = 8
// A step taller than one metre needs a moving plate to carry the crew.
export const liftingBridge = (s: Station) => s.kind === 'bridge' && (s.rise ?? 0) > tileCount - 1
export const tileDepth = span / tileCount
export const tileWidth = 7.6
export const tileStagger = 7
export const targetHeight = 3.75
export const beamLength = 54
export const beamReach = (age: number, length = beamLength) => length * Math.min(1, age / (0.3 * HZ))
export const beamRadius = (distance: number) => 2.8 + 0.067 * distance
const homeTicks = 36
type Flight = { from: Point; start: number; hit: number; ring: number }
type Shot = Point & { stop?: number; drift: number; start: number; length: number; slope: number }
export class CrewPowers {
  active?: Station
  since = 0
  built?: number
  tiles: Surface[] = []
  runners = new Map<number, Flight>()
  spinning?: number
  shot?: Shot
  // A missed shot recharges. A breached wall stays open across retries.
  spent?: Station
  ready = 0
  reset() {
    this.active = this.built = this.spinning = this.shot = this.spent = undefined
    this.tiles = []
    this.runners.clear()
  }
  available(s: Station, { tick, encounters }: Game) {
    if (s.wall && encounters.foes.opened.has(s.wall)) return false
    return this.active !== s && (this.spent !== s || tick >= this.ready)
  }
  cross(g: Game, deck: Surface) {
    const pad = g.course.stations.find((s) => s.deck === deck.id && dist(g.p, s) <= 2.1)
    if (!pad || !this.available(pad, g)) return
    this.reset()
    this.active = pad
    this.since = g.tick
    if (g.lanes === 1) g.wake(1)
    g.emit(pad.kind)
    this.command(g)
  }
  private command(g: Game) {
    const s = this.active
    if (!s || !g.gathering) return
    if (s.kind === 'bridge' && this.built === undefined) {
      this.built = g.tick
      // The collision and art use the same eight plates. The first locks
      // instantly so a late tap at the lip still catches the pilot.
      const length = s.span ?? span
      const rise = s.rise ?? 0
      const lift = liftingBridge(s)
      const step = rise / (lift ? tileCount : tileCount - 1)
      for (let i = 0; i < tileCount; i++) {
        const f = (i + 0.5) / tileCount
        const t = i / (tileCount - 1)
        const offset = ((s.endX ?? s.x) - s.x) * t * t * (3 - 2 * t)
        const plate = rect(
          'span' + i,
          s.x + offset + (s.bend ?? 0) * Math.sin(f * Math.PI),
          s.end - (1 - f) * length,
          s.y + step * i,
          tileWidth,
          length / tileCount,
        )
        if (lift) plate.tileLift = step
        else if (step) plate.tileStep = Math.abs(step)
        this.tiles.push(plate)
      }
      g.emit('buildBridge')
    }
    if (s.kind === 'beam' && this.spinning === undefined) {
      this.spinning = g.tick
      g.emit('beamCharge')
    }
  }
  guardLift({ ground, p, v, course }: Game) {
    let center: number, limit: number
    if (ground === 'signalBox') {
      const box = course.terrain.find((s) => s.id === ground)!
      center = box.x
      limit = box.w! / 2 - 0.2
    } else {
      const first = this.tiles[0]
      if (!first?.tileLift || !ground.startsWith('span')) return
      // Follow the line between plate centres so the curb doesn't shove
      // the pilot sideways at a seam. Jumping clears the curb.
      const t = Math.max(0, Math.min(tileCount - 1, (p.z - first.z) / first.d!))
      const i = Math.floor(t)
      const x = this.tiles[i].x
      center = x + ((this.tiles[i + 1]?.x ?? x) - x) * (t - i)
      limit = tileWidth / 2 - 1
    }
    if (Math.abs(p.x - center) > limit) {
      const side = Math.sign(p.x - center)
      p.x = center + side * limit
      if (v.x * side > 0) v.x = 0
    }
  }
  private fetch(g: Game, s: Station) {
    // Reservation is per ring. The reward goes through normal collection
    // only on contact, even if 07 or a shop magnet got there first.
    for (const [lane, flight] of this.runners) {
      if (lane >= g.lanes || g.tick >= flight.hit + homeTicks) this.runners.delete(lane)
      else if (g.tick === flight.hit) g.collectRing(flight.ring)
    }
    if (g.p.z > s.end || g.tick % 5 !== 0) return
    for (let n = 1; n < Math.min(g.lanes, 9); n++) {
      if (this.runners.has(n)) continue
      let nearest = Infinity,
        ring = -1
      for (const [id, q] of g.rings.entries()) {
        const dz = q.z - g.p.z
        if (
          dz < -(s.behind ?? 6) ||
          dz > (s.ahead ?? 16) ||
          q.z > s.end ||
          q.z < s.z ||
          Math.abs(q.y - g.p.y) > (s.height ?? 12) ||
          g.taken.has(id)
        )
          continue
        const score = Math.hypot(q.x - g.p.x, dz) + Math.abs(dz) * 0.6
        if (score >= nearest || score > Math.max(27, (s.ahead ?? 16) * 1.8)) continue
        let reserved = false
        for (const other of this.runners.values()) if (other.ring === id) reserved = true
        if (!reserved) {
          ring = id
          nearest = score
        }
      }
      if (ring < 0) break
      const from = { x: g.p.x + (n % 2 ? 1 : -1) * 0.7, y: g.p.y + 0.6, z: g.p.z - 1 }
      const hit =
        g.tick +
        Math.round(HZ * (0.16 + Math.hypot(dist(from, g.rings[ring]), from.y - g.rings[ring].y) / 54))
      this.runners.set(n, { ring, from, start: g.tick, hit })
    }
  }
  private fire(g: Game, s: Station) {
    const wall = g.course.syncs.find((q) => q.id === s.wall)
    const y = g.p.y + 1.35
    const aim = wall && wall.z > g.p.z ? wall : undefined
    this.shot = {
      x: g.p.x,
      y,
      z: g.p.z,
      start: g.tick,
      drift: aim ? (aim.x - g.p.x) / (aim.z - g.p.z) : 0,
      slope: aim ? (aim.y + targetHeight - y) / (aim.z - g.p.z) : (s.slope ?? 0),
      length: s.length ?? beamLength,
    }
    this.active = this.spinning = undefined
    this.spent = s
    this.ready = g.tick + 2 * HZ
    g.emit('beamFire')
  }
  private sweep(g: Game, shot: Shot) {
    const age = g.tick - shot.start
    if (age >= shotTicks) {
      this.shot = undefined
      return
    }
    if (shot.stop !== undefined) return
    const reach = beamReach(age, shot.length)
    const foes = g.encounters.foes
    // Test the whole face so a pitched shot can also break an elevated wall.
    // The light stops at the impact plane. The next encounter stays intact.
    for (const wall of g.course.syncs) {
      if (!wall.destructible || foes.opened.has(wall.id)) continue
      const dz = wall.z - shot.z
      const y = shot.y + dz * shot.slope - wall.y
      if (dz < 0 || dz > reach || y < 0 || y > (wall.height ?? 6)) continue
      if (Math.abs(shot.x + dz * shot.drift - wall.x) > wall.width / 2) continue
      shot.stop = dz
      foes.breakSeal(g, wall)
      break
    }
  }
  step(g: Game) {
    if (g.ascending || g.boss.entered) {
      if (this.active || this.shot) this.reset()
      return
    }
    const s = this.active
    if (s) {
      if (s.wall && g.encounters.foes.opened.has(s.wall)) {
        this.reset()
        return
      }
      this.command(g)
      if (s.kind === 'runners') this.fetch(g, s)
      if (s.kind === 'beam' && this.spinning !== undefined && g.tick - this.spinning >= spinTicks)
        this.fire(g, s)
      // Stay solid through stops, jumps and reversals. Dismiss only once
      // completely on the landing deck, or safely back behind the pad.
      const crossed = g.p.z > s.end + 2.5 && g.ground && !this.runners.size
      if (crossed || g.p.z < s.z - 4) this.reset()
    }
    if (this.shot) this.sweep(g, this.shot)
  }
  runner(g: Game, n: number, home: Point, tick = g.tick) {
    const r = this.runners.get(n)
    if (!r) return
    const q = g.rings[r.ring]
    const returning = tick >= r.hit
    const a = returning ? q : r.from,
      b = returning ? home : q
    const t = returning ? (tick - r.hit) / homeTicks : Math.max(0, tick - r.start) / (r.hit - r.start)
    return {
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t + Math.sin(Math.PI * t) * 1.95,
      z: a.z + (b.z - a.z) * t,
    }
  }
}
