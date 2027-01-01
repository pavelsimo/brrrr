import { channelAt } from './cooling.ts'
import { strips } from './track.ts'
import { CrewPowers } from './crew-powers.ts'
import { CityMachines, flowerRow, isFlower, onShoe, shoeReady } from './city-machines.ts'
import { pistonBase } from './expansion.ts'
import { ringCredits } from './crystals.ts'
import { planPulse, refract, rideSample, type Ride } from './pulse.ts'
import { inBlast, popRadius } from './foes.ts'
import { Coherence } from './coherence.ts'
import { Chase } from './chase.ts'
import { solid } from './machinery.ts'
import { approach, fold, runningSpeed, steer, move, contact, NearestRim } from './landing.ts'
import { splitRoute, WarpSplit, onSplitPad } from './warp-split.ts'
import { flightPaths, padUnder, takeOff, type Glide, type FlightPath } from './glide.ts'
import { fallCost, landingCap, regroup, scatter, type Loose } from './rescue.ts'
import { Breakers } from './breakers.ts'
import { ThreadLocks } from './thread-locks.ts'
import { banks } from './banking.ts'
import { atSpur, canCutHopper, crossToMint, cutHopper, cutRubin } from './rail-cuts.ts'
import { Overclock } from './overclock.ts'
import { arenaPoint, liftHeight, liftTicks, liftTravel } from './arena.ts'
import { Boss, eyeClose, eyeHeight } from './boss.ts'
import { enterTunnel, fly, type TunnelRun } from './tunnel.ts'
import { section, under, runout, type Slide } from './slides.ts'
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
  cones,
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
export type Input = {
  x?: number
  z?: number
  yaw?: number
  jump?: boolean
  jumpHeld?: boolean
  gather?: boolean
  brake?: boolean
}
type LandingVote = Point & { risk: number } & (
    { miss: true } | { miss: false; surface: Surface; ticks: number }
  )
export const jumpBufferTicks = 14
export type Signal = { type: string; value: number; source?: Point }
export type Run = { ticks: number; lanes: number; trace: number[] }
export const throughput = (r: Run) => (r.lanes * HZ) / r.ticks
export const entrance = { x: -2.55, z: -7.9, y: 0.14 }
const dt = 1 / HZ
// A standard jump lasts 93 ticks on level ground. Leave room for drops.
const forecastTicks = 2 * HZ
const decayFlow = (flow: number, slow: boolean) => Math.max(0, flow - (slow ? 0.55 : 0.04) * dt)
const popBoost = (remaining: number) => Math.max(0, Math.min(1, remaining / (0.8 * HZ)))
// Full rings restore cruising speed after braking without pushing a fast
// crew past the landing they already lined up.
function ringFlow(flow: number, lanes: number) {
  return lanes < 32 ? Math.min(1, flow + 0.1) : Math.max(flow, Math.min(0.5, flow + 0.1))
}
function wakeCount(awake: number, amount: number, revive: number) {
  const fresh = Math.min(32 - awake, amount)
  return fresh + Math.min(amount - fresh, revive)
}
const stackJumps = new Map([
  [deck.id, cones[0]],
  [spindle.id, cones[0]],
  ...cones.map((s, i) => [s.id, cones[i + 1] ?? roofs[5]] as const),
])
const stackDirection = (pad: Surface, dir: { x: number; z: number }) => (pad === cones[0] ? dir.x : dir.z)

export function direction({ x = 0, z = 0, yaw = 0 }: Input) {
  const magnitude = Math.hypot(x, z)
  if (magnitude <= 0.2) return { x: 0, z: 0 }
  const length = magnitude / Math.min(1, (magnitude - 0.2) / 0.8)
  return {
    x: (x * Math.cos(yaw) + z * Math.sin(yaw)) / length,
    z: (z * Math.cos(yaw) - x * Math.sin(yaw)) / length,
  }
}
// Platform tests use the base slots before visual steering lag.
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
// Read a lateral coordinate from a live lane in the first row. Later rows
// repeat these columns. A partial warp still needs a helper on that side.
export function shuffleLane(lanes: number, x: number) {
  if (Math.abs(x) < 0.45) return
  const side = x > 0 ? 1 : 0
  for (let n = Math.min(8, lanes - 1); n > 0; n--) if (n % 2 === side) return n
}
export { shuffleTicks } from './landing.ts'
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
function railSample(link: Rail, p: Point, ground = '') {
  const start = link.path[0]
  if (p.z < start.z || p.z > link.path.at(-1)!.z - 1) return
  if (ground) {
    // Landing on an adjacent roof must not rewind the player to a rail
    // mouth. Only the striped last metre is a grounded entrance.
    return ground === link.from.id && p.z <= start.z + 1 && Math.abs(p.x - start.x) < 2.2 ? start : undefined
  }
  // railLink samples are uniformly spaced along Z. Preserve the first
  // matching point on bends and include both boundary samples.
  const last = link.path.length - 1
  const density = last / (link.path[last].z - start.z)
  const first = Math.max(0, Math.floor((p.z - start.z - 0.8) * density))
  const end = Math.min(last, Math.ceil((p.z - start.z + 0.8) * density))
  for (let i = first; i <= end; i++) {
    const q = link.path[i]
    if (Math.abs(p.y - q.y) < 0.64 && dist(p, q) < 0.8) return q
  }
}

// A steep bank can rise faster than the falling runner descends. Compare
// signed heights at both ends of the step, using the same ribbon as the art.
function landsOnSlide(chute: Slide, before: Point, p: Point, floor: Surface) {
  return on(p, floor) && p.y <= floor.y && before.y >= section(chute, before.z, before.x).y - 0.001
}

function pipeSample(p: Point) {
  return path.find((q) => Math.abs(p.y - q.y) < 0.64 && dist(p, q) < (q.s < 2 ? 2.45 : 0.75))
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
  private braking = false
  private brake = 0
  gathering = false
  practicingFormation = false
  get autoGather() {
    return !!this.chase.active || !!this.tunnel || this.rail >= 0 || this.railExit
  }
  get drainingCoherence() {
    return this.gathering && !this.autoGather && !this.ascending
  }
  readonly coherence = new Coherence()
  private steering = direction({})
  private voteTick = -1
  private vote?: LandingVote
  private sightTick = -1
  private sight?: { x: number; z: number; ticks: number; hit: boolean }
  gatherPressed = false
  // The last fresh Gather. A tap just before contact turns an attack.
  tapAt = -999
  readonly chase = new Chase()
  readonly crew = new CrewPowers()
  machines = new CityMachines()
  // When each cache line was first used.
  touched = new Map<string, number>()
  private solid(s: Surface) {
    return !s.mech || solid(s, this.tick, this.tight, this.touched)
  }
  // Kept for backward compatibility; wing & split pads now launch cleanly
  // whenever gathered without requiring a fresh double-tap on the deck.
  primed = false
  flow = 0
  warpPopUntil = 0
  restingTicks = 0
  safeUntil = 0
  warpPopTick = -999
  warpPops = 0
  shockwave?: Point & { radius: number }
  get blastRadius() {
    return this.hammer ? 8 : popRadius
  }
  get hammer() {
    return (
      this.boss.act === 2 &&
      !this.boss.switching &&
      this.lanes >= 8 &&
      (this.boss.panic?.style === 'wave' || this.boss.panic?.style === 'breakpoints')
    )
  }
  get warpPopBoost() {
    return popBoost(this.warpPopUntil - this.tick)
  }
  get currentSpeed() {
    return Math.hypot(this.v.x, this.v.z)
  }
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
  get railSpeed() {
    const boosted = this.boostUntil > this.tick
    return this.link ? this.link.speed * (boosted ? 1.65 : 1) : boosted ? 19 : 14
  }
  get nextBank() {
    if (this.rail < 0) return
    return this.banks.get(this.link)?.find((b) => b.at > this.rail)
  }
  detach = 0
  flight = 0
  level: Level
  course: (typeof courses)[Level]
  rings: Point[]
  boss: Boss
  liftAge = 0
  get ascending() {
    return this.ground === 'elevator'
  }
  branch?: Surface
  halfpipe: Overclock
  get overclock() {
    return this.branch && this.halfpipe
  }
  splitRoute?: ReturnType<typeof splitRoute>
  split?: WarpSplit
  splitUsed = false
  touchdown?: { surface: Surface; x: number; z: number; vx: number; vz: number; tight: number }
  // Capture the incoming momentum before a pad launches us or a ride hands
  // steering back. The next rendered frame may be several ticks later.
  private markTouchdown(surface: Surface) {
    const { p, v, tight } = this
    this.touchdown = { surface, x: p.x - surface.x, z: p.z - surface.z, vx: v.x, vz: v.z, tight }
  }
  bonuses = new Set<number>()
  perfectGathers = 0
  shuffles = 0
  private takeoff = -Infinity
  private jumpReleased = false
  // Leave the launch intact for a quick tap. Cap the remaining rise once
  // instead of repeatedly damping velocity until the jump collapses.
  private trimJump(v: Point, tick: number) {
    // The orbital transfer is timed to one full arc, even on a tap.
    if (this.level === 'ada' && this.lastGround.startsWith('orbit')) return
    // Letting go early on a lit shoe lands on the intervening floor.
    if (this.machines.vault === this.takeoff && this.jumpReleased && tick - this.takeoff >= 6) {
      v.y = Math.min(v.y, 17.45)
      return
    }
    if (this.jumpReleased && Number.isFinite(this.takeoff) && tick - this.takeoff >= 6)
      // Preserve the assisted first dock, HBM stacks and timed boss counters.
      v.y = Math.min(
        v.y,
        this.boss.active || this.stackTarget || (this.level === 'tesla' && this.lastGround === 'runway')
          ? 9.4
          : 6.1,
      )
  }
  private coil = ''
  private launchLip?: Surface
  get canopyRow() {
    return isFlower(this.coil) ? flowerRow(this.coil) : -1
  }
  get bounce() {
    return this.coil === 'ampLaunch' ? 1 : this.coil === 'ampCatch' ? 2 : 0
  }
  private lastGround = ''
  // Height of the last footing. It can be far below the checkpoint after a
  // jump that clears the next one.
  private footing = Infinity
  private stackTarget?: Surface
  shuffle?: { tick: number; lane: number; dx: number; from: Point }
  get canShuffle() {
    // Leave the final part of the descent for buffering the next jump.
    return (
      this.tick - this.takeoff >= 8 &&
      this.tick - this.takeoff < 76 &&
      !this.ground &&
      !this.coyote &&
      !this.flight &&
      !this.railExit &&
      this.rail < 0 &&
      !this.tunnel &&
      !this.ride &&
      !this.split &&
      !this.glide &&
      !this.branch &&
      !this.boss.active &&
      !this.armored &&
      !this.gathering &&
      this.tight < 0.4 &&
      this.lanes > 1
    )
  }
  private wideJump?: number
  private lastPerfect = -Infinity
  paths: FlightPath[]
  glide?: Glide
  get gatheredForLaunch() {
    return this.gathering || this.tight > 0.45
  }
  get glideLaunch() {
    if (this.gatheredForLaunch) return padUnder(this)
  }
  get glideHint() {
    if (this.glide) return this.glide.hint
    if (this.boss.active || this.tunnel || this.rail >= 0) return
    const under = padUnder(this)
    // Past the middle of the pad the edge of the deck is what matters.
    if (under)
      return this.course.pulses?.[this.ground] || under.pad.z - this.p.z > -1
        ? 'Gather + Jump to fly'
        : undefined
    for (const { pad } of this.paths) {
      const dx = pad.x - this.p.x
      const dz = pad.z - this.p.z
      if (dz < -1 || dz > 12 || Math.abs(dx) >= 7) continue
      // Only offer wings 07 can still reach, with a moment to react.
      const aside = Math.abs(dx) - 2.3
      const turning = this.v.x * dx > 0 && Math.abs(this.v.x) > 2
      if (aside > 0 && aside > dz + 2 - (turning ? 0 : this.v.z * 0.25) && !this.ground) continue
      const side = dx < -2.5 ? '← Blue wings' : dx > 2.5 ? 'Blue wings →' : 'Blue wings'
      return side + ' · Gather + Jump'
    }
  }
  breakers: Breakers
  locks: ThreadLocks
  encounters: Encounters
  moving: Surface[]
  lifts: Surface[]
  constructor(level: Level = 'hopper', { bossIntro = false } = {}) {
    this.level = level
    this.course = courses[level]
    this.rings = [...this.course.rings]
    this.halfpipe = new Overclock(this)
    if (this.hopper) this.banks.set(undefined, banks())
    for (const link of this.course.rails) this.banks.set(link, banks(link))
    this.boss = new Boss(level, this.course.arena, bossIntro)
    this.encounters = new Encounters(this.course, { ...strips[level], ...this.course.district.strips })
    this.lifts = this.course.lifts(0)
    this.breakers = new Breakers(this)
    this.locks = new ThreadLocks(this)
    if (this.hopper) this.splitRoute = splitRoute(this)
    this.paths = flightPaths(this)
    this.encounters.advance(0, this.lifts)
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
    return !this.glide && !this.split && this.encounters.effect === 'mega'
  }
  taken = new Set<number>()
  banked = new Map<number, number>()
  magnet = 0
  events: Signal[] = []
  fallen: (Point & { tick: number; lane?: number })[] = []
  loose: Loose[] = []
  private overheatedThreads = 0
  trace: number[] = []
  finished = false
  route = ''
  dock = ''
  dockedAt = 0
  shared = 0
  delay = 0
  tunnel?: TunnelRun
  ride?: Ride
  bankKeys = 0
  hold = 0
  get armored() {
    return this.mega
  }
  private startRide(ride: Ride) {
    this.ride = ride
    this.ground = ''
    this.coyote = this.buffer = this.flight = this.hold = 0
    this.emit(ride.kind)
  }
  // An assisted jump still covers the full distance in course space.
  rideStep() {
    const ride = this.ride!
    if (ride.prism && refract(this, ride) && this.level === 'ada') {
      this.machines.hands[ride.to.id] = this.tick
      this.forecastLifts.length = 0
    }
    const { to, kind, start, duration } = ride
    const u = (this.tick - start) / duration
    const before = this.p
    const sample = rideSample(ride, u)
    this.v = sample.v
    this.p = sample.p
    if (u >= 1) {
      this.ride = undefined
      if (kind === 'catapult') {
        this.brake = 1
        this.tight = 1
      }
      this.land(to)
      this.v.x = 0
      this.v.z = speed
    }
    this.after(before)
  }
  get slide() {
    return this.course.slides?.find((s) => s.id === this.ground)
  }
  // The course is shared with other racers. Only this run loses its chase decks.
  get terrain() {
    return this.chase.remaining ?? this.course.terrain
  }
  get tops() {
    return [...this.terrain.filter((s) => this.solid(s)), ...this.crew.tiles, ...this.moving, ...this.lifts]
  }
  get below() {
    if (this.boss.lift) return this.boss.support(this.p)
    const chute = under(this.course.slides, this.p.z, this.p.x)
    let support: Surface | undefined
    if (chute) {
      const s = section(chute, this.p.z, this.p.x)
      if (this.p.y >= s.y - 0.08 && on(this.p, s)) support = s
    }
    for (const s of this.tops)
      if (s.y <= this.p.y + 0.08 && (!support || s.y > support.y) && on(this.p, s)) support = s
    return support
  }
  fits(s: Surface, x: number, z = this.p.z) {
    if (
      s.mech?.kind === 'belt' &&
      this.course.terrain.some(
        (q) =>
          q !== s && q.mech?.kind === 'belt' && q.y === s.y && q.z === s.z && on({ x, y: s.y, z }, q, 0.32),
      )
    )
      return true
    // Tesla's two launch docks share a continuous floor at x = 0.
    // Mirror each follower onto the pilot's half for both forecast and landing.
    if (this.level === 'tesla' && (s.id === 'west' || s.id === 'east')) x = Math.sign(s.x) * Math.abs(x)
    return on({ x, y: s.y, z }, s === spindle ? deck : s, 0.32) || this.beside(s, x, z)
  }
  // A deck or slide that meets this one at the same height holds the crew too.
  private beside(s: Surface, x: number, z: number) {
    if (s.mech) return false
    const p = { x, y: s.y, z }
    const level = (q: Surface) => q.id !== s.id && Math.abs(q.y - s.y) < 0.35 && on(p, q, 0.32)
    return (
      this.terrain.some((q) => !q.mech && level(q)) ||
      !!this.course.slides?.some((q) => q.z <= z && z <= q.end && level(section(q, z, x)))
    )
  }
  // Pascal's lifts can be almost level or a full storey apart. Estimate
  // the next lip near the apex and give a forward climb just enough lift.
  private climbSpeed() {
    if (this.level !== 'pascal') return jump
    if (this.lastGround.startsWith('girder')) {
      const i = Number(this.lastGround.slice(6))
      const next = this.liftsAt(this.tick + 64)[i + 1]
      return Math.max(jump, Math.sqrt(2 * gravity * Math.max(0, next.y - this.p.y + 0.7)))
    }
    if (this.steering.z < 0.4) return jump
    const from = /^(piston|ledge)([0-9]+)$/.exec(this.lastGround)
    if (!from) return jump
    const i = Number(from[2])
    if (from[1] === 'piston' && i >= 3 && i % 3 === 0) {
      const piston = this.lifts[i]
      if (shoeReady(piston, pistonBase(i)) && onShoe(piston, this.p, i)) {
        this.machines.vault = this.tick
        return 29
      }
    }
    const next =
      from[1] === 'piston' && i % 3 === 2
        ? this.course.terrain.find((s) => s.id === (i === 11 ? 'dispatch' : 'ledge' + i))
        : this.liftsAt(this.tick + Math.round(0.55 * HZ))[i + 1]
    if (!next) return jump
    // Allow room to clear the rim, but never boost above a single step.
    const rise = Math.max(0, Math.min(5.8, next.y - this.p.y + 0.7))
    return Math.max(jump, Math.sqrt(2 * gravity * rise))
  }
  // The HBM pads are about half a running jump apart. Ease off as we
  // approach the next center, leaving room to steer within the landing.
  private steerAir(p: Point, v: Point, speed: number) {
    if (Number.isFinite(this.takeoff) && this.level === 'pascal' && /^(piston|ledge)/.test(this.lastGround))
      // A ledge sits closer to its piston than the pistons do to each other.
      speed = Math.min(this.lastGround.startsWith('ledge') ? 10.5 : 11.5, speed)
    if (Number.isFinite(this.takeoff) && this.level === 'kepler' && this.lastGround.startsWith('slide'))
      speed = Math.max(speed, this.iceExit)
    // The coils supply forward momentum even on a diagonal. Only the
    // lateral aim changes, both here and in the held-input landing preview.
    if (this.bounce || isFlower(this.coil)) {
      const turn = Math.max(-1, Math.min(1, this.steering.x * Math.SQRT2))
      v.x = approach(v.x, turn * 11, dt * 70)
      return
    }
    // A disc supplies the forward impulse. Lateral steering still works
    // during the transfer, and the landing preview uses the same rule.
    if (this.level === 'ada' && Number.isFinite(this.takeoff) && this.lastGround.startsWith('orbit')) {
      v.x = approach(v.x, this.steering.x * 10, dt * 48)
      return
    }
    const pad = this.stackTarget
    const dir = this.steering
    if (!pad) {
      steer(v, dir, speed)
      // A late step onto a high spring leaves less runway for the climb.
      // Limit forward travel until the feet clear the lip. Keep lateral
      // steering, braking and the held-input forecast on the same arc.
      const lip = this.launchLip
      if (this.coil && lip && v.y > 0 && p.y < lip.y && v.z > 0) {
        const rise = lip.y - p.y
        const time = (v.y - Math.sqrt(Math.max(0, v.y ** 2 - 2 * gravity * rise))) / gravity
        v.z = Math.min(v.z, Math.max(0, lip.z - lip.d! / 2 - 0.12 - p.z) / (time + 2 * dt))
      }
      return
    }
    const x = pad.x - p.x + dir.x * 0.5
    const z = pad.z - p.z + dir.z * 0.5
    steer(v, { x, z }, Math.min(5, Math.max(8.5, speed) / Math.hypot(x, z)))
  }
  // Delay extra air speed from a previous strip until
  // the second drum fires. Apply the same rule to the landing preview.
  private airSpeed(
    effect: typeof this.encounters.effect,
    brake: number,
    flow: number,
    pop: number,
    tick = this.tick,
  ) {
    const paired =
      (this.level === 'volta' && this.coil === 'coilC') || this.coil === 'winch' || this.coil === 'hoist'
    return (
      runningSpeed(paired && effect === 'cache' ? null : effect, brake, flow, pop) +
      7 * Math.max(0, Math.min(1, (this.slingUntil - tick) / HZ))
    )
  }
  // The HUD and the world marker can read the same forecast every frame.
  // Coil arcs start with a short ballistic section before air steering returns.
  get landingVote(): LandingVote | undefined {
    if (
      (!Number.isFinite(this.takeoff) && !this.shuffle && !this.coil) ||
      this.finished ||
      this.ground ||
      (this.flight && !this.coil) ||
      this.railExit ||
      this.rail >= 0 ||
      this.tunnel ||
      this.ride ||
      this.split ||
      this.glide ||
      this.branch ||
      this.boss.active
    )
      return
    if (this.voteTick !== this.tick) {
      this.voteTick = this.tick
      this.vote = this.projectJump()
    }
    return this.vote
  }
  // The deck shadow is misleading on a raised target. Find where the
  // current stick position will put the pilot at the eye, in arena space.
  get eyeLanding() {
    const b = this.boss
    if (this.ground || !b.active || b.defeated || b.act === 2 || !b.phase) return
    if (this.hopper ? b.phase < b.aimTicks || b.phase >= eyeClose : this.level !== 'pascal' || !b.launched)
      return
    if (this.sightTick !== this.tick) {
      this.sightTick = this.tick
      this.sight = this.projectEye()
    }
    return this.sight
  }
  private projectEye() {
    const b = this.boss,
      c = b.center
    const p = { ...this.p },
      v = { ...this.v }
    let flow = this.flow,
      brake = this.brake
    const limit = this.hopper ? eyeClose - b.phase : 130 - b.launchAge
    let miss
    for (let n = 1; n <= limit; n++) {
      const tick = this.tick + n
      brake = fold(brake, this.braking)
      flow = decayFlow(flow, this.braking)
      if (n > this.flight) {
        this.trimJump(v, tick)
        const power = tick < this.encounters.until ? this.encounters.effect : null
        this.steerAir(p, v, this.airSpeed(power, brake, flow, popBoost(this.warpPopUntil - tick), tick))
      }
      // No rooftop walls or shuffles in the dome. The rim still clamps
      // each step, including the first dive against the far wall.
      move(p, v, p, tick, undefined, false, false)
      const { x, z } = arenaPoint(p.x - c.x, p.z - c.z)
      p.x = x + c.x
      p.z = z + c.z
      const y = p.y - c.y
      // Deadlock's shell pushes a late jumper clear before the descent.
      // Don't promise a stomp along a trajectory the slam will interrupt.
      if (
        this.hopper &&
        b.phase + n === b.slamTick &&
        y < 0.85 &&
        Math.hypot(x - b.slam.x, z - b.slam.z) < 2.25
      )
        return
      if (b.eyeContact(x, y, z, v.y, n)) return { x, z, ticks: n, hit: true }
      if (v.y >= 0) continue
      if (!this.hopper && y <= 3.8) break
      // A descent can spend several ticks inside the lens. Only mark a
      // miss once all those ticks have been checked.
      if (this.hopper && y <= eyeHeight) {
        if (y <= 1.55) break
        if (b.phase + n >= b.slamTick) miss ??= { x, z, ticks: n, hit: false }
      }
    }
    return miss
  }
  private craneAt?: number
  private setCraneStart(tick?: number) {
    this.craneAt = tick
    this.forecastLifts.length = 0
  }
  // Between machine triggers, platform motion is independent of steering.
  // Overlapping forecasts can share those samples, even if the player
  // changes direction. Bound the cache to one prediction window per game.
  private forecastLifts: { tick: number; decks: Surface[] }[] = []
  liftsAt(tick: number) {
    const index = tick % forecastTicks
    let sample = this.forecastLifts[index]
    if (sample?.tick !== tick) {
      sample = { tick, decks: this.course.lifts(tick, this.craneAt, this.machines) }
      this.forecastLifts[index] = sample
    }
    return sample.decks
  }
  private projectJump(): LandingVote | undefined {
    const p = { ...this.p },
      v = { ...this.v },
      before = { ...p }
    const rim = new NearestRim()
    let flow = this.flow,
      brake = this.brake,
      tight = this.tight,
      lifts = this.lifts
    const reach = 2 * Math.max(18, Math.abs(v.z))
    const near = (s: Surface) => Math.abs(s.z - p.z) <= reach + (s.d ? s.d / 2 : s.r) + 1
    const nearby = this.terrain.filter(near).concat(this.crew.tiles.filter(near))
    const mechs = nearby.filter((s) => s.mech)
    const tops = nearby.filter((s) => !s.mech)
    const fixed = tops.length
    const moving = lifts.some(near)
    let { effect, until } = this.encounters
    const rings = this.rings.filter(
      (q, i) => !this.taken.has(i) && Math.abs(q.z - p.z) <= reach + 1.65 && !this.chase.destroyed(q.z),
    )
    let lanes = this.lanes,
      awake = this.awake
    for (let n = 1; n <= forecastTicks; n++) {
      const tick = this.tick + n
      if (tick >= until) effect = null
      const armored = effect === 'mega'
      tight = fold(tight, this.gathering)
      brake = fold(brake, this.braking)
      this.trimJump(v, tick)
      flow = decayFlow(flow, this.braking)
      if (n > this.flight)
        this.steerAir(p, v, this.airSpeed(effect, brake, flow, popBoost(this.warpPopUntil - tick), tick))
      before.x = p.x
      before.y = p.y
      before.z = p.z
      move(p, v, before, tick, this.shuffle, this.hopper, false)
      if (n >= this.detach) {
        if (v.z > 0 && v.y <= 0 && this.course.rails.some((r) => railSample(r, p))) return
        if (this.hopper && p.x < -4.2 && p.y >= 1.55 && p.z <= 32 && pipeSample(p)) return
      }
      const old = lifts
      tops.length = fixed
      for (const s of mechs) if (solid(s, tick, tight, this.touched)) tops.push(s)
      if (this.hopper && p.y <= this.moving[0].y) tops.push(...tiles(tick))
      if (moving) {
        lifts = this.liftsAt(tick)
        tops.push(...lifts)
      }
      let hit = contact(p, v, before, tops, lifts, old, -1, false, this.level === 'pascal')
      const chute = under(this.course.slides, p.z, p.x)
      if (chute && v.y <= 0) {
        const floor = section(chute, p.z, p.x)
        if (landsOnSlide(chute, before, p, floor)) hit = floor
        else rim.visit(p, floor)
      }
      if (hit) {
        let risk = 0
        // Match checkFormation: shared memory and the cap spare the rest.
        let exposed = this.shared + landingCap
        if (
          !armored &&
          !this.practicingFormation &&
          (v.y < -4.5 || hit.id.startsWith('uniform')) &&
          hit.id !== 'dome' &&
          hit.id !== 'elevator' &&
          !this.course.pads.includes(hit.id) &&
          hit !== vent &&
          !(hit === spring && dist(p, spring) <= 1.32 && v.z > 0)
        ) {
          for (let i = 1; i < lanes && exposed; i++) {
            if (this.fits(hit, p.x + slot(i, tight).x, p.z)) continue
            risk |= 1 << i
            exposed--
          }
        }
        return { x: p.x, y: hit.y, z: p.z, risk: risk >>> 0, miss: false, surface: hit, ticks: n }
      }
      if (v.y <= 0) for (const s of tops) rim.visit(p, s)
      if (this.fell(p, 0, tops)) break
      // A ring can add both speed and exposed lanes before touchdown.
      for (let i = 0; i < rings.length; i++) {
        const q = rings[i]
        if (Math.abs(p.y + 0.9 - q.y) > 2 || dist(p, q) > 1.65) continue
        flow = ringFlow(flow, lanes)
        lanes = Math.min(32, lanes + wakeCount(awake, 4, 1))
        awake = Math.min(32, awake + 4)
        rings.splice(i--, 1)
      }
    }
    if (rim.point) return { ...rim.point, risk: 0, miss: true }
  }
  get run(): Run {
    return { lanes: this.lanes, ticks: this.tick, trace: this.trace }
  }
  emit(type: string, value = 0) {
    this.events.push({ type, value })
  }
  recoveries = 0
  recover(lost = 0, target = this.anchor) {
    this.recoveries++
    this.crew.reset()
    this.machines = new CityMachines()
    // A restart on the chord stage cannot strike the drum behind it.
    if (this.level === 'fermi' && target.id === 'chord') this.machines.drums[1] = this.tick
    this.setCraneStart()
    this.lifts = this.course.lifts(this.tick, undefined, this.machines)
    this.moving = this.hopper ? tiles(this.tick) : []
    const { tripped } = this.encounters.hazards
    for (const q of tripped) if (q.z >= target.z - 2) tripped.delete(q)
    // Keep completed chords paid, but restart any interrupted sequence.
    for (const chord of [7, 7 << 3]) if ((this.bankKeys & chord) !== chord) this.bankKeys &= ~chord
    this.fallWarned = false
    const { x, y, id } = target
    const deck = this.course.terrain.find((s) => s.id === id)
    // Leave a few strides to react on a short deck.
    const short = deck?.w && deck.d! < 9 && id !== 'port' ? deck.d! / 2 - 1 : 0
    const z = target.z - short
    this.p = { x, z, y }
    this.v = { x: 0, z: 0, y: 0 }
    this.ground = id
    this.buffer = this.coyote = this.detach = this.flight = 0
    this.link = undefined
    this.rail = -1
    this.lean = this.boostUntil = 0
    this.railExit = false
    this.liftAge = 0
    this.ride = undefined
    this.tunnel = undefined
    this.glide = undefined
    this.split = undefined
    this.wideJump = undefined
    this.coil = ''
    this.takeoff = -Infinity
    this.stackTarget = undefined
    this.shuffle = undefined
    this.footing = Infinity
    this.breakers.reset()
    this.locks.reset()
    if (this.level === 'ampere' && id === 'dispatch') this.encounters.used.delete('forge')
    this.encounters.foes.calm(this)
    this.touched.clear()
    this.chase.reset()
    this.hold = 0
    this.slingUntil = 0
    this.flow = Math.max(0, this.flow - 0.5)
    this.warpPopUntil = 0
    this.shockwave = undefined
    this.safeUntil = this.tick + HZ
    this.branch = undefined
    this.emit('recover', lost)
  }
  launch(power: number) {
    this.stackTarget = undefined
    this.ground = ''
    this.buffer = this.coyote = 0
    this.coil = ''
    this.launchLip = undefined
    this.takeoff = power === jump ? this.tick : -Infinity
    this.wideJump =
      power === jump &&
      this.tight < 0.1 &&
      !this.gathering &&
      this.lanes === 32 &&
      !this.armored &&
      !this.boss.active
        ? this.p.z
        : undefined
    this.v.y = power === jump ? this.climbSpeed() : power
    this.emit(power === jump ? 'jump' : 'spring')
  }
  // Every hit takes threads the same way and never the last one. They land
  // nearby, so a quick detour can win them back.
  lose(amount: number, loose = true) {
    const lost = Math.min(amount, this.lanes - 1)
    this.lanes -= lost
    if (loose) scatter(this, lost)
    return lost
  }
  join(amount: number) {
    const n = Math.min(32 - this.lanes, amount)
    this.lanes += n
    if (n && this.lanes === 32) this.emit('fullWarp')
    return n
  }
  checkFormation(supports: (x: number) => boolean) {
    if (this.armored || this.practicingFormation) return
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
        if (lost === landingCap) continue
        this.fallen.push({ x, y: this.p.y + off.y, z, tick: this.tick, lane: i })
        lost++
      }
    }
    if (saved) this.emit('shared', saved)
    if (lost) {
      this.lose(lost)
      this.emit('loss', lost)
    }
  }
  // The slope supplies forward momentum. Steering stays in the player's
  // hands. No rail snapping or automatic recovery at the outer edges.
  private fallWarned = false
  private iceExit = 0
  slingUntil = 0
  descend(s: Slide, steer: number) {
    const { p, v } = this
    const before = { ...p }
    const descent = Math.min(1, Math.max(0, (p.z - s.z) / (s.end - s.z - runout)))
    const pace = this.level === 'kepler' ? 16.5 + 3.5 * descent : 16
    v.z = approach(v.z, pace - 6 * this.brake, dt * 22)
    this.iceExit = v.z
    v.x = approach(v.x, steer * 11, dt * 57)
    p.z += v.z * dt
    p.x += v.x * dt
    const floor = section(s, p.z, p.x)
    p.y = floor.y
    v.y = 0
    this.coyote = 12
    if (p.z > s.end) {
      // Finish the last centimetres on the dock in this same physics
      // step. Keep the steering velocity and register the race choice.
      const exit = this.tops.find((q) => Math.abs(q.y - floor.y) < 0.001 && on(p, q, 0))
      if (exit) this.land(exit)
      else this.ground = ''
    } else if (!on(p, floor)) {
      this.ground = ''
      this.coyote = 3
    }
    this.encounters.touch(this, before)
    this.after()
  }
  step(i: Input = {}) {
    this.events.length = 0
    if (this.finished) return
    // The cinematic consumes no race inputs or time. Resume on the same
    // opening combat tick as a recorded run or a teammate simulation.
    if (this.boss.charging) {
      this.boss.step(this)
      return
    }
    if (this.chase.active) i = { x: i.x }
    const dir = direction(i)
    this.steering = dir
    this.restingTicks = this.currentSpeed < 0.01 && this.tick ? this.restingTicks + 1 : 0
    this.jumpReleased = i.jumpHeld === false
    if (!this.tick && !dir.x && !dir.z && !i.jump) return
    if (this.ascending) i = {}
    const wantGather = !!i.gather
    this.gatherPressed = wantGather && !this.gathering
    if (this.gatherPressed) this.tapAt = this.tick
    const gatherReleased = !wantGather && this.gathering
    this.gathering = wantGather
    this.primed = this.gathering && !!this.ground
    const automatic = this.autoGather
    this.braking = !!i.brake && !(i.jump && this.canShuffle)
    // A tap of Brake drops the surge. Holding it slows the run as usual.
    if (this.braking && this.warpPopBoost > 0) {
      this.warpPopUntil = 0
      this.braking = false
    }
    // Ease back into running at a rail, tunnel or airborne route's handoff.
    this.brake = fold(this.brake, this.braking || automatic || !!this.glide || !!this.split)
    const tight = automatic || this.gathering
    this.tight = fold(this.tight, tight)
    if (this.tick % sampleInterval === 0)
      this.trace.push(...[this.p.x, this.p.z, this.p.y].map((n) => Math.round(n * 100) || 0))
    const transfer = !i.jump && i.gather && dir.x > 0.45 && this.overclock?.canCross(this)
    this.tick++
    if (this.fallen.length) this.fallen = this.fallen.filter((q) => this.tick - q.tick < 90)
    const wasReady = this.coherence.popReady
    // Let players read the tutorial prompt at full charge without overheating.
    const thermal =
      this.practicingFormation && wasReady && this.drainingCoherence
        ? false
        : this.coherence.step(this.drainingCoherence, gatherReleased && !automatic && !this.ascending)
    if (!wasReady && this.coherence.popReady && this.drainingCoherence) this.emit('popReady')
    if (thermal === 'pop') {
      this.warpPopUntil = this.tick + Math.round(1.15 * HZ)
      this.warpPopTick = this.tick
      this.warpPops++
      // Freeze the impact before the speed boost moves 07 away from it.
      this.shockwave = { ...this.p, radius: this.blastRadius }
      this.flow = Math.min(1, this.flow + 0.34)
      for (const bot of this.encounters.bots) {
        if (!inBlast(this, bot, this.shockwave.radius)) continue
        this.encounters.smash(this, bot)
      }
      this.encounters.foes.pop(this, this.shockwave.radius)
      this.emit('warpPop', this.warpPops)
    } else if (thermal === 'warning') {
      this.emit('heatWarning')
    } else if (thermal === 'overheat' && this.lanes > 1) {
      this.overheatedThreads += this.lose(1, false)
      const off = slot(this.lanes, this.tight)
      this.fallen.push({
        x: this.p.x + off.x,
        y: this.p.y + off.y,
        z: this.p.z + off.z,
        tick: this.tick,
        lane: this.lanes,
      })
      this.emit('overheat', 1)
    }
    // Gentle flow decay when stationary or braking.
    this.flow = decayFlow(this.flow, this.braking || (!!this.ground && Math.hypot(dir.x, dir.z) < 0.2))
    if (this.hopper) this.moving = tiles(this.tick)
    else this.moving.length = 0
    const old = this.lifts
    const predicted = this.forecastLifts[this.tick % forecastTicks]
    this.lifts =
      predicted?.tick === this.tick
        ? predicted.decks
        : this.course.lifts(this.tick, this.craneAt, this.machines)
    this.encounters.advance(this.tick, this.lifts)
    this.locks.update(this)
    this.crew.step(this)
    if (this.ascending) {
      this.p.y = this.course.elevator.y + liftHeight * liftTravel(++this.liftAge)
      if (this.liftAge === liftTicks) {
        this.land(this.course.arena)
        // Missing the exit after a win should respawn 07 upstairs.
        this.anchor = { ...this.course.arena }
        this.v.z = Math.max(0, dir.z) * speed
        this.after()
      }
      return
    }
    if (this.chase.active) {
      this.wideJump = undefined
      this.chase.drive(this, dir.x)
      return
    }
    if (this.tunnel) {
      fly(this, i)
      return
    }
    if (this.glide) {
      this.glide.step(this, i)
      return
    }
    if (this.split) {
      this.split.step(this, dir.x)
      return
    }
    const gatheredPad = this.gatheredForLaunch
    if (gatheredPad && (i.jump || this.buffer) && this.splitRoute && onSplitPad(this)) {
      this.wideJump = undefined
      this.split = new WarpSplit(this, this.splitRoute)
      return
    }
    const pad = (i.jump || this.buffer) && this.glideLaunch
    if (pad) {
      this.wideJump = undefined
      takeOff(this, pad)
      this.glide!.step(this, i)
      return
    }
    if (this.ride) {
      this.wideJump = undefined
      this.rideStep()
      return
    }
    if (transfer) {
      crossToMint(this)
      this.after()
      return
    }
    if (this.overclock) {
      this.wideJump = undefined
      const before = this.p
      this.overclock.step(this, dir.x, !!i.jump)
      // Bank landings happen inside the carve, before it updates p and v.
      if (this.overclock && this.events.some((e) => e.type === 'land'))
        this.markTouchdown(this.halfpipe.entry)
      this.after(before)
      return
    }
    const jumping = !!(i.jump || this.buffer)
    if (jumping) {
      const ride = planPulse(this)
      if (ride) return this.startRide(ride)
    }
    const catapult = this.hopper && ['02', '06'].includes(this.ground) && dir.z > 0.92
    this.hold = catapult ? this.hold + 1 : 0
    if (!i.jump && this.hold >= 14) {
      return this.startRide({
        from: { ...this.p },
        to: this.course.terrain.find((s) => s.id === '04')!,
        kind: 'catapult',
        duration: 93,
        start: this.tick,
      })
    }
    const p = this.p,
      v = this.v
    const lift = this.lifts.findIndex((s) => s.id === this.ground)
    if (lift >= 0) {
      p.x += this.lifts[lift].x - old[lift].x
      p.y += this.lifts[lift].y - old[lift].y
      p.z += this.lifts[lift].z - old[lift].z
    }
    if (i.jump) {
      const lane =
        i.brake &&
        this.canShuffle &&
        shuffleLane(this.lanes, Math.sign(dir.x) * Number(Math.abs(dir.x) > 0.21))
      if (lane) {
        this.shuffle = { tick: this.tick, lane, dx: Math.sign(dir.x) * 3.88, from: { ...p } }
        this.coil = ''
        this.takeoff = -Infinity
        this.shuffles++
        this.buffer = 0
        this.emit('shuffle', lane)
      } else this.buffer = jumpBufferTicks
    }
    if (this.detach) this.detach--
    const slide = this.slide
    if (slide && !this.buffer) {
      this.descend(slide, dir.x)
      return
    }
    if (this.rail >= 0) {
      this.wideJump = undefined
      const link = this.link
      const samples = link?.path ?? path
      const before = { ...p }
      const a = railAt(this.rail, samples)
      const turn = this.nextBank
      this.lean = Math.abs(i.x ?? 0) > 0.35 ? Math.sign(i.x!) : 0
      const spur = i.jump && this.lean === -1 && atSpur(this)
      this.rail += dt * this.railSpeed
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
          this.markTouchdown(link.to)
        } else {
          // The last pipe slopes onto 02. Give a short nudge over its lip.
          this.railExit = true
          v.x = 4.5
          v.z = 7
          this.flight = 28
          this.launch(4)
        }
      }
      this.after(before)
      return
    }
    const prevZ = p.z
    const grounded = !!this.ground
    if (grounded) {
      this.coyote = 12
      this.lastGround = this.ground
    }
    // Aim through the waist of the gold orbit. A clean tangent carries
    // through the next two sockets, including the airborne preview.
    if (this.level === 'blackwell' && this.ground === 'sling' && v.z > 8) {
      const sling = this.course.terrain.find((s) => s.id === 'sling')!
      if (p.z < sling.z && p.z + v.z * dt >= sling.z && Math.abs(p.x - (sling.x - 5.6)) <= 1.55) {
        this.slingUntil = this.tick + 3 * HZ
        this.emit('dodge', 1)
      }
    }
    if (this.ground === 'deck') {
      const a = spin * dt,
        x = p.x,
        z = p.z - 17
      p.x = x * Math.cos(a) + z * Math.sin(a)
      p.z = 17 + z * Math.cos(a) - x * Math.sin(a)
    } else if (this.ground.startsWith('tile')) p.z += tileSpeed * dt
    const belt = this.course.mechs.get(this.ground)?.mech
    if (belt?.kind === 'belt') {
      p.x += belt.x * dt
      p.z += belt.z * dt
    }
    if (this.boss.launched && this.boss.launchAge < 55 && this.boss.level === 'pascal') {
      // The piston carriage absorbs a late reversal on the way up.
      this.steering = { ...dir, z: Math.max(0, dir.z) }
    }
    const target = this.airSpeed(this.encounters.effect, this.brake, this.flow, this.warpPopBoost)
    if (this.flight > 0) this.flight--
    else if (!grounded) {
      if (this.stackTarget && (this.shuffle || stackDirection(this.stackTarget, dir) < -0.45))
        this.stackTarget = undefined
      this.trimJump(v, this.tick)
      this.steerAir(p, v, target)
    } else if (this.level === 'ada' && this.ground.startsWith('orbit')) {
      const disc = this.lifts[lift]
      // Stay latched while orbiting. Lean out on the rim, or let
      // go to return to the center of the disc before a transfer.
      v.x = (disc.x + dir.x * 3.2 - p.x) * 9
      v.z = this.buffer ? 14.5 : (disc.z - p.z) * 9
    } else if (this.ground === 'skyCrane') {
      // The load carries us forward. Strafe to line up a dock, then
      // launch with running speed even from a standstill at the apex.
      const load = this.lifts[lift]
      const offset = p.x - load.x
      const aim = Math.max(-5.5, Math.min(5.5, offset + dir.x))
      v.x = approach(v.x, (aim - offset) * 10, 88 * dt)
      v.z = this.buffer ? dir.z * target : (load.z - p.z) * 5
    } else {
      // Leave time to line up the next hop before running off a short pad.
      const pace = this.ground.startsWith('cone')
        ? 4.5
        : slide && this.level === 'kepler'
          ? Math.max(this.iceExit, target)
          : target
      steer(v, dir, pace, this.boss.active && this.level === 'kepler' ? 23 : 88)
    }
    if (this.buffer && this.coyote) {
      this.launch(jump)
      const pad = this.hopper && stackJumps.get(this.lastGround)
      if (pad && stackDirection(pad, dir) > 0.45) this.stackTarget = pad
    }
    if (!grounded && this.coyote) this.coyote--
    if (this.buffer) this.buffer--
    const before = { ...p }
    move(p, v, before, this.tick, this.shuffle, this.hopper, !!this.ground)
    this.crew.guardLift(this)
    if (!this.detach && v.z > 0 && v.y <= 0) {
      for (const link of this.course.rails) {
        const sample = railSample(link, p, this.ground)
        if (!sample) continue
        this.link = link
        this.rail = sample.s
        p.y = sample.y
        this.ground = ''
        this.coyote = this.buffer = 0
        v.y = 0
        this.emit('rail')
        this.after(before)
        return
      }
    }
    if (this.hopper && !this.detach && p.x < -4.2 && p.y >= 1.55) {
      const rail = this.ground === 'deck' && dir.x < 0 && Math.abs(p.z - 14) < 3.7 ? path[0] : pipeSample(p)
      if (rail && (rail.s > 2 || dir.x < 0 || !grounded)) {
        this.rail = rail.s
        this.ground = ''
        this.coyote = 0
        this.emit('rail')
        this.after(before)
        return
      }
    }
    this.checkBonuses(prevZ)
    let hit = contact(p, v, before, this.tops, this.lifts, old, lift, !!this.ground, this.level === 'pascal')
    if (this.boss.lift && v.y <= 0) {
      const plate = this.boss.support(p)
      if (this.ground === 'dome' || p.y <= plate.y) hit = plate
    }
    const chute = under(this.course.slides, p.z, p.x)
    if (chute && v.y <= 0) {
      const floor = section(chute, p.z, p.x)
      if (landsOnSlide(chute, before, p, floor)) {
        hit = floor
        this.emit('slide')
      }
    }
    // The entry deck is only as long as the flat start of the purple road.
    // A long jump comes down on the road itself.
    const road = !hit && !this.ground && !this.railExit && this.halfpipe.catches(before, p)
    if (road) {
      const { y } = p
      this.land(this.halfpipe.entry)
      this.halfpipe.meet(this, y)
    } else if (hit) {
      this.land(hit)
      if (hit.mech?.kind === 'cache') {
        const since = this.touched.get(hit.id)
        if (
          since === undefined ||
          !solid(hit, this.tick, this.tight, this.touched) ||
          this.tick - since > HZ * 2
        ) {
          this.touched.set(hit.id, this.tick)
          if (hit.mech.drum !== undefined) this.emit('drum', hit.mech.drum)
        }
      }
    } else this.ground = ''
    this.encounters.touch(this, before)
    if (
      this.v.y < 0 &&
      !this.ground &&
      this.fell(this.p, 3) &&
      !this.fallWarned &&
      !this.below &&
      !under(this.course.slides, this.p.z, this.p.x)
    ) {
      this.fallWarned = true
      this.emit('fall')
    }
    if (this.fell()) {
      const { x, z } = this.p
      const pool = channelAt(this.level, this.course.arena.z, x, z)
      if (pool) this.events.push({ type: 'plunge', value: -this.v.y, source: { x, y: pool.y, z } })
      const lost = this.lose(fallCost, false)
      this.recover(lost)
      scatter(this, lost)
    } else enterTunnel(this)
    this.after()
    if (this.wideJump !== undefined) this.checkGather(this.wideJump, hit)
  }
  private checkBonuses(prevZ: number) {
    // The amber lane is optional. Thread it with the whole pack for a
    // shared memory refill, or take the outside line without losing anyone.
    const { p } = this
    for (const [i, gate] of this.course.gates.entries()) {
      if (this.bonuses.has(i) || prevZ >= gate.z || p.z < gate.z || Math.abs(p.y - gate.y) > 2) continue
      if (Math.abs(p.x - gate.x) > gate.width / 2 || this.tight < 0.7) continue
      this.bonuses.add(i)
      this.shared = 4
      this.emit('bonus')
    }
  }
  // Test the spread formation at the same landing line as checkFormation.
  // Wait until hazards resolve so a rescue or hit can veto the celebration.
  private checkGather(start: number, hit?: Surface) {
    if (
      this.armored ||
      this.boss.active ||
      this.lanes !== 32 ||
      this.events.some((e) =>
        ['shared', 'loss', 'hit', 'crash', 'heat', 'overheat', 'snatch', 'tunnel', 'rail'].includes(e.type),
      )
    ) {
      this.wideJump = undefined
      return
    }
    if (!hit) return
    this.wideJump = undefined
    const { x, z } = this.p
    if (
      !this.gathering ||
      z <= start + 2 ||
      z <= this.lastPerfect ||
      !this.events.some((e) => e.type === 'land')
    )
      return
    for (let n = 1; n < 32; n++) {
      if (this.fits(hit, x + slot(n, 0).x)) continue
      this.lastPerfect = z
      this.emit('coalesce', ++this.perfectGathers)
      return
    }
  }
  private fell(p = this.p, margin = 0, forecast?: Surface[]) {
    const { x, y, z } = p
    if (this.anchor.id === 'dome') return y - margin < this.anchor.y - 7
    // A rail can descend far below its checkpoint. Keep the old fast
    // recovery thresholds for empty space, including Hopper's first shaft.
    const drop = this.course.rails.find((r) => r.from.id === this.anchor.id && r.to.y < r.from.y)
    const floor = this.hopper
      ? Math.min(z > 40 ? 8 : z > 28 ? -3.7 : -8, this.footing - 7)
      : Math.min(drop?.to.y ?? this.anchor.y, this.footing) - 7
    if (y - margin >= floor) return false
    // Test the same live geometry as contact. Include one stride of room
    // at a rim so a low landing isn't lost one frame before crossing it.
    if ((forecast ?? this.tops).some((s) => s.y <= y + 0.4 && on(p, s, 1))) return false
    const ramp = under(this.course.slides, z, x)
    if (ramp) {
      const strip = section(ramp, z, x)
      if (strip.y <= y + 0.4 && on(p, strip, 1)) return false
    }
    return true
  }
  land(s: Surface) {
    this.fallWarned = false
    this.coil = ''
    this.takeoff = -Infinity
    this.stackTarget = undefined
    this.shuffle = undefined
    const { p, v } = this
    if (this.railExit) this.flight = 0
    if (this.railExit && s.id === 'uniform0') {
      v.x = 0
      this.encounters.activate(this, 'cache')
    }
    this.railExit = false
    const impact = !this.ground && v.y < -4.5
    if (impact) {
      this.markTouchdown(s)
      if (!this.boss.active) this.flow = Math.min(1, this.flow + 0.14)
      this.emit('land', -v.y)
    }
    p.y = this.footing = s.y
    v.y = 0
    const enteringStrip =
      this.ground !== s.id &&
      !!s.w &&
      (s.w < 6.5 || (this.level === 'tesla' && s.id === 'k0x3')) &&
      !s.mech &&
      (s.d ?? 0) >= 13
    // Evaluate a closing leaf once, at the marked centre line. A runner
    // who gathered on entry may release as soon as the seam is behind.
    const pinched =
      this.level === 'turing' &&
      s.full &&
      s.d! >= 15 &&
      this.ground === s.id &&
      p.z >= s.z &&
      p.z - v.z * dt < s.z
    if (this.ground !== s.id && this.machines.strike(this, s.id)) this.forecastLifts.length = 0
    if ((s.id === 'stamp0' || s.id === 'stamp4') && this.machines.latch(this, s))
      this.forecastLifts.length = 0
    this.ground = s.id
    this.locks.touch(this, impact)
    if (s.id === 'skyCrane' && this.craneAt === undefined) this.setCraneStart(this.tick)
    if (s.id === 'elevator') {
      this.liftAge = 0
      this.buffer = this.flight = this.coyote = 0
      this.wideJump = undefined
      v.x = v.z = 0
      this.emit('elevator')
      return
    }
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
    if (this.level === 'fermi' && s.id.startsWith('bank')) {
      const key = Number(s.id.slice(4))
      const bit = 1 << key
      if (!(this.bankKeys & bit)) {
        this.bankKeys |= bit
        this.emit('note', key)
        const chord = 7 << (key < 3 ? 0 : 3)
        if ((this.bankKeys & chord) === chord) {
          this.wake(8)
          this.emit('chord')
        }
      }
    }
    this.encounters.cross(this, s)
    this.crew.cross(this, s)
    if (this.course.pads.includes(s.id)) {
      if (isFlower(s.id)) {
        v.x = 0
        v.z = 13.25
        this.launch(boost)
      } else if (s.id === 'ampLaunch' || s.id === 'ampCatch') {
        v.x = 0
        v.z = 16
        this.launch(20)
      } else {
        v.z = 12
        this.flight = 25
        // Give the crew a metre of air above the receiving lip at the apex.
        const rise = s.launchRise
        this.launch(rise ? Math.sqrt(2 * gravity * (rise + 1.2)) : boost)
        if (rise) {
          // A mask may only become solid once Gather is held in the air.
          this.launchLip = [...this.terrain, ...this.lifts].find(
            (q) => q.overpass && q.d && q.z > s.z && Math.abs(q.y - s.y - rise) < 0.2,
          )
        }
      }
      this.coil = s.id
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
    if (this.halfpipe.enabled && s === this.halfpipe.entry) {
      this.branch = s
      this.halfpipe.enter(this)
      return
    } else if (this.branch) {
      this.branch = undefined
      this.emit('rejoin')
    }
    if ((impact || (enteringStrip && !s.full) || pinched) && s.id !== 'dome') {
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
  // Dormant threads wake first. Gates and boost strips revive lost threads with
  // whatever is left over. A ring lies on the way, so it only revives one.
  wake(amount: number, revive = amount) {
    const n = this.join(wakeCount(this.awake, amount, revive))
    if (!n) return
    this.awake = Math.min(32, this.awake + amount)
    this.flow = Math.min(1, this.flow + 0.1)
    this.emit('wake', n)
  }
  collectRing(n: number, creditsOnly = false) {
    if (!this.banked.has(n)) {
      this.banked.set(n, this.tick)
      this.emit('credits', ringCredits)
    }
    if (creditsOnly || this.taken.has(n)) return
    this.taken.add(n)
    if (this.lanes === 32) this.flow = ringFlow(this.flow, this.lanes)
    else this.wake(4, 1)
    this.events.push({ type: 'ring', value: n, source: this.rings[n] })
  }
  // Guided motion bypasses deck hazards and pickups, but still crosses patrols.
  after(guidedFrom?: Point) {
    if (guidedFrom) this.encounters.patrols(this, guidedFrom)
    // A single detour can reclaim the whole hold. Wait for playable ground
    // so a Pop over a gap doesn't strand the rescue behind the landing.
    if (
      this.overheatedThreads &&
      !this.coherence.overheat &&
      this.ground &&
      !this.autoGather &&
      !this.ascending &&
      !this.overclock
    ) {
      if (this.lanes === 32 || scatter(this, this.overheatedThreads)) this.overheatedThreads = 0
    }
    regroup(this)
    // A magnet banks credits early. Keep thread collection
    // independent so upgrades never change recorded routes or race times.
    this.rings.forEach((q, n) => {
      const dz = Math.abs(q.z - this.p.z)
      const reach = 1.65 + this.magnet
      if (dz > reach || Math.abs(this.p.y + 0.9 - q.y) > 2 || this.chase.destroyed(q.z)) return
      const distance = dist(q, this.p)
      if (distance <= reach) this.collectRing(n, distance > 1.65)
    })
    this.breakers.update(this)
    if (!this.boss.entered) this.chase.step(this)
    this.boss.step(this)
    // A leap through the gold gate comes down on the last deck, not past it.
    // An early run through waits there for the gate to open.
    if (
      (this.boss.defeated || this.boss.clear) &&
      (!this.ground || !this.boss.clear) &&
      this.p.z >= this.course.finish
    ) {
      const port = this.course.terrain.find((s) => s.id === 'port')!
      const rim = { x: port.w! / 2 - 1, z: port.z + port.d! / 2 - 1 }
      if (this.p.y >= port.y - 0.1 && Math.abs(this.p.x - port.x) <= port.w! / 2) {
        this.p.x = Math.max(port.x - rim.x, Math.min(port.x + rim.x, this.p.x))
        if (this.p.z > rim.z) {
          this.p.z = rim.z
          this.v.z = 0
        }
      }
    }
    if (this.boss.clear && this.ground === 'port' && this.p.z >= this.course.finish) {
      this.finished = true
      this.emit('finish')
    }
  }
}
export class Clock {
  fraction = 0
  advance(elapsed: number, run: () => void, tickLength?: () => number) {
    // Sample playback timing at tick boundaries so a long frame crossing
    // the finish line slows down as soon as the exit shot begins.
    let remaining = Math.min(HZ / 4, elapsed * HZ)
    let length = tickLength?.() ?? 1
    while (remaining >= (1 - this.fraction) * length - 1e-9) {
      remaining -= (1 - this.fraction) * length
      this.fraction = 0
      run()
      length = tickLength?.() ?? 1
    }
    // A tick accepted within the tolerance above must not leave a tiny
    // negative balance that accumulates across capped animation frames.
    this.fraction += Math.max(0, remaining) / length
    return this.fraction
  }
}
