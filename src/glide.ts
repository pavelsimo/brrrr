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
      to: near,
      end: near.z + end,
      long: near.z - s.z > 80,
      pattern,
      ranked: new Set<number>(),
      shotDown: new Set<number>(),
      stunts: new Set<number>(),
    })
  }
  // Uppercase requires wide wings. Lowercase requires folding for a dive.
  switch (g.level) {
    case 'hopper':
      add('sync', 'merge', 0, -2.5, -1.5, 'LrL')
      break
    case 'volta':
      add('join0', 'join2', 0, 4, -1, 'RlrLR')
      break
    case 'ampere':
      add('sync', 'bus', -1, 3, -1.5, 'lRr')
      break
    case 'blackwell':
      add('bus', 'merge', 3.2, 3, -4, 'RlL')
      break
    case 'kepler':
      add('join1', 'join2', 1, 4, -1, 'lRr')
      break
    case 'maxwell':
      add('bank', 'sync', -2, 2, -3, 'RlR')
      add('join0', 'join3', 0, 4, -1, 'rLLrRlR')
      break
    case 'pascal':
      add('west', 'ledge5', 0.8, -1.5, 0, 'LrLlR')
      add('ledge5', 'ledge8', -2.8, 1.5, 0, 'rLl')
      break
    case 'turing':
      add('bank1', 'bank2', 1, 1, -4, 'RlRl')
      add('join0', 'join3', -2.25, 4, -1, 'lRrlLrlR')
      break
    case 'tesla':
      add('bus', 'dispatch', 4.5, 0, -3, 'rLlRrL')
      add('join0', 'join1', -3, 3, -1, 'LrR')
      break
    case 'fermi':
      add('join0', 'join1', 3, 3, -1, 'rLR')
      break
    case 'ada':
      add('prism', 'dispatch', -2.9, 4.25, -3, 'lRrlLR')
      add('join0', 'join1', -3, 3, -1, 'RlL')
      break
    case 'rubin':
      add('join1', 'join2', 3.8, 2, -1, 'RlR')
      break
  }
  return paths
}

export type FlightPath = {
  pad: Point
  from: Surface
  to: Surface
  end: number
  long: boolean
  pattern: string
  ranked: Set<number>
  shotDown: Set<number>
  stunts: Set<number>
}

type Interceptor = {
  gate: number
  side: number
  p: Point
  fired?: number
  destroyed?: number
  passed?: boolean
}

export const shotTicks = Math.round(HZ * 0.14)

function travel(path: FlightPath, start: Point, u: number, fold: number, bank: number): Point {
  const { to, end } = path
  const lift = Math.sin(Math.PI * u)
  const bend = u * u * (3 - 2 * u)
  // Longer crossings climb above the intermediate decks, dip and climb again.
  const swell = path.long ? 5 + 2.5 * Math.cos(4 * Math.PI * u) : 0
  // The pad, gates, sentry and rider follow the same climbing S-turn.
  const turn = Math.sin(u * Math.PI * (path.long ? 4 : 2))
  const side = path.pattern[0].toLowerCase() === 'l' ? -1 : 1
  const sweep = side * turn * lift ** 2 * (path.long ? 5 : 2.2)
  return {
    x: sweep + start.x + (to.x - start.x) * bend + bank * Math.min(1, lift * (path.long ? 3 : 1.65)),
    y: start.y + (to.y - start.y) * u + lift * (6.55 + swell - 1.85 * fold),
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
  readonly drones: Interceptor[] = []
  private reload = 0
  kills = 0
  stuntTick = -Infinity
  roll = -1
  spin = 0
  impact = -1
  rollSide = 1
  constructor(path: FlightPath, p: Point) {
    this.path = path
    this.start = { ...p }
    this.gates = Array.from(path.pattern, (symbol, i) => {
      const fold = symbol === symbol.toLowerCase()
      const bank = symbol.toLowerCase() === 'l' ? -3.2 : 3.2
      const u = (i + 1) / (path.pattern.length + 1)
      if (fold) {
        // Single divers on short runs. Longer runs also have pincer attacks.
        const sides = path.long && i > 0 ? [-1, 1] : [Math.sign(bank)]
        for (const side of sides) this.drones.push({ gate: i, side, p: { ...p } })
      }
      return { ...travel(path, this.start, u, Number(fold), bank), fold, bank }
    })
    this.sentry = travel(path, p, 1 - this.approachSpan * 0.125, 0, 0)
  }
  // Keep the tether and roll window after the final gate even on an eight-gate run.
  private get approachSpan() {
    return Math.min(1, 4 / (this.gates.length + 1))
  }
  get approach() {
    return 1 - (1 - this.u) / this.approachSpan
  }
  get hint() {
    const gate = this.gates[this.next]
    if (!gate) {
      if (this.impact >= 0) return 'Drones down!'
      if (this.approach < 0.9) return 'Jump to roll through drones'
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

  private intercept(g: Game, rolling: boolean) {
    for (const [id, drone] of this.drones.entries()) {
      if (drone.passed || drone.destroyed !== undefined) continue
      const gate = this.gates[drone.gate]
      const contact = gate.z - (this.path.long ? 3 : 1.6)
      const gap = contact - g.p.z
      // Approach the folded lane from overhead and either flank. The same
      // coordinates drive the visual target, the shot and the collision.
      const t = Math.max(0, gap / 18)
      const dive = drone.gate % 2 === 0
      drone.p.x = gate.x + drone.side * (0.85 + (dive ? 2 : 8) * t * t)
      drone.p.y = gate.y + 1.15 + (dive ? 5 : 1.5) * t
      drone.p.z = contact + gap * 0.25
      // Let the first attacker close in while the wings deploy.
      const inRange = gap > 0 && gap < (drone.gate === 0 ? 6.5 : 10)
      if (
        drone.fired === undefined &&
        inRange &&
        this.next === drone.gate &&
        g.gathering &&
        g.tight > 0.62 &&
        g.tick >= this.reload &&
        g.p.z - this.start.z > 3
      ) {
        drone.fired = g.tick
        this.reload = g.tick + Math.round(0.18 * HZ)
        g.emit('blaster')
      }
      if (drone.fired !== undefined && (g.tick - drone.fired >= shotTicks || gap <= 0)) {
        drone.destroyed = g.tick
        this.kills++
        if (!this.path.shotDown.has(id)) {
          this.path.shotDown.add(id)
          g.encounters.smashed++
          g.emit('smash')
        }
      } else if (gap <= 0) {
        drone.passed = true
        if (!rolling && Math.abs(g.p.x - drone.p.x) < 2 && g.lanes > 1) g.emit('loss', g.lose(1, false))
      }
    }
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
    if (
      i.jump &&
      next.z - start.z > 4 &&
      this.approach < 0.92 &&
      (this.roll < 0 || g.tick - this.roll > 58)
    ) {
      this.roll = g.tick
      this.rollSide = this.bank < 0 ? 1 : -1
      g.emit('roll')
    }
    const age = this.roll < 0 ? 1 : Math.min(1, (g.tick - this.roll) / 55)
    this.spin = age < 1 ? this.rollSide * Math.PI * 2 * age * age * (3 - 2 * age) : 0
    this.intercept(g, age < 1)
    if (this.impact < 0 && age < 1 && this.approach >= 0.805 && this.approach < 0.92) {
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
    if (this.approach > 0.81) {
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
        // Roll through an open span for a bonus. Keep the last gate
        // clear so the pilot can save that roll for the landing tether.
        if (!gate.fold && this.next < this.gates.length - 1 && age < 1 && !path.stunts.has(this.next)) {
          path.stunts.add(this.next)
          this.stuntTick = g.tick
          g.emit('crystal', 2)
          g.emit('stunt', path.stunts.size)
        }
        this.hits++
        this.speed = path.long ? 17.5 : 20.5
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
