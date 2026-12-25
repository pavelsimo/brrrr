import { HZ } from './course.ts'
import type { FoeKind } from './foes.ts'
import { bankAge, beat, overlap, masked } from './machinery.ts'
import type { Game } from './sim.ts'

// Name each new threat after the hardware idea behind it, and say how to beat
// it. Lines stop once 07 has shown the counter twice.
export const foeNames: Record<FoeKind, [name: string, counter: string]> = {
  interrupt: ['Interrupt', 'Sidestep or stomp'],
  scoreboard: ['Scoreboard', 'Tap {gather} to reflect'],
  divergence: ['Divergence', 'Jump the tether or stomp'],
  leak: ['Memory Leak', 'Stomp it before it grows'],
  conflict: ['Bank Conflict', 'Warp Pop or stomp twice'],
  miss: ['Cache Misses', 'Spread · Dodge the dive'],
}

export function briefing(g: Game, gather: string, jumpSoon = false): [string, string] | undefined {
  if (g.boss.active || g.tunnel || g.glide || g.ride || !g.tick) return
  const { p } = g
  if (g.chase.active) return
  const fork = g.course.slides?.find((s) => s.id === 'goldChute')
  if (fork && fork.z - p.z < 17 && fork.z > p.z)
    return ['Choose a slide', fork.bend < 0 ? '← Crystals · Shield →' : '← Shield · Crystals →']
  // Masks first: the wrong formation drops straight through the deck.
  for (const s of g.course.mechs.values()) {
    const m = s.mech!
    const front = s.z - s.d! / 2 - p.z
    if (m.kind !== 'mask' || front > 9 || front < -s.d! + 2) continue
    if (masked(m.when, g.gathering ? 1 : 0)) {
      const action = m.when === 'gather' ? 'Gather' : 'Spread'
      const deck = m.when === 'gather' ? 'mint decks' : 'pink decks'
      if (gather === 'Gather') return [action, 'For ' + deck]
      return [gather, action + ' for ' + deck]
    }
    if (front < -2) return
  }
  const { foes } = g.encounters
  const gate = g.course.syncs.find((s) => foes.armed.has(s.id) && !foes.opened.has(s.id))
  if (gate) {
    const rest = foes.list.filter((f) => !f.dead && f.spec.wave === gate.id)
    if (g.tick - foes.armed.get(gate.id)! > 14 * HZ && gate.z - p.z < 28)
      return ['Sync barrier', 'Warp Pop to clear the room']
    const target = rest.reduce<(typeof rest)[number] | undefined>(
      (near, f) =>
        !near || Math.hypot(f.p.x - p.x, f.p.z - p.z) < Math.hypot(near.p.x - p.x, near.p.z - p.z) ? f : near,
      undefined,
    )
    if (target && target.p.z >= p.z - 3) {
      const [name, counter] = foeNames[target.kind]
      return [
        name + ' · ' + rest.length + ' left',
        target.kind === 'miss' && g.lanes < 8 ? 'Warp Pop the swarm' : counter.replace('{gather}', gather),
      ]
    }
    const count = rest.length + (rest.length === 1 ? ' bot' : ' bots')
    return [
      'Sync barrier',
      'Clear ' + count + (rest.every((f) => f.p.z < p.z - 3) ? ' behind you' : ' to open'),
    ]
  }
  for (const q of g.encounters.hazards.locks) {
    if (!q.broken && q.z > p.z && q.z - p.z < 15 && Math.abs(p.x - q.x) < 4 && Math.abs(p.y - q.y) < 3)
      return ['Lock', g.clone || g.armored ? 'Run through!' : 'Jump onto the lock']
  }
  if (!jumpSoon)
    for (const bot of g.encounters.bots) {
      if (
        bot.dead ||
        bot.p.z < p.z ||
        bot.p.z > p.z + 14 ||
        Math.abs(bot.p.y - p.y) > 3 ||
        Math.abs(bot.p.x - p.x) > 4
      )
        continue
      if (g.mega || g.armored || g.clone || g.encounters.effect === 'salvo') continue
      return bot.spec.kind === 'collector'
        ? ['Collector', 'Stomp to free your crew']
        : ['Dropout', 'Jump onto its head']
    }
  let nearest = 16
  let line: [string, string] | undefined
  for (const f of foes.list) {
    if (f.dead) continue
    const ahead = f.p.z - p.z
    if (ahead < -2 || ahead > nearest || Math.abs(f.p.y - p.y) > 4) continue
    const beaten = foes.list.filter((q) => q.kind === f.kind && q.dead && !q.crashed).length
    if (beaten >= (f.kind === 'miss' ? 5 : 2)) continue
    nearest = ahead
    const [name, counter] = foeNames[f.kind]
    if (f.kind === 'miss') {
      const under = g.course.terrain.find((s) => s.id === g.ground) ?? g.lifts.find((s) => s.id === g.ground)
      if ((under && (under.w ?? under.r * 2) < 8) || (!under && g.landingVote?.risk)) {
        line = [name, 'Gather for the narrow landing']
        continue
      }
    }
    line = [
      name,
      f.kind === 'miss' && g.lanes < 8 ? 'Warp Pop the swarm' : counter.replace('{gather}', gather),
    ]
  }
  if (line && !jumpSoon && nearest < 6) return line

  if (p.z < 2) return
  for (const s of g.course.mechs.values()) {
    const front = s.z - s.d! / 2 - p.z
    if (front > 11 || front < 0) continue
    if (s.mech!.kind === 'bank') {
      const bank = s.mech!
      const side = s.x < g.course.arena.x ? 'left' : 'right'
      const lit = bankAge(bank.phase, g.tick + 90) < beat + overlap
      const target = lit ? side : side === 'left' ? 'right' : 'left'
      return ['Memory banks', 'Jump ' + target + ' for the next light']
    }
    if (s.mech!.kind === 'cache' && g.level === 'kepler') return ['Cache lines', 'Tap jump for a short hop']
    if (!jumpSoon && s.mech!.kind === 'cache') return ['Cache lines', 'One use · Keep moving']
  }
  if (!jumpSoon) return line
}
