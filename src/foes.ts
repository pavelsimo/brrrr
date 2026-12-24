import { arenaPoint } from './arena.ts'
import { HZ, dist, on, type Point } from './course.ts'
import type { Game } from './sim.ts'

// Six kinds of trouble, each answered by a different move.
// interrupt   Preempts your lane. Sidestep it, stomp it, or tap Gather to flip it.
// scoreboard  Stalls until six lamps fill, then fires. Tap Gather to return the packet.
// divergence  Two halves of one branch joined by a tether. Jump it or stomp either half.
// leak        Grows while you ignore it. A stomp splits it into two small ones.
// conflict    Hides behind a riot shield. Warp Pop it, or stomp twice.
// miss        A swarm of cache misses. A spread warp sweeps them up.
export type FoeKind = 'interrupt' | 'scoreboard' | 'divergence' | 'leak' | 'conflict' | 'miss'
export type FoeSpec = Point & { kind: FoeKind; wave?: string; span?: number; size?: number }
export type SyncSpec = Point & { id: string; width: number }
export type Packet = { p: Point; v: Point; owner?: Foe; returned: boolean; born: number }
type State = 'idle' | 'windup' | 'charge' | 'stun' | 'open'

export const windup = 54
export const reload = 168
export const stunned = 120
export const tapWindow = 24
export const popRadius = 4.8
export const giant = 1.4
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
  burstAt = -1
  crashed = false
  caught = 0
  state: State = 'idle'
  since = 0
  // Units along the course plane. The model turns to face this way.
  dir = { x: 0, z: -1 }
  size: number
  seen = -1
  passed = false
  constructor(spec: FoeSpec) {
    this.spec = spec
    this.kind = spec.kind
    this.p = { x: spec.x, y: spec.y, z: spec.z }
    this.previous = { ...this.p }
    this.size = (spec.size ?? 1) * (spec.size === undefined ? stature[spec.kind] : 1)
  }
  get dead() {
    return this.burstAt >= 0
  }
  get radius() {
    return body[this.kind][0] * this.size
  }
  get height() {
    return body[this.kind][1] * this.size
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

function swarm(spec: FoeSpec): Foe[] {
  return Array.from({ length: 5 }, (_, i) => {
    const a = (i * Math.PI * 2) / 5
    return new Foe({
      ...spec,
      x: spec.x + 1.7 * Math.sin(a),
      y: spec.y + 1 + 0.35 * (i % 3),
      z: spec.z + 1.7 * Math.cos(a),
    })
  })
}
export const spawn = (spec: FoeSpec) => (spec.kind === 'miss' ? swarm(spec) : [new Foe(spec)])

export class Foes {
  list: Foe[]
  packets: Packet[] = []
  opened = new Map<string, number>()
  armed = new Map<string, number>()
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
    for (const f of this.list) {
      if (f.dead || Math.abs(f.p.z - g.anchor.z) > 45) continue
      Object.assign(f.p, { x: f.spec.x, y: f.spec.y, z: f.spec.z })
      f.seen = -1
      f.passed = false
      f.set('idle', g.tick)
    }
  }
  private quiet = 0
  private tapped(g: Game) {
    return g.boss.active ? g.boss.deflecting : g.tick - g.tapAt < tapWindow
  }
  kill(g: Game, f: Foe, clean = true) {
    if (f.dead) return
    f.burstAt = g.tick
    f.crashed = !clean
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
    if (g.armored || g.clone) {
      g.encounters.hazards.shieldHit = g.tick
      g.emit('shield')
      return true
    }
    g.emit(type, g.lose(amount))
    return true
  }
  pop(g: Game) {
    for (const f of [...this.list]) {
      const reach = f.kind === 'divergence' ? popRadius + f.gap(g.tick) : popRadius
      if (f.dead || dist(g.p, f.p) > reach || Math.abs(g.p.y - f.p.y) > 3) continue
      if (f.size > giant && f.kind === 'interrupt') f.set('stun', g.tick)
      else this.kill(g, f)
    }
  }
  step(g: Game, from: Point) {
    const arena = g.boss.active
    for (const f of [...this.list]) {
      if (f.dead) continue
      // Only summons belong on the upper deck. Applying arena movement
      // to patrols below the lift pulls them under the player.
      if (arena && f.spec.y < g.boss.center.y) continue
      const ahead = f.p.z - g.p.z
      if (!arena && (ahead > 40 || ahead < -30 || g.tick < this.quiet)) continue
      // An ambush holds its fire until the barrier is up.
      if (f.spec.wave && !this.armed.has(f.spec.wave)) continue
      Object.assign(f.previous, f.p)
      if (f.seen < 0) {
        f.seen = g.tick
        f.since = g.tick
      }
      this.think(g, f, arena)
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
    if (arena) {
      Object.assign(f.p, next)
      this.contain(g, f)
    } else if (this.supported(g, next)) Object.assign(f.p, next)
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
          if (level && (arena ? age > 40 : dz < -3 && dz > -24 && Math.abs(dx) < 9)) {
            f.set('windup', g.tick)
            g.emit('warning')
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
        if (!level || d < 3.5 || d > 34 || (!arena && dz > 0 && !f.spec.wave)) {
          f.since = g.tick
          break
        }
        if (age < reload) break
        f.since = g.tick
        const speed = 16
        // Lead the shot by half a flight. Holding course is not enough.
        const lead = (0.5 * d) / speed
        const tx = dx + g.v.x * lead,
          tz = dz + g.v.z * lead
        const n = Math.max(0.01, Math.hypot(tx, tz))
        this.packets.push({
          p: { x: p.x, y: p.y + 1.3, z: p.z },
          v: { x: (tx / n) * speed, y: ((g.p.y + 0.8 - p.y - 1.3) * speed) / n, z: (tz / n) * speed },
          owner: f,
          returned: false,
          born: g.tick,
        })
        g.emit('packet')
        break
      }
      case 'divergence':
        if (arena) this.walk(g, f, 2.3, true)
        break
      case 'leak': {
        const small = (f.spec.size ?? 1) < 0.8
        if (!small) f.size = Math.min(1.75, 0.8 + ((g.tick - f.seen) / HZ) * 0.17)
        if (level && d < 26) this.walk(g, f, small ? 3.3 : arena ? 2.7 : 1.8, arena)
        break
      }
      case 'conflict': {
        if (f.state === 'open') {
          if (age > stunned) f.set('idle', g.tick)
          break
        }
        if (arena) this.walk(g, f, 2.4, true)
        else if (level) {
          const span = f.spec.span ?? 3
          const target = Math.max(f.spec.x - span, Math.min(f.spec.x + span, g.p.x))
          p.x += Math.max(-4.4 * dt, Math.min(4.4 * dt, target - p.x))
          f.dir = { x: dx / d, z: dz / d }
        }
        break
      }
      case 'miss': {
        const life = g.tick - f.seen
        if (!level || d > 20) {
          f.seen = g.tick
          break
        }
        if (life > 7 * HZ) {
          this.kill(g, f, false)
          break
        }
        // Each drone keeps its own approach so the swarm arrives as a fan.
        const wobble = Math.sin(life * 0.045 + f.spec.x * 3 + f.spec.z)
        const k = 1 / Math.max(1, d)
        f.dir = { x: dx * k, z: dz * k }
        const speed = 7.5 * Math.min(1, life / 40)
        p.x += (dx * k * speed + 2.6 * wobble) * dt
        p.z += dz * k * speed * dt
        p.y += (g.p.y + 0.8 - p.y) * dt * 2.4
        if (arena) this.contain(g, f)
        break
      }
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
      const swept = g.tight < 0.4 && g.lanes >= 8 && Math.abs(dx) < 4.2 && dz > -2.3 && dz < 2.7
      if (swept || ((g.armored || g.clone) && d < 2)) this.kill(g, f)
      else if (d < 1.15) {
        if (this.tapped(g)) this.kill(g, f)
        else {
          this.hurt(g, 1)
          this.kill(g, f, false)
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
      g.emit('parry')
      this.kill(g, f)
      return
    }
    if (d >= reach || p.y > top + 0.1 || p.y < f.p.y - 1.6) return
    const stomp = g.v.y < 0 && from.y >= top - 0.35
    if (g.armored && f.size <= giant) this.kill(g, f)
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
      this.kill(g, f)
      if (split)
        for (const side of [-1, 1]) {
          const next = { x: f.p.x + side * 1.5, y: f.p.y, z: f.p.z + 0.6 }
          if (g.boss.active || this.supported(g, next)) this.add({ ...f.spec, ...next, size: 0.62 })
        }
    } else if (g.clone) this.kill(g, f)
    else if (f.kind === 'interrupt' && f.state === 'stun') {
      if (f.size <= giant) this.kill(g, f)
    } else {
      // Everything solid pushes back. The shield keeps standing.
      const stays = f.kind === 'conflict' || f.size > giant
      if (g.ground) {
        const k = d > 0.05 ? 1 / d : 0
        g.v.x = dx * k * 9
        g.v.z = d > 0.05 ? dz * k * 9 : -9
      }
      this.hurt(g, f.kind === 'conflict' ? 2 : 4)
      if (!stays) this.kill(g, f, false)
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
        this.kill(g, f)
      } else if (g.armored || g.clone) this.kill(g, f)
      else {
        this.hurt(g, 4)
        this.kill(g, f, false)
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
          this.kill(g, target)
          return false
        }
        const s = 34 / d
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
        g.emit('parry')
        return true
      }
      this.hurt(g, 3, 'crash')
      return false
    })
  }
  // A synchronization barrier. Nobody moves on until the wave has arrived.
  private barriers(g: Game, from: Point) {
    for (const s of g.course.syncs) {
      if (this.opened.has(s.id)) continue
      const to = s.z - g.p.z
      if (to > 34 || to < -3) continue
      if (to < 30 && !this.armed.has(s.id)) {
        this.armed.set(s.id, g.tick)
        g.emit('ambush')
      }
      const left = this.list.some((f) => !f.dead && f.spec.wave === s.id)
      const start = this.armed.get(s.id)
      const late = start !== undefined && g.tick - start > 14 * HZ
      if (!left || late) {
        this.opened.set(s.id, g.tick)
        for (const f of this.list) if (f.spec.wave === s.id) this.kill(g, f, false)
        if (!left) {
          g.shared = Math.max(4, g.shared)
          g.wake(8)
        }
        g.emit('sync')
      } else if (from.z <= s.z - 0.6 && g.p.z > s.z - 0.7) {
        g.p.z = s.z - 0.7
        g.v.z = Math.min(0, g.v.z)
      }
    }
  }
}
