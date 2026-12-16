import { Hazards } from './hazards.ts'
import { HZ, dist, type Surface, type Point } from './course.ts'
import type { Course, EnemySpec, Power } from './levels.ts'
import type { Game } from './sim.ts'

export class Bot {
  spec: EnemySpec
  p: Point
  caught = 0
  smashedAt = -1
  get dead() {
    return this.smashedAt >= 0
  }
  hit = false
  constructor(spec: EnemySpec) {
    this.spec = spec
    this.p = { ...spec }
  }
  update(tick: number) {
    const t = tick / HZ,
      a = this.spec
    const hop = Math.max(0, Math.sin(t * 4.6 + a.z))
    this.p.x = a.x + a.range * Math.sin(t * 2 + a.z)
    // Carry the stolen lanes down the platform so 07 can give chase.
    if (this.caught) this.p.z = Math.min(a.z + 2.6, this.p.z + 5 / HZ)
    this.p.y = a.y + (a.kind === 'dropout' ? hop * hop * 1.35 : 0.1 + 0.08 * Math.sin(t * 6))
  }
}

export class Encounters {
  bots: Bot[]
  items: Power[]
  used = new Set<number>()
  since = 0
  until = 0
  effect: Power['kind'] | null = null
  smashed = 0
  rescued = 0
  hazards: Hazards
  activate(g: Game, kind: Power['kind']) {
    this.since = g.tick
    this.effect = kind
    const seconds = { clock: 3, mega: 4, tensor: 2.4, cache: 1.55, clone: 4 }
    this.until = g.tick + Math.round(HZ * seconds[kind])
    g.emit(kind)
  }
  constructor(c: Course) {
    this.hazards = new Hazards(c)
    this.bots = c.enemies.map((spec) => new Bot(spec))
    this.items = c.powers
  }
  advance(tick: number, lifts: Surface[] = []) {
    if (tick >= this.until) this.effect = null
    for (const bot of this.bots)
      if (!bot.dead) {
        bot.update(tick)
        if (bot.spec.platform) {
          const lift = lifts.find((p) => p.id === bot.spec.platform)
          if (lift) bot.p.x += lift.x
        }
      }
  }
  touch(g: Game, previousY: number) {
    const p = g.p
    this.items.forEach((q, i) => {
      if (this.used.has(i) || dist(p, q) > 1.35 || Math.abs(p.y + 0.8 - q.y) > 1.85) return
      this.used.add(i)
      this.activate(g, q.kind)
    })
    for (const bot of this.bots) {
      if (bot.dead) continue
      const { p: q, spec } = bot
      const d = dist(p, q)
      const top = q.y + (spec.kind === 'collector' ? 1.68 : 1.28)
      if (d > 3.1 || p.y < q.y - 1.6 || p.y > top + 0.4) continue
      const stomp = d < 1.38 && previousY >= top - 0.08 && p.y <= top && g.v.y < 0
      if (stomp || (g.armored && d < 2.55)) {
        bot.smashedAt = g.tick
        this.smashed++
        const saved = g.join(bot.caught)
        this.rescued += saved
        g.emit('smash', saved)
        if (stomp && !g.armored) {
          p.y = top
          g.launch(8.7)
        }
      } else if (!g.clone && !bot.hit && p.y < top - 0.12 && g.lanes > 1) {
        const vacuum = spec.kind === 'collector'
        const reach = vacuum ? 2.45 - 1.3 * g.tight : 1.1
        if (d > reach) continue
        bot.hit = true
        // A collector keeps its catch until it's stomped.
        const n = g.lose(4, !vacuum)
        if (vacuum) bot.caught = n
        else
          for (let j = 0; j < n; j++)
            g.fallen.push({ x: p.x + (j - 1.5) * 0.8, y: p.y + 0.5, z: p.z, tick: g.tick })
        g.emit(vacuum ? 'snatch' : 'hit', n)
      }
    }
    this.hazards.touch(g, previousY)
  }
}
