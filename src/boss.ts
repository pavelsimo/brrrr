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

export const overdriveTips: Record<Level, string> = {
  rubin: 'Follow the curved trail. Gather through mint on the ground and jump through gold.',
  hopper: 'Jump the red shockwave. Chase the sliding eye and land on it before it lifts.',
  volta: 'Gather to catch the charge. Hold it to the gold pad, then release Gather on the pad.',
  ampere: 'Each Megacore powers one ram. Grab the next pink core after each fist, then ram the visor.',
  blackwell: 'Follow a moving tower until the crosshair turns red. The towers freeze at lock. Dash away!',
  kepler:
    'The ice spirals in and out. Cut across the blue crystals at speed while gathered. Jump red shards.',
  maxwell: 'Jump both firewalls. Stay near the center to clear the crossing in one jump.',
  pascal: 'Ride the piston, then steer diagonally toward the gold eye. Jump the low sweep on your way back.',
  turing: 'Dodge the red circle while tracking the crown. After two shuffles, jump into the real moth.',
}

export const returnTicks = 30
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
export const trap = { start: 128, fire: 214, radius: 3.6 }
export const distance = (x: number, z: number, q: { x: number; z: number }) => Math.hypot(x - q.x, z - q.z)
export const clamp = (n: number) => Math.max(0, Math.min(1, n))

// All attack positions are local to the dome, with +z towards the exit.
// The renderer and simulation use these same trajectories on the 120 Hz clock.
export class Boss {
  spec: { name: string; hp: number; sides: number; tip: string }
  level: Level
  center: Surface
  overdrive = false
  age = 0
  phase = 0
  hits = 0
  lastHit = -999
  impact = { x: 0, z: 0, y: 0 }
  ram = { x: 0, z: 0 }
  relay = { x: 0, z: 0 }
  crossed = 0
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
  get contactAge() {
    return this.age - this.lastHit - (this.level === 'volta' ? returnTicks : 0)
  }
  get clear() {
    return this.defeated && this.age - this.lastHit >= reductionTicks
  }
  get collapseTicks() {
    return reductionTicks - (this.level === 'volta' ? returnTicks : 0)
  }
  get collapse() {
    return this.defeated ? clamp(this.contactAge / this.collapseTicks) : 0
  }
  get reducing() {
    return 32 >> Math.min(5, Math.floor(this.collapse * 6))
  }
  get targetedTower() {
    return towers.findIndex(
      (_, i) => !this.broken.has(i) && distance(this.lock.x, this.lock.z, this.tower(i)) < 2.6,
    )
  }
  get slam() {
    if (this.overdrive) return { x: [-4, 5, -5][this.hits] ?? 0, z: this.hits === 1 ? 1 : -4 }
    return { x: [0, -5, 5][this.hits] ?? 0, z: this.hits === 1 ? 0 : -3 }
  }
  get slideEnd() {
    return { x: [4, -4, 3][this.hits] ?? 0, z: this.hits === 1 ? -5 : 1 }
  }
  get eye() {
    const q = this.slam
    if (!this.overdrive) return q
    const u = 0.5 - 0.5 * Math.cos(Math.PI * clamp((this.phase - 105) / 145))
    return { x: q.x + (this.slideEnd.x - q.x) * u, z: q.z + (this.slideEnd.z - q.z) * u }
  }
  get shock() {
    return 3.2 + (this.phase - 105) * 0.115
  }
  hoopX(z: number) {
    if (!this.overdrive) return [-4, 4, 0][this.hits] ?? 0
    return (this.hits === 1 ? -1 : 1) * 5 * Math.cos(Math.PI * clamp((z + 4) / 11))
  }
  get hoop() {
    const z = 7 - Math.max(0, this.phase - 90) * 0.1
    return { x: this.hoopX(z), z, high: this.overdrive ? this.hits === 1 : this.hits !== 1 }
  }
  get bolt() {
    return { x: [-5, 5, 0][this.hits] ?? 0, z: 7 - Math.max(0, this.phase - 72) * 0.09 }
  }
  get piston() {
    if (this.overdrive) return { x: [-4, 5, 0][this.hits] ?? 0, z: -3 }
    return { x: [0, 5, -5][this.hits] ?? 0, z: -3 }
  }
  get highEyeX() {
    return this.overdrive ? ([1, 0, -5][this.hits] ?? 0) : this.piston.x
  }
  get reactor() {
    if (!this.overdrive || !this.hits) return reactor
    return { x: this.hits === 2 ? 0 : this.broken.has(0) ? 4 : -4, z: this.hits === 2 ? -8 : -6 }
  }
  tower(i: number) {
    const q = towers[i]
    if (!this.overdrive) return q
    // Keep the entire formation still during the dodge window, then resume its orbit.
    const angle = (this.hits + this.attempts + clamp(this.phase / lockTick)) * Math.PI + i * 2
    return { x: q.x + 2.4 * Math.cos(angle), z: q.z + 2.4 * Math.sin(angle) }
  }
  get launchAge() {
    return this.age - this.launched
  }
  crystal(i: number, age = this.age) {
    const a = age * 0.0045 + (i * Math.PI) / 3
    const radius = this.overdrive ? 5 + 2 * Math.cos(age * 0.017 + i * Math.PI) : 6
    return { x: Math.sin(a) * radius, z: -2 - Math.cos(a) * radius }
  }
  get beamAxis() {
    if (this.overdrive && this.level === 'pascal' && this.hits !== 1) return 'x'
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
  get crossFront() {
    return this.hits < 2 ? this.front : -this.front
  }
  get crossDirection() {
    return this.hits < 2 ? this.beamDirection : -this.beamDirection
  }
  get shuffled() {
    return this.overdrive ? shuffled + 126 : shuffled
  }
  get real() {
    return (([0, 2, 2][this.hits] ?? 0) + this.attempts) % 3
  }
  moth(i: number) {
    const again = this.overdrive && this.phase >= shuffled
    const u = clamp((this.phase - (again ? shuffled : reveal)) / (shuffled - reveal))
    let shift = [2, 1, 2][this.hits] ?? 1
    if (again) {
      i = (i + shift) % 3
      shift = 2
    }
    const to = (i + shift) % 3
    const arc = Math.sin(u * Math.PI)
    return { x: 6 * (i - 1 + (to - i) * (0.5 - 0.5 * Math.cos(u * Math.PI))), z: 1 + 3 * (i - 1) * arc }
  }
  private retry() {
    this.phase = 0
    this.attempts++
    this.caught = 0
    this.crossed = 0
  }
  private strike(g: Game, x: number, z: number, y = 1) {
    if (this.level === 'ampere') this.ram = { x: g.v.x, z: g.v.z }
    this.crossed = 0
    this.impact = { x, z, y }
    this.lastHit = this.age
    this.phase = 0
    this.caught = this.launched = 0
    this.hits++
    if (this.level !== 'volta') g.emit('strike', this.hits)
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
    if (this.level === 'volta' && this.contactAge === 0) g.emit('strike', this.hits)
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
        if (this.overdrive && t > 105 && Math.abs(distance(x, z, this.slam) - this.shock) < 0.5 && y < 0.85)
          this.hurt(g)
        // The face lies flat after a slam. Only descending feet can hit the lens.
        if (t >= 105 && t <= 324 && d < 1.85 && g.v.y < 0 && y <= 1.75 && y > 1.55) {
          this.strike(g, this.eye.x, this.eye.z, y)
          g.launch(9)
        } else if (t >= 360) this.retry()
        break
      }
      case 'volta':
        if (this.caught) {
          if (g.tight < 0.45) {
            if (!this.overdrive || distance(x, z, this.relay) < 2) this.strike(g, x, z)
            else {
              g.emit('miss')
              this.retry()
            }
          } else if (this.age - this.caught > 185) {
            this.hurt(g)
            this.retry()
          }
        } else if (t >= 72 && distance(x, z, this.bolt) < 1.9 && y < 1.5) {
          if (g.tight > 0.55) {
            this.caught = this.age
            // Place the relay relative to the catch so even a last-second save
            // on the back edge leaves time to carry the charge at Gather speed.
            if (this.overdrive) this.relay = { x: x + (x < 0 ? 5 : -5), z: z + (z < -2 ? 2 : -2) }
            g.emit('catch')
          } else {
            this.hurt(g)
            this.retry()
          }
        } else if (this.bolt.z < -13) this.retry()
        break
      case 'ampere': {
        if (!g.mega && distance(x, z, this.reactor) < 1.65 && y < 1.7) g.encounters.activate(g, 'mega')
        for (const [i, q] of fists.entries()) {
          if (this.broken.has(i) || (i === 2 && this.hits < 2) || distance(x, z, q) > 2.1) continue
          if (g.mega && speed > 8 && t > 32) {
            this.broken.add(i)
            if (this.overdrive) {
              g.encounters.effect = null
              g.encounters.until = g.tick
            }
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
          const i = this.targetedTower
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
            // The angled piston redirects backward momentum on a return landing.
            if (this.overdrive) g.v.z = Math.max(4, g.v.z)
            g.launch(21)
          }
          if (
            this.launched &&
            this.launchAge < 130 &&
            Math.abs(x - this.highEyeX) < 2.1 &&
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
        const pair = this.overdrive && this.level === 'maxwell'
        const side = this.beamAxis === 'x'
        const first = !(this.crossed & 1) && Math.abs((side ? x : z) - this.front) < 0.55
        const second = pair && !(this.crossed & 2) && Math.abs((side ? z : x) - this.crossFront) < 0.55
        if (t >= beamStart && (first || second)) {
          if (y < 0.85) {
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
        if (this.overdrive && t === trap.start) {
          this.lock = { x, z }
          g.emit('warning')
        }
        if (this.overdrive && t === trap.fire && distance(x, z, this.lock) < trap.radius) this.hurt(g)
        if (t >= this.shuffled && y > 1.05) {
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
        if (t > this.shuffled + 360) this.retry()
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
    if (this.contactAge < 0) return hint('Return shot', 'Charge away!', 1 + this.contactAge / returnTicks)
    if (this.defeated)
      return hint(
        this.reducing + ' partial ' + (this.reducing === 1 ? 'sum' : 'sums'),
        'Parallel reduction',
        this.collapse,
      )
    switch (this.level) {
      case 'rubin': {
        const { high, z } = this.hoop
        const near = z - (g.p.z - this.center.z) < 5
        return hint(
          this.overdrive ? 'Follow the curve' : high ? 'High hoop' : 'Low hoop',
          high ? (near ? 'Jump now!' : 'Jump through gold') : 'Gather through mint',
          t / 290,
          near,
        )
      }
      case 'hopper':
        if (this.overdrive && t >= 45 && t <= 324) {
          const gap = distance(g.p.x - this.center.x, g.p.z - this.center.z, this.slam) - this.shock
          if (t <= 105 || gap >= -0.5) return hint('Shockwave', 'Jump the ring', t / 105, gap < 6)
          return hint('Sliding eye', 'Chase and stomp', (324 - t) / 219)
        }
        return t < 45 || t > 324
          ? hint('Eye stomp', 'Watch the dive', t / 105)
          : t < 105
            ? hint('Incoming dive', 'Jump the slam', t / 105, true)
            : hint('Eye exposed', 'Stomp the eye', (360 - t) / 255)
      case 'volta':
        if (
          this.overdrive &&
          this.caught &&
          distance(g.p.x - this.center.x, g.p.z - this.center.z, this.relay) >= 2
        )
          return hint('Hold Gather', 'Carry to gold', 1 - (this.age - this.caught) / 185)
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
          : hint(this.overdrive ? 'One ram per core' : 'Armor required', 'Grab Megacore', 1)
      case 'blackwell':
        if (t >= lockTick)
          return hint('Target locked', 'Dodge!', (blastTick - t) / (blastTick - lockTick), true)
        if (this.targetedTower >= 0)
          return hint('On target', this.overdrive ? 'Stay with it' : 'Hold here', t / lockTick)
        return hint('Tracking', this.overdrive ? 'Follow a tower' : 'Aim at a tower', t / lockTick)
      case 'kepler':
        return hint(this.overdrive ? 'Spiral ice' : 'Avoid red ice', 'Gather through blue', g.tight)
      case 'maxwell':
      case 'pascal': {
        const d =
          (this.front - (this.beamAxis === 'x' ? g.p.x - this.center.x : g.p.z - this.center.z)) *
          this.beamDirection
        if (this.overdrive && this.level === 'maxwell') {
          const cross =
            (this.crossFront - (this.beamAxis === 'x' ? g.p.z - this.center.z : g.p.x - this.center.x)) *
            this.crossDirection
          const near = [d, cross].some((n, i) => !(this.crossed & (1 << i)) && n < 0 && n > -5)
          return hint(
            this.crossed ? 'One wall left' : 'Crossfire',
            near && g.ground ? 'Jump now!' : this.crossed ? 'Clear the next' : 'Jump both walls',
            t / (beamStart + this.beamDuration),
            near,
          )
        }
        if (this.level === 'pascal' && this.contactAge < 30)
          return hint('Direct hit', 'Rebound!', this.contactAge / 30)
        if (t > beamStart && d < 0 && d > -5 && g.ground)
          return hint('Firewall', 'Jump now!', 1 + d / 5, true)
        if (this.level === 'pascal')
          return this.launched && !g.ground
            ? hint(
                'Eye exposed',
                this.overdrive
                  ? this.highEyeX > this.piston.x
                    ? 'Aim up-right'
                    : 'Aim up-left'
                  : 'Steer forward',
                this.launchAge / 130,
              )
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
        if (this.overdrive && t >= trap.start && t < trap.fire) {
          const inside = distance(g.p.x - this.center.x, g.p.z - this.center.z, this.lock) < trap.radius
          return hint(
            'Crown trap',
            inside ? 'Run clear!' : 'Track the moth',
            (trap.fire - t) / (trap.fire - trap.start),
            inside,
          )
        }
        return t < reveal
          ? hint('Find the crown', 'Remember the moth', t / reveal)
          : t < this.shuffled
            ? hint(
                this.overdrive ? (t < shuffled ? 'Shuffle 1 of 2' : 'Shuffle 2 of 2') : 'Warp Shuffle',
                'Track the moth',
                (t - reveal) / (this.shuffled - reveal),
              )
            : hint('Decoys active', 'Jump into the real one', 1 - (t - this.shuffled) / 360)
    }
  }
}
