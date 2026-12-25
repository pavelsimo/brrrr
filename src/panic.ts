import { contour } from './arena-relief.ts'
import { arenaPoint, arenaRadius } from './arena.ts'
import { restTicks, type Boss } from './boss.ts'
import { HZ } from './course.ts'
import type { Foe, FoeKind } from './foes.ts'
import type { Level } from './levels.ts'
import type { Game } from './sim.ts'

// Act two of every fight. The guardian retreats behind its shield and
// throws a different kind of fight at the player before the finale.
export type Style = 'wave' | 'stampede' | 'rally' | 'breakpoints'
export const styles: Record<Level, Style> = {
  tesla: 'wave',
  hopper: 'stampede',
  volta: 'rally',
  ampere: 'breakpoints',
  kepler: 'wave',
  rubin: 'rally',
  fermi: 'breakpoints',
  maxwell: 'stampede',
  pascal: 'wave',
  turing: 'breakpoints',
  blackwell: 'stampede',
  ada: 'rally',
}
// Each guardian teaches one counter first, then combines it with others.
const changes: Partial<Record<Level, [Style, Style]>> = {
  hopper: ['breakpoints', 'stampede'],
  rubin: ['stampede', 'rally'],
  kepler: ['breakpoints', 'wave'],
  fermi: ['rally', 'breakpoints'],
  pascal: ['stampede', 'breakpoints'],
  turing: ['wave', 'rally'],
  blackwell: ['rally', 'stampede'],
  ada: ['breakpoints', 'wave'],
}
const waves: Partial<Record<Level, FoeKind[][]>> = {
  tesla: [['interrupt'], ['interrupt', 'scoreboard'], ['leak']],
  kepler: [['miss', 'interrupt'], ['leak', 'miss'], ['divergence']],
  pascal: [
    ['scoreboard', 'scoreboard'],
    ['conflict', 'leak'],
    ['conflict', 'interrupt'],
  ],
}
export const cores = [
  { x: -8, z: -3 },
  { x: 0, z: -10 },
  { x: 8, z: -3 },
]
export const coreRadius = 1.5
const contact = 1.7
export const rallyParryTicks = 54
// A breakpoint core unlocks its petals after a short boot.
export const openTicks = 115
export type Ball = {
  x: number
  y: number
  z: number
  vx: number
  vz: number
  returned: boolean
  hold: number
}

export class Panic {
  get style(): Style {
    return changes[this.level]?.[Math.min(2, this.progress) - 1] ?? styles[this.level]
  }
  progress = 0
  // The tick of the last point, used to space out the next challenge.
  scored = 0
  broken = new Set<number>()
  foes: Foe[] = []
  ball?: Ball
  volley = 0
  // Course-space skid marks. Sampling on simulation ticks keeps a
  // replay that starts after the crash consistent with a live charge.
  readonly tracks: { x: number; z: number; dx: number; dz: number; tick: number; length: number }[] = []
  private spawned = -1
  private readonly level: Level
  constructor(level: Level) {
    this.level = level
  }
  get done() {
    return this.progress === 3
  }
  // Which core is powered. The others stay sealed.
  get live() {
    if (this.style !== 'breakpoints' || this.done) return -1
    // Fermi moves across the keyboard. Turing starts at the back and
    // crosses diagonally, one core at a time.
    if (this.level === 'hopper' || this.level === 'pascal')
      return cores.findIndex((_, i) => !this.broken.has(i))
    if (this.level === 'fermi') return [2, 1, 0][this.progress]
    if (this.level === 'turing') return [1, 0, 2][this.progress]
    return this.progress
  }
  open(b: Boss) {
    return b.age - Math.max(this.scored, b.actAt) > openTicks
  }
  // Count split Leaks and airborne Misses as well as the original summons.
  private remaining(b: Boss, g: Game) {
    return g.encounters.foes.list.reduce((count, f) => count + Number(!f.dead && f.spec.y >= b.center.y), 0)
  }
  get returns() {
    if (this.level === 'volta') return this.progress === 1 ? 1 : 2
    if (this.level === 'rubin') return [2, 3, 2][this.progress] ?? 2
    return this.level === 'ada' ? 3 : 2
  }
  private score(b: Boss, g: Game, x: number, z: number) {
    const previous = this.style
    this.progress++
    this.scored = b.age
    this.volley = 0
    b.confirm(g, x, z)
    // Each successful counter rescues a small group from the guardian.
    if (g.awake > g.lanes) {
      const rescued = g.join(Math.min(4, g.awake - g.lanes))
      if (rescued) g.emit('regroup', rescued)
    }
    if (this.done || this.style !== previous) {
      for (const f of g.encounters.foes.list)
        if (f.spec.y >= b.center.y && !f.dead) g.encounters.foes.kill(g, f, false)
      g.encounters.foes.packets = []
      this.foes.length = 0
      b.actAt = b.age
      b.plates.stroke = 0
    }
  }
  private summon(b: Boss, g: Game, kinds: FoeKind[], size?: number) {
    const c = b.center
    // Arrive on the far side of the floor so nothing lands on 07.
    const away = g.p.x > c.x ? -1 : 1
    const next = g.encounters.foes.add(
      ...kinds.map((kind, i) => {
        const q = arenaPoint(away * (4 + 4.5 * (i % 2)), i < 2 ? 2 - 9 * (i % 2) : -11, 2)
        return { kind, x: c.x + q.x, y: c.y, z: c.z + q.z, span: 2.4, size }
      }),
    )
    this.foes.push(...next)
    g.emit('summon')
  }
  step(b: Boss, g: Game, x: number, y: number, z: number) {
    if (this.done) return
    const t = b.age - Math.max(this.scored, b.actAt)
    switch (this.style) {
      case 'wave': {
        if (this.spawned < this.progress) {
          if (t < 26) break
          this.foes.length = 0
          this.spawned = this.progress
          this.summon(
            b,
            g,
            waves[b.level]?.[this.progress] ??
              (b.level === 'ada' ? ['divergence', 'interrupt'] : ['miss', 'interrupt']),
          )
        } else if (!this.remaining(b, g)) {
          if (this.foes.some((f) => f.crashed)) {
            this.foes.length = 0
            this.summon(b, g, ['interrupt'])
          } else this.score(b, g, x, z)
        }
        break
      }
      case 'stampede': {
        if (!this.foes.some((f) => !f.dead) && t > 22) this.summon(b, g, ['interrupt'], 1.8)
        for (const f of this.foes) {
          if (f.dead || f.state !== 'charge') continue
          if (b.level === 'maxwell') {
            let track = this.tracks.at(-1)
            if (track?.tick !== f.since) {
              track = {
                x: f.p.x - b.center.x,
                z: f.p.z - b.center.z,
                dx: f.dir.x,
                dz: f.dir.z,
                tick: f.since,
                length: 0,
              }
              this.tracks.push(track)
              if (this.tracks.length > 4) this.tracks.shift()
            }
            track.length = Math.hypot(f.p.x - b.center.x - track.x, f.p.z - b.center.z - track.z)
          }
          const i = cores.findIndex(
            (q, i) =>
              !this.broken.has(i) &&
              Math.hypot(f.p.x - b.center.x - q.x, f.p.z - b.center.z - q.z) < coreRadius + f.radius,
          )
          if (i < 0) continue
          this.broken.add(i)
          f.set('stun', g.tick)
          this.score(b, g, cores[i].x, cores[i].z)
          break
        }
        break
      }
      case 'breakpoints': {
        const q = cores[this.live]
        const d = Math.hypot(x - q.x, z - q.z)
        const open = this.open(b)
        const popped = open && g.warpPopTick === g.tick && d < (g.hammer ? 8 : 5)
        const stomped = open && d < coreRadius + 0.7 && g.v.y < 0 && y < 2.8 && y > 1.9
        if (popped || stomped) {
          this.broken.add(this.live)
          if (stomped) g.launch(9.4)
          this.score(b, g, q.x, q.z)
        } else if (d < coreRadius + 0.4 && y < 1.9) {
          // The casing is solid. Slide around it.
          const k = (coreRadius + 0.4) / Math.max(0.01, d)
          g.p.x = b.center.x + q.x + (x - q.x) * k
          g.p.z = b.center.z + q.z + (z - q.z) * k
        }
        break
      }
      case 'rally': {
        if (!this.ball) {
          if (t < 24 || b.age - this.lastServe < 42) break
          this.serve(b)
          g.emit('packet')
          break
        }
        const ball = this.ball
        // Hold each serve long enough to back away from the net.
        if (ball.hold > 0) {
          ball.hold--
          if (!ball.hold) this.throwAt(b, ball, x, z)
          break
        }
        ball.x += ball.vx / HZ
        ball.z += ball.vz / HZ
        if (ball.returned) {
          if (ball.z < 7.6) break
          if (++this.volley >= this.returns) {
            this.ball = undefined
            this.lastServe = b.age
            this.score(b, g, 0, 7.6)
          } else {
            this.serve(b)
            g.emit('packet')
          }
          break
        }
        if (Math.hypot(ball.x - x, ball.z - z) < contact && y < 1.9) {
          if (b.deflecting) {
            const d = Math.hypot(ball.x, 7.8 - ball.z)
            const speed = 26
            ball.returned = true
            ball.vx = (-ball.x / d) * speed
            ball.vz = ((7.8 - ball.z) / d) * speed
            b.deflect(g)
          } else {
            b.damageFrom(g)
            this.miss(b)
          }
        } else if (ball.z < -arenaRadius - 2 || Math.abs(ball.x) > arenaRadius + 3) this.miss(b)
        break
      }
    }
  }
  // The casting arm follows through from this exact release tick.
  lastServe = -999
  private miss(b: Boss) {
    this.ball = undefined
    // Keep credited returns when a serve gets through.
    this.lastServe = b.age
  }
  private serve(b: Boss) {
    // Rubin banks serves from alternating rails, Ada sweeps a moving
    // origin across the net. Aim from that point when the ball is released.
    const side = (this.progress + this.volley) % 2 ? 1 : -1
    const x = b.level === 'rubin' ? side * 4 : b.level === 'ada' ? side * (1.5 + this.volley) : 0
    this.ball = { x, y: 1.1, z: 7, vx: 0, vz: -1, returned: false, hold: 62 - 3 * this.volley }
    this.lastServe = b.age
  }
  private get speed() {
    return 11.5 + 1.6 * this.progress + 2.2 * this.volley
  }
  // Lock the line on release. Adding lateral pull to an already aimed
  // serve made diagonal shots sail wide even when 07 stood still.
  private throwAt(b: Boss, ball: Ball, x: number, z: number) {
    const d = Math.max(1, Math.hypot(x - ball.x, z - 7))
    ball.vx = ((x - ball.x) / d) * this.speed
    ball.vz = ((z - 7) / d) * this.speed
    this.lastServe = b.age
  }
  returnNow(b: Boss, g: Game) {
    const q = this.ball
    if (!q || q.returned) return false
    const dx = g.p.x - b.center.x - q.x,
      dz = g.p.z - b.center.z - q.z
    // At the net the flight can last just two ticks. Include the windup
    // so a player reacting to amber has about 0.43s even on the last serve.
    const reach = ((rallyParryTicks - 2 - q.hold) * this.speed) / HZ
    if (q.hold) return Math.hypot(dx, dz) - contact <= reach
    // Once the line is locked, only signal a return within reach.
    const along = (dx * q.vx + dz * q.vz) / this.speed
    const across = (dx * q.vz - dz * q.vx) / this.speed
    return along >= 0 && Math.hypot(Math.max(0, along - reach), across) < contact
  }
  hint(b: Boss, g: Game): [label: string, action: string, warning: boolean] {
    switch (this.style) {
      case 'wave': {
        const n = this.remaining(b, g)
        const swarm = this.foes.some((f) => !f.dead && f.kind === 'miss')
        const action = swarm ? (g.lanes >= 8 ? 'Spread to sweep' : 'Warp Pop') : 'Stomp or Warp Pop'
        return [
          'Wave ' + Math.min(3, this.progress + 1) + ' / 3',
          n ? n + ' left · ' + action : 'Incoming!',
          !n,
        ]
      }
      case 'stampede': {
        const locked = this.foes.some((f) => !f.dead && f.state === 'charge')
        return ['Bait the charge', locked ? 'Locked · Sidestep!' : 'Stand behind a lit core', locked]
      }
      case 'breakpoints':
        return [
          'Breakpoint ' + Math.min(3, this.progress + 1) + ' / 3',
          this.open(b) ? 'Warp Pop or stomp mint' : 'Wait for mint',
          false,
        ]
      case 'rally': {
        const near = this.returnNow(b, g)
        return [
          'Rally ' + (this.volley + 1) + ' / ' + this.returns,
          near && b.deflecting
            ? 'Parry ready'
            : g.gathering
              ? 'Spread to rearm'
              : near
                ? 'Tap Gather now!'
                : 'Watch for the ring at your feet',
          near,
        ]
      }
    }
  }
}

// Floor kernels. The dome runs one small program per guardian on its deck.
// Each has a long telegraph, a short burst, then a rest.
export const warnTicks = 100
export const liveTicks = 36
export const cell = 1.25
export const snap = (v: number) => Math.round(v / cell) * cell
export type FloorState = { cycle: number; warn: number; live: boolean; burn: number }
const burst = (cycle: number, u: number): FloorState => ({
  cycle,
  warn: Math.min(1, u / warnTicks),
  live: u >= warnTicks,
  burn: Math.max(0, (u - warnTicks) / liveTicks),
})

export function floorState(b: Boss): FloorState | undefined {
  if (!b.floored) return
  const u = b.age - (b.restUntil - restTicks) - 6
  if (u < 0 || u >= warnTicks + liveTicks) return
  return burst(b.damage + 7 * b.attempts, u)
}

// Whether a point of the floor is part of this cycle's burst. Every pattern
// leaves a safe pocket within a couple of steps of anywhere on the deck.
export function hot(
  level: Level,
  k: number,
  x: number,
  z: number,
  echo: readonly { x: number; z: number }[],
  cannons = 3,
) {
  return contour(level, k, x, z, echo, cannons) > 0
}
