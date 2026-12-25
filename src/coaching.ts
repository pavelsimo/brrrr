import { jumpBufferTicks, type Game } from './sim.ts'
import type { Surface } from './course.ts'
import { under } from './slides.ts'
import { atSpur, canCutHopper } from './rail-cuts.ts'

// At running speed the rising gaps on Hopper are reachable from the last 7.5 units.
const inReach = (s: Surface, z: number) => s.z + s.d! / 2 - z <= 7.5

// Look for the next landing while there's still time to react to it.
function edge(g: Game, pad: boolean, jump: string, touch: boolean) {
  const { p, v, ground, course } = g
  const s = [...course.terrain, ...g.lifts].find((q) => q.id === ground)
  if (!s?.w || v.z < 3 || s.id === 'port' || s.id === 'elevator') return
  if (course.rails.some((r) => r.from === s)) return
  const lip = s.z + s.d! / 2
  if (lip - p.z > Math.max(15, v.z * 1.15)) return
  if (under(course.slides, lip + 1)) return
  const half = (q: Surface) => (q.w ? q.w / 2 : q.r)
  const ahead = [...course.terrain, ...g.lifts].filter((q) => {
    const front = q.z - (q.w ? q.d! / 2 : q.r)
    return q !== s && q.id !== 'dome' && front > p.z && front < lip + 11 && Math.abs(q.y - s.y) < 4
  })
  if (!ahead.length) return
  const off = (q: Surface) => Math.max(0, Math.abs(q.x - p.x) - half(q) + 0.3)
  const next = ahead.reduce((a, b) => (off(b) < off(a) ? b : a))
  if (off(next) > 0.4) {
    const right = next.x > p.x
    return [pad ? (right ? '→' : '←') : right ? 'D' : 'A', right ? 'Steer right' : 'Steer left']
  }
  const gap = next.z - (next.w ? next.d! / 2 : next.r) - lip
  if (course.pads.includes(next.id) && gap <= 1.1 && Math.abs(next.y - s.y) < 0.1)
    // Keep an active breaker instruction (such as releasing a caught spark) visible.
    return g.breakers.hint ? undefined : [pad ? '↑' : 'W', 'Run onto the coil']
  if (gap < 0.6 && next.y - s.y < 0.1) return
  if (g.level === 'pascal' && /^(piston|ledge)/.test(s.id)) return [jump, 'Hold to climb']
  if (next.y - s.y > 2.6) return ['Wait', 'Let the platform come down']
  if (next.mech?.kind === 'cache' || course.pads.includes(next.id)) return [jump, 'Jump early']
  if (touch) return [jump, half(next) < 3.7 && !g.gathering ? 'then gather' : 'near the edge']
  return [jump, half(next) < 3.7 && !g.gathering ? 'Jump near the edge, then gather' : 'Jump near the edge']
}

// Advice follows the surface under 07 so a fall or a detour can't put the
// instructions ahead of the player.
export function coach(g: Game, pad: boolean, jump: string, gather: string, touch = false) {
  const { ground, p } = g
  if (g.ride?.prism) return [g.gathering ? 'Mint' : 'Gold', 'Toggle to change path']
  if (!g.tick || g.ride || g.boss.active || g.tunnel || g.branch) return
  const gate = g.course.gates.find((q) => q.z > p.z && q.z - p.z <= 16 && Math.abs(q.y - p.y) < 3)
  if (gate && !g.gathering && !g.armored && g.level !== 'hopper')
    return [gather, 'Gather for the narrow gate']
  const forward = pad ? '↑' : 'W'
  if (g.level === 'fermi') {
    if (ground === 'runway')
      return p.z < 8 ? [forward, 'Run toward either dock'] : [jump, 'Jump to the docks']
    if (ground === 'west' || ground === 'east') {
      const dock = g.course.terrain.find((s) => s.id === ground)!
      if (inReach(dock, p.z)) return [jump, 'Play all three moving keys']
      return [forward, 'Run to the edge of the dock']
    }
  }
  if (g.level === 'tesla' && ground === 'runway' && p.z >= 5 && g.v.z > 3)
    return p.z < 9.9
      ? [forward, 'Run to the second ring']
      : [jump, touch ? 'to either dock' : 'Jump to either dock']
  const pulse = g.course.pulses?.[ground]
  if (pulse) {
    if (pulse.gather && pulse.spread)
      return [
        gather + ' / ' + jump,
        g.gathering ? 'Mint left · Spread for right' : 'Gold right · Gather for left',
      ]
    const ready = g.gathering === !!pulse.gather
    if (touch) {
      if (ready) return [jump, 'to launch']
      return [pulse.gather ? 'Gather' : 'Spread', 'then jump']
    }
    return ready
      ? [forward + ' + ' + jump, 'Launch across the gap']
      : [gather, pulse.gather ? 'Gather, then jump for a burst' : 'Spread, then jump over the banks']
  }
  if (g.slide) return [pad ? '← / →' : 'A / D', 'Steer through the bends']
  if (g.level === 'ampere' && ground.startsWith('carrier'))
    return [forward + ' + ' + gather, 'Ride the stream']
  if (g.level === 'rubin' && g.link?.from.id === 'runway') {
    const left = pad ? '←' : 'A'
    if (atSpur(g)) return [left + ' + ' + jump, 'Jump to gold now']
    if (g.nextBank?.side === -1) return [left, 'Lean left for the gold shortcut']
  }
  // The forecast knows which threads miss the next landing.
  if (!ground && !g.gathering && g.landingVote?.risk) return [gather, 'Pull the crew in']
  if (!g.hopper || p.z > 80) return edge(g, pad, jump, touch)
  if (g.railExit && g.anchor.id === 'dispatch') return [forward, 'Straight ahead for a speed boost']
  if (g.rail >= 0 || g.railExit) {
    if (canCutHopper(g)) return [jump, 'Launch to 02 now']
    if (g.nextBank && g.nextBank === g.banks.get(undefined)?.at(-1))
      return [pad ? '←' : 'A', 'Bank left, then jump to 02']
    if (g.nextBank) {
      const left = g.nextBank.side < 0
      return [
        pad ? (left ? '←' : '→') : left ? 'A' : 'D',
        left ? 'Lean left to boost' : 'Lean right to boost',
      ]
    }
    if (p.z > 22) return [forward, 'Hold on landing to launch']
    return
  }
  if (ground === '02' || ground === '06') return [forward, 'Hold to launch to 04']
  if (ground.startsWith('step')) return [jump, 'Jump to the turntable']
  if (ground.startsWith('tile')) {
    const gate = g.course.gates.find((q) => q.y < 0 && p.z < q.z)
    if (gate && Math.abs(p.x - gate.x) > gate.width / 2 - 0.55) {
      const right = p.x < gate.x
      return [pad ? (right ? '→' : '←') : right ? 'D' : 'A', 'Line up with the gate']
    }
    return g.gathering ? undefined : [gather, 'Tap before narrow gates']
  }
  if (ground.startsWith('cone'))
    return [forward + ' + ' + jump, ground === 'cone6' ? 'Jump to 06' : 'Jump to the next pink pad']
  if (ground === 'deck' || ground === 'spindle' || (!ground && p.z > 7 && p.z < 11 && p.y > 1.8)) {
    if (p.x > 3) return [(pad ? '→' : 'D') + ' + ' + jump, 'Jump to the pink pads']
    // On the spring approach, turning before z=9 misses the near end.
    if (p.z < 9.4) return [forward, touch ? 'Left turn ahead' : 'Get ready to turn left']
    if (p.z > 16.8 && g.v.x >= 0) return [pad ? '↓' : 'S', 'Move back toward the mint rail']
    return [pad ? '←' : 'A', touch ? 'Take the mint rail' : 'Turn left onto the mint rail']
  }
  if (p.z < 7 && p.y >= 0 && p.x > -5 && p.x < 4) return [forward, 'Hold through the rings']
  if (p.z > 42 && p.z < 80 && p.x > -7 && p.y >= 13) {
    if (!ground) {
      // A late first jump leaves little runway. Cue the next tap as soon
      // as the jump buffer can carry it through the predicted landing.
      if (g.coyote) return [jump, 'Jump now']
      if (!g.gathering) return [gather, 'Pull the crew in']
      const vote = g.landingVote
      if (
        vote &&
        !vote.miss &&
        vote.ticks < jumpBufferTicks &&
        vote.surface.id.startsWith('link') &&
        inReach(vote.surface, vote.z)
      )
        return [jump, 'Jump now']
      return
    }
    if (ground === 'bus' && p.x > -1) return [forward, 'Run onto the right bend']
    if (ground === 'bus' || ground.startsWith('link')) {
      const surface = g.course.terrain.find((s) => s.id === ground)!
      if (surface.z + surface.d! / 2 - p.z > 13) return [forward, 'Get ready for the gap']
      if (!inReach(surface, p.z)) return [jump, 'Jump ahead · wait for the edge']
      return [jump, g.gathering ? 'Jump now' : 'Jump now, then gather']
    }
  }
}
