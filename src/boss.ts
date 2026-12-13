import { HZ, type Surface } from './course.ts'
import type { Level } from './levels.ts'
import type { Game } from './sim.ts'

export const guardians = {
  rubin: {
    name: 'Helix',
    hp: 3,
    sides: 9,
    tip: 'Line up with the incoming hoops. Jump through the high gold ones and gather on the ground through mint.',
  },
  hopper: {
    name: 'Deadlock',
    hp: 3,
    sides: 6,
    tip: 'Jump over the dive, then land on the open eye. The bounce sets up your next jump.',
  },
  volta: {
    name: 'Arc Flash',
    hp: 3,
    sides: 3,
    tip: 'Hold Gather to catch a blue charge. Release Gather to send it back before it overloads.',
  },
  ampere: {
    name: 'Surge',
    hp: 3,
    sides: 4,
    tip: 'Grab the pink Megacore. Run into both fists at speed, then ram the visor. The power returns if it expires.',
  },
  blackwell: {
    name: 'Blackout',
    hp: 3,
    sides: 8,
    tip: 'Lure the crosshair over a gold shield tower. Once it locks red, run out of the blast.',
  },
  kepler: {
    name: 'Frostbite',
    hp: 3,
    sides: 5,
    tip: 'Skate through the blue crystals while gathered. Jump red shards and brake early on the ice.',
  },
  maxwell: {
    name: 'Overheat',
    hp: 4,
    sides: 7,
    tip: 'Jump each firewall as it reaches you. A clean crossing sends the heat back. Watch the direction change.',
  },
  pascal: {
    name: 'Stack Overflow',
    hp: 3,
    sides: 4,
    tip: 'Run onto the rising piston, then steer forward in the air to hit the high eye. Watch for the low sweep.',
  },
  turing: {
    name: 'Race Condition',
    hp: 3,
    sides: 3,
    tip: 'Track the crowned moth through the shuffle. Jump into the real one once the three copies separate.',
  },
} as const

export const reductionTicks = 108
export const towers = [
  { x: -6, z: 1 },
  { x: 0, z: -6 },
  { x: 6, z: 1 },
]
export const reactor = { x: 0, z: -6 }
export const fists = [
  { x: -5, z: 0 },
  { x: 5, z: 0 },
  { x: 0, z: 3.3 },
]
export const beamStart = 78
export const lockTick = 204,
  blastTick = 300
export const reveal = 120,
  shuffled = 246
export const distance = (x: number, z: number, q: { x: number; z: number }) => Math.hypot(x - q.x, z - q.z)
export const clamp = (n: number) => Math.max(0, Math.min(1, n))

// All attack positions are local to the dome, with +z towards the exit.
// The renderer and simulation use these same trajectories on the 120 Hz clock.
export class Boss {
  spec
  level: Level
  center: Surface
  age = 0
  phase = 0
  hits = 0
  lastHit = -999
  impact = { x: 0, z: 0, y: 0 }
  attempts = 0
  broken = new Set<number>()
  caught = 0
  launched = 0
  lock = { x: 0, z: 0 }
  blast = { x: 0, z: 0 }
  lastBlast = -999
  lastDamage = -999

  constructor(level: Level, center: Surface) {
    this.level = level
    this.spec = guardians[level]
    this.center = center
  }
  get active() {
    return this.age > 0 && !this.clear
  }
  get defeated() {
    return this.hits === this.spec.hp
  }
  get clear() {
    return this.defeated && this.age - this.lastHit >= reductionTicks
  }
  get reducing() {
    return 32 >> Math.min(5, Math.floor(((this.age - this.lastHit) * 6) / reductionTicks))
  }
  get eye() {
    return { x: [0, -5, 5][this.hits] ?? 0, z: this.hits === 1 ? 0 : -3 }
  }
  get hoop() {
    return { x: [-4, 4, 0][this.hits] ?? 0, z: 7 - Math.max(0, this.phase - 90) * 0.1, high: this.hits !== 1 }
  }
  get bolt() {
    return { x: [-5, 5, 0][this.hits] ?? 0, z: 7 - Math.max(0, this.phase - 72) * 0.09 }
  }
  get piston() {
    return { x: [0, 5, -5][this.hits] ?? 0, z: -3 }
  }
  get launchAge() {
    return this.age - this.launched
  }
  crystal(i: number) {
    const a = this.age * 0.0045 + (i * Math.PI) / 3
    return { x: Math.sin(a) * 6, z: -2 - Math.cos(a) * 6 }
  }
  get beamAxis() {
    return this.level === 'maxwell' && this.hits % 2 === 1 ? 'x' : 'z'
  }
  get beamDuration() {
    return this.level === 'pascal' ? 230 : 196 - this.hits * 15
  }
  get beamDirection() {
    return this.hits === 1 ? 1 : -1
  }
  get front() {
    return this.beamDirection * 26 * ((this.phase - beamStart) / this.beamDuration - 0.5)
  }
  get real() {
    return (([0, 2, 2][this.hits] ?? 0) + this.attempts) % 3
  }
  moth(i: number) {
    const u = clamp((this.phase - reveal) / (shuffled - reveal))
    const shift = [2, 1, 2][this.hits] ?? 1
    const to = (i + shift) % 3
    const arc = Math.sin(u * Math.PI)
    return { x: 6 * (i - 1 + (to - i) * (0.5 - 0.5 * Math.cos(u * Math.PI))), z: 1 + 3 * (i - 1) * arc }
  }
  private retry() {
    this.phase = 0
    this.attempts++
    this.caught = 0
  }
  private strike(g: Game, x: number, z: number, y = 1) {
    this.impact = { x, z, y }
    this.lastHit = this.age
    this.phase = 0
    this.caught = this.launched = 0
    g.emit('strike', ++this.hits)
  }
  private hurt(g: Game) {
    if (this.age - this.lastDamage < 72) return
    this.lastDamage = this.age
    if (g.armored || g.clone) {
      g.emit('shield')
      return
    }
    const lost = Math.min(2, g.lanes - 1)
    g.lanes -= lost
    g.v.y = 5
    g.ground = ''
    g.coyote = g.buffer = 0
    g.emit('crash', lost)
  }
  step(g: Game) {
    if (this.clear || (!this.age && g.ground !== 'dome')) return
    if (!this.age) g.emit('dome')
    this.age++
    if (this.defeated) {
      if (this.clear) g.emit('clear')
      return
    }
    const c = this.center
    let x = g.p.x - c.x,
      z = g.p.z - c.z
    const y = g.p.y - c.y,
      speed = Math.hypot(g.v.x, g.v.z)
    const scale = 12 / Math.max(12, Math.hypot(x, z))
    x *= scale
    z = Math.min(5, z * scale)
    g.p.x = c.x + x
    g.p.z = c.z + z
    const t = ++this.phase
    switch (this.level) {
      case 'rubin': {
        const q = this.hoop
        if (t === 90) g.emit('warning')
        if (t > 90 && Math.abs(z - q.z) < 0.65 && Math.abs(x - q.x) < 1.8) {
          if (q.high ? y > 1.2 : g.tight > 0.7 && y < 0.5) this.strike(g, x, z, y + 0.8)
          else {
            this.hurt(g)
            this.retry()
          }
        } else if (q.z < -13) this.retry()
        break
      }
      case 'hopper': {
        const d = distance(x, z, this.eye)
        if (t === 45) g.emit('warning')
        if (t === 105 && d < 3.2 && y < 0.85) this.hurt(g)
        // The face lies flat after a slam. Only descending feet can hit the lens.
        if (t >= 105 && t <= 324 && d < 1.85 && g.v.y < 0 && y <= 1.75 && y > 1.55) {
          this.strike(g, this.eye.x, this.eye.z, y)
          g.launch(9)
        } else if (t >= 360) this.retry()
        break
      }
      case 'volta':
        if (this.caught) {
          if (g.tight < 0.45) this.strike(g, x, z)
          else if (this.age - this.caught > 185) {
            this.hurt(g)
            this.retry()
          }
        } else if (t >= 72 && distance(x, z, this.bolt) < 1.9 && y < 1.5) {
          if (g.tight > 0.55) {
            this.caught = this.age
            g.emit('catch')
          } else {
            this.hurt(g)
            this.retry()
          }
        } else if (this.bolt.z < -13) this.retry()
        break
      case 'ampere': {
        if (!g.mega && distance(x, z, reactor) < 1.65 && y < 1.7) g.encounters.activate(g, 'mega')
        for (const [i, q] of fists.entries()) {
          if (this.broken.has(i) || (i === 2 && this.hits < 2) || distance(x, z, q) > 2.1) continue
          if (g.mega && speed > 8 && t > 32) {
            this.broken.add(i)
            this.strike(g, q.x, q.z, 2)
          } else if (!g.mega && y < 1.2) this.hurt(g)
          break
        }
        break
      }
      case 'blackwell':
        if (t <= lockTick) this.lock = { x, z }
        if (t === lockTick) g.emit('warning')
        if (t === blastTick) {
          this.lastBlast = this.age
          this.blast = this.lock
          const i = towers.findIndex(
            (q, i) => !this.broken.has(i) && distance(this.lock.x, this.lock.z, q) < 2.6,
          )
          if (distance(x, z, this.lock) < 3.2) this.hurt(g)
          if (i >= 0) {
            this.broken.add(i)
            this.strike(g, this.lock.x, this.lock.z)
          } else {
            g.emit('miss')
            this.retry()
          }
        }
        break
      case 'kepler':
        for (let i = 0; i < 6; i++) {
          const q = this.crystal(i)
          if (this.broken.has(i) || distance(x, z, q) > 1.55 || y > 1.2) continue
          if (i % 2) this.hurt(g)
          else if (g.tight > 0.55 && speed > 4) {
            this.broken.add(i)
            this.strike(g, q.x, q.z)
          }
        }
        break
      case 'maxwell':
      case 'pascal': {
        if (this.level === 'pascal') {
          if (g.ground && distance(x, z, this.piston) < 1.8) {
            this.launched = this.age
            g.launch(21)
          }
          if (
            this.launched &&
            this.launchAge < 130 &&
            Math.abs(x - this.piston.x) < 2.1 &&
            z >= 2.6 &&
            y > 3.8
          ) {
            this.strike(g, x, z, y)
            g.v.z = -8
            g.flight = 20
            break
          }
        }
        if (t === beamStart - 48) g.emit('warning')
        if (t >= beamStart && Math.abs((this.beamAxis === 'x' ? x : z) - this.front) < 0.55) {
          if (y < 0.85) {
            this.hurt(g)
            this.retry()
          } else if (this.level === 'maxwell') this.strike(g, x, z, y)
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
    const t = this.phase
    const hint = (label: string, action: string, progress: number, warning = false) => ({
      label,
      action,
      progress: clamp(progress),
      warning,
    })
    if (this.defeated)
      return hint(
        this.reducing + ' partial ' + (this.reducing === 1 ? 'sum' : 'sums'),
        'Parallel reduction',
        (this.age - this.lastHit) / reductionTicks,
      )
    switch (this.level) {
      case 'rubin': {
        const { high, z } = this.hoop
        const near = z - (g.p.z - this.center.z) < 5
        return hint(
          high ? 'High hoop' : 'Low hoop',
          high ? (near ? 'Jump now!' : 'Jump through gold') : 'Gather through mint',
          t / 290,
          near,
        )
      }
      case 'hopper':
        return t < 45 || t > 324
          ? hint('Eye stomp', 'Watch the dive', t / 105)
          : t < 105
            ? hint('Incoming dive', 'Jump the slam', t / 105, true)
            : hint('Eye exposed', 'Stomp the eye', (360 - t) / 255)
      case 'volta':
        return this.caught
          ? hint('Charge caught', 'Release Gather', 1 - (this.age - this.caught) / 185, true)
          : hint('Intercept the orb', 'Gather to catch', t / 290)
      case 'ampere':
        return g.mega
          ? hint(
              'Megacore',
              this.hits < 2 ? 'Ram the fists' : 'Ram the visor',
              (g.encounters.until - g.tick) / (4 * HZ),
            )
          : hint('Armor required', 'Grab Megacore', 1)
      case 'blackwell':
        return t < lockTick
          ? hint('Tracking', 'Aim at a tower', t / lockTick)
          : hint('Target locked', 'Dodge!', (blastTick - t) / (blastTick - lockTick), true)
      case 'kepler':
        return hint('Avoid red ice', 'Gather through blue', g.tight)
      case 'maxwell':
      case 'pascal': {
        const d =
          (this.front - (this.beamAxis === 'x' ? g.p.x - this.center.x : g.p.z - this.center.z)) *
          this.beamDirection
        if (t > beamStart && d < 0 && d > -5 && g.ground)
          return hint('Firewall', 'Jump now!', 1 + d / 5, true)
        if (this.level === 'pascal')
          return this.launched && !g.ground
            ? hint('Eye exposed', 'Steer forward', this.launchAge / 130)
            : hint('High eye', 'Ride the piston', 1)
        return hint(
          this.beamAxis === 'z'
            ? 'From the front'
            : this.beamDirection === 1
              ? 'From the left'
              : 'From the right',
          'Jump the firewall',
          t / (beamStart + this.beamDuration),
        )
      }
      case 'turing':
        return t < reveal
          ? hint('Find the crown', 'Remember the moth', t / reveal)
          : t < shuffled
            ? hint('Warp Shuffle', 'Track the moth', (t - reveal) / (shuffled - reveal))
            : hint('Decoys active', 'Jump into the real one', 1 - (t - shuffled) / 360)
    }
  }
}
