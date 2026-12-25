import { HZ, speed, type Point, type Surface } from './course.ts'
import type { Game, Input } from './sim.ts'

// A wing pad launches when jumping with Gather active. Both
// endpoints are ordinary checkpoints, so a failed approach still has a route.
export function flightPaths(g: Game) {
  const paths: FlightPath[] = []
  const deck = (id: string) => g.course.terrain.find((s) => s.id === id)!
  function add(from: string, to: string, x: number, z: number, end: number, pattern: string) {
    // Set pieces may sit between the two checkpoints. Take off from the last
    // hub before the landing so a flight never skips one.
    const near = deck(to)
    const hub = g.course.terrain.findLast((q) => /^hub\d/.test(q.id) && q.z > deck(from).z && q.z < near.z)
    const s = hub ?? deck(from)
    paths.push({
      pad: { x: s.x + x, y: s.y, z: s.z + z },
      from: s,
      to: deck(to),
      end: deck(to).z + end,
      pattern,
      ranked: new Set<number>(),
    })
  }
  // Uppercase requires wide wings. Lowercase requires folding for a dive.
  switch (g.level) {
    case 'hopper':
      add('sync', 'merge', 0, -2.5, -1.5, 'LrL')
      break
    case 'volta':
      add('join0', 'join1', 0, 1.5, -1, 'RlR')
      break
    case 'ampere':
      add('sync', 'bus', -1, 3, -1.5, 'lRr')
      break
    case 'blackwell':
      add('bus', 'merge', 3.2, 3, -4, 'RlL')
      break
    case 'kepler':
      add('join1', 'join2', 1, 1, -1, 'lRr')
      break
    case 'maxwell':
      add('bank', 'sync', -2, 2, -3, 'RlR')
      add('join0', 'join1', 0, 1.5, -1, 'rLl')
      break
    case 'pascal':
      add('west', 'ledge2', 0.8, -1, 0, 'LrL')
      add('ledge5', 'ledge8', -2.8, 1, 0, 'rLl')
      break
    case 'turing':
      add('bank1', 'bank2', 1, 1, -4, 'RlRl')
      add('join0', 'join1', 0, 1, -1, 'lRr')
      break
    case 'tesla':
      add('join0', 'join1', -3, 1, -1, 'LrR')
      break
    case 'fermi':
      add('join0', 'join1', 3, 1, -1, 'rLR')
      break
    case 'ada':
      add('join0', 'join1', -3, 1, -1, 'RlL')
      break
    case 'rubin':
      add('join1', 'join2', 3.3, 1, -1, 'RlR')
      break
  }
  return paths
}

export type FlightPath = {
  pad: Point
  from: Surface
  to: Surface
  end: number
  pattern: string
  ranked: Set<number>
}

function travel(path: FlightPath, start: Point, u: number, fold: number, bank: number): Point {
  const { to, end } = path
  const lift = Math.sin(Math.PI * u)
  const bend = u * u * (3 - 2 * u)
  return {
    x: start.x + (to.x - start.x) * bend + bank * Math.min(1, lift * 1.65),
    y: start.y + (to.y - start.y) * u + lift * (6.55 - 1.85 * fold),
    z: start.z + (end - start.z) * u,
  }
}

export function padUnder(g: Game) {
  return g.paths.find(
    ({ from, pad }) =>
      g.ground === from.id && Math.abs(g.p.z - pad.z) < 2.75 && Math.abs(g.p.x - pad.x) < 2.5,
  )
}

export function takeOff(g: Game, path: FlightPath) {
  g.glide = new Glide(path, g.p)
  g.ground = ''
  g.buffer = g.coyote = g.hold = g.flight = 0
  g.tight = 1
  g.emit('glide')
}

export class Glide {
  readonly path: FlightPath
  readonly start: Point
  readonly gates: (Point & { fold: boolean; bank: number; hit?: boolean; tick?: number })[]
  next = 0
  hits = 0
  u = 0
  bank = 0
  speed = 12
  readonly sentry: Point
  roll = -1
  spin = 0
  impact = -1
  rollSide = 1
  constructor(path: FlightPath, p: Point) {
    this.path = path
    this.start = { ...p }
    this.sentry = travel(path, p, 0.875, 0, 0)
    this.gates = Array.from(path.pattern, (symbol, i) => {
      const fold = symbol === symbol.toLowerCase()
      const bank = symbol.toLowerCase() === 'l' ? -3.2 : 3.2
      const u = (i + 1) / (path.pattern.length + 1)
      return { ...travel(path, this.start, u, Number(fold), bank), fold, bank }
    })
  }
  get hint() {
    const gate = this.gates[this.next]
    if (!gate) {
      if (this.impact >= 0) return 'Drones down!'
      if (this.u < 0.9) return 'Jump to roll through drones'
      return this.hits === this.gates.length ? 'Perfect flight!' : 'Landing…'
    }
    const side = gate.bank < 0 ? 'Left' : 'Right'
    const next = this.gates[this.next + 1]
    return (
      side +
      (gate.fold ? ' · Gather' : ' · Spread') +
      (next ? ' · Next ' + (next.bank < 0 ? '←' : '→') + (next.fold ? ' Gather' : ' Spread') : '')
    )
  }

  step(g: Game, i: Input) {
    const before = g.p
    const { path, start } = this
    const target = Math.abs(i.x ?? 0) < 0.24 ? 0 : Math.sign(i.x!) * 3.2
    this.bank += Math.max(-15 / HZ, Math.min(15 / HZ, target - this.bank))
    this.u = Math.min(1, this.u + this.speed / HZ / (path.end - start.z))
    const next = travel(path, start, this.u, g.tight, this.bank)
    g.v = { x: (next.x - g.p.x) * HZ, y: (next.y - g.p.y) * HZ, z: this.speed }
    g.p = next
    if (i.jump && this.u > 0.12 && this.u < 0.92 && (this.roll < 0 || g.tick - this.roll > 58)) {
      this.roll = g.tick
      this.rollSide = this.bank < 0 ? 1 : -1
      g.emit('roll')
    }
    const age = this.roll < 0 ? 1 : Math.min(1, (g.tick - this.roll) / 55)
    this.spin = age < 1 ? this.rollSide * Math.PI * 2 * age * age * (3 - 2 * age) : 0
    if (this.impact < 0 && age < 1 && this.u >= 0.805 && this.u < 0.92) {
      this.impact = g.tick
      if (!path.ranked.has(-1)) {
        path.ranked.add(-1)
        g.encounters.smashed += 2
        g.emit('smash')
        g.shared = Math.max(4, g.shared)
      }
    }
    // A clean dive sends a pulse ahead of the pilot. Clear real locks and
    // patrols on the landing strip before the wings retract.
    if (this.u > 0.81) {
      for (const q of g.encounters.hazards.locks) {
        if (q.broken || Math.abs(q.z - path.end) > 7 || Math.abs(q.x - path.to.x) > 4) continue
        q.broken = true
        q.impact = { tick: g.tick, x: next.x - q.x }
        g.encounters.smashed += 2
        g.emit('unlock')
      }
      if (this.impact >= 0 || this.hits === this.gates.length)
        for (const bot of g.encounters.bots) {
          if (bot.dead || Math.abs(bot.p.z - path.end) > 5 || Math.abs(bot.p.x - path.to.x) > 5) continue
          g.encounters.smash(g, bot)
        }
    }
    const gate = this.gates[this.next]
    if (gate && next.z >= gate.z) {
      gate.tick = g.tick
      gate.hit = Math.abs(next.x - gate.x) < 1.86 && (gate.fold ? g.tight > 0.62 : g.tight < 0.38)
      if (gate.hit) {
        this.hits++
        this.speed = 20.5
        if (!path.ranked.has(this.next)) {
          path.ranked.add(this.next)
          g.emit('jet', this.hits)
          g.wake(4)
        }
      } else {
        this.speed = 9
        if (!g.clone && !g.armored) g.emit('loss', g.lose(3, false))
        g.emit('glideMiss', Number(Math.abs(next.x - gate.x) < 1.86))
      }
      this.next++
    }
    if (this.u >= 1) {
      g.glide = undefined
      g.tight = 1
      g.land(path.to)
      g.v = { x: 0, y: 0, z: speed }
      if (this.hits === this.gates.length) {
        g.shared = Math.max(4, g.shared)
        g.emit('charged')
      }
    }
    g.after(before)
  }
}
