import { bound } from './beetle.ts'
import { section, under } from './slides.ts'
import { drives, type Drive, type Strip } from './track.ts'
import { Hazards } from './hazards.ts'
import { HZ, dist, type Surface, type Point } from './course.ts'
import type { Course, EnemySpec } from './levels.ts'
import { scatter } from './rescue.ts'
import { Foes, type Strike } from './foes.ts'
import type { Game } from './sim.ts'

export class Bot {
  spec: EnemySpec
  p: Point
  previous: Point
  motionTick = 0
  caught = 0
  caughtAt = 0
  burstAt = -1
  crashed = false
  strike?: Strike
  get dead() {
    return this.burstAt >= 0
  }
  constructor(spec: EnemySpec) {
    this.spec = spec
    this.p = { ...spec }
    this.previous = { ...spec }
  }
  update(tick: number) {
    this.motionTick = tick
    Object.assign(this.previous, this.p)
    const t = tick / HZ,
      a = this.spec
    if (a.kind === 'dropout' && a.hopOffset !== undefined) {
      const leap = bound(tick, a.hopOffset)
      this.p.x = a.x + a.range * leap.x
      this.p.y = a.y + leap.y
      return
    }
    const hop = Math.max(0, Math.sin(t * 4.6 + a.z))
    this.p.x = a.x + a.range * Math.sin(t * 2 + a.z)
    // Carry the stolen lanes down the platform so 07 can give chase.
    if (this.caught) this.p.z = Math.min(a.z + 2.6, this.p.z + 5 / HZ)
    this.p.y = a.y + (a.kind === 'dropout' ? hop * hop * 1.35 : 0.1 + 0.08 * Math.sin(t * 6))
  }
}

// Clip 07's movement relative to the moving bot against its beveled shell.
// All axes must overlap at the same instant, including during a shuffle.
function crossesShell(from: Point, to: Point, old: Point, bot: Point, height: number, collector: boolean) {
  const x = from.x - old.x,
    z = from.z - old.z
  const dx = to.x - bot.x - x,
    dz = to.z - bot.z - z
  const y = from.y - old.y
  let enter = 0,
    leave = 1
  function clip(start: number, delta: number, min: number, max: number) {
    if (!delta) return start >= min && start <= max
    const a = (min - start) / delta,
      b = (max - start) / delta
    enter = Math.max(enter, Math.min(a, b))
    leave = Math.min(leave, Math.max(a, b))
    return enter <= leave
  }
  // The Collector's intake protrudes toward approaching runners (-Z).
  return (
    clip(z, dz, collector ? -1.62 : -1.38, 1.32) &&
    clip(x, dx, -1.48, 1.48) &&
    clip(y, to.y - bot.y - y, -1.6, height) &&
    clip(x + z, dx + dz, -2.22, 2.22) &&
    clip(x - z, dx - dz, -2.22, 2.22)
  )
}

export class Encounters {
  private slides: Course['slides']
  bots: Bot[]
  foes: Foes
  strips: Record<string, Strip>
  used = new Set<string>()
  since = 0
  until = 0
  effect: Drive | null = null
  smashed = 0
  rescued = 0
  hazards: Hazards
  activate(g: Game, kind: Drive) {
    this.since = g.tick
    this.effect = kind
    this.until = g.tick + drives[kind].ticks
    g.emit(kind)
  }
  constructor(c: Course, strips: Record<string, Strip> = {}) {
    this.slides = c.slides
    this.hazards = new Hazards(c)
    this.bots = c.enemies.map((spec) => new Bot(spec))
    this.foes = new Foes(c.foes)
    this.strips = strips
  }
  advance(tick: number, lifts: Surface[] = []) {
    if (tick >= this.until) this.effect = null
    for (const bot of this.bots)
      if (!bot.dead) {
        bot.update(tick)
        const chute = under(this.slides, bot.p.z, bot.p.x)
        if (chute?.bank) bot.p.y += section(chute, bot.p.z, bot.p.x).y - bot.spec.y
        if (bot.spec.platform) {
          const lift = lifts.find((p) => p.id === bot.spec.platform)
          if (lift) bot.p.x += lift.x
        }
        if (tick === 0) Object.assign(bot.previous, bot.p)
      }
  }
  smash(g: Game, bot: Bot, stomp = false) {
    if (bot.dead) return
    bot.burstAt = g.tick
    bot.strike = { ...g.p, move: stomp ? 'stomp' : 'smash' }
    this.smashed++
    const saved = g.join(bot.caught)
    bot.caught = 0
    this.rescued += saved
    g.emit('smash', saved)
  }
  private crash(g: Game, bot: Bot) {
    // A collision destroys the bot without awarding a smash or a clean link.
    bot.burstAt = g.tick
    bot.crashed = true
    bot.strike = { ...g.p, move: 'crash' }
    // Feel the impact even with just 07 left. Keep airborne jumps reachable.
    if (g.ground && !g.overclock) {
      g.v.x *= 0.3
      g.v.z *= 0.3
    }
    // A fleeing Collector already took its toll. Spill its cargo instead of
    // taking a second group or granting the instant rescue earned by a stomp.
    const lost = bot.caught ? 0 : g.lose(4, false)
    const count = bot.caught || lost
    bot.caught = 0
    scatter(g, count)
    const { x, y, z } = g.p
    for (let j = 0; j < count; j++)
      g.fallen.push({ x: x + (j - (count - 1) / 2) * 0.8, y: y + 0.5, z, tick: g.tick })
    g.emit('hit', lost)
  }
  cross(g: Game, deck: Surface) {
    const strip = this.strips[deck.id]
    if (!strip || this.used.has(deck.id)) return
    const dx = g.p.x - deck.x - strip.x,
      dz = g.p.z - deck.z - strip.z
    if (Math.hypot(dx, dz) > strip.radius) return
    this.used.add(deck.id)
    this.activate(g, strip.kind)
  }
  touch(g: Game, before: Point | number) {
    const p = g.p
    // A height alone is a point check. Movement supplies the full segment.
    const from = typeof before === 'number' ? { ...p, y: before } : before
    this.patrols(g, from, typeof before !== 'number')
    this.hazards.touch(g)
  }
  patrols(g: Game, from: Point, moving = true) {
    this.foes.step(g, from)
    const p = g.p
    for (const bot of this.bots) {
      if (bot.dead) continue
      const { p: q, spec } = bot
      const old = moving ? bot.previous : q
      if ((p.z - q.z > 3.1 && from.z - old.z > 3.1) || (p.z - q.z < -3.1 && from.z - old.z < -3.1)) continue
      const d = dist(p, q)
      const collector = spec.kind === 'collector'
      const height = collector ? 1.77 : 1.33
      const top = q.y + height
      const touching = crossesShell(from, p, old, q, height, collector)
      const stomp = touching && from.y >= old.y + height - 0.1 && p.y < from.y && g.v.y < 0
      const ram = g.armored && d < 2.55 && p.y >= q.y - 1.6 && p.y <= top + 0.4
      if (stomp || ram || (g.armored && touching)) {
        this.smash(g, bot, stomp)
        if (stomp && !g.armored && !g.ride && !g.glide && !g.overclock && g.rail < 0) {
          p.y = top
          g.launch(8.7)
        }
      } else if (g.tick < g.safeUntil) continue
      else if (touching) this.crash(g, bot)
      else if (
        collector &&
        !bot.caught &&
        g.lanes > 1 &&
        p.y >= q.y - 1.6 &&
        p.y < top - 0.12 &&
        d <= 2.45 - 1.3 * g.tight
      ) {
        bot.caught = g.lose(4, false)
        bot.caughtAt = g.tick
        g.emit('snatch', bot.caught)
      }
    }
  }
}
