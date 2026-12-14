import type { Game } from './sim.ts'
import { atSpur, canCutHopper } from './rail-cuts.ts'

// Advice follows the surface under 07 so a fall or a detour can't put the
// instructions ahead of the player. Gathering early shortens the spring jump.
export function coach(g: Game, pad: boolean, jump: string, gather: string) {
  const { ground, p } = g
  if (!g.tick || g.ride || g.boss.active || g.tunnel || g.mask !== undefined) return
  const forward = pad ? '↑' : 'W'
  if (g.slide) return [gather, 'Hold to brake']
  if (g.level === 'ampere' && ground.startsWith('carrier'))
    return [forward + ' + ' + gather, 'Ride the stream']
  if (g.level === 'rubin' && g.link?.from.id === 'runway') {
    const left = pad ? '←' : 'A'
    if (atSpur(g)) return [left + ' + ' + jump, 'Jump to gold now']
    if (g.nextBank?.side === -1) return [left, 'Lean left for the gold shortcut']
  }
  if (!g.hopper) return
  if (g.railExit && g.anchor.id === 'dispatch') return [forward, 'Straight ahead for a speed boost']
  if (g.rail >= 0 || g.railExit) {
    if (canCutHopper(g)) return [jump, 'Launch to 02 now']
    if (g.nextBank && g.nextBank === g.banks.get(undefined)?.at(-1))
      return [pad ? '←' : 'A', 'Bank left, then jump to 02']
    if (p.z > 22) return [forward, 'Hold on landing to launch']
    return
  }
  if (ground === '02' || ground === '06') return [forward, 'Hold to launch to 04']
  if (ground.startsWith('step')) return [jump, 'Jump to the turntable']
  if (ground.startsWith('tile')) return [gather, 'Hold through narrow gates']
  if (ground.startsWith('cone')) return [jump, 'Jump to the next pink pad']
  if (ground === 'deck' || ground === 'spindle' || (!ground && p.z > 7 && p.z < 11 && p.y > 1.8)) {
    if (p.x > 3) return [jump, 'Jump to the pink pads']
    if (p.z > 17.6) return [pad ? '↓' : 'S', 'Move back toward the mint rail']
    return [pad ? '←' : 'A', 'Turn left onto the mint rail']
  }
  if (p.z < 7 && p.y >= 0 && p.x > -5 && p.x < 4) return [forward, 'Hold through the rings']
  if (p.z > 42 && p.z < 80 && p.x > -7 && p.y >= 13) {
    if (!ground) return [gather, 'Hold to keep your lanes together']
    if (ground === 'bus' && p.x > -1) return [forward, 'Run onto the right bend']
    if (ground === 'bus' || ground.startsWith('link')) return [jump, 'Jump near the edge, then gather']
  }
}
