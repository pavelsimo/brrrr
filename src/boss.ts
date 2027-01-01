import {
  arrival,
  echoDelay,
  reflectionInterval,
  ringsPerPrism,
  waveWidth,
  waveOrigin,
  wave,
} from './mirage.ts'
import { arenaPoint, arenaRadius } from './arena.ts'
import { bevel, contour, travel, type Trail } from './arena-relief.ts'
import { Flywheel, wheelParryTicks } from './flywheel.ts'
import {
  counterNames,
  hazard,
  parryTicks,
  plan,
  volleyParryTicks,
  whiffTicks,
  type Volley,
} from './counterplay.ts'
import { rescueThread } from './thread-locks.ts'
import { HZ, type Surface } from './course.ts'
import type { Level } from './levels.ts'
import type { Game } from './sim.ts'
import { Panic, clearSummons, floorState, hot, summon } from './panic.ts'

const guardians = {
  tesla: {
    name: 'Short Circuit',
    opening: 'Gather inside mint',
    hp: 3,
    sides: 6,
    tip: 'Gather inside each mint fan until it fills. Move on as soon as the charge fires.',
  },
  fermi: {
    name: 'Discord',
    opening: 'Sprint through gold',
    hp: 3,
    sides: 8,
    tip: 'Spread and run through each gold key at speed. Keep moving to dodge the volley.',
  },
  ada: {
    name: 'Mirage',
    opening: 'Jump on amber',
    hp: 3,
    sides: 5,
    tip: 'Time your jump or Gather with the fan blast. Dodge the copies. Jump or parry every red ring.',
  },
  rubin: {
    name: 'Helix',
    opening: 'Jump through gold',
    hp: 3,
    sides: 9,
    tip: 'Line up on the lit pad. Jump through gold. Stay low and tap Gather to bounce mint back.',
  },
  hopper: {
    name: 'Deadlock',
    opening: 'Stomp the open eye',
    hp: 3,
    sides: 6,
    tip: 'Jump straight up as Deadlock dives. Aim for cyan. Missed? Run onto a gold spring for an automatic stomp.',
  },
  volta: {
    name: 'Arc Flash',
    opening: 'Gather to catch the orb',
    hp: 3,
    sides: 3,
    tip: 'Gather to catch a blue charge. Spread to send it back before it overloads.',
  },
  ampere: {
    name: 'Surge',
    opening: 'Step on the pink forge',
    hp: 3,
    sides: 4,
    tip: 'Step on the pink forge or parry a hammer blow to forge one. Ram both fists, then the visor.',
  },
  blackwell: {
    name: 'Blackout',
    opening: 'Lure the beam to gold',
    hp: 3,
    sides: 8,
    tip: 'Lure the crosshair over a gold fan tower. Once it locks red, run out of the blast.',
  },
  kepler: {
    name: 'Frostbite',
    opening: 'Gather for blue fans',
    hp: 3,
    sides: 5,
    tip: 'Gather and skate through blue fans to clear guards. Dodge Icefall or tap Gather when the circle turns amber.',
  },
  maxwell: {
    name: 'Riptide',
    opening: 'Jump the coolant surge',
    hp: 4,
    sides: 7,
    tip: 'Jump the waves or tap Gather as a vent erupts. When two waves meet, Warp Pop inside the center valve.',
  },
  pascal: {
    name: 'Stack Overflow',
    opening: 'Ride the piston',
    hp: 3,
    sides: 4,
    tip: 'Run onto the rising piston, then steer forward in the air to hit the high eye. Watch for the low sweep.',
  },
  turing: {
    name: 'Race Condition',
    opening: 'Track the mint badge',
    hp: 3,
    sides: 3,
    tip: 'Track the moth with the floating mint badge through the shuffle. Jump into the real one once the three copies separate.',
  },
} as const

export const powerUpTicks = Math.round(1.0 * HZ)
export const fanHitTicks = 26
export const fanReturnTicks = 84
export const returnTicks = 24
export const restTicks = 144
export const reductionTicks = 174
export const towers = [
  { x: -6, z: 1 },
  { x: 0, z: -6 },
  { x: 6, z: 1 },
]
export const reactor = { x: 0, z: -6, radius: 1.65 }
export const fists = [
  { x: -5, z: 0 },
  { x: 5, z: 0 },
  { x: 0, z: 3.3 },
]
export const socketRadius = 2.45
export const socketCharge = 30
export const eyeRadius = 1.85
export const eyeHeight = 1.75
export const eyeClose = 324
export const hoopDepth = 0.65
const hoopRadius = 1.8
const mintRadius = 2.35
export const boltRadius = 1.9
const hoopZ = (t: number) => 7 - Math.max(0, t - 90) * 0.1
export const valveRadius = 2.45
export const beamStart = 54
const beamTravel = 2 * (arenaRadius + 1)
const beamEdge = 0.55
const jumpWarning = Math.round(HZ * 0.45)
// Frostbite's blue fans stay sunk this long while 07 builds up speed.
export const iceTicks = 96
export const lockTick = 132,
  // Leave time to react to red, accelerate and clear the 3.2-unit blast.
  blastTick = 216
// How far the final dive lands from 07.
const lastDive = 7
export const reveal = 80,
  shuffled = 164
const distance = (x: number, z: number, q: { x: number; z: number }) => Math.hypot(x - q.x, z - q.z)
export const clamp = (n: number) => Math.max(0, Math.min(1, n))

// All attack positions are local to the dome, with +z towards the exit.
// The renderer and simulation use these same trajectories on the 120 Hz clock.
export class Boss {
  spec: { name: string; hp: number; sides: number; tip: string; opening: string }
  level: Level
  center: Surface
  age = 0
  private readonly playIntro: boolean
  introAge = 0
  phase = 0
  hits = 0
  lastHit = -999
  replyTicks = 0
  impact = { x: 0, z: 0, y: 0 }
  ram = { x: 0, z: 0 }
  crossed = 0
  attempts = 0
  broken = new Set<number>()
  caught = 0
  launched = 0
  lock = { x: 0, z: 0 }
  blast = { x: 0, z: 0 }
  lastBlast = -999
  lastDamage = -999
  volley: Volley[] = []
  // A full fight has three acts: the signature attack, a kernel panic and
  // an overdrive finale. A one-hit showdown skips straight to the end.
  staged = true
  act: 1 | 2 | 3 = 1
  actAt = 0
  panic?: Panic
  // Recent footsteps, for the guardian that generates its own frames.
  echo: { x: number; z: number }[] = []
  // Keep the cut and the last frozen set of footsteps after the heat dies.
  plates = { at: -1000, cycle: 0, stroke: 0, cannons: 3, echo: [] as Trail }
  get lift() {
    const age = this.age - this.plates.at
    if (age >= 224) return 0
    // Let go of the deck before the exit opens and the fight clock stops.
    const release = this.defeated ? clamp((this.age - this.lastHit) / 32) : 0
    return this.plates.stroke * travel(age) * (1 - release)
  }
  elevation(x: number, z: number) {
    const lift = this.lift
    if (!lift) return 0
    const { cycle, echo, cannons } = this.plates
    return lift * bevel(contour(this.level, cycle, x, z, echo, cannons))
  }
  support(p: { x: number; z: number }) {
    const c = this.center
    const { x, z } = arenaPoint(p.x - c.x, p.z - c.z)
    return { ...c, y: c.y + this.elevation(x, z) }
  }
  private burned = -1
  // After every hit the guardian raises its shield and answers with the
  // floor. Survive the reply to earn the next opening.
  restUntil = -1
  get resting() {
    return this.age < this.restUntil && !this.defeated && !this.switching
  }
  get acts() {
    return this.staged && this.spec.hp > 1
  }
  // Hits left to land once overdrive starts.
  private get finale() {
    if (this.level === 'ada') return 3
    return this.level === 'ampere' || this.level === 'fermi' ? 2 : 1
  }
  get pips() {
    return this.acts ? this.spec.hp + 3 + this.finale : this.spec.hp
  }
  get damage() {
    if (!this.acts || this.act === 1) return this.hits
    const middle = this.spec.hp + (this.panic?.progress ?? 0)
    return this.act === 2 ? middle : this.spec.hp + 3 + this.hits - (this.spec.hp - this.finale)
  }
  // The deck attacks only while the guardian is behind its shield.
  get floored() {
    return this.acts && this.resting
  }
  // The guardian is changing gear and can't be hurt or hurt anyone.
  get switching() {
    if (!this.acts || this.defeated) return false
    return (this.act === 1 && this.hits === this.spec.hp) || (this.act === 2 && !!this.panic?.done)
  }
  // Fast relay legs can overlap the previous thread's rebound.
  fanFlights: { x: number; y: number; z: number; start: number }[] = []
  private releaseFan(x: number, z: number, height: number) {
    this.fanFlights.push({ x, z, y: this.elevation(x, z) + height, start: this.age })
  }
  confirm(g: Game, x: number, z: number, fanHeight?: number) {
    this.replyTicks = fanHeight === undefined ? 0 : fanHitTicks
    this.impact = { x, z, y: fanHeight ?? 1.4 }
    this.lastHit = this.age
    if (fanHeight !== undefined) this.releaseFan(x, z, fanHeight)
    else g.emit('strike', this.damage)
  }
  damageFrom(g: Game) {
    this.hurt(g)
  }
  private shift(g: Game) {
    this.volley.length = 0
    this.wheel = undefined
    this.phase = this.caught = this.launched = this.chargeTicks = this.crossed = 0
    if ((this.act === 2 ? this.age - this.lastHit : this.contactAge) < (this.level === 'ada' ? 100 : 56))
      return
    this.crewShield = g.lanes >= 8
    this.actAt = this.age
    this.echo.length = 0
    this.burned = -1
    if (this.act === 1) {
      this.act = 2
      this.panic = new Panic(this.level)
      g.emit('panic')
    } else {
      this.act = 3
      this.hits = this.spec.hp - this.finale
      this.broken.clear()
      this.attempts = 0
      g.emit('overdrive')
    }
  }
  private ground(g: Game, x: number, y: number, z: number) {
    const f = floorState(this)
    if (!f?.live && !(f && f.warn > 0) && this.age % 13 === 0) {
      this.echo.push({ x, z })
      if (this.echo.length > 9) this.echo.shift()
    }
    if (f && !f.warn) {
      if (!this.echo.length) this.echo.push({ x, z })
      this.plates = {
        at: this.age,
        cycle: f.cycle,
        stroke: 1.55,
        cannons:
          this.level === 'ampere' && this.act !== 2
            ? Number(!this.broken.has(0)) + 2 * Number(!this.broken.has(1))
            : 3,
        echo: this.echo.slice(),
      }
      this.burned = -1
    }
    if (
      !f?.live ||
      y > this.elevation(x, z) + 0.5 ||
      !hot(this.level, f.cycle, x, z, this.plates.echo, this.plates.cannons)
    )
      return
    if (this.burned === f.cycle) return
    this.burned = f.cycle
    this.hurt(g)
  }
  private arm(g: Game) {
    // A quick release and press can rearm even before the formation
    // has opened completely. A long hold cannot refresh the window.
    if (g.gatherPressed && !this.deflecting && !this.recharging) {
      this.press = this.age
      this.guardTicks = this.wheel?.imminent ? wheelParryTicks : parryTicks
      const shot = this.volley[0]
      // Extend an early amber tap just through this impact. A last-moment
      // tap still gets the normal guard against the following attack.
      if (shot && shot.land - this.phase < volleyParryTicks)
        this.guardTicks = Math.max(this.guardTicks, shot.land - this.phase + 1)
    }
  }
  crewShield = false
  // Everything in the arena spends the same protection: a parry's guard
  // first, then the crew's shield.
  block(g: Game) {
    if ((!this.guard && !this.crewShield) || g.armored) return false
    if (this.guard) this.guard = false
    else this.crewShield = false
    this.guarded = this.age
    g.emit('shield')
    return true
  }
  guard = false
  lastParry = -999
  reversal = -999
  wheel?: Flywheel
  wheelHit = -999
  lastEvade = -999
  private guarded = -999
  private press = -999
  private guardTicks = parryTicks
  private lastCatch = -999
  get deflecting() {
    return this.age - this.press < this.guardTicks
  }
  // A parry, catch or hit during the window always pays for itself.
  get recharging() {
    const since = this.age - this.press
    const paid = Math.max(this.lastParry, this.lastHit, this.lastCatch) >= this.press
    return !paid && since >= this.guardTicks && since < this.guardTicks + whiffTicks
  }
  // Turning a summoned enemy or its packet also pays for the tap.
  turned() {
    this.lastCatch = this.age
  }
  covers(shot: Volley) {
    return this.age - this.press + (shot.land - this.phase) < this.guardTicks
  }
  private parry(g: Game) {
    if (this.lastParry >= this.press) return
    this.guard = true
    this.lastParry = this.age
    g.emit('parry')
  }
  get prismCharging() {
    return this.level === 'ada' && this.act === 1 && this.phase < (this.volley[0]?.land ?? 0)
  }
  get waves() {
    return this.level === 'ada' && this.act === 3 && !this.defeated ? (ringsPerPrism[this.hits] ?? 0) : 0
  }
  get sealed() {
    return this.crossed < this.waves
  }
  private eclipse(g: Game, x: number, y: number, z: number) {
    const { radius } = wave(this, this.crossed)
    if (radius < 0 || Math.hypot(x, z - waveOrigin) > radius + waveWidth) return
    if (this.deflecting) this.parry(g)
    else if (y - this.elevation(x, z) >= 0.85) {
      this.lastEvade = this.age
      g.emit('evade')
    } else if (!this.block(g)) {
      // A fast approach or a retry at the rim can beat the damage cooldown.
      // Keep that protection, but require a real defense for each crossing.
      this.hurt(g)
      if (!g.armored) {
        this.retry()
        return
      }
    }
    this.crossed++
  }
  private barrage(g: Game, x: number, y: number, z: number) {
    this.arm(g)
    const ice = this.level === 'kepler'
    if (this.act === 3 && this.level !== 'volta' && this.level !== 'ampere' && !ice) return
    // Rams and fan chases have no timeout. Keep firing until the hit.
    const reflections = this.level === 'ada' && this.act === 2
    const cast = reflections
      ? this.phase % reflectionInterval === 55
      : this.phase === 1 ||
        (this.level === 'ampere' && this.phase % 216 === 1) ||
        (ice && this.phase % this.iceInterval === 1)
    if (cast) {
      this.volley.length = 0
      plan(this, x, z, g.v)
    }
    for (const shot of this.volley) {
      const left = shot.land - this.phase
      if (left < 0) continue
      const danger = hazard(this, g, shot, x, z)
      if (danger) shot.inside = true
      if (left) continue
      if (danger && this.deflecting) {
        shot.parried = true
        this.parry(g)
        // The hammer stamps a new block around an unarmoured runner.
        // hazard() excludes anyone already wearing a block.
        if (this.level === 'ampere') g.encounters.activate(g, 'mega')
      } else if (danger && y < shot.height) this.hurt(g)
      else if (shot.inside && this.age - this.lastEvade > 36 && this.age - this.lastDamage > 36) {
        this.lastEvade = this.age
        g.emit('evade')
      }
    }
  }

  constructor(level: Level, center: Surface, playIntro = false) {
    this.playIntro = playIntro
    this.level = level
    this.spec = guardians[level]
    this.center = center
  }
  get charging() {
    return this.introAge > 0 && this.age === 0
  }
  // Seen it before? Jump straight into the fight.
  skipIntro() {
    if (this.charging) this.introAge = powerUpTicks
  }
  get charge() {
    return this.introAge / powerUpTicks
  }
  get entered() {
    return this.introAge > 0 || this.age > 0
  }
  get active() {
    return this.entered && !this.clear
  }
  get defeated() {
    return this.hits === this.spec.hp && (!this.acts || this.act === 3)
  }
  get contactAge() {
    return this.age - this.lastHit - this.replyTicks
  }
  get clear() {
    return this.defeated && this.age - this.lastHit >= reductionTicks
  }
  get collapseTicks() {
    return reductionTicks - this.replyTicks
  }
  get collapse() {
    return this.defeated ? clamp(this.contactAge / this.collapseTicks) : 0
  }
  get reducing() {
    return 32 >> Math.min(5, Math.floor(this.collapse * 6))
  }
  get targetedTower() {
    return towers.findIndex((q, i) => !this.broken.has(i) && distance(this.lock.x, this.lock.z, q) < 2.6)
  }
  // Track during the windup, then leave the announced target in place.
  // A short lead catches a runner who keeps going, but can be baited.
  private aim = { x: 0, z: -3 }
  get aimTicks() {
    if (this.level === 'volta') return 46
    if (this.level === 'rubin') return 58
    return [34, 22, 54][this.hits] ?? 34
  }
  private track(g: Game, x: number, z: number) {
    if (this.phase > this.aimTicks) return
    const lead = 0.27
    const dx = x + g.v.x * lead
    const dz = z + g.v.z * lead
    if (this.level === 'hopper' && this.hits === 1) {
      // Cross the predicted lane, leaving the exposed eye just beyond it.
      const side = Math.sign(dx) || -1
      this.aim = arenaPoint(dx + side * 1.3, dz)
    } else if (this.level === 'hopper' && this.hits === 2) {
      // The last dive lands across the middle of the deck. Cross the
      // shockwave to reach the eye instead of waiting underneath it.
      const d = Math.hypot(dx, dz + 3)
      const ux = d > 0.5 ? -dx / d : 1,
        uz = d > 0.5 ? -(dz + 3) / d : 0
      this.aim = arenaPoint(dx + ux * lastDive, dz + uz * lastDive, 2)
    } else if (this.level === 'volta' && this.hits > 0) {
      this.aim = arenaPoint((this.hits === 1 ? -1 : 1) * (this.act === 3 ? 7 : 5), dz, 2)
    } else if (this.level === 'rubin' && this.hits > 0) {
      // A low hoop peels away from the pilot. The next one crosses back.
      // Lock early enough for a running correction before it arrives.
      const offset = this.act === 3 ? 5 : 3.6
      this.aim = arenaPoint(dx + (dx > 0 ? -offset : offset), dz)
    } else this.aim = arenaPoint(dx, dz)
  }
  get slam() {
    return this.aim
  }
  // Use the same contact test for the live hit and the held-input sight.
  // Deadlock needs descending feet. Stack Overflow takes a forward hit.
  eyeContact(x: number, y: number, z: number, vy: number, ahead = 0) {
    if (this.level === 'pascal')
      return (
        !!this.launched &&
        this.launchAge + ahead < 130 &&
        Math.abs(x - this.piston.x) < 2.1 &&
        z >= 2.6 &&
        y > 3.8
      )
    const t = this.phase + ahead
    return (
      t >= this.slamTick &&
      t <= eyeClose &&
      vy < 0 &&
      y <= eyeHeight &&
      y > 1.55 &&
      distance(x, z, this.slam) < eyeRadius
    )
  }
  // Place springs clear of the claws, including when a dive hugs the rim.
  // Start retracting in time for the last bounce to reach the open eye.
  private touchingShell = false
  get trampolines() {
    if (
      this.level !== 'hopper' ||
      this.act === 2 ||
      this.phase < this.slamTick ||
      this.phase > 224 ||
      this.wheel ||
      this.defeated
    )
      return []
    const pads = []
    for (const angle of [0, Math.PI, 0.86, -0.86, Math.PI + 0.86, Math.PI - 0.86]) {
      const x = this.slam.x + 5.6 * Math.sin(angle)
      const z = this.slam.z + 5.6 * Math.cos(angle)
      if (Math.hypot(x, z) <= arenaRadius - 1.5 && z <= 4) pads.push({ x, z })
      if (pads.length === 2) break
    }
    return pads
  }
  get slamTick() {
    return [78, 92, 114][this.hits] ?? 78
  }
  get staggered() {
    return !this.defeated && this.age - this.wheelHit <= 32
  }
  get sweeping() {
    return this.hits === 1 && this.phase >= 58 && this.phase < this.slamTick
  }
  get sweepX() {
    return this.sweepAt(this.phase)
  }
  private sweepAt(t: number) {
    // The eye skims across the floor before it plants, keeping the
    // exposed eye at the same point as the end of the pressure front.
    const u = clamp((t - 58) / (this.slamTick - 58))
    const span = Math.sqrt(Math.max(0, arenaRadius ** 2 - this.slam.z ** 2))
    const run = Math.min(14, span + Math.abs(this.slam.x))
    return this.slam.x - Math.sign(this.slam.x) * run * (1 - u)
  }
  // Forecast the first contact along the current run. Unlike the thrown
  // wheel, the sweep rewards closing speed, so a standing estimate is late.
  sweepWindow(g: Game) {
    if (
      this.hits !== 1 ||
      this.phase < 36 ||
      this.staggered ||
      this.phase >= this.slamTick ||
      g.p.y - this.center.y >= 0.85
    )
      return false
    const x = g.p.x - this.center.x,
      z = g.p.z - this.center.z - this.slam.z
    for (let k = Math.max(1, 58 - this.phase); k <= parryTicks && this.phase + k < this.slamTick; k++) {
      const dx = x + (g.v.x * k) / HZ - this.sweepAt(this.phase + k)
      if (Math.hypot(dx, z + (g.v.z * k) / HZ) < 2.45) return true
    }
    return false
  }
  get shockwave() {
    return this.hits === 2
  }
  get shock() {
    const reach = arenaRadius + Math.hypot(this.slam.x, this.slam.z)
    const speed = Math.max(0.115, (reach - 3.2) / (324 - this.slamTick))
    return 3.2 + (this.phase - this.slamTick) * speed
  }
  get hoop() {
    const high = this.hits !== 1
    return { x: this.aim.x, z: hoopZ(this.phase), high, radius: high ? hoopRadius : mintRadius }
  }
  // Buffer a tap in hold mode too. tapAt is recorded before the tick
  // advances, so the first frame of the press has age one.
  mintReady(g: Game) {
    return g.p.y - this.center.y < 0.5 && (g.gathering || g.tight > 0.7 || g.tick - g.tapAt <= parryTicks)
  }
  catchReady(g: Game) {
    return g.gathering || g.tight > 0.55
  }
  get boltLane() {
    return this.aim.x
  }
  boltX(z: number) {
    const u = clamp((7 - z) / Math.max(2, 7 - Math.max(-1, this.aim.z)))
    if (this.hits === 1) return this.boltLane - 8 * Math.tanh(this.boltLane) * (1 - u * u * (3 - 2 * u))
    if (this.hits === 2) return this.boltLane + 4.6 * Math.sin(2 * Math.PI * u) * (1 - u ** 4)
    return this.boltLane
  }
  get bolt() {
    const z = 7 - Math.max(0, this.phase - 72) * 0.09
    return { x: this.boltX(z), z }
  }
  get piston() {
    return { x: [-4, 5, -5][this.hits] ?? 0, z: -3 }
  }
  get launchAge() {
    return this.age - this.launched
  }
  get iceInterval() {
    return this.act === 3 ? 138 : 180
  }
  crystal(i: number, age = this.age) {
    const a = age * 0.0045 + (i * Math.PI) / 3
    const radius = i % 2 ? 5 : 8.5
    return { x: Math.sin(a) * radius, z: -2 - Math.cos(a) * radius }
  }
  get crossfire() {
    return this.level === 'maxwell' && this.hits >= 2
  }
  // Both wave fronts are the same distance from the center. A charged
  // release on the valve can reverse the pair just before they meet.
  get valveOpen() {
    return (
      this.crossfire &&
      this.act !== 2 &&
      !this.crossed &&
      !this.defeated &&
      !this.switching &&
      !this.resting &&
      this.phase >= beamStart &&
      this.front * this.beamDirection >= -6 &&
      this.front * this.beamDirection <= 0
    )
  }
  get beamAxis() {
    return this.level === 'maxwell' && this.hits % 2 === 1 ? 'x' : 'z'
  }
  get beamDuration() {
    return this.level === 'pascal' ? 230 : 196 - this.hits * 15
  }
  private wallSide = -1
  get beamDirection() {
    return this.beamAxis === 'x' ? this.wallSide : -1
  }
  get front() {
    return this.beamDirection * beamTravel * ((this.phase - beamStart) / this.beamDuration - 0.5)
  }
  get crossFront() {
    return -this.front
  }
  get crossDirection() {
    return -this.beamDirection
  }
  // Deal the crown from the tick 07 arrived, so every visit has its own
  // order while a recorded run still replays exactly.
  private seed?: number
  get real() {
    const deal = this.seed === undefined ? 0 : Math.floor((this.seed + 26) / 3 ** this.hits) % 3
    return (([0, 2, 2][this.hits] ?? 0) + this.attempts + deal) % 3
  }
  moth(i: number) {
    const u = clamp((this.phase - reveal) / (shuffled - reveal))
    const shift = [2, 1, 2][this.hits] ?? 1
    const to = (i + shift) % 3
    const arc = Math.sin(u * Math.PI)
    return { x: 6 * (i - 1 + (to - i) * (0.5 - 0.5 * Math.cos(u * Math.PI))), z: 1 + 3 * (i - 1) * arc }
  }
  // Leave time after the last wave to reach a moving fan.
  get prismDeadline() {
    return this.waves ? 295 + (this.waves - 1) * echoDelay : 300
  }
  get socket() {
    if (this.level === 'ada' && this.act === 3) {
      // Keep the full mint/gold sequence for the last guardian, now
      // crossing the room diagonally on moving targets.
      const high = this.hits !== 1
      const x = ([5, -6, 4][this.hits] ?? 0) + 2.6 * Math.sin(this.phase / 45)
      const z = ([-6, 2, -4][this.hits] ?? 0) + 1.8 * Math.sin(this.phase / 57)
      return { x, z, high, gather: !high }
    }
    if (this.level === 'fermi' && this.act === 3) {
      // Start across the arena from the final breakpoint, then reverse the run.
      const side = this.hits === 1 ? 1 : -1
      return {
        x: side * (6 + 1.5 * Math.sin(this.phase / 54)),
        z: -3 + side * 2 * Math.sin(this.phase / 48),
        high: false,
        gather: false,
      }
    }
    const keys = this.level === 'fermi' ? [-6, 6, -2] : [-5, 5, 0]
    const x = keys[this.hits] ?? 0
    const z = this.level === 'fermi' ? ([-4, 0, -4][this.hits] ?? -4) : this.hits === 2 ? 2 : -3
    const high = this.level === 'ada' && this.hits !== 1
    return { x, z, high, gather: !high && this.level !== 'fermi' }
  }
  chargeTicks = 0
  private retry() {
    this.chargeTicks = 0
    this.volley.length = 0
    this.phase = 0
    this.attempts++
    this.caught = 0
    this.crossed = 0
  }
  private strike(g: Game, x: number, z: number, y = 1) {
    this.chargeTicks = 0
    if (this.level === 'ampere') this.ram = { x: g.v.x, z: g.v.z }
    this.crossed = 0
    // Commit the objective immediately so a crossing cannot score twice.
    // Time the damage flash, HUD, audio and collapse to the return flight.
    // A reflected vent already travelled to the visor before strike().
    const remote =
      this.level === 'tesla' ||
      this.level === 'fermi' ||
      this.level === 'ada' ||
      this.level === 'rubin' ||
      this.level === 'blackwell' ||
      this.level === 'kepler' ||
      (this.level === 'maxwell' && !this.volley.some((shot) => shot.parried))
    if (
      this.level === 'tesla' ||
      this.level === 'ada' ||
      this.level === 'blackwell' ||
      this.level === 'kepler'
    )
      this.releaseFan(x, z, y)
    this.replyTicks = this.level === 'volta' ? returnTicks : remote ? fanHitTicks : 0
    this.impact = { x, z, y }
    this.lastHit = this.age
    this.volley.length = 0
    this.phase = 0
    this.caught = this.launched = 0
    this.hits++
    if (this.defeated) this.crewShield = false
    if (this.acts && !this.defeated && !this.switching)
      this.restUntil = this.age + this.replyTicks + restTicks
    if (!this.replyTicks) g.emit('strike', this.hits)
  }
  private hurt(g: Game) {
    if (this.age - Math.max(this.lastDamage, this.guarded, this.lastParry) < 72) return
    if (this.block(g)) return
    this.lastDamage = this.age
    if (g.armored) {
      g.emit('shield')
      return
    }
    const lost = g.lose(2)
    g.v.y = 5
    g.ground = ''
    g.coyote = g.buffer = 0
    g.emit('crash', lost)
  }
  // Overdrive restores both fists for a choice of approach, but only
  // one needs to break before the visor drops.
  ramTarget(i: number) {
    return !this.defeated && !this.broken.has(i) && (this.hits === 2 ? i === 2 : i < 2)
  }
  // After the last hit the rim guides 07 round to the open gate instead of
  // letting a straight run miss the bridge.
  private guide(g: Game) {
    const c = this.center
    const x = g.p.x - c.x
    const z = g.p.z - c.z
    const far = Math.hypot(x, z)
    // Funnel across the two-metre apron without slowing a straight run.
    // The opening in the circular rim stays the same on every course.
    if (z > 0 && Math.abs(x) < 7.4) {
      const width = g.course.exitRadius
      const limit = 7.4 + (width - 7.4) * clamp((z - 14) / 2)
      if (Math.abs(x) > limit) g.p.x = c.x + Math.sign(x) * limit
      return
    }
    if (far <= arenaRadius || far > arenaRadius + 1) return
    g.p.x = c.x + (x * arenaRadius) / far
    g.p.z = c.z + (z * arenaRadius) / far
  }
  forgeReady(g: Game) {
    return (
      this.level === 'ampere' &&
      this.act !== 2 &&
      !this.switching &&
      !this.defeated &&
      (!g.mega || (this.resting && g.encounters.until - g.tick < 2 * HZ))
    )
  }
  step(g: Game) {
    if (this.defeated) this.guide(g)
    if (this.clear || (!this.entered && g.ground !== 'dome')) return
    if (!this.entered) {
      this.seed = g.tick
      g.emit('dome')
    }
    if (!this.age && this.playIntro && this.introAge < powerUpTicks) {
      this.introAge++
      return
    }
    const carried = this.lift && g.ground === 'dome'
    this.age++
    if (carried || (this.lift && g.ground === 'dome')) g.p.y = this.support(g.p).y
    while (this.fanFlights.length && this.age - this.fanFlights[0].start >= fanReturnTicks) {
      this.fanFlights.shift()
      rescueThread(g)
    }
    if (this.replyTicks && this.contactAge === 0) g.emit('strike', this.act === 2 ? this.damage : this.hits)
    if (this.defeated) {
      if (this.clear) g.emit('clear')
      return
    }
    const c = this.center
    const { x, z } = arenaPoint(g.p.x - c.x, g.p.z - c.z)
    const y = g.p.y - c.y,
      speed = Math.hypot(g.v.x, g.v.z)
    g.p.x = c.x + x
    g.p.z = c.z + z
    if (this.switching) {
      this.shift(g)
      return
    }
    if (this.forgeReady(g) && distance(x, z, reactor) < reactor.radius && g.ground === 'dome')
      g.encounters.activate(g, 'mega')
    if (this.floored) this.ground(g, x, y, z)
    if (this.act === 2) {
      if (this.level === 'ada') {
        this.phase++
        this.barrage(g, x, y, z)
      } else this.arm(g)
      this.panic!.step(this, g, x, y, z)
      return
    }
    if (this.resting) {
      this.arm(g)
      return
    }
    if (this.staggered) return
    const t = ++this.phase
    if (this.level === 'hopper' || this.level === 'rubin' || this.level === 'volta') this.track(g, x, z)
    // A lateral wall cuts in from the occupied side. Commit before the vents light.
    if (t === 1 && this.beamAxis === 'x') this.wallSide = x > 0 ? -1 : 1
    if (this.level === 'blackwell' && t <= lockTick) this.lock = { x, z }
    this.barrage(g, x, y, z)
    switch (this.level) {
      case 'tesla':
      case 'fermi':
      case 'ada': {
        // Warden blasts the fan before it can score, even if 07
        // was in position during the shield. A timed counter scores on impact.
        if (this.prismCharging) break
        if (this.sealed) {
          this.eclipse(g, x, y, z)
          if (this.sealed) break
        }
        const q = this.socket
        const inside = distance(x, z, q) <= socketRadius
        const folded = g.tight > 0.7 && !!g.ground
        if (this.level === 'tesla') this.chargeTicks = inside && folded ? this.chargeTicks + 1 : 0
        const hit =
          this.level === 'tesla'
            ? this.chargeTicks >= socketCharge
            : this.level === 'fermi'
              ? (this.act !== 3 || t >= 24) && !!g.ground && speed >= 8 && g.tight < 0.3
              : q.high
                ? y > 1.2
                : folded
        if (inside && hit) this.strike(g, q.x, q.z, q.high ? 2.4 : 0.6)
        // Restart the volley between attempts, never midway through a socket charge.
        else if (t >= this.prismDeadline && !this.chargeTicks) this.retry()
        break
      }
      case 'rubin': {
        const q = this.hoop
        if (t === 90) g.emit('warning')
        const dx = Math.abs(x - q.x)
        if (t > 90 && Math.abs(z - q.z) < hoopDepth && dx < q.radius) {
          if (q.high ? y > 1.2 : this.mintReady(g)) this.strike(g, x, z, y + 0.8)
          // Give mint until the hoop's centre crosses 07. The extra reach
          // on either side can earn a return, but never costs a thread.
          else if (q.high || (dx < hoopRadius && q.z <= z)) {
            this.hurt(g)
            this.retry()
          }
        } else if (q.z < -arenaRadius - 1) this.retry()
        break
      }
      case 'hopper': {
        if (t === 325 && this.hits !== 1 && this.spec.hp > 1) this.wheel = new Flywheel()
        if (this.wheel) {
          const w = this.wheel
          w.update(x, y, z)
          if (w.age === 74) g.emit('warning')
          if (w.touches(x, y, z)) {
            if (this.deflecting) {
              w.reflect()
              this.parry(g)
            } else {
              this.hurt(g)
              w.spent = true
            }
          }
          if (w.arrived) {
            this.wheelHit = this.age
            this.wheel = undefined
            this.strike(g, 0, 8.5, 4.2)
          } else if (!w.returned && w.age >= 242) {
            if (!w.spent) {
              this.lastEvade = this.age
              g.emit('evade')
            }
            this.wheel = undefined
            this.retry()
          }
          break
        }
        const d = distance(x, z, this.slam)
        const impact = this.slamTick
        if (t === this.aimTicks) g.emit('warning')
        const sweep = this.sweeping && Math.hypot(x - this.sweepX, z - this.slam.z) < 2.45
        const wave = this.shockwave && t > impact && Math.abs(distance(x, z, this.slam) - this.shock) < 0.5
        if ((sweep || wave || (t === impact && d < 3.2)) && y < 0.85) {
          if (this.deflecting) {
            this.parry(g)
            // Meet the sliding visor head-on. A stationary guard remains
            // safe but only a running counter can interrupt the dive.
            if (sweep && g.v.x * Math.sign(this.slam.x) < -4) {
              this.reversal = this.age
              this.strike(g, this.sweepX, this.slam.z, 1.28)
              g.launch(9)
              break
            }
          } else this.hurt(g)
        }
        const recontact = this.touchingShell
        this.touchingShell = false
        if (
          g.ground === 'dome' &&
          speed > 0.5 &&
          this.trampolines.some((pad) => distance(x, z, pad) <= 1.55)
        ) {
          // With a 16 m/s launch the falling arc crosses the lens after 100 ticks.
          g.launch(16)
          g.flight = 101
          g.v.x = ((this.slam.x - x) * HZ) / 100
          g.v.z = ((this.slam.z - z) * HZ) / 100
          break
        }
        // The face lies flat after a slam. Only descending feet can hit the lens.
        if (this.eyeContact(x, y, z, g.v.y)) {
          this.strike(g, this.slam.x, this.slam.z, y)
          g.launch(9)
        } else if (t >= impact && t <= eyeClose && y < 1.53 && !(y >= 0.85 && g.v.y > 0 && d < eyeRadius)) {
          // A grounded shell and two lower claws leave a clear path over the lens.
          for (const side of [0, -1, 1]) {
            if (side && y > 1) continue
            const dx = g.p.x - c.x - this.slam.x - side * 3,
              dz = g.p.z - c.z - this.slam.z
            const radius = side ? 1.18 : 2.25
            const dist = Math.hypot(dx, dz)
            if (dist >= radius) continue
            this.touchingShell = true
            if (!recontact && (y < 0.85 || g.v.y <= 0)) this.hurt(g)
            const nx = dist ? dx / dist : 0,
              nz = dist ? dz / dist : -1
            g.p.x += nx * (radius - dist)
            g.p.z += nz * (radius - dist)
            const inward = Math.min(0, nx * g.v.x + nz * g.v.z)
            g.v.x -= nx * inward
            g.v.z -= nz * inward
          }
        } else if (t >= 360) this.retry()
        break
      }
      case 'volta':
        if (this.caught) {
          if (!g.gathering && g.tight < 0.45) {
            this.strike(g, x, z)
          } else if (this.age - this.caught > 185) {
            this.hurt(g)
            this.retry()
          }
        } else if (t >= 72 && distance(x, z, this.bolt) < boltRadius && y < 1.5) {
          if (this.catchReady(g)) {
            this.caught = this.lastCatch = this.age
            g.emit('catch')
          } else {
            this.hurt(g)
            this.retry()
          }
        } else if (this.bolt.z < -arenaRadius - 1) this.retry()
        break
      case 'ampere': {
        for (const [i, q] of fists.entries()) {
          if (!this.ramTarget(i) || distance(x, z, q) > 2.1) continue
          const approach = (q.x - x) * g.v.x + (q.z - z) * g.v.z
          if (g.mega && speed > 8 && (approach > 0 || distance(x, z, q) < 0.25)) {
            this.broken.add(i)
            this.strike(g, q.x, q.z, 2)
          } else if (g.mega) {
            const d = distance(x, z, q)
            // Throw 07 far enough back for the next push to build ramming speed.
            g.v.x = d ? ((x - q.x) * 12) / d : 0
            g.v.z = d ? ((z - q.z) * 12) / d : -12
            g.emit('bump')
          } else if (t > 90 && y < 1.2) this.hurt(g)
          break
        }
        break
      }
      case 'blackwell':
        if (t === lockTick) g.emit('warning')
        if (t === blastTick) {
          this.lastBlast = this.age
          this.blast = this.lock
          const i = this.targetedTower
          if (distance(x, z, this.lock) < 3.2) this.hurt(g)
          if (i >= 0) {
            this.broken.add(i)
            this.strike(g, towers[i].x, towers[i].z, 3.2)
          } else {
            g.emit('miss')
            this.retry()
          }
        }
        break
      case 'kepler':
        // Teach Icefall alone, then guard each new opening once. A quick
        // skater can break the fan before the guard finishes winding up.
        if (t === 1 && this.hits)
          summon(this, g, [this.act === 3 || this.hits === 1 ? 'interrupt' : 'scoreboard'])
        for (let i = 0; i < 6; i++) {
          const q = this.crystal(i)
          if (this.broken.has(i) || distance(x, z, q) > 1.55 || y > 1.2) continue
          if (i % 2) {
            if (this.deflecting) {
              this.broken.add(i)
              this.parry(g)
            } else this.hurt(g)
          } else if (t >= iceTicks && g.tight > 0.55 && speed > 7) {
            this.broken.add(i)
            g.emit('credits', 2)
            clearSummons(this, g)
            this.strike(g, q.x, q.z)
            break
          }
        }
        break
      case 'maxwell':
      case 'pascal': {
        if (this.level === 'pascal') {
          if (g.ground || this.launchAge >= 130) this.launched = 0
          if (t >= 52 && g.ground && distance(x, z, this.piston) < 1.8) {
            this.launched = this.age
            // The piston lifts straight up. Shed sideways and backward
            // momentum during its stroke so a rider can turn toward the eye.
            g.v.x = 0
            g.v.z = Math.max(4, g.v.z)
            g.flight = 33
            g.launch(21)
          }
          if (this.eyeContact(x, y, z, g.v.y)) {
            this.strike(g, x, z, y)
            g.v.z = -8
            g.flight = 20
            break
          }
        }
        if (t === beamStart - 48) g.emit('warning')
        // A risky move out to a vent can interrupt the entire cast.
        // Leave the return flight visible all the way to the visor.
        const reflected = this.volley.find((shot) => shot.parried)
        if (this.level === 'maxwell' && reflected && this.act !== 3) {
          if (t === reflected.land + 34) this.strike(g, 0, 6, 4)
          break
        }
        if (this.valveOpen && g.warpPopTick === g.tick && g.ground && Math.hypot(x, z) <= valveRadius) {
          this.strike(g, 0, 0, 0.7)
          break
        }
        const pair = this.crossfire
        const side = this.beamAxis === 'x'
        const first = !(this.crossed & 1) && Math.abs((side ? x : z) - this.front) < beamEdge
        const second = pair && !(this.crossed & 2) && Math.abs((side ? z : x) - this.crossFront) < beamEdge
        if (t >= beamStart && (first || second)) {
          const reflect = this.deflecting && this.level === 'maxwell' && this.act !== 3
          if (reflect) this.parry(g)
          if (y < 0.85 && !reflect) {
            this.hurt(g)
            this.retry()
          } else if (this.level === 'maxwell') {
            if (first) this.crossed |= 1
            if (second) this.crossed |= 2
            if (!pair || this.crossed === 3) this.strike(g, x, z, y)
          }
        }
        if (t > beamStart + this.beamDuration) this.retry()
        break
      }
      case 'turing':
        if (t === reveal) g.emit('warning')
        if (t >= shuffled && y > 1.05) {
          for (let i = 0; i < 3; i++) {
            const q = this.moth(i)
            if (distance(x, z, q) > 2) continue
            if (i === this.real) this.strike(g, q.x, q.z, 2)
            else {
              this.hurt(g)
              g.emit('decoy')
              this.retry()
            }
            break
          }
        }
        if (t > shuffled + 360) this.retry()
        break
    }
  }
  cue(g: Game) {
    const cue = this.advice(g)
    // The tiles telegraph the floor even when a short counter window
    // needs the HUD. Don't tell a player to jump over a catch or parry.
    const floor = floorState(this)
    if (
      floor &&
      !cue.warning &&
      // At Deadlock's rim the clamped radius alternates either side
      // of 16 by a few ulps. Keep the warning stable on that boundary.
      contour(
        this.level,
        floor.cycle,
        g.p.x - this.center.x,
        g.p.z - this.center.z,
        this.plates.echo,
        this.plates.cannons,
      ) > (this.level === 'hopper' ? -1e-6 : 0)
    )
      return {
        label: 'Floor kernel',
        action: floor.warn > 0.45 ? 'Jump!' : 'Get off the red',
        progress: floor.warn,
        warning: true,
      }
    // A guard that covers the strike already has a ready cue. An earlier
    // press can't be replaced while its window is open or recharging.
    if ((this.deflecting || this.recharging) && /tap Gather/i.test(cue.action))
      cue.action = 'Too early · Dodge!'
    return cue
  }
  private advice(g: Game) {
    const t = this.phase
    const hint = (label: string, action: string, progress: number, warning = false) => ({
      label,
      action,
      progress: clamp(progress),
      warning,
    })
    if (this.charging)
      return hint(
        'GPU power-up · ' + (1 + Math.floor((powerUpTicks - this.introAge) / HZ)),
        this.spec.opening,
        this.charge,
      )
    if (this.contactAge < 0)
      return hint(
        'Return shot',
        this.level === 'volta' ? 'Charge away!' : 'Counterattack!',
        1 + this.contactAge / this.replyTicks,
      )
    if (this.defeated) return hint(this.spec.name + ' defeated!', 'Cross the finish line', this.collapse)
    if (this.switching) return hint(this.act === 1 ? 'Kernel panic' : 'Overdrive', 'Brace yourself!', 1, true)
    if (this.resting) {
      const action = this.level === 'ampere' && !g.mega ? 'Use pink forge' : 'Dodge the floor'
      return hint('Shield up', action, (this.restUntil - this.age) / restTicks)
    }
    if (this.prismCharging) {
      const shot = this.volley[0]
      const now = shot.land - t <= volleyParryTicks
      const high = this.socket.high
      return hint(
        high ? 'Gold blast' : 'Mint blast',
        !now
          ? 'Wait for amber'
          : high
            ? 'Jump into gold'
            : this.covers(shot)
              ? 'Stay gathered'
              : 'Tap Gather now!',
        (t - shot.start) / (shot.land - shot.start),
        now,
      )
    }
    if (this.sealed) {
      const remaining = arrival(this, g.p.x - this.center.x, g.p.z - this.center.z)
      const now = remaining < parryTicks
      const covered = this.age - this.press + Math.ceil(remaining) < this.guardTicks
      return hint(
        'Eclipse ring · ' + (this.crossed + 1) + ' / ' + this.waves,
        now
          ? covered
            ? 'Parry ready'
            : this.deflecting || this.recharging
              ? 'Jump now!'
              : 'Jump or tap Gather'
          : 'Watch the red ring',
        1 - remaining / 160,
        now,
      )
    }
    if (this.act === 2) {
      const shot = this.volley[0]
      if (
        shot &&
        shot.land > t &&
        shot.land - t <= volleyParryTicks &&
        hazard(this, g, shot, g.p.x - this.center.x, g.p.z - this.center.z)
      ) {
        return hint(
          'Mirror shot',
          this.covers(shot) ? 'Parry ready' : 'Jump or tap Gather',
          1 - (shot.land - t) / volleyParryTicks,
          true,
        )
      }
      const [label, action, warning] = this.panic!.hint(this, g)
      return hint(label, action, this.panic!.progress / 3, warning)
    }
    const threat = this.volley.find(
      (shot) =>
        shot.land > t &&
        shot.land - t < 76 &&
        hazard(this, g, shot, g.p.x - this.center.x, g.p.z - this.center.z),
    )
    if (this.level === 'blackwell') {
      // The gold tower is both cover and bait. Keep one order until lock.
      if (t >= lockTick)
        return hint('Target locked', 'Dodge!', (blastTick - t) / (blastTick - lockTick), true)
      return this.targetedTower >= 0
        ? hint('On target', 'Hold here until lock', t / lockTick, true)
        : hint('Tracking', 'Aim at a gold tower', t / lockTick, true)
    }
    if (this.caught) return hint('Charge caught', 'Spread to fire', 1 - (this.age - this.caught) / 185, true)
    // In the near half, the lightning and catch can overlap. Keep the
    // catch cue visible as the orb approaches.
    if (this.level === 'volta' && this.bolt.z - (g.p.z - this.center.z) < 8)
      return hint('Intercept the orb', 'Gather to catch', t / (72 + (8 + arenaRadius) / 0.09), true)
    if (threat)
      return hint(
        counterNames[this.level],
        this.covers(threat)
          ? 'Parry ready'
          : threat.land - t > volleyParryTicks
            ? 'Dodge or wait for amber'
            : this.level === 'maxwell'
              ? 'Tap Gather to return'
              : this.level === 'ampere'
                ? 'Tap Gather to forge'
                : 'Dodge or tap Gather',
        1 - (threat.land - t) / 76,
        true,
      )
    switch (this.level) {
      case 'tesla':
        return hint(
          'Mint fan',
          this.chargeTicks ? 'Stay gathered' : 'Gather inside mint',
          this.chargeTicks / socketCharge,
        )
      case 'fermi':
        return hint('Gold key', g.ground ? 'Spread and sprint through' : 'Land running on gold', t / 300)
      case 'ada':
        return this.socket.high
          ? hint('High fan', 'Jump into gold', t / this.prismDeadline)
          : hint('Mint fan', 'Gather on the ground', t / this.prismDeadline)
      case 'rubin': {
        const { high, x, z, radius } = this.hoop
        // Half a second to react and rise, including the stationary windup
        // and runners who reach the front of the arena before contact.
        const here = g.p.z - this.center.z
        const ahead = arenaPoint(g.p.x - this.center.x + g.v.x / 2, here + g.v.z / 2)
        const progress = t / (90 + (8 + arenaRadius) * 10)
        if (z < here - hoopDepth) return hint('Hoop missed', 'Line up for the next', progress)
        const near = hoopZ(t + HZ / 2) - ahead.z < hoopDepth
        if (high)
          return hint('High hoop', near && g.ground ? 'Jump now!' : 'Line up with gold', progress, near)
        const aligned = Math.abs(g.p.x - this.center.x - x) < radius
        return hint(
          'Low hoop',
          !aligned ? 'Move onto mint' : this.mintReady(g) ? 'Return ready' : 'Gather to return',
          progress,
          near,
        )
      }
      case 'hopper': {
        if (this.staggered) return hint('Direct hit', 'Watch the flank', 1)
        if (this.wheel) {
          const w = this.wheel
          if (w.returned) return hint('Flywheel returned', 'Counterattack!', 1)
          if (w.spent || w.age >= 216) return hint('Flywheel', 'Watch the eye', 1)
          if (w.age <= 74) return hint('Winding up', 'Bait the throw', w.age / 74)
          return hint(
            'Flywheel',
            w.imminent ? (this.deflecting ? 'Parry ready' : 'Tap Gather now!') : 'Dodge or wait for amber',
            (w.age - 74) / 118,
            true,
          )
        }
        const sight = g.eyeLanding
        if (sight) {
          const progress = 1 - sight.ticks / (g.flight ? 100 : 72)
          if (sight.hit)
            return hint(
              g.flight ? 'Gold spring' : 'On target',
              g.flight ? 'Auto stomp!' : 'Hold steady',
              progress,
            )
          return hint('Eye stomp', 'Steer to cyan', progress)
        }
        if (this.hits === 1 && t < 36) return hint('Side sweep', 'Watch the flank', t / this.slamTick)
        if (this.hits === 1 && t < this.slamTick)
          return hint(
            'Side sweep',
            this.sweepWindow(g) && !this.deflecting
              ? 'Tap Gather now!'
              : g.ground
                ? 'Jump the sweep'
                : 'Aim for cyan',
            t / this.slamTick,
            true,
          )
        if (this.age - this.reversal < 54) return hint('Sweep reversed', 'Counterattack!', 1)
        if (this.hits === 2 && t < this.aimTicks)
          return hint('High dive', 'Chase the circle', t / (this.slamTick - 40))
        if (this.shockwave && t >= 45 && t <= eyeClose) {
          const gap = distance(g.p.x - this.center.x, g.p.z - this.center.z, this.slam) - this.shock
          if (t <= this.slamTick || gap >= -0.5)
            return hint('Shockwave', 'Jump the ring', t / this.slamTick, gap < 6)
        }
        // Even a minimum-height tap should descend onto the open eye.
        return t < 24 || t > eyeClose
          ? hint('Eye stomp', 'Watch the dive', t / this.slamTick)
          : t < this.slamTick
            ? hint('Incoming dive', 'Jump the slam', t / this.slamTick, true)
            : hint(
                'Eye exposed',
                this.trampolines.length && g.ground ? 'Run onto a gold spring' : 'Jump onto cyan',
                (eyeClose - t) / (eyeClose - this.slamTick),
              )
      }
      case 'volta':
        return hint('Intercept the orb', 'Gather to catch', t / (72 + (8 + arenaRadius) / 0.09))
      case 'ampere':
        return g.mega
          ? hint(
              'Thread Block',
              this.hits === 2 ? 'Run at the visor' : 'Charge into a fist',
              (g.encounters.until - g.tick) / (4 * HZ),
            )
          : hint('Armor required', 'Use pink forge', 1)
      case 'kepler':
        return hint(
          'Avoid red vents',
          t < iceTicks - 8 ? 'Build speed on the ice' : 'Gather through blue fans',
          g.tight,
        )
      case 'maxwell':
      case 'pascal': {
        if (this.level === 'maxwell' && this.act !== 3 && this.volley.some((shot) => shot.parried))
          return hint('Jet reversed', 'Counterattack!', 1)
        if (this.level === 'pascal' && this.contactAge < 30)
          return hint('Direct hit', 'Rebound!', this.contactAge / 30)
        // Give the same time to react to fast and slow walls, including
        // time to rise above the leading edge when running toward one.
        const here = { x: g.p.x - this.center.x, z: g.p.z - this.center.z }
        const ahead = arenaPoint(here.x + (g.v.x * jumpWarning) / HZ, here.z + (g.v.z * jumpWarning) / HZ)
        const contact = (axis: 'x' | 'z', front: number, dir: number) => {
          const gap = (here[axis] - front) * dir - beamEdge
          const closing = beamTravel / this.beamDuration - ((ahead[axis] - here[axis]) * dir) / jumpWarning
          return gap < 0 || closing <= 0 ? Infinity : gap / closing
        }
        const axis = this.beamAxis
        const left = Math.min(
          this.crossed & 1 ? Infinity : contact(axis, this.front, this.beamDirection),
          !this.crossfire || this.crossed & 2
            ? Infinity
            : contact(axis === 'x' ? 'z' : 'x', this.crossFront, this.crossDirection),
        )
        // A runner who starts charging early can still Pop before the
        // first front arrives. Keep the jump cue for late arrivals.
        if (
          this.crossfire &&
          !this.crossed &&
          g.ground &&
          g.gathering &&
          Math.hypot(here.x, here.z) <= valveRadius
        ) {
          const meeting = beamStart + this.beamDuration / 2
          if (this.valveOpen && g.coherence.popReady) return hint('Valve open', 'Spread now!', 1, true)
          if (g.coherence.ticksToPop + 1 < Math.min(left, meeting - t)) {
            return hint('Pressure rising', 'Hold for the valve', t / meeting)
          }
        }
        const label = this.crossfire
          ? this.crossed
            ? 'One wave left'
            : 'Crosscurrent'
          : this.level === 'maxwell'
            ? 'Coolant surge'
            : 'Low sweep'
        if (left <= jumpWarning && g.ground) {
          const parry =
            this.level === 'maxwell' &&
            this.act !== 3 &&
            left < parryTicks &&
            !g.gathering &&
            !this.deflecting &&
            !this.recharging
          return hint(label, parry ? 'Jump or tap Gather' : 'Jump now!', 1 - left / jumpWarning, true)
        }
        if (this.crossfire)
          return hint(
            label,
            this.crossed ? 'Clear the next' : 'Jump both at center',
            t / (beamStart + this.beamDuration),
          )
        if (this.level === 'pascal') {
          const sight = g.eyeLanding
          // Give the steering cue through the piston's forced vertical
          // stroke. Confirm the lock once air steering actually takes over.
          if (!g.flight && sight?.hit) return hint('On target', 'Hold steady', 1 - sight.ticks / 130)
          return this.launched && !g.ground
            ? hint('Eye exposed', 'Steer forward', this.launchAge / 130, true)
            : hint('High eye', 'Ride the piston', 1)
        }
        return hint(
          this.beamAxis === 'z'
            ? 'From the front'
            : this.beamDirection === 1
              ? 'From the left'
              : 'From the right',
          'Jump or parry a vent',
          t / (beamStart + this.beamDuration),
        )
      }
      case 'turing':
        return t < reveal
          ? hint('Find the mint badge', 'Remember the moth', t / reveal)
          : t < shuffled
            ? hint('Warp Shuffle', 'Track the moth', (t - reveal) / (shuffled - reveal))
            : hint('Decoys active', 'Jump into the real one', 1 - (t - shuffled) / 360)
    }
  }
}
