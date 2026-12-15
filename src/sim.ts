import { flightPaths, padUnder, takeOff, type Glide, type FlightPath } from './glide.ts'
import { Breakers } from './breakers.ts'
import { banks } from './banking.ts'
import { atSpur, canCutHopper, crossRelay, cutHopper, cutRubin } from './rail-cuts.ts'
import { Relay } from './relay.ts'
import { Boss } from './boss.ts'
import { enterTunnel, fly, type Tunnel } from './tunnel.ts'
import { section, under, type Slide } from './slides.ts'
import { docks, hopperRoutes } from './grid.ts'
import { courses, type Level } from './levels.ts'
import { Encounters } from './encounters.ts'
import {
  HZ,
  speed,
  gravity,
  jump,
  boost,
  spin,
  deck,
  spindle,
  vent,
  spring,
  tiles,
  tileSpeed,
  dist,
  on,
  path,
  railAt,
  roofs,
  exitX,
  type Rail,
  type Point,
  type Surface,
} from './course.ts'
export type Input = { x?: number; z?: number; yaw?: number; jump?: boolean; gather?: boolean }
export type Signal = { type: string; value: number }
export type Run = { ticks: number; lanes: number; trace: number[] }
export const throughput = (r: Run) => (r.lanes * HZ) / r.ticks
export const entrance = { x: -2.55, z: -7.9, y: 0.14 }
const dt = 1 / HZ
// Allow descending feet to catch a lip just after crossing its height.
const landingDepth = 0.24
const approach = (a: number, b: number, d: number) => a + Math.sign(b - a) * Math.min(d, Math.abs(b - a))
export function direction({ x = 0, z = 0, yaw = 0 }: Input) {
  const length = Math.hypot(x, z)
  if (length < 0.2) return { x: 0, z: 0 }
  return {
    x: (x * Math.cos(yaw) + z * Math.sin(yaw)) / length,
    z: (z * Math.cos(yaw) - x * Math.sin(yaw)) / length,
  }
}
// Followers occupy the same slots for rendering and for platform/gate tests.
// Gather folds the wings into a tight column around the lead lane.
export function slot(n: number, tight: number) {
  const sign = n % 2 ? 1 : -1
  const row = Math.floor((n - 1) / 8)
  const col = Math.ceil((((n - 1) % 8) + 1) / 2)
  const wide = 1 - tight
  return {
    x: sign * ((col * 0.94 + 0.12) * wide + 0.49 * tight),
    z: -(row * 0.86 + col * 0.19) * wide - (0.82 + (((n - 1) >> 1) % 4) * 0.42) * tight,
    y: Math.floor((n - 1) / 8) * 0.43 * tight,
  }
}
export const sampleInterval = 8
export function ghostAt(r: Run, tick: number): Point | undefined {
  if (tick >= r.ticks) return
  const index = Math.floor(tick / sampleInterval) * 3,
    f = (tick % sampleInterval) / sampleInterval
  // A checkpoint reset is discontinuous. Never draw the ghost flying across the map.
  if (
    r.trace[index + 3] !== undefined &&
    [0, 1, 2].some((k) => Math.abs(r.trace[index + k + 3] - r.trace[index + k]) > 350)
  )
    return
  const read = (k: number) =>
    (r.trace[index + k] * (1 - f) + (r.trace[index + 3 + k] ?? r.trace[index + k]) * f) / 100
  return { x: read(0), z: read(1), y: read(2) }
}
export class Game {
  tick = 0
  p: Point = { ...entrance }
  v: Point = { x: 0, z: 0, y: 0 }
  ground = 'runway'
  anchor = { ...entrance, id: 'runway' }
  lanes = 4
  awake = 4
  tight = 0
  private gathering = false
  gatherPressed = false
  buffer = 0
  coyote = 0
  railExit = false
  link?: Rail
  rail = -1
  banks = new Map<Rail | undefined, ReturnType<typeof banks>>()
  lean = 0
  lastBank = -1
  boostUntil = 0
  private ranked = new Set<ReturnType<typeof banks>[number]>()
  get nextBank() {
    if (this.rail < 0) return
    return this.banks.get(this.link)?.find((b) => b.at > this.rail)
  }
  detach = 0
  flight = 0
  level: Level
  course: (typeof courses)[Level]
  boss: Boss
  branch?: Surface
  relays = new Map<Surface, Relay>()
  get relay() {
    return this.branch && this.relays.get(this.branch)
  }
  get mask() {
    if (this.branch && this.lanes > 1) return this.p.z < this.branch.z ? 0 : 1
  }
  paths: FlightPath[]
  glide?: Glide
  get glideHint() {
    if (this.glide) return this.glide.hint
    if (this.boss.active || this.tunnel || this.rail >= 0) return
    if (padUnder(this)) return 'Gather + Jump to fly'
    if (
      this.paths.some(({ pad }) => pad.z > this.p.z && pad.z - this.p.z < 9 && Math.abs(pad.x - this.p.x) < 6)
    )
      return 'Blue wings · Gather + Jump'
  }
  breakers: Breakers
  encounters: Encounters
  moving: Surface[]
  lifts: Surface[]
  constructor(level: Level = 'hopper') {
    this.level = level
    this.course = courses[level]
    for (const deck of this.course.terrain)
      if (deck.id.startsWith('mask')) this.relays.set(deck, new Relay(level, deck, this.course.arena.x))
    if (this.hopper) this.banks.set(undefined, banks())
    for (const link of this.course.rails) this.banks.set(link, banks(link))
    this.boss = new Boss(level, this.course.arena)
    this.encounters = new Encounters(this.course)
    this.lifts = this.course.lifts(0)
    this.breakers = new Breakers(this)
    this.paths = flightPaths(this)
    if (this.course.enemies.some((b) => b.platform)) this.encounters.advance(0, this.lifts)
    this.moving = level === 'hopper' ? tiles(0) : []
    if (level !== 'hopper') {
      this.p = { x: 0, y: this.course.terrain[0].y, z: 0 }
      this.anchor = { ...this.p, id: 'runway' }
    }
  }
  get hopper() {
    return this.level === 'hopper'
  }
  get mega() {
    return !this.glide && this.encounters.effect === 'mega'
  }
  taken = new Set<number>()
  events: Signal[] = []
  fallen: (Point & { tick: number })[] = []
  trace: number[] = []
  finished = false
  route = ''
  dock = ''
  dockedAt = 0
  shared = 0
  delay = 0
  tunnel?: { tube: Tunnel; next: number; hits: number; start: number; z: number }
  ride?: { from: Point; to: Surface; start: number; duration: number; kind: 'slipstream' | 'catapult' }
  hold = 0
  get cube() {
    return !this.glide && this.encounters.effect === 'tensor'
  }
  get clone() {
    return !this.glide && this.encounters.effect === 'clone'
  }
  get armored() {
    return this.mega || this.cube
  }
  startRide(id: string, kind: 'slipstream' | 'catapult', duration: number) {
    const to = this.course.terrain.find((s) => s.id === id)!
    this.ride = { from: { ...this.p }, to, kind, start: this.tick, duration }
    this.ground = ''
    this.coyote = this.buffer = this.flight = this.hold = 0
    this.emit(kind)
  }
  // An assisted jump still covers the full distance in course space.
  rideStep() {
    const { from, to, kind, start, duration } = this.ride!
    const u = (this.tick - start) / duration,
      height = kind === 'catapult' ? 6 : 3
    const z = to.z - (kind === 'slipstream' ? 3 : 0)
    this.v = {
      x: ((to.x - from.x) * HZ) / duration,
      z: ((z - from.z) * HZ) / duration,
      y: ((to.y - from.y + 4 * height * (1 - 2 * u)) * HZ) / duration,
    }
    this.p = {
      x: from.x + (to.x - from.x) * u,
      y: from.y + (to.y - from.y) * u + 4 * u * (1 - u) * height,
      z: from.z + (z - from.z) * u,
    }
    if (u >= 1) {
      this.ride = undefined
      this.tight = 1
      this.land(to)
      this.v.x = 0
      this.v.z = speed
    }
    this.after()
  }
  get slide() {
    return this.course.slides?.find((s) => s.id === this.ground)
  }
  get tops() {
    return [...this.course.terrain, ...this.moving, ...this.lifts]
  }
  get below() {
    const chute = under(this.course.slides, this.p.z)
    let support: Surface | undefined
    if (chute) {
      const s = section(chute, this.p.z)
      if (this.p.y >= s.y - 0.08 && on(this.p, s)) support = s
    }
    for (const s of this.tops)
      if (s.y <= this.p.y + 0.08 && (!support || s.y > support.y) && on(this.p, s)) support = s
    return support
  }
  fits(s: Surface, x: number) {
    return on({ x, y: s.y, z: this.p.z }, s === spindle ? deck : s, 0.32)
  }
  get run(): Run {
    return { lanes: this.lanes, ticks: this.tick, trace: this.trace }
  }
  emit(type: string, value = 0) {
    this.events.push({ type, value })
  }
  recover() {
    const { x, z, y, id } = this.anchor
    this.p = { x, z, y }
    this.v = { x: 0, z: 0, y: 0 }
    this.ground = id
    this.buffer = this.coyote = this.detach = this.flight = 0
    this.link = undefined
    this.rail = -1
    this.lean = this.boostUntil = 0
    this.railExit = false
    this.ride = undefined
    this.tunnel = undefined
    this.glide = undefined
    this.breakers.reset()
    this.hold = 0
    this.branch = undefined
    this.emit('recover')
  }
  launch(power: number) {
    this.ground = ''
    this.buffer = this.coyote = 0
    this.v.y = power
    this.emit(power === jump ? 'jump' : 'spring')
  }
  // Losing a lane is permanent. New rings only wake previously dormant lanes.
  checkFormation(supports: (x: number) => boolean) {
    if (this.armored || this.clone) return
    let lost = 0,
      saved = 0
    for (let i = 1; i < this.lanes; i++) {
      const off = slot(i, this.tight)
      const x = this.p.x + off.x,
        z = this.p.z + off.z
      if (!supports(x)) {
        if (this.shared > 0) {
          this.shared--
          saved++
          continue
        }
        this.fallen.push({ x, y: this.p.y + off.y, z, tick: this.tick })
        lost++
      }
    }
    if (saved) this.emit('shared', saved)
    if (lost) {
      this.lanes -= lost
      this.emit('loss', lost)
    }
  }
  // The slope supplies forward momentum. Steering stays in the player's
  // hands. No rail snapping or automatic recovery at the outer edges.
  descend(s: Slide, steer: number) {
    const { p, v } = this
    const previousY = p.y
    v.z = approach(v.z, 16 - 6 * this.tight, dt * 22)
    v.x = approach(v.x, steer * 11, dt * 57)
    p.z += v.z * dt
    p.x += v.x * dt
    const floor = section(s, p.z)
    p.y = floor.y
    v.y = 0
    this.coyote = 12
    if (p.z > s.end || !on(p, floor, 0.06)) {
      this.ground = ''
      if (p.z <= s.end) this.coyote = 3
    }
    this.encounters.touch(this, previousY)
    this.after()
  }
  step(i: Input = {}) {
    this.events.length = 0
    if (this.finished) return
    const dir = direction(i)
    if (!this.tick && !dir.x && !dir.z && !i.jump) return
    this.gatherPressed = !!i.gather && !this.gathering
    this.gathering = !!i.gather
    const tight = !!this.tunnel || !!i.gather || this.rail >= 0 || this.railExit
    this.tight = approach(this.tight, tight ? 1 : 0, dt * 4.5)
    if (this.tick % sampleInterval === 0)
      this.trace.push(...[this.p.x, this.p.z, this.p.y].map((n) => Math.round(n * 100)))
    const transfer = !i.jump && i.gather && dir.x > 0.45 && this.relay?.canCross(this)
    this.tick++
    this.fallen = this.fallen.filter((q) => this.tick - q.tick < 90)
    if (this.hopper) this.moving = tiles(this.tick)
    const old = this.lifts
    this.lifts = this.course.lifts(this.tick)
    this.encounters.advance(this.tick, this.lifts)
    if (this.tunnel) {
      fly(this, i)
      return
    }
    if (this.glide) {
      this.glide.step(this, i)
      return
    }
    const pad = i.gather && (i.jump || this.buffer) && padUnder(this)
    if (pad) {
      takeOff(this, pad)
      this.glide!.step(this, i)
      return
    }
    if (this.ride) {
      this.rideStep()
      return
    }
    if (transfer) {
      crossRelay(this)
      this.after()
      return
    }
    const catapult = this.hopper && ['02', '06'].includes(this.ground) && dir.z > 0.92
    const surf = this.level === 'ampere' && this.ground.startsWith('carrier') && i.gather && dir.z > 0.7
    this.hold = catapult || surf ? this.hold + 1 : 0
    if (!i.jump && this.hold >= (catapult ? 14 : 23)) {
      if (catapult) this.startRide('04', 'catapult', 93)
      else
        this.startRide(
          this.ground === 'carrier' ? 'sync' : 'merge',
          'slipstream',
          this.ground === 'carrier2' ? 135 : 88,
        )
      return
    }
    const p = this.p,
      v = this.v
    const lift = this.lifts.findIndex((s) => s.id === this.ground)
    if (lift >= 0) {
      p.x += this.lifts[lift].x - old[lift].x
      p.y += this.lifts[lift].y - old[lift].y
    }
    if (i.jump) this.buffer = 14
    if (this.detach) this.detach--
    const slide = this.slide
    if (slide && !this.buffer) {
      this.descend(slide, dir.x)
      return
    }
    if (this.rail >= 0) {
      const link = this.link
      const samples = link?.path ?? path
      const a = railAt(this.rail, samples)
      const turn = this.nextBank
      this.lean = Math.abs(i.x ?? 0) > 0.35 ? Math.sign(i.x!) : 0
      const spur = i.jump && this.lean === -1 && atSpur(this)
      this.rail += dt * (link?.speed ?? 7.3) * (this.boostUntil > this.tick ? 1.65 : 1)
      if (!i.jump && turn && this.rail >= turn.at && this.lean === turn.side) {
        this.lastBank = turn.at
        this.boostUntil = this.tick + HZ * 0.65
        // Repeating a checkpoint can restore speed but cannot farm a chain.
        if (!this.ranked.has(turn)) {
          this.ranked.add(turn)
          this.emit('dodge', this.banks.get(link)!.indexOf(turn) + 1)
        }
      }
      const b = railAt(this.rail, samples)
      Object.assign(p, b)
      v.x = (b.x - a.x) * HZ
      v.z = (b.z - a.z) * HZ
      if (i.jump || this.rail >= samples.at(-1)!.s) {
        const cut = i.jump && canCutHopper(this, true)
        this.link = undefined
        this.rail = -1
        this.lean = this.boostUntil = 0
        this.detach = 36
        if (cut) cutHopper(this)
        else if (spur) cutRubin(this)
        else if (i.jump) this.launch(jump)
        else if (link) {
          v.x = 0
          v.z = speed
          this.land(link.to)
        } else {
          // The last pipe slopes onto 02. Give a short nudge over its lip.
          this.railExit = true
          v.x = 4.5
          v.z = 7
          this.flight = 28
          this.launch(4)
        }
      }
      this.after()
      return
    }
    const prevZ = p.z
    const grounded = !!this.ground
    if (grounded) this.coyote = 12
    if (this.ground === 'deck') {
      const a = spin * dt,
        x = p.x,
        z = p.z - 17
      p.x = x * Math.cos(a) + z * Math.sin(a)
      p.z = 17 + z * Math.cos(a) - x * Math.sin(a)
    } else if (this.ground.startsWith('tile')) p.z += tileSpeed * dt
    // Steer across the relay without drifting off the half-speed beat.
    const target =
      this.mask !== undefined
        ? speed / 2 / (Math.max(Math.abs(dir.x), Math.abs(dir.z)) || 1)
        : (this.encounters.effect === 'cache' ? 18 : speed) -
          (this.cube || this.encounters.effect === 'clock' ? 0 : 5.8 * this.tight)
    if (this.flight > 0) this.flight--
    else {
      const accel =
        (grounded ? (this.boss.active && this.level === 'kepler' ? 23 : 88) : dir.x || dir.z ? 34 : 38) * dt
      v.x = approach(v.x, dir.x * target, accel)
      v.z = approach(v.z, dir.z * target, accel)
    }
    if (this.buffer && this.coyote) this.launch(jump)
    if (!grounded && this.coyote) this.coyote--
    if (this.buffer) this.buffer--
    const before = { ...p }
    p.x += v.x * dt
    p.z += v.z * dt
    v.y -= gravity * dt
    p.y += v.y * dt
    if (
      this.hopper &&
      v.y > 0 &&
      before.y <= -2.55 &&
      p.y > -2.55 &&
      Math.abs(p.x) < 6.25 &&
      p.z >= 11 &&
      p.z <= 21
    ) {
      p.y = -2.55
      v.y = 0
    }
    const canCatchLip = !this.ground && v.y <= 0
    if (this.hopper)
      for (const s of roofs) {
        if (canCatchLip && p.y >= s.y - landingDepth) continue
        if (p.y >= s.y - 0.02 || !on(p, s, 0.28) || on(before, s, 0.27)) continue
        if (Math.abs(before.x - s.x) >= s.w! / 2 + 0.27) {
          p.x = before.x
          v.x = 0
        } else {
          p.z = before.z
          v.z = 0
        }
      }
    if (!this.detach && v.z > 0 && v.y <= 0) {
      for (const link of this.course.rails) {
        const start = link.path[0]
        if (p.z < start.z || p.z > link.path.at(-1)!.z - 1) continue
        const sample =
          this.ground === link.from.id && Math.abs(p.x - start.x) < 2.2
            ? start
            : link.path.find((q) => Math.abs(p.y - q.y) < 0.64 && dist(p, q) < 0.8)
        if (!sample) continue
        this.link = link
        this.rail = sample.s
        p.y = sample.y
        this.ground = ''
        this.coyote = this.buffer = 0
        v.y = 0
        this.emit('rail')
        this.after()
        return
      }
    }
    if (this.hopper && !this.detach && p.x < -4.2 && p.y >= 1.55) {
      const rail =
        this.ground === 'deck' && dir.x < 0 && Math.abs(p.z - 14) < 3.7
          ? path[0]
          : path.find((q) => Math.abs(p.y - q.y) < 0.64 && dist(p, q) < (q.s < 2 ? 2.45 : 0.75))
      if (rail && (rail.s > 2 || dir.x < 0 || !grounded)) {
        this.rail = rail.s
        this.ground = ''
        this.coyote = 0
        this.emit('rail')
        this.after()
        return
      }
    }
    for (const gate of this.course.gates) {
      if (this.armored || prevZ >= gate.z || p.z < gate.z || p.y < gate.y - 0.1 || p.y > gate.y + 4) continue
      const passes = (x: number) => Math.abs(x - gate.x) <= gate.width / 2
      if (!passes(p.x)) {
        p.z = gate.z - 0.01
        v.z = 0
      } else this.checkFormation(passes)
    }
    let hit: Surface | undefined
    const tops = this.tops
    for (const s of tops) {
      if (p.y > s.y || (hit && hit.y >= s.y)) continue
      const index = this.lifts.indexOf(s)
      const prev = index >= 0 ? old[index] : s
      // The current lift already carried us before we saved "before".
      const startGap = before.y - (index === lift ? s.y : prev.y)
      const fall = startGap - (p.y - s.y)
      // A rising piston can overtake our feet before the jump peaks.
      if (fall <= 0) continue
      const crossed = startGap >= -0.001
      const nearLip = !this.ground && (crossed || v.y <= 0) && p.y >= s.y - landingDepth
      if (!crossed && !nearLip) continue
      const t = Math.max(0, startGap / fall)
      const q = { x: before.x + (p.x - before.x) * t, z: before.z + (p.z - before.z) * t, y: s.y }
      if (s.id.startsWith('tile')) q.z += tileSpeed * dt * (1 - t)
      if (index !== -1 && index !== lift) q.x += (s.x - prev.x) * (1 - t)
      // A contracting pad must still support the player at the end of the tick.
      if ((s.w !== prev.w || s.d !== prev.d) && !on(p, s, 0.08)) continue
      if (on(q, s) ? crossed : nearLip && on(p, s)) hit = s
    }
    if (this.ground)
      for (const s of tops) {
        if (s.y > before.y + 0.3 || s.y < before.y - 0.02 || (hit && s.y <= hit.y)) continue
        if (on(p, s, 0.08)) hit = s
      }
    // Pascal's tall decks have solid sides. Resolve the top first so a
    // legitimate landing at the lip still wins over a side collision.
    if (!hit && this.level === 'pascal') {
      // Keep the wall inside the landing margin so pressing against it
      // doesn't count as arriving at the lip again every tick.
      const wall = 0.12
      for (const s of tops) {
        if (p.y >= s.y || !on(p, s, wall) || on(before, s, wall)) continue
        if (on({ ...p, x: before.x }, s, wall)) {
          p.z = before.z
          v.z = 0
        } else {
          p.x = before.x
          v.x = 0
        }
      }
    }
    const chute = under(this.course.slides, p.z)
    if (chute && v.y <= 0) {
      const floor = section(chute, p.z)
      if (on(p, floor, 0.04) && before.y >= floor.y - 0.001 && p.y <= floor.y) {
        hit = floor
        this.emit('slide')
      }
    }
    if (hit) this.land(hit)
    else this.ground = ''
    this.relay?.cross(this, prevZ)
    this.encounters.touch(this, before.y)
    if (this.fell()) this.recover()
    else enterTunnel(this)
    this.after()
  }
  private fell() {
    const { y, z } = this.p
    if (this.hopper) return y < -8 || (z > 40 && y < 8) || (z > 28 && y < -3.7)
    // A jump off a descending rail can start far below its checkpoint.
    const drop = this.course.rails.find((r) => r.from.id === this.anchor.id && r.to.y < r.from.y)
    return y < (drop?.to.y ?? this.anchor.y) - 7
  }
  land(s: Surface) {
    const { p, v } = this
    if (this.railExit && s.id === 'uniform0') {
      v.x = 0
      this.encounters.activate(this, 'cache')
    }
    this.railExit = false
    const impact = !this.ground && v.y < -4.5
    if (impact) this.emit('land', -v.y)
    p.y = s.y
    v.y = 0
    const enteringUniform = s.id.startsWith('uniform') && this.ground !== s.id
    this.ground = s.id
    if (s === spring && dist(p, spring) <= 1.32 && v.z > 0) {
      v.x = (0.22 - p.x) * 2.24
      v.z = speed
      this.flight = 44
      this.launch(boost)
      return
    }
    if (!this.dock) {
      const dock = docks[this.level].find((d) => d.surface === s.id)
      if (dock) {
        this.dock = dock.id
        this.dockedAt = this.tick
        if (this.tight >= 0.8) this.shared = 4
        this.emit('dock', Number(this.dock))
      }
    }
    if (this.course.pads.includes(s.id)) {
      if (this.level === 'volta' && this.tight > 0.72) this.encounters.activate(this, 'tensor')
      v.z = 12
      this.flight = 25
      this.launch(boost)
      return
    }
    if (s === vent) {
      this.route = hopperRoutes.bypass
      v.x = (exitX - p.x) * 2.8
      v.z = 5
      this.flight = 36
      this.launch(34.5)
      return
    }
    if (s.id.startsWith('mask')) this.branch = s
    else if (this.branch) {
      this.branch = undefined
      this.emit('rejoin')
    }
    if ((impact || enteringUniform) && s.id !== 'dome') {
      // Each row follows 07 over the lip. Test its lateral clearance at the
      // landing line so a back row isn't penalized for arriving a beat later.
      this.checkFormation((x) => this.fits(s, x))
    }
    if ((s === deck || s === spindle) && this.anchor.id === 'runway') this.anchor = { ...spindle }
    if (s === roofs[1] || s === roofs[5]) {
      this.route = s === roofs[1] ? hopperRoutes.rail : hopperRoutes.pads
      this.anchor = { ...s }
    }
    if (this.course.checkpoints.includes(s.id) && this.anchor.z < s.z) {
      this.anchor = { ...s }
      this.emit('checkpoint')
    }
  }
  after() {
    if (this.awake < 32)
      this.course.rings.forEach((q, n) => {
        if (
          this.awake === 32 ||
          this.taken.has(n) ||
          dist(q, this.p) > 1.65 ||
          Math.abs(this.p.y + 0.9 - q.y) > 2
        )
          return
        this.taken.add(n)
        this.awake += 4
        this.lanes += 4
        this.emit('wake', 4)
      })
    this.breakers.update(this)
    this.boss.step(this)
    if (this.boss.clear && this.ground === 'port' && this.p.z >= this.course.finish) {
      this.finished = true
      this.emit('finish')
    }
  }
}
export class Clock {
  fraction = 0
  advance(elapsed: number, run: () => void) {
    this.fraction += Math.min(8, elapsed * HZ)
    while (this.fraction >= 1 - 1e-9) {
      run()
      this.fraction -= 1
    }
    // A tick accepted within the tolerance above must not leave a tiny
    // negative balance that accumulates across capped animation frames.
    this.fraction = Math.max(0, this.fraction)
    return this.fraction
  }
}
