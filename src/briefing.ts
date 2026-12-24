import type { FoeKind } from './foes.ts'
import { masked } from './machinery.ts'
import type { Game } from './sim.ts'

// Name each new threat after the hardware idea behind it, and say how to beat
// it. Lines stop once 07 has shown the counter twice.
export const foeNames: Record<FoeKind, [name: string, counter: string]> = {
  interrupt: ['Interrupt', 'Sidestep or stomp'],
  scoreboard: ['Scoreboard', 'Tap {gather} to reflect'],
  divergence: ['Divergence', 'Jump the tether or stomp'],
  leak: ['Memory Leak', 'Stomp it before it grows'],
  conflict: ['Bank Conflict', 'Warp Pop or stomp twice'],
  miss: ['Cache Misses', 'Spread to sweep them up'],
}

export function briefing(g: Game, gather: string): [string, string] | undefined {
  if (g.boss.active || g.tunnel || g.glide || g.ride || !g.tick) return
  const { p } = g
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
  let nearest = 26
  let line: [string, string] | undefined
  for (const f of foes.list) {
    if (f.dead) continue
    const ahead = f.p.z - p.z
    if (ahead < -8 || ahead > nearest || Math.abs(f.p.y - p.y) > 4) continue
    const beaten = foes.list.filter((q) => q.kind === f.kind && q.dead && !q.crashed).length
    if (beaten >= (f.kind === 'miss' ? 5 : 2)) continue
    nearest = ahead
    const [name, counter] = foeNames[f.kind]
    line = [name, counter.replace('{gather}', gather)]
  }
  if (line) return line
  if (gate) {
    const rest = foes.list.filter((f) => !f.dead && f.spec.wave === gate.id)
    const left = rest.length
    if (left && rest.every((f) => f.p.z < p.z - 3)) return ['Sync barrier', 'Behind you!']
    return ['Sync barrier', left + (left === 1 ? ' bot' : ' bots') + ' left to clear']
  }
  if (p.z < 2) return
  for (const s of g.course.mechs.values()) {
    const front = s.z - s.d! / 2 - p.z
    if (front > 11 || front < 0) continue
    if (s.mech!.kind === 'bank') return ['Memory banks', 'Land on the bank that’s lit']
    if (s.mech!.kind === 'cache') return ['Cache lines', 'One use · Keep moving']
  }
}
