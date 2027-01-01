import { contour } from './arena-relief.ts'
import { arenaPoint } from './arena.ts'
import { restTicks, type Boss } from './boss.ts'
import { windup, type Foe, type FoeKind } from './foes.ts'
import type { Level } from './levels.ts'
import type { Game } from './sim.ts'

// Act two of every fight. The guardian retreats behind its shield and
// throws a different kind of fight at the player before the finale.
export type Style = 'wave' | 'stampede' | 'relay' | 'breakpoints'
export const styles: Record<Level, Style> = {
  tesla: 'wave',
  hopper: 'stampede',
  volta: 'relay',
  ampere: 'breakpoints',
  kepler: 'wave',
  rubin: 'relay',
  fermi: 'breakpoints',
  maxwell: 'stampede',
  pascal: 'wave',
  turing: 'breakpoints',
  blackwell: 'stampede',
  ada: 'relay',
}
// Each guardian teaches one counter first, then combines it with others.
const changes: Partial<Record<Level, [Style, Style]>> = {
  hopper: ['breakpoints', 'stampede'],
  rubin: ['stampede', 'relay'],
  kepler: ['breakpoints', 'wave'],
  fermi: ['relay', 'breakpoints'],
  pascal: ['stampede', 'breakpoints'],
  turing: ['wave', 'relay'],
  blackwell: ['relay', 'stampede'],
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
// One group per objective. A change of challenge clears survivors.
const guards: Partial<Record<Level, (FoeKind[] | undefined)[]>> = {
  volta: [['scoreboard'], ['interrupt'], ['miss']],
  ampere: [['interrupt'], ['scoreboard'], ['miss']],
  kepler: [undefined, ['scoreboard']],
  fermi: [['interrupt'], ['scoreboard', 'interrupt'], ['miss']],
}
export function summon(b: Boss, g: Game, kinds: FoeKind[], size?: number) {
  const c = b.center
  // Arrive on the far side of the floor so nothing lands on 07.
  const away = g.p.x > c.x ? -1 : 1
  const next = g.encounters.foes.add(
    ...kinds.map((kind, i) => {
      // Leave both ice orbits clear. A solo turret takes the flank. In
      // Discord's pair the charger needs that lane, clear of the Turbo Fan.
      const skating = b.level === 'kepler' && b.act !== 2
      const q = skating
        ? { x: away * 11, z: kind === 'interrupt' ? -5 : 1 }
        : guards[b.level] && kind === 'scoreboard' && kinds.length === 1
          ? { x: away * 8.5, z: 2 }
          : arenaPoint(away * (4 + 4.5 * (i % 2)), i < 2 ? 2 - 9 * (i % 2) : -11, 2)
      return { kind, x: c.x + q.x, y: c.y, z: c.z + q.z, span: 2.4, size }
    }),
  )
  g.emit('summon')
  return next
}

export function clearSummons(b: Boss, g: Game) {
  const foes = g.encounters.foes
  for (const f of foes.list) if (!f.dead && f.spawnedInArena(b.center)) foes.kill(g, f, false)
  foes.packets = []
}

export const cores = [
  { x: -8, z: -3 },
  { x: 0, z: -10 },
  { x: 8, z: -3 },
]
export const coreRadius = 1.5
export const relayRadius = 2.1
export const relayReadyTicks = 24
// A breakpoint fan turns mint after a short boot.
export const openTicks = 115
export class Panic {
  get style(): Style {
    return changes[this.level]?.[Math.min(2, this.progress) - 1] ?? styles[this.level]
  }
  progress = 0
  // The tick of the last point, used to space out the next challenge.
  scored = 0
  broken = new Set<number>()
  foes: Foe[] = []
  // Set when the next Turbo Fan would light up right beside 07.
  private mirrored = false
  // Alternate a ground-level sprint and an aerial intercept. A missed jump
  // leaves the same beacon in play, with no reset or incoming projectile.
  get beacon() {
    const lane = this.level === 'rubin' || this.level === 'blackwell' ? -1 : 1
    const high = this.progress === 1 || this.level === 'ada' || this.level === 'turing'
    const side = this.mirrored ? -lane : lane
    return { x: side * [-7, 7, -3][this.progress], z: [-4, -2, -11][this.progress], high }
  }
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
    return g.encounters.foes.list.reduce(
      (count, f) => count + Number(!f.dead && f.spawnedInArena(b.center)),
      0,
    )
  }
  private score(b: Boss, g: Game, x: number, z: number) {
    const previous = this.style
    const fanHeight = previous === 'wave' ? undefined : previous === 'relay' && this.beacon.high ? 3.2 : 1.4
    this.progress++
    this.scored = b.age
    this.mirrored = false
    if (this.style === 'relay' && !this.done) {
      const { x, z } = this.beacon
      this.mirrored = Math.hypot(g.p.x - b.center.x - x, g.p.z - b.center.z - z) < 6
    }
    b.confirm(g, x, z, fanHeight)
    // Preserve the four-thread regroup. Reserve one place for a returning fan pilot.
    const regroup = previous === 'wave' ? 4 : 3
    if (g.awake > g.lanes) {
      const rescued = g.join(Math.min(regroup, g.awake - g.lanes))
      if (rescued) g.emit('regroup', rescued)
    }
    if (this.done || this.style !== previous) {
      clearSummons(b, g)
      this.foes.length = 0
      b.plates.stroke = 0
    }
  }
  private summon(b: Boss, g: Game, kinds: FoeKind[], size?: number) {
    this.foes.push(...summon(b, g, kinds, size))
  }
  // Only the initial entry raises the casings. scored drives subsequent rounds.
  coreRise(b: Boss) {
    const u = Math.min(1, Math.max(0, (b.age - b.actAt) / 20))
    return u * u * (3 - 2 * u)
  }
  // The casings are solid until they break. Slide around them.
  private block(b: Boss, g: Game, y: number) {
    if (y >= 1.9 - 3 * (1 - this.coreRise(b))) return
    const size = coreRadius + 0.4
    for (const [i, q] of cores.entries()) {
      const x = g.p.x - b.center.x - q.x,
        z = g.p.z - b.center.z - q.z
      const d = Math.hypot(x, z)
      if (this.broken.has(i) || d >= size) continue
      g.p.x = b.center.x + q.x + (d ? (x / d) * size : 0)
      g.p.z = b.center.z + q.z + (d ? (z / d) * size : size)
    }
  }
  step(b: Boss, g: Game, x: number, y: number, z: number) {
    if (this.done) return
    const t = b.age - Math.max(this.scored, b.actAt)
    const guard = guards[b.level]?.[this.progress]
    if (guard && this.spawned < this.progress && t >= 24) {
      this.spawned = this.progress
      this.summon(b, g, guard)
    }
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
          // A moth that gets through costs threads, not another round.
          if (this.foes.some((f) => f.crashed && f.kind !== 'miss')) {
            this.foes.length = 0
            this.summon(b, g, ['interrupt'])
          } else this.score(b, g, x, z)
        }
        break
      }
      case 'stampede': {
        this.block(b, g, y)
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
        } else this.block(b, g, y)
        break
      }
      case 'relay': {
        if (t < relayReadyTicks) break
        const q = this.beacon
        if (Math.hypot(x - q.x, z - q.z) < relayRadius && (q.high ? y >= 1.25 : y <= 1.8))
          this.score(b, g, q.x, q.z)
        break
      }
    }
  }
  // Project the committed charge onto each intact target, in arena space.
  linedUp(b: Boss) {
    const bull = this.foes.find((f) => !f.dead && (f.state === 'windup' || f.state === 'charge'))
    if (!bull) return -1
    let best = -1,
      distance = 22
    cores.forEach((q, i) => {
      const dx = b.center.x + q.x - bull.p.x,
        dz = b.center.z + q.z - bull.p.z
      const along = dx * bull.dir.x + dz * bull.dir.z
      if (
        !this.broken.has(i) &&
        along > 0 &&
        along < distance &&
        Math.abs(dx * bull.dir.z - dz * bull.dir.x) < coreRadius + bull.radius
      ) {
        best = i
        distance = along
      }
    })
    return best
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
        const locked = this.foes.some(
          (f) =>
            !f.dead && (f.state === 'charge' || (f.state === 'windup' && g.tick - f.since >= windup - 12)),
        )
        const aligned = this.linedUp(b) >= 0
        return [
          'Bull vs fans · ' + Math.min(3, this.progress + 1) + ' / 3',
          locked ? 'Sidestep now!' : aligned ? 'Gold target · Hold steady' : 'Hide behind a mint fan',
          locked,
        ]
      }
      case 'breakpoints':
        return [
          'Turbo Fan ' + Math.min(3, this.progress + 1) + ' / 3',
          this.open(b) ? 'Warp Pop or stomp mint' : 'Wait for mint',
          false,
        ]
      case 'relay':
        return [
          'Power relay · ' + (this.progress + 1) + ' / 3',
          this.beacon.high ? 'Jump for the Turbo Fan' : 'Run into the Turbo Fan',
          false,
        ]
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
