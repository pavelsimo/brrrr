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
const waves: Partial<Record<Level, FoeKind[][]>> = {
  tesla: [['interrupt'], ['interrupt', 'scoreboard'], ['interrupt', 'leak', 'interrupt']],
  kepler: [
    ['miss', 'interrupt'],
    ['leak', 'miss'],
    ['leak', 'divergence', 'miss'],
  ],
  pascal: [
    ['scoreboard', 'scoreboard'],
    ['conflict', 'leak'],
    ['conflict', 'scoreboard', 'interrupt'],
  ],
}
// Reinforcements keep the pop rooms moving.
const escorts: Partial<Record<Level, FoeKind[]>> = {
  ampere: ['interrupt', 'leak', 'interrupt'],
  fermi: ['miss', 'divergence', 'miss'],
  turing: ['divergence', 'scoreboard', 'interrupt'],
}
export const cores = [
  { x: -8, z: -3 },
  { x: 0, z: -10 },
  { x: 8, z: -3 },
]
export const coreRadius = 1.5
const contact = 1.7
export const rallyParryTicks = 40
// A breakpoint core unlocks its petals after a short boot.
export const openTicks = 190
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
  readonly style: Style
  progress = 0
  // The tick of the last point, used to space out the next challenge.
  scored = 0
  broken = new Set<number>()
  foes: Foe[] = []
  ball?: Ball
  volley = 0
  private spawned = -1
  constructor(level: Level) {
    this.style = styles[level]
  }
  get done() {
    return this.progress === 3
  }
  // Which core is powered. The others stay sealed.
  get live() {
    return this.style === 'breakpoints' && !this.done ? this.progress : -1
  }
  open(b: Boss) {
    return b.age - Math.max(this.scored, b.actAt) > openTicks
  }
  // Count split Leaks and airborne Misses as well as the original summons.
  private remaining(b: Boss, g: Game) {
    return g.encounters.foes.list.reduce((count, f) => count + Number(!f.dead && f.spec.y >= b.center.y), 0)
  }
  get returns() {
    return [2, 3, 4][this.progress] ?? 2
  }
  private score(b: Boss, g: Game, x: number, z: number) {
    this.progress++
    this.scored = b.age
    this.volley = 0
    b.confirm(g, x, z)
    if (this.done)
      for (const f of g.encounters.foes.list) if (f.p.y > b.center.y - 1) g.encounters.foes.kill(g, f, false)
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
          if (t < 50) break
          this.spawned = this.progress
          this.summon(b, g, waves[b.level]![this.progress])
        } else if (!this.remaining(b, g)) this.score(b, g, x, z)
        break
      }
      case 'stampede': {
        const want = b.level === 'blackwell' && this.progress > 0 ? 2 : 1
        if (this.foes.filter((f) => !f.dead).length < want && t > 40) this.summon(b, g, ['interrupt'], 1.8)
        for (const f of this.foes) {
          if (f.dead || f.state !== 'charge') continue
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
        if (this.spawned < this.progress && t > 90) {
          this.spawned = this.progress
          this.summon(b, g, [escorts[b.level]![this.progress]])
        }
        const d = Math.hypot(x - q.x, z - q.z)
        const open = this.open(b)
        const popped = open && g.warpPopTick === g.tick && d < 5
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
          if (t < 60 || b.age - this.lastServe < 100) break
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
  private lastServe = -999
  private miss(b: Boss) {
    this.ball = undefined
    this.volley = 0
    this.lastServe = b.age
  }
  private serve(b: Boss) {
    this.ball = { x: 0, y: 1.1, z: 7, vx: 0, vz: -1, returned: false, hold: 62 - 3 * this.volley }
    this.lastServe = b.age
  }
  private get speed() {
    return 11.5 + 1.6 * this.progress + 2.2 * this.volley
  }
  // Lock the line on release. Adding lateral pull to an already aimed
  // serve made diagonal shots sail wide even when 07 stood still.
  private throwAt(b: Boss, ball: Ball, x: number, z: number) {
    const d = Math.max(1, Math.hypot(x, z - 7))
    ball.vx = (x / d) * this.speed
    ball.vz = ((z - 7) / d) * this.speed
    this.lastServe = b.age
  }
  returnNow(b: Boss, g: Game) {
    const q = this.ball
    if (!q || q.returned) return false
    const dx = g.p.x - b.center.x - q.x,
      dz = g.p.z - b.center.z - q.z
    // At the net the flight can last just two ticks. Include the windup
    // so a player reacting to amber has about 0.3s even on the last serve.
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
                : 'Wait for amber',
          near,
        ]
      }
    }
  }
}

// Floor kernels. The dome runs one small program per guardian across a grid
// of cells: a long telegraph, a short burst, then a rest.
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
  if (b.resting) {
    const u = b.age - (b.restUntil - restTicks) - 26
    if (u < 0 || u >= warnTicks + liveTicks) return
    return burst(b.damage + 7 * b.attempts, u)
  }
  const period = b.act === 2 ? 400 : 330
  // The shield has its own reply. Never resume the normal cycle halfway
  // through a burst the player couldn't see charging.
  const t = b.age - Math.max(b.actAt, b.restUntil) - 150
  if (t < 0) return
  const cycle = Math.floor(t / period)
  const u = t % period
  if (u >= warnTicks + liveTicks) return
  return burst(cycle, u)
}

const mod = (n: number, m: number) => ((n % m) + m) % m
// Whether a point of the floor is part of this cycle's burst. Every pattern
// leaves a safe pocket within a couple of steps of anywhere on the deck.
export function hot(
  level: Level,
  k: number,
  x: number,
  z: number,
  echo: readonly { x: number; z: number }[],
) {
  // Test whole cells, so the lit grid and the damage always agree.
  x = snap(x)
  z = snap(z)
  const r = Math.hypot(x, z)
  const angle = Math.atan2(x, z)
  switch (level) {
    // Alternating banks.
    case 'tesla':
      return mod(Math.floor((x + 20) / 5) + k, 2) === 0
    // Rings of a deadlock closing on each other.
    case 'hopper':
      return mod(Math.floor(r / 4) + k, 2) === 0
    // Forked lightning, turned a little each time.
    case 'volta':
      return r > 1 && Math.abs(Math.sin(2.5 * (angle + k * 0.42))) * r < 2.6
    // Memory channels, two on and one off.
    case 'ampere':
      return mod(Math.floor((z + 20) / 4) + k, 3) !== 0
    // The ice gives way at the rim, then in the middle.
    case 'kepler':
      return k % 2 ? r < 8 : r > 8
    // Two blades of a rotor.
    case 'rubin':
      return mod(angle / Math.PI + r / 14 + k * 0.27, 1) < 0.5
    // Three keys of a chord on an eight-key floor.
    case 'fermi': {
      const key = Math.floor((x + 16) / 4)
      return [0, 2, 4, 5, 7].some((n) => mod(n + k * 3, 8) === key)
    }
    // Heat spreads through a checkerboard.
    case 'maxwell':
      return mod(Math.floor((x + 20) / 5) + Math.floor((z + 20) / 5) + k, 2) === 0
    // Memory stacks come down in a ring, and one in the middle every other time.
    case 'pascal': {
      if (k % 2 && Math.hypot(x, z + 4) < 4.4) return true
      return [0, 1, 2, 3].some((n) => {
        const a = k * 0.8 + (n * Math.PI) / 2
        return Math.hypot(x - 9 * Math.sin(a), z + 4 - 9 * Math.cos(a)) < 4.4
      })
    }
    // Two rays crossing at a new angle.
    case 'turing':
      return [0, Math.PI / 2.4].some(
        (n) => Math.abs(x * Math.cos(k * 0.7 + n) + (z + 5) * Math.sin(k * 0.7 + n)) < 2.5,
      )
    // Two dies. One of them is always overloaded, but the link between stays cool.
    case 'blackwell':
      if (Math.abs(z + 5) < 2) return false
      return k % 3 === 2 ? Math.abs(x) < 5 : k % 3 ? x > -1 : x < 1
    // Frame generation. The floor replays where 07 has just been.
    case 'ada':
      return echo.some((q) => Math.hypot(x - q.x, z - q.z) < 2.6)
  }
}
