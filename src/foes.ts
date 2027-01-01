import { captains, escorts, guarded, hitPause } from './captains.ts'
import { arenaPoint } from './arena.ts'
import { HZ, dist, on, type Point, type Surface } from './course.ts'
import type { Bot } from './encounters.ts'
import type { Game } from './sim.ts'
import { section, under } from './slides.ts'

// Six kinds of trouble, each answered by a different move.
// interrupt   Preempts your lane. Sidestep it, stomp it, or tap Gather to flip it.
// scoreboard  Stalls until six lamps fill, then fires. Tap Gather to return the packet.
// divergence  Two halves of one branch joined by a tether. Jump it or stomp either half.
// leak        Grows while you ignore it. A stomp splits it into two small ones.
// conflict    Hides behind a riot shield. Warp Pop it, or stomp twice.
// miss        A squadron dives in three beats. Dodge the mark or spread to sweep.
export type FoeKind = 'interrupt' | 'scoreboard' | 'divergence' | 'leak' | 'conflict' | 'miss'
export type FoeSpec = Point & {
  kind: FoeKind
  captain?: boolean
  escort?: boolean
  sentry?: boolean
  wave?: string
  span?: number
  size?: number
}
export type SyncSpec = Point & {
  id: string
  width: number
  captain?: boolean
  duration?: number // survival time in ticks
  height?: number
  depth?: number
  burst?: number // seconds of Warp Boost after release
  destructible?: boolean // beam wall, also vulnerable to a close Warp Pop
}
export type Packet = { p: Point; v: Point; owner?: Foe; returned: boolean; born: number }
// A frozen contact point for the renderer. The player can cover a platform
// in the time it takes a defeated enemy to come down.
export type Strike = Point & { move: 'smash' | 'stomp' | 'parry' | 'return' | 'crash' }
type State = 'idle' | 'windup' | 'charge' | 'stun' | 'open'

export const cageDepth = 29
export function inRoom(s: SyncSpec, p: Point) {
  return (
    p.z >= s.z - (s.depth ?? cageDepth) &&
    p.z <= s.z &&
    Math.abs(p.x - s.x) <= s.width / 2 &&
    p.y >= s.y - 1 &&
    p.y <= s.y + (s.height ?? 6)
  )
}
export const windup = 54
export const reload = 168
// A runner can cross the entire firing lane during the normal windup.
// Roadside gunners start with a shorter fuse, then reload at arena speed.
export const chargeTicks = (f: Foe) =>
  f.spec.sentry && !f.shot ? 96 : f.spec.captain && f.plates === 1 ? HZ : reload
export const packetReturnSpeed = 34
export const stunned = 120
export const tapWindow = 24
// How long a barrier stands before a Warp Pop can clear its whole room.
export const popOffer = 14 * HZ
export const popRadius = 4.8
// The reticles and the attack use the same reach, including tethered pairs.
export function inBlast(g: Game, enemy: Bot | Foe, radius = g.blastRadius) {
  if (enemy.dead || Math.abs(g.p.y - enemy.p.y) > 3) return false
  const tether = 'kind' in enemy && enemy.kind === 'divergence' ? enemy.gap(g.tick) : 0
  return dist(g.p, enemy.p) <= radius + tether
}

export const giant = 1.4
export const diveWindup = 70
export const diveTicks = 44
const wingDelay = 18
function sound(g: Game, type: string, source: Point) {
  g.events.push({ type, value: 0, source: { ...source } })
}
const dt = 1 / HZ
const body: Record<FoeKind, [radius: number, height: number]> = {
  interrupt: [1.2, 1.5],
  scoreboard: [1, 2],
  divergence: [0.85, 1.9],
  leak: [1, 1.5],
  conflict: [1.35, 2.2],
  miss: [0.7, 0.9],
}

// The course camera sits high and far. Drawn at true scale they look like toys.
const stature: Record<FoeKind, number> = {
  interrupt: 1.25,
  scoreboard: 1.12,
  divergence: 1.1,
  leak: 1,
  conflict: 1.05,
  miss: 1.2,
}

export class Foe {
  spec: FoeSpec
  kind: FoeKind
  p: Point
  previous: Point
  plates = 0
  lastPlate = -Infinity
  followUp = false
  burstAt = -1
  crashed = false
  strike?: Strike
  caught = 0
  state: State = 'idle'
  since = 0
  // Units along the course plane. The model turns to face this way.
  dir = { x: 0, z: -1 }
  size: number
  seen = -1
  passed = false
  flight?: Flight
  // Keep the launch direction for recoil even after an immediate reflection.
  shot?: { tick: number; velocity: Point }
  // An interrupted charge folds up without producing a muzzle flash.
  cancelled?: { tick: number; age: number }
  constructor(spec: FoeSpec) {
    this.plates = spec.captain ? 3 : 0
    this.spec = spec
    this.kind = spec.kind
    this.p = { x: spec.x, y: spec.y, z: spec.z }
    this.previous = { ...this.p }
    this.size = (spec.size ?? 1) * (spec.size === undefined ? stature[spec.kind] : 1)
  }
  get dead() {
    return this.burstAt >= 0
  }
  spawnedInArena(arena: Surface) {
    // An overpass can be higher than the dome. Check the original post, even for a moving swarm.
    const origin = this.flight?.origin ?? this.spec
    return origin.y >= arena.y && on(origin, arena, 0)
  }
  get radius() {
    return body[this.kind][0] * this.size
  }
  get height() {
    // The top of the gold armour must remain within an ordinary jump.
    const top = body[this.kind][1] * this.size
    return this.spec.captain ? Math.min(2.42, top) : top
  }
  // Half the distance between a divergent pair.
  gap(tick: number) {
    const span = this.spec.span ?? 2
    return 1.6 + span * (0.5 + 0.5 * Math.sin(tick * dt * 1.7 + this.spec.z))
  }
  set(state: State, tick: number) {
    this.state = state
    this.since = tick
  }
}

// The captain breaks first, then the two pairs in its wake. Slots stay
// distinct even if a member is picked off before the others launch.
type Flight = {
  origin: FoeSpec
  slot: number
  start: Point
  peak: Point
  mark: Point
  slope: number
  side: number
  launched: number
  delay: number
  gate?: SyncSpec
}
function swarm(spec: FoeSpec): Foe[] {
  return (spec.escort ? [0] : [0, -1, 1, -2, 2]).map((slot) => {
    const rank = Math.abs(slot)
    const f = new Foe({
      ...spec,
      x: spec.x + (spec.wave ? 1.95 : 2.45) * slot,
      y: spec.y + (rank === 1 ? 1.35 : 2),
      z: spec.z - 1.6 + rank * 1.75,
    })
    f.flight = {
      origin: spec,
      slot,
      start: { ...f.p },
      peak: { ...f.p },
      mark: { ...f.p },
      slope: 0,
      side: 1,
      launched: -1,
      delay: 0,
    }
    return f
  })
}
export const spawn = (spec: FoeSpec) => (spec.kind === 'miss' ? swarm(spec) : [new Foe(spec)])

// Solve the intercept at constant horizontal velocity for both the sight and the live packet.
export function packetVelocity(g: Game, p: Point, out: Point) {
  const speed = 16
  const dx = g.p.x - p.x,
    dz = g.p.z - p.z
  const a = speed ** 2 - g.v.x ** 2 - g.v.z ** 2
  const dot = dx * g.v.x + dz * g.v.z
  const r2 = dx * dx + dz * dz
  const divisor = Math.sqrt(Math.max(0, dot * dot + a * r2)) - dot
  const lead = divisor > 0 ? Math.min(2, r2 / divisor) : 0
  const tx = dx + g.v.x * lead,
    tz = dz + g.v.z * lead
  const n = Math.max(0.01, Math.hypot(tx, tz))
  out.x = (tx / n) * speed
  out.y = ((g.p.y + 0.8 - p.y - 1.3) * speed) / n
  out.z = (tz / n) * speed
  return out
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))
function ease(n: number) {
  const u = clamp(n, 0, 1)
  return u * u * (3 - 2 * u)
}

// Pick a point once, before the tell. On split routes snap the captain's
// strike to the inside of a landing pad, never paint a target in the gap.
function lockDive(g: Game, f: Foe, arena: boolean) {
  const flight = f.flight!
  const { origin, slot, start, peak, mark } = flight
  const rank = Math.abs(slot)
  const gate = flight.gate
  // Two squadrons guarding one gate make a pincer, leaving the middle
  // readable. The delayed wing arrives after the other captain has passed.
  const flank =
    gate &&
    flight.launched === g.tick &&
    g.course.foes.some((q) => q.wave === gate.id && q.kind === 'miss' && q.x !== origin.x)
      ? Math.sign(origin.x - gate.x)
      : 0
  flight.delay = rank * wingDelay + (flank < 0 ? 26 : 0)
  const lead = (diveWindup + diveTicks + flight.delay) * dt
  let x = g.p.x + clamp(g.v.x * 0.26, -1.5, 1.5)
  if (gate && flank) x = clamp(x, gate.x - 5, gate.x + 5) + flank * 2.6
  x += slot * (flank ? 1.39 : 1.72)
  const z =
    g.p.z + (arena ? clamp(g.v.z * 0.25, -2, 2) : clamp(g.v.z * lead, 0, 18 + rank * 2 + (flank < 0 ? 3 : 0)))
  Object.assign(start, f.p)
  Object.assign(mark, { x, y: origin.y, z })
  flight.slope = 0
  if (arena) {
    const c = g.boss.center
    // Two simultaneous summons should not put two sights on the same spot.
    if (
      !slot &&
      g.encounters.foes.list.some(
        (q) =>
          q !== f &&
          !q.dead &&
          q.flight?.slot === 0 &&
          q.state === 'windup' &&
          dist(q.flight.mark, mark) < 2.6,
      )
    )
      x += x > c.x ? -3.2 : 3.2
    const q = arenaPoint(x - c.x, z - c.z, f.radius)
    mark.x = c.x + q.x
    mark.z = c.z + q.z
  } else {
    const chute = under(g.course.slides, z, x)
    if (chute) {
      const strip = section(chute, z, x)
      mark.y = strip.y
      if (!slot) {
        const w = Math.max(0, chute.width / 2 - 1.15)
        mark.x = clamp(x, strip.x - w, strip.x + w)
        mark.y = section(chute, z, mark.x).y
        flight.slope = Math.atan(section(chute, z + 0.5, mark.x).y - section(chute, z - 0.5, mark.x).y)
      }
    } else if (!slot) {
      let nearest = Infinity
      for (const deck of g.tops) {
        if (!deck.w || Math.abs(deck.y - origin.y) > 4) continue
        const w = Math.max(0, deck.w / 2 - 1.1)
        const d = Math.max(0, deck.d! / 2 - 1.1)
        const tx = clamp(x, deck.x - w, deck.x + w)
        const tz = clamp(z, deck.z - d, deck.z + d)
        const cost = (tx - x) ** 2 + (tz - z) ** 2
        if (cost >= nearest) continue
        nearest = cost
        Object.assign(mark, { x: tx, y: deck.y, z: tz })
      }
    }
  }
  if (gate) {
    // Keep the outside wing off the posts and the dive in front of the net.
    const span = gate.width / 2 - 1.4
    mark.x = clamp(mark.x, gate.x - span, gate.x + span)
    mark.z = Math.min(mark.z, gate.z - 1.6)
  }
  const side = Math.sign(slot || flank || mark.x - origin.x) || 1
  flight.side = side
  peak.x = slot
    ? mark.x * 0.45 + (origin.x + 2.05 * slot) * 0.55
    : start.x + (mark.x - start.x) * 0.28 + side * 2.35
  peak.z = start.z + (mark.z - start.z) * 0.27
  peak.y = Math.max(origin.y, mark.y) + (slot ? 1.2 + 0.52 * rank : 5.1)
  const d = Math.max(0.01, dist(peak, mark))
  f.dir.x = (mark.x - peak.x) / d
  f.dir.z = (mark.z - peak.z) / d
  f.set('windup', g.tick)
}

export class Foes {
  list: Foe[]
  packets: Packet[] = []
  opened = new Map<string, number>()
  armed = new Map<string, number>()
  // When each ambush room last ran out of standing attackers.
  private emptied = new Map<string, number>()
  private lastHurt = -HZ
  constructor(specs: readonly FoeSpec[] = []) {
    this.list = specs.flatMap(spawn)
  }
  add(...specs: FoeSpec[]) {
    const next = specs.flatMap(spawn)
    this.list.push(...next)
    return next
  }
  // Give a respawn some air. Anything nearby goes home and takes a breath.
  calm(g: Game) {
    this.quiet = g.tick + Math.round(1.1 * HZ)
    this.packets = []
    // Restart the encounter clock on a retry. Defeated foes stay down.
    for (const s of g.course.syncs) {
      if (this.opened.has(s.id)) continue
      this.armed.delete(s.id)
      this.emptied.delete(s.id)
    }
    for (const f of this.list) {
      if (f.dead || (!f.spec.wave && Math.abs(f.p.z - g.anchor.z) > 45)) continue
      Object.assign(f.p, { x: f.spec.x, y: f.spec.y, z: f.spec.z })
      if (f.flight) f.dir = { x: 0, z: -1 }
      f.shot = f.cancelled = undefined
      f.followUp = false
      f.seen = -1
      f.passed = false
      f.set('idle', g.tick)
    }
  }
  private quiet = 0
  private tapped(g: Game) {
    return g.boss.active ? g.boss.deflecting : g.tick - g.tapAt < tapWindow
  }
  kill(g: Game, f: Foe, clean = true, move: Strike['move'] | undefined = clean ? 'smash' : undefined) {
    if (f.dead) return
    if (f.spec.captain) {
      // Only a deliberate attack inside the live room can remove a plate.
      const id = f.spec.wave!
      if (!clean || !this.armed.has(id) || g.tick - f.lastPlate < hitPause) return
      if (guarded(f)) {
        f.set('open', g.tick)
        g.emit('bump')
        return
      }
      f.lastPlate = g.tick
      f.followUp = false
      g.emit('captainHit', --f.plates)
      const room = g.course.syncs.find((s) => s.id === id)!
      if (f.kind === 'leak' || !f.plates) {
        for (const other of this.list)
          if (other.spec.wave === id && other !== f) this.kill(g, other, false, 'crash')
        if (f.plates) this.add(...escorts(g.level, room))
      }
      if (f.plates) {
        f.set('stun', g.tick)
        return
      }
    }
    f.burstAt = g.tick
    f.crashed = !clean
    if (f.flight) f.flight.side = Math.sign(f.p.x - g.p.x) || f.flight.side
    else if (move) f.strike = { ...g.p, move }
    if (!clean) return
    g.encounters.smashed++
    // Every beaten enemy frees a thread it was holding.
    const saved = g.join(f.kind === 'miss' ? 0 : 1)
    g.encounters.rescued += saved
    g.flow = Math.min(1, g.flow + (f.kind === 'miss' ? 0.03 : 0.08))
    g.emit('smash', saved)
  }
  private hurt(g: Game, amount: number, type: 'hit' | 'crash' = 'hit') {
    if (g.tick - this.lastHurt < 66) return false
    this.lastHurt = g.tick
    if (g.armored) {
      g.emit('shield')
      return true
    }
    if (g.boss.active && g.boss.block(g)) return true
    g.emit(type, g.lose(amount))
    return true
  }
  pop(g: Game, radius = g.blastRadius) {
    for (const s of g.course.syncs)
      if (s.destructible && inRoom(s, g.p) && s.z - g.p.z <= radius) this.breakSeal(g, s)
    for (const f of [...this.list]) {
      // After a prolonged fight, one deliberate Warp Pop can reach a
      // straggler anywhere in this room.
      const gate = f.spec.wave ? g.course.syncs.find((s) => s.id === f.spec.wave) : undefined
      if (
        gate &&
        !gate.captain &&
        inRoom(gate, g.p) &&
        g.tick - (this.armed.get(gate.id) ?? g.tick) > popOffer
      ) {
        this.kill(g, f)
        continue
      }
      if (gate?.captain && !this.armed.has(gate.id)) continue
      if (!inBlast(g, f, radius)) continue
      if (!f.spec.captain && f.size > giant && f.kind === 'interrupt') f.set('stun', g.tick)
      else this.kill(g, f)
    }
  }
  step(g: Game, from: Point) {
    const arena = g.boss.active
    for (const f of [...this.list]) {
      if (f.dead) continue
      if (arena && !f.spawnedInArena(g.boss.center)) continue
      const ahead = f.p.z - g.p.z
      if (!arena && (ahead > 40 || ahead < -30 || g.tick < this.quiet)) continue
      // An ambush holds its fire until the barrier is up.
      if (f.spec.wave && !this.armed.has(f.spec.wave)) continue
      Object.assign(f.previous, f.p)
      if (f.seen < 0) {
        f.seen = g.tick
        f.since = g.tick
      }
      if (f.spec.captain) this.captain(g, f)
      else this.think(g, f, arena)
      if (!f.dead) this.touch(g, f, from)
    }
    this.fly(g)
    if (!arena) this.barriers(g, from)
  }
  // Keep a roaming enemy inside the dome. Reports a collision with the rim.
  private contain(g: Game, f: Foe) {
    const c = g.boss.center
    const x = f.p.x - c.x,
      z = f.p.z - c.z
    const q = arenaPoint(x, z, f.radius)
    if (Math.abs(q.x - x) + Math.abs(q.z - z) < 1e-6) return false
    f.p.x = c.x + q.x
    f.p.z = c.z + q.z
    return true
  }
  private supported(g: Game, p: Point) {
    return g.tops.some((s) => Math.abs(s.y - p.y) < 0.35 && on(p, s, 0.2))
  }
  private walk(g: Game, f: Foe, speed: number, arena: boolean) {
    const dx = g.p.x - f.p.x,
      dz = g.p.z - f.p.z
    const d = Math.max(0.01, Math.hypot(dx, dz))
    f.dir = { x: dx / d, z: dz / d }
    const next = { x: f.p.x + f.dir.x * speed * dt, y: f.p.y, z: f.p.z + f.dir.z * speed * dt }
    if (!arena && f.kind === 'leak' && f.spec.span !== undefined) {
      const d = dist(next, f.spec)
      if (d > f.spec.span) {
        next.x = f.spec.x + ((next.x - f.spec.x) * f.spec.span) / d
        next.z = f.spec.z + ((next.z - f.spec.z) * f.spec.span) / d
      }
    }
    if (arena) {
      Object.assign(f.p, next)
      this.contain(g, f)
    } else if (this.supported(g, next)) Object.assign(f.p, next)
  }
  private captain(g: Game, f: Foe) {
    const room = g.course.syncs.find((s) => s.id === f.spec.wave)!
    const age = g.tick - f.since
    const { speed } = captains[g.level]
    const last = f.plates === 1
    const p = f.p
    const d = Math.max(0.01, dist(p, g.p))
    if (f.state === 'stun' || f.state === 'open') {
      if (age >= (f.state === 'open' || f.since !== f.lastPlate ? stunned : hitPause)) f.set('idle', g.tick)
      return
    }
    // Keep charges on the combat floor. Ampere's side dies move
    // independently, so the crab stays on the central casting bed.
    const span = Math.min(room.width / 2 - f.radius, g.level === 'ampere' ? 5 : 8)
    const contain = () => {
      const x = clamp(p.x, room.x - span, room.x + span)
      const z = clamp(p.z, room.z - (room.depth ?? cageDepth) + 3, room.z - 3)
      const hit = p.x !== x || p.z !== z
      p.x = x
      p.z = z
      return hit
    }
    if (f.kind === 'scoreboard') {
      if (d > 11 || g.p.z > p.z + 1) this.walk(g, f, speed, false)
      this.think(g, f, false)
      contain()
      return
    }
    const shield = f.kind === 'conflict'
    if (f.kind === 'leak') {
      f.size = Math.min(2.15, 1.65 + age / (4 * HZ))
      if (!last) {
        this.walk(g, f, speed, false)
        contain()
        return
      }
    }
    if (f.state === 'charge') {
      const rush = shield ? (last ? 21 : 15) : f.kind === 'leak' ? 18 : speed
      p.x += f.dir.x * rush * dt
      p.z += f.dir.z * rush * dt
      if (contain() || age >= (shield ? 32 : HZ)) {
        if (last && f.kind === 'interrupt' && !f.followUp) {
          f.followUp = true
          f.set('windup', g.tick)
          sound(g, 'warning', p)
        } else {
          f.followUp = false
          f.set(shield ? 'open' : 'stun', g.tick)
        }
      }
      return
    }
    if (f.state === 'idle') {
      this.walk(g, f, shield ? speed : 2, false)
      contain()
      if (age >= 48 && (!shield || d < 7)) {
        f.set('windup', g.tick)
        sound(g, 'warning', p)
      }
      return
    }
    const delay = shield ? 78 : windup
    if (age < delay - 28 && d > 0.1) f.dir = { x: (g.p.x - p.x) / d, z: (g.p.z - p.z) / d }
    if (age >= delay) f.set('charge', g.tick)
  }
  private think(g: Game, f: Foe, arena: boolean) {
    const { p } = f
    const age = g.tick - f.since
    const dx = g.p.x - p.x,
      dz = g.p.z - p.z,
      d = Math.max(0.01, Math.hypot(dx, dz))
    const level = Math.abs(g.p.y - p.y) < 4
    // Stragglers from an ambush catch up instead of hiding behind the camera.
    if (!arena && f.spec.wave && dz > 2 && d > 2 && f.kind !== 'interrupt' && f.kind !== 'miss')
      this.walk(g, f, 6, false)
    switch (f.kind) {
      case 'interrupt': {
        if (f.state === 'idle') {
          f.dir = { x: dx / d, z: dz / d }
          if (level && (arena ? age > 40 : f.spec.wave ? d < 24 : dz < -3 && dz > -24 && Math.abs(dx) < 9)) {
            f.set('windup', g.tick)
            sound(g, 'warning', p)
          }
        } else if (f.state === 'windup') {
          // Aim until the last moment, then commit. A late sidestep wins.
          if (age < windup - 12) f.dir = { x: dx / d, z: dz / d }
          if (age >= windup) f.set('charge', g.tick)
        } else if (f.state === 'charge') {
          const speed = (f.size > giant ? 19 : 21) * dt
          p.x += f.dir.x * speed
          p.z += f.dir.z * speed
          if (!f.passed && dx * f.dir.x + dz * f.dir.z < -1.5) {
            f.passed = true
            g.emit('sidestep')
          }
          if (arena) {
            if (this.contain(g, f) || age > 130) f.set('stun', g.tick)
          } else {
            if (!this.supported(g, p)) p.y -= 14 * dt
            if (age > 120 || f.p.y < f.spec.y - 6) this.kill(g, f, false)
          }
        } else if (age > stunned) {
          f.passed = false
          f.set('idle', g.tick)
        }
        break
      }
      case 'scoreboard': {
        f.dir = { x: dx / d, z: dz / d }
        const outOfRange = f.spec.sentry
          ? Math.abs(g.p.y - p.y) >= 5.5 || g.tunnel || g.glide || g.overclock || g.ride || g.rail >= 0
          : !level
        // Sprinting past can interrupt a charge. Stopping beside the gun
        // leaves it free to reload and fire, even just beyond the post.
        const rushing = (d < 3.5 || (f.spec.sentry && dz > -7)) && g.currentSpeed > 8
        const passed = !arena && !f.spec.wave && dz > 0 && d > 7
        if (outOfRange || d > 34 || rushing || passed) {
          if (age > 1) f.cancelled = { tick: g.tick, age }
          f.since = g.tick
          break
        }
        if (age < chargeTicks(f)) break
        f.since = g.tick
        // A gate guard can walk during this tick. Aim from the same pre-step
        // position as the range check, and emit the packet at its new position.
        const velocity = packetVelocity(g, f.previous, { x: 0, y: 0, z: 0 })
        f.shot = { tick: g.tick, velocity }
        this.packets.push({
          p: { x: p.x, y: p.y + 1.3, z: p.z },
          v: velocity,
          owner: f,
          returned: false,
          born: g.tick,
        })
        sound(g, 'packet', p)
        break
      }
      case 'divergence':
        if (arena) this.walk(g, f, 2.3, true)
        break
      case 'leak': {
        const small = (f.spec.size ?? 1) < 0.8
        if (!small) f.size = Math.min(1.75, 0.9 + ((g.tick - f.seen) / HZ) * 0.34)
        if (level && d < 26) this.walk(g, f, small ? 8.5 : arena ? 2.7 : 1.8, arena)
        break
      }
      case 'conflict': {
        if (f.state === 'open') {
          if (age > stunned) f.set('idle', g.tick)
          break
        }
        if (f.state === 'windup') {
          if (age >= 78) f.set('charge', g.tick)
          break
        }
        if (f.state === 'charge') {
          if (age >= 26) f.set('open', g.tick)
          else this.walk(g, f, 15, arena)
          break
        }
        if (level && d < 6 && age > 28) {
          f.dir = { x: dx / d, z: dz / d }
          f.set('windup', g.tick)
          sound(g, 'warning', p)
          break
        }
        if (arena || (level && d < 10)) this.walk(g, f, 2.4, arena)
        else if (level) {
          const span = f.spec.span ?? 3
          const target = Math.max(f.spec.x - span, Math.min(f.spec.x + span, g.p.x))
          p.x += Math.max(-4.4 * dt, Math.min(4.4 * dt, target - p.x))
          f.dir = { x: dx / d, z: dz / d }
        }
        break
      }
      case 'miss':
        this.dive(g, f, arena)
        break
    }
  }
  private dive(g: Game, f: Foe, arena: boolean) {
    const { p } = f
    const flight = f.flight!
    const { origin, start, peak, mark } = flight
    if (f.state === 'idle') {
      if (!arena && (dist(origin, g.p) > 23 || Math.abs(origin.y - g.p.y) > 7)) return
      flight.launched = g.tick
      if (f.spec.wave) flight.gate = g.course.syncs.find((s) => s.id === f.spec.wave)
      lockDive(g, f, arena)
    }
    if (g.tick - flight.launched > 7 * HZ) {
      this.kill(g, f, false)
      return
    }
    const age = g.tick - f.since
    const gate = flight.gate
    if (f.state === 'windup') {
      const u = (age - flight.delay) / diveWindup
      const up = ease(u / 0.68)
      p.x = start.x + (peak.x - start.x) * up
      p.y = start.y + (peak.y - start.y) * up + 0.38 * Math.sin(Math.PI * ease(u))
      p.z = start.z + (peak.z - start.z) * up
      if (u >= 1) f.set('charge', g.tick)
    } else if (f.state === 'charge') {
      // Accelerate out of the hang, then carry straight through the mark.
      // No tracking a late sidestep or a jumping target.
      const u = Math.min(1, age / diveTicks)
      const plunge = u * (0.38 + 0.62 * u)
      const through = clamp((age - diveTicks) / 30, 0, 1)
      const travel = 4 * through * (2 - through)
      p.x = peak.x + (mark.x - peak.x) * plunge + f.dir.x * travel
      p.z = peak.z + (mark.z - peak.z) * plunge + f.dir.z * travel
      p.y = peak.y + (mark.y + 1.35 - peak.y) * ease(u) + 1.45 * through * through
      if (through === 1) {
        Object.assign(start, p)
        f.set('stun', g.tick)
      }
    } else {
      // Loop back into view at a barrier. Never make the runner turn
      // around to find a straggler parked behind the camera.
      if (gate) {
        const u = ease(age / 52)
        p.z = start.z + (gate.z - 2.5 - start.z) * u
        p.x = start.x + (mark.x - start.x) * u + flight.side * 2 * Math.sin(Math.PI * u)
        p.y = start.y - 1.15 * u + 1.9 * Math.sin(Math.PI * u)
      }
      // Regroup for another pass if the runner has stayed to fight.
      if (age >= (gate ? 52 : 42) && (arena || gate || p.z >= g.p.z - 1)) lockDive(g, f, arena)
    }
    if (arena) this.contain(g, f)
    if (gate) {
      if (p.z > gate.z - 3) p.x = clamp(p.x, gate.x - gate.width / 2 + 1.3, gate.x + gate.width / 2 - 1.3)
      p.z = Math.min(p.z, gate.z - 1.6)
    }
  }
  private touch(g: Game, f: Foe, from: Point) {
    if (g.tunnel || g.glide) return
    const p = g.p
    if (f.kind === 'divergence') {
      this.pair(g, f, from)
      return
    }
    const top = f.p.y + f.height
    const dx = p.x - f.p.x,
      dz = p.z - f.p.z
    const d = Math.hypot(dx, dz)
    if (f.kind === 'miss') {
      const low = p.y + 0.8 - f.p.y
      if (Math.abs(low) > 1.9) return
      // The wings of a wide warp do the work. A tight pack leaves 07 exposed.
      // A head-on dive can punch through a sprinting formation. Sidestep,
      // brake to sweep, or catch the leader with Gather.
      const diving = f.flight?.slot === 0 && g.currentSpeed > 8 && Math.abs(dx) < 1.15
      const swept = !diving && g.tight < 0.4 && g.lanes >= 8 && Math.abs(dx) < 4.2 && dz > -1.15 && dz < 2.7
      if (swept || (g.armored && d < 2)) this.kill(g, f)
      else if (f.state === 'charge' && d < 1.15) {
        if (this.tapped(g)) {
          g.boss.turned()
          this.kill(g, f)
        } else {
          this.hurt(g, diving ? 3 : 1)
          this.kill(g, f, false, 'crash')
        }
      }
      return
    }
    const reach = f.radius + (g.armored ? 1.3 : 0.62)
    // A charge can be turned just before contact.
    if (
      f.kind === 'interrupt' &&
      f.state === 'charge' &&
      d < reach + 1.4 &&
      this.tapped(g) &&
      f.size <= giant
    ) {
      g.boss.turned()
      sound(g, 'parry', f.p)
      this.kill(g, f, true, 'parry')
      return
    }
    if (d >= reach || p.y > top + 0.1 || p.y < f.p.y - 1.6) return
    const stomp = g.v.y < 0 && from.y >= top - 0.35
    if (f.spec.captain) {
      if (stomp) {
        p.y = top + 0.12
        g.launch(11)
        this.kill(g, f, true, 'stomp')
      } else if (f.state === 'charge' || (f.state === 'idle' && f.kind === 'leak')) {
        if (this.hurt(g, 3) && g.ground) {
          g.v.x = (9 * dx) / Math.max(d, 0.1)
          g.v.z = (9 * dz) / Math.max(d, 0.1)
        }
      }
      return
    }
    // Only the giant bull is too big to smash. A grown Leak still pops.
    if (g.armored && (f.kind !== 'interrupt' || f.size <= giant)) this.kill(g, f)
    else if (stomp) {
      p.y = top + 0.12
      g.launch(9.4)
      if (f.kind === 'interrupt' && f.size > giant) return
      if (f.kind === 'conflict' && f.state !== 'open') {
        f.set('open', g.tick)
        g.emit('bump')
        return
      }
      const split = f.kind === 'leak' && (f.spec.size ?? 1) >= 0.8
      this.kill(g, f, true, 'stomp')
      if (split)
        for (const side of [-1, 1]) {
          const next = { x: f.p.x + side * 1.5, y: f.p.y, z: f.p.z + (g.boss.active ? 0.6 : 3.8) }
          if (g.boss.active || this.supported(g, next)) this.add({ ...f.spec, ...next, size: 0.62 })
        }
    } else if (f.kind === 'interrupt' && f.state === 'stun') {
      if (f.size <= giant) this.kill(g, f)
    } else {
      // Everything solid pushes back. The shield keeps standing.
      const stays = f.kind === 'conflict' || f.size > giant
      if (g.ground) {
        const k = d > 0.05 ? 1 / d : 0
        g.v.x = dx * k * 9
        g.v.z = d > 0.05 ? dz * k * 9 : -9
      }
      if (
        this.hurt(
          g,
          f.kind === 'conflict' && f.state !== 'charge' ? 2 : f.kind === 'leak' ? Math.ceil(3 * f.size) : 4,
        )
      )
        f.passed = true
      if (!stays) this.kill(g, f, false, 'crash')
    }
  }
  private pair(g: Game, f: Foe, from: Point) {
    const p = g.p
    const w = f.gap(g.tick)
    for (const side of [-1, 1]) {
      const d = Math.hypot(p.x - f.p.x - side * w, p.z - f.p.z)
      const top = f.p.y + f.height
      if (d > f.radius + (g.armored ? 1.3 : 0.55) || p.y > top + 0.1 || p.y < f.p.y - 1.6) continue
      if (g.v.y < 0 && from.y >= top - 0.35) {
        p.y = top + 0.12
        g.launch(9.4)
        this.kill(g, f, true, 'stomp')
      } else if (g.armored) this.kill(g, f)
      else {
        this.hurt(g, 4)
        this.kill(g, f, false, 'crash')
      }
      return
    }
    // The tether sits at knee height across the whole gap.
    const crossed = Math.abs(p.z - f.p.z) < 0.32 || (p.z - f.p.z) * (from.z - f.previous.z) < 0
    if (!crossed || Math.abs(p.x - f.p.x) > w || p.y < f.p.y - 0.4) return
    if (p.y < f.p.y + 0.85) this.hurt(g, 3, 'crash')
    else if (p.y < f.p.y + 4 && !f.passed) {
      f.passed = true
      g.emit('sidestep')
    }
  }
  private fly(g: Game) {
    this.packets = this.packets.filter((q) => {
      if (g.tick - q.born > 3 * HZ) return false
      const { p, v } = q
      const target = q.owner
      if (q.returned && target) {
        const x = target.p.x - p.x,
          y = target.p.y + 1.2 - p.y,
          z = target.p.z - p.z
        const d = Math.hypot(x, y, z)
        if (d < 1 || target.dead) {
          this.kill(g, target, true, 'return')
          return false
        }
        const s = packetReturnSpeed / d
        q.v = { x: x * s, y: y * s, z: z * s }
      }
      p.x += q.v.x * dt
      p.y += v.y * dt
      p.z += q.v.z * dt
      if (q.returned) return true
      if (Math.hypot(p.x - g.p.x, p.z - g.p.z) > 1.25 || Math.abs(p.y - g.p.y - 0.8) > 1.35) return true
      if (this.tapped(g)) {
        q.returned = true
        q.born = g.tick
        g.boss.turned()
        sound(g, 'parry', p)
        return true
      }
      this.hurt(g, 3, 'crash')
      return false
    })
  }
  // Bring a replacement in well clear of 07 and beside or ahead of them,
  // where the course camera shows the whole wind-up.
  private entrance(g: Game, s: SyncSpec): Point {
    const away = g.p.x > s.x ? -1 : 1
    const options = [
      ...[away, -away].flatMap((side) =>
        [0, 6].map((ahead) => ({
          x: s.x + side * Math.min(8, s.width / 2 - 1.6),
          y: s.y,
          z: Math.max(s.z - 19, Math.min(s.z - 3, g.p.z + ahead)),
        })),
      ),
      { x: s.x, y: s.y, z: s.z - 9 },
      { x: s.x, y: s.y, z: s.z - 18 },
    ].filter((q) => inRoom(s, q) && this.supported(g, q))
    const gap = (q: Point) => Math.hypot(q.x - g.p.x, q.z - g.p.z)
    return (
      options.find((q) => gap(q) >= 7) ??
      options.sort((a, b) => gap(b) - gap(a))[0] ?? { x: s.x, y: s.y, z: s.z - 9 }
    )
  }
  private release(g: Game, s: SyncSpec) {
    this.opened.set(s.id, g.tick)
    this.emptied.delete(s.id)
    this.packets = this.packets.filter((q) => q.owner?.spec.wave !== s.id)
    g.shared = Math.max(4, g.shared)
    g.wake(8)
    if (s.burst && !g.armored) {
      g.encounters.activate(g, 'cache')
      g.encounters.until = g.tick + Math.round(HZ * s.burst)
    }
    g.emit('sync', s.destructible ? 1 : 0)
  }
  // A wall awards momentum once, even if a Pop and the beam land together.
  breakSeal(g: Game, s: SyncSpec) {
    if (!s.destructible || this.opened.has(s.id)) return
    if (!this.armed.has(s.id)) this.armed.set(s.id, g.tick)
    g.flow = Math.min(1, g.flow + 0.16)
    this.release(g, s)
  }
  // A synchronization barrier. Nobody moves on until the wave has arrived.
  private barriers(g: Game, from: Point) {
    for (const s of g.course.syncs) {
      if (this.opened.has(s.id)) continue
      // A runner on the overhead freight line can pass above a solid wall.
      if (s.destructible && g.p.y > s.y + (s.height ?? 6)) continue
      const to = s.z - g.p.z
      const depth = s.depth ?? cageDepth
      const plane = s.z - 0.7
      const crossing = from.z <= plane && g.p.z > plane
      // Test the rear wall before culling the room. A runner
      // stepping back over the line is already outside at the new position.
      const enclosed = s.captain || s.duration
      if (enclosed && this.armed.has(s.id)) {
        if (from.z >= s.z - depth && g.p.z < s.z - depth) {
          g.p.z = s.z - depth
          g.v.z = Math.max(0, g.v.z)
        }
      }
      if (!crossing && (to > depth + 1 || to < 0)) continue
      if ((crossing || to <= depth - (enclosed ? 3 : 0)) && !this.armed.has(s.id)) {
        this.armed.set(s.id, g.tick)
        if (!s.destructible) g.emit('ambush', s.captain ? 1 : 0)
      }
      const armed = this.armed.get(s.id)
      if (armed === undefined) continue
      const wave = this.list.filter((f) => f.spec.wave === s.id)
      if (enclosed && g.p.z >= s.z - depth) {
        const side = Math.sign(g.p.x - s.x)
        const limit = s.width / 2 - 0.7
        if (Math.abs(g.p.x - s.x) > limit) {
          g.p.x = s.x + side * limit
          if (g.v.x * side > 0) g.v.x = 0
        }
      }
      if (s.duration && g.tick - armed >= s.duration) {
        for (const f of wave) this.kill(g, f, false)
      }
      let left = s.captain
        ? !wave.some((f) => f.spec.captain && f.dead && !f.plates)
        : s.destructible || wave.some((f) => !f.dead)
      // A room cannot be won by letting every attacker crash. Keep one
      // opponent in reach, even if the whole first wave went over the edge.
      if (!enclosed && !left && wave.length && wave.every((f) => f.crashed)) {
        const since = this.emptied.get(s.id)
        // The offered Warp Pop counts even between two arrivals.
        const popped = g.tick - armed > popOffer && g.tick - g.warpPopTick <= 1
        if (popped) this.emptied.delete(s.id)
        else if (since === undefined) this.emptied.set(s.id, g.tick)
        else if (g.tick - since > 0.6 * HZ) {
          this.emptied.delete(s.id)
          this.add({ kind: 'interrupt', ...this.entrance(g, s), wave: s.id })
        }
        left = !popped
      }
      if (!left) {
        this.release(g, s)
      } else if (g.p.z > plane) {
        g.p.z = plane
        g.v.z = Math.min(0, g.v.z)
        // Release scripted motion immediately so the next tick cannot
        // advance its own path through the net. Gravity delivers the crew.
        g.glide = g.ride = g.split = g.branch = g.link = undefined
        g.rail = -1
        g.flight = 0
      }
    }
  }
}
