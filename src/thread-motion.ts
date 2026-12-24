import { Euler, MathUtils, Matrix4, Quaternion, Vector3 } from 'three'
import { HZ, type Point } from './course.ts'
import { slot, type Game } from './sim.ts'
import type { follower } from './motion.ts'

const { smoothstep, lerp } = MathUtils
type Fallen = Game['fallen'][number]
type Flight = ReturnType<typeof follower>
const sideOf = (n: number) => (n % 2 ? 1 : -1)

// Fill vacancies from the next row first. Only the surplus from the other
// wing crosses behind 07. Each survivor starts in exactly one original slot.
export function closeRanks(count: number, lost: number[]) {
  const available = new Set<number>()
  for (let i = 1; i < count + lost.length; i++) if (!lost.includes(i)) available.add(i)
  const origins = new Array<number>(count)
  for (let n = 1; n < count; n++) {
    for (let i = n; i < count + lost.length; i += 8) {
      if (!available.delete(i)) continue
      origins[n] = i
      break
    }
  }
  for (let n = 1; n < count; n++) {
    if (origins[n]) continue
    const target = slot(n, 0)
    let nearest = Infinity
    for (const i of available) {
      const o = slot(i, 0)
      const distance = Math.abs(o.x - target.x) + 0.6 * Math.abs(o.z - target.z)
      if (distance < nearest) {
        nearest = distance
        origins[n] = i
      }
    }
    available.delete(origins[n])
  }
  return origins
}

// Detach at the last visible pose, including steering lag, bank and gather.
// Easing out the inherited speed keeps a straggler in view as 07 races on.
class Tumble {
  position: Vector3
  orientation = new Euler(0, Math.PI, 0, 'YXZ')
  size = 0.73
  side: number
  pace: number
  twist: number
  delay: number
  forward: number
  drift: number
  kick: number
  constructor(g: Game, q: Fallen, order: number, previous?: Matrix4) {
    this.position = new Vector3(q.x, q.y + 0.43, -q.z)
    if (previous) {
      const scale = new Vector3()
      const rotation = new Quaternion()
      previous.decompose(this.position, rotation, scale)
      this.size = scale.x
      this.orientation.setFromQuaternion(rotation, 'YXZ')
    }
    this.side = q.lane ? sideOf(q.lane) : Math.sign(q.x - g.p.x) || 1
    this.pace = ((order * 7 + q.tick) % 11) / 10
    this.twist = ((order * 5 + q.tick) % 7) / 3 - 1
    // One topples immediately, another catches air, a third hangs on
    // briefly. Read the different impulses even when 07 jumps right away.
    this.kick = ((order + q.tick) % 3) - 1
    this.delay = (order % 6) * 0.021 + 0.036 * this.pace
    this.forward = MathUtils.clamp(g.v.z, 0, 24)
    // On a hard turn the trailing rows can still be over the deck. Carry
    // them past the lip before their thrusters give out.
    const gap = Math.max(0, this.side * (q.x - this.position.x))
    this.drift = Math.min(1.7, gap) + MathUtils.clamp(g.v.x * this.side * 0.1, -0.3, 1)
  }

  at(age: number) {
    const { position: p, orientation: r, side, pace, delay, twist, kick } = this
    const drop = Math.max(0, age - delay)
    const tip = smoothstep(age, 0, 0.08 + delay)
    const reach = Math.sin(Math.PI * smoothstep(age, 0, delay + 0.21))
    const spin = drop * smoothstep(drop, 0, 0.14)
    return {
      x: p.x + side * (this.drift * smoothstep(age, 0, 0.18) + drop * (1.7 + 2.8 * pace) - 0.18 * reach),
      y: p.y + (0.25 + 0.38 * kick) * reach + drop * (1.1 + 3.2 * pace + kick - drop * (18 + 5 * pace)),
      z: p.z - (this.forward * age * (0.65 + 0.25 * twist)) / (1 + 1.65 * age) + drop * twist,
      size: this.size * (1 + 0.12 * reach) * (1 - smoothstep(drop, 0.22, 0.56)),
      pitch: -r.x + (0.56 * twist - 0.27) * reach + spin * (3 + 13 * twist),
      yaw: r.y - Math.PI + side * (reach * 0.79 + spin * twist * 6),
      roll: -r.z + side * (0.8 * tip - (1.37 + 0.7 * kick) * reach + spin * (6 + pace * 9)),
      reach,
    }
  }
}

export class ThreadReactions {
  private nearby: Point[] = []
  private jolts = Array.from({ length: 32 }, () => ({ tick: -Infinity, range: 0, side: 0 }))
  private lastBundles = new Map<Game['loose'][number], number>()
  private returning = new Map<number, { start: Vector3; tick: number }>()
  private latest?: Fallen
  private tumbles = new WeakMap<Fallen, Tumble>()
  private neighbors: { from: number; response: number; delay: number; side: number }[] = []
  private tick = -Infinity
  private lastTick = -Infinity
  private count = 0

  bundle(q: Game['loose'][number], first: number) {
    this.lastBundles.set(q, first)
  }

  // Rescue starts on the actual gold ring, even if a thread was halfway
  // through a hop there. Copy the transforms before instance slots are reused.
  private regroup(g: Game, matrices: ArrayLike<number>) {
    if (g.tick < this.lastTick || g.tick - this.lastTick > 10 || g.lanes < this.count) {
      this.returning.clear()
    } else if (g.lanes > this.count) {
      let n = this.count
      for (const [q, first] of this.lastBundles) {
        if (g.loose.includes(q) || q.until <= g.tick) continue
        for (let i = 0; i < q.count && n < g.lanes; i++) {
          const offset = (first + i) * 16 + 12
          if (offset + 2 >= matrices.length) break
          const start = new Vector3().fromArray(matrices, offset)
          this.returning.set(n++, { start, tick: g.tick })
        }
      }
    }
    this.lastBundles.clear()
  }

  rescue(n: number, tick: number) {
    const r = this.returning.get(n)
    if (!r) return
    const age = (tick - r.tick) / HZ
    if (age >= 0.34) {
      this.returning.delete(n)
      return
    }
    const u = smoothstep(age, 0, 0.23 + (n % 4) * 0.036)
    return { start: r.start, u }
  }

  observe(g: Game, matrices: ArrayLike<number>, dodge: boolean) {
    this.regroup(g, matrices)
    this.nearby.length = 0
    const scan = dodge && !g.tunnel && !g.glide && !g.split && !g.overclock && g.rail < 0
    const cut = g.tick < this.lastTick || g.tick - this.lastTick > 10
    if (!scan || cut) for (const j of this.jolts) j.tick = -Infinity
    if (scan) {
      const { bots, foes } = g.encounters
      const armored = g.armored
      for (const bot of bots) {
        if (!cut && bot.burstAt > this.lastTick) this.burst(bot.p, bot.burstAt, matrices)
        if (!armored && !bot.dead && Math.abs(bot.p.z - g.p.z) < 9) this.nearby.push(bot.p)
      }
      for (const f of foes.list) {
        if (!cut && f.burstAt > this.lastTick) this.burst(f.p, f.burstAt, matrices)
        if (armored || f.dead || f.seen < 0 || f.kind === 'miss' || f.state === 'stun') continue
        if (Math.abs(f.p.z - g.p.z) < 9) this.nearby.push(f.p)
      }
    }
    const latest = g.fallen.at(-1)
    if (latest && latest !== this.latest) {
      const recent = g.fallen.filter((q) => q.tick === latest.tick)
      const lost = recent.flatMap((q) => (q.lane ? [q.lane] : []))
      const count = this.lastTick <= latest.tick && latest.tick - this.lastTick <= 10 ? this.count : 0
      for (const [i, q] of recent.entries()) {
        const previous =
          q.lane && q.lane < count ? new Matrix4().fromArray(matrices, (q.lane - 1) * 16) : undefined
        this.tumbles.set(q, new Tumble(g, q, i, previous))
      }
      this.neighbors = []
      const origins = closeRanks(Math.max(1, count - lost.length), lost)
      for (let n = 1; n < g.lanes; n++) {
        const from = origins[n] ?? n
        const src = slot(from, 0)
        let distance = Infinity
        let side = sideOf(from)
        for (const lane of lost) {
          const at = slot(lane, 0)
          const d = Math.hypot(src.x - at.x, src.z - at.z)
          if (d >= distance) continue
          distance = d
          side = sideOf(lane)
        }
        const response = lost.length ? 1 - smoothstep(distance, 0.85, 3.55) : 1
        this.neighbors[n] = { from, response, side, delay: (1 - response) * 0.09 + (from % 5) * 0.012 }
      }
      this.tick = latest.tick
    }
    this.latest = latest
    if (!latest) this.tick = -Infinity
    this.lastTick = g.tick
    this.count = g.lanes
  }

  // Sample the position each pilot actually occupied at impact, before
  // a moving target or a warp can drag the reaction across the pack.
  private burst(p: Point, tick: number, matrices: ArrayLike<number>) {
    for (let n = 1; n < this.count; n++) {
      const offset = (n - 1) * 16 + 12
      const dx = p.x - matrices[offset]
      const range = Math.hypot(dx, p.y + 0.6 - matrices[offset + 1], (p.z + matrices[offset + 2]) * 0.72)
      if (range > 9) continue
      const j = this.jolts[n]
      // Simultaneous hits on opposite sides have different witnesses.
      // Let a pilot finish its roll through a rapid series of strikes.
      if (tick === j.tick ? range >= j.range : tick - j.tick < 41 && j.range < 3.6) continue
      j.tick = tick
      j.range = range
      j.side = Math.sign(dx) || -sideOf(n)
    }
  }

  impact(n: number, g: Game, f: Flight) {
    const { tick, range, side } = this.jolts[n]
    const elapsed = (g.tick - tick) / HZ
    if (elapsed < 0 || elapsed > 0.78) return
    const pace = ((n * 7) % 17) / 17
    const t = elapsed - Math.max(0, range - 1) * 0.031 - pace * 0.044
    if (t <= 0 || t >= 0.44) return
    const force = 1 - smoothstep(range, 1.15, 4.65)
    const look = smoothstep(t, 0, 0.086) * (1 - smoothstep(t, 0.18, 0.42)) * (1 - smoothstep(range, 6, 9))
    const flinch = force * Math.sin(Math.PI * smoothstep(t, 0, 0.16 + pace * 0.068))
    const catchUp = force * Math.sin(Math.PI * smoothstep(t, 0.13, 0.39 + 0.05 * pace))
    const reach = 1 - g.tight * 0.66
    f.x -= side * reach * (0.46 * flinch - 0.17 * catchUp)
    f.back += reach * (0.65 * flinch - 0.28 * catchUp)
    f.y += reach * (flinch * (0.45 + 0.58 * pace) + 0.35 * catchUp)
    f.roll += side * (0.97 * flinch - 0.62 * catchUp)
    if (range < 2.45 && n % 3 === 1) f.roll -= side * Math.PI * 2 * smoothstep(t, 0.03, 0.31 + 0.08 * pace)
    f.pitch -= 0.58 * flinch - 0.18 * catchUp
    f.yaw += side * (0.76 * look - 0.98 * flinch)
    f.gaze = lerp(f.gaze, side, look)
    f.cheer = lerp(f.cheer, -0.46 - 0.54 * force, look)
    f.open = lerp(f.open, 1.34 - 1.17 * flinch, look)
    f.flick += side * (1.24 * flinch - 0.78 * catchUp)
    f.jet = Math.max(f.jet, catchUp)
    f.arms += reach * (1.48 * flinch + 0.48 * look)
    f.swing -= side * reach * (0.87 * flinch - 0.96 * catchUp)
  }

  // Only the threads passing close to a patrol bank away. Leave the slot
  // itself and its risk indication alone, even at full extension.
  dodge(g: Game, d: Point, f: Flight) {
    let response = 0,
      direction = 0
    for (const p of this.nearby) {
      const dz = p.z - (g.p.z + d.z)
      const dx = p.x - (g.p.x + d.x)
      const dy = p.y - g.p.y
      const proximity = 1 - smoothstep(dx * dx + dy * dy + 0.28 * (dz - 1.1) ** 2, 0.7, 9)
      if (proximity <= response) continue
      response = proximity
      direction = MathUtils.clamp(dx * 1.5, -1, 1)
    }
    if (!response) return
    const lean = direction * response
    f.x -= 0.32 * lean * (1 - g.tight)
    f.y += 0.45 * response * (1 - g.tight)
    f.roll += 0.63 * lean
    f.pitch -= 0.25 * response
    f.yaw += 0.36 * lean
    f.gaze = lean
    f.arms += 0.85 * response
    f.swing -= 1.14 * lean
    f.cheer = lerp(f.cheer, -1, response)
  }

  recoil(n: number, g: Game, d: Point, f: Flight) {
    const at = this.neighbors[n]
    if (!at || g.tick - this.tick >= 0.64 * HZ) return
    const { from, side, delay, response } = at
    const age = (g.tick - this.tick) / HZ - delay
    const wide = 1 - g.tight
    const startle = response * Math.sin(Math.PI * smoothstep(age, 0, 0.33))
    const look = response * smoothstep(age, 0, 0.1) * (1 - smoothstep(age, 0.2, 0.46))
    f.x -= side * 0.35 * startle * wide
    f.y += 0.56 * startle * wide
    f.roll += side * 0.88 * startle
    f.pitch -= 0.46 * startle
    f.yaw += side * 0.67 * look
    f.gaze += side * look
    // Reach after the lost pilot with the near hand before banking home.
    f.arms = lerp(f.arms, 1.1, look)
    f.swing = lerp(f.swing, -side * 1.03, look)
    // Let the landing rebound travel across the pack without a victory
    // grin on the far side while the near side is still in trouble.
    const relief = smoothstep((g.tick - this.tick) / HZ, 0.39, 0.55)
    f.cheer = lerp(f.cheer > 0 ? f.cheer * relief : f.cheer, -1, look)
    f.open = lerp(f.open, 1.22, look)
    if (from === n) return
    const src = slot(from, g.tight)
    const travel = smoothstep(age, 0.075, 0.48)
    const arc = Math.sin(Math.PI * travel)
    f.roll += Math.sign(d.x - src.x) * 0.52 * arc
    d.x = lerp(d.x, src.x, (1 - travel) * wide)
    d.z = lerp(d.z, src.z, (1 - travel) * wide)
    f.back += (from % 2 !== n % 2 ? 1.4 : 0.23) * arc * wide
    f.y += 0.34 * arc * wide
  }

  tumble(q: Fallen, tick: number) {
    return this.tumbles.get(q)?.at((tick - q.tick) / HZ)
  }
}
