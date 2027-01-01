import { canRefract } from './pulse.ts'
import { jumpBufferTicks, type Game } from './sim.ts'
import { HZ, on, speed, type Surface } from './course.ts'
import { jumpTime, runningSpeed } from './landing.ts'
import { runout, section, under } from './slides.ts'
import { atSpur, canCutHopper } from './rail-cuts.ts'

// At running speed the rising gaps on Hopper are reachable from the last 7.5 units.
const inReach = (s: Surface, z: number) => s.z + s.d! / 2 - z <= 7.5

// Two decks can be equally close while one of them moves. Stay with the one
// already named unless another becomes clearly better.
const aims = new WeakMap<Game, { from: string; to: string; tick: number; aside: boolean; quiet: number }>()

// Look for the next landing while there's still time to react to it.
function edge(g: Game, pad: boolean, jump: string, touch: boolean) {
  const { p, v, ground, course } = g
  const s = [...course.terrain, ...g.lifts].find((q) => q.id === ground)
  if (!s || v.z < 3 || s.id === 'port' || s.id === 'elevator') return
  if (course.rails.some((r) => r.from === s)) return
  const half = (q: Surface) => (q.w ? q.w / 2 : q.r)
  const lip = s.z + (s.w ? s.d! / 2 : s.r)
  if (lip - p.z > Math.max(15, v.z * 1.15)) return
  if (under(course.slides, lip + 1)) return
  // A run-off strip ends early. The deck to its left carries on.
  if (s.id === 'runoff') return [pad ? '←' : 'A', 'Steer left']
  // Judge a moving deck by its height when 07 gets there.
  const lifts = g.liftsAt(g.tick + Math.round(HZ * (Math.max(0, lip - p.z) / Math.max(speed, v.z) + 0.45)))
  const ahead = [...course.terrain, ...lifts].filter((q) => {
    const front = q.z - (q.w ? q.d! / 2 : q.r)
    return (
      q !== s &&
      q.id !== 'dome' &&
      front > p.z &&
      front < lip + 11 &&
      Math.abs(q.y - s.y) < (lifts.includes(q) ? 7 : 4)
    )
  })
  if (!ahead.length) return
  const off = (q: Surface) => Math.max(0, Math.abs(q.x - p.x) - half(q) + 0.3)
  // A deck dead ahead is no use if the jump comes down short of it.
  const climbs = g.level === 'pascal' && /^(piston|ledge)/.test(s.id)
  const near = ahead.filter(
    (q) =>
      climbs ||
      q.z - (q.w ? q.d! / 2 : q.r) - lip <= Math.max(speed, v.z) * jumpTime(Math.max(0, q.y - s.y)) + 0.5,
  )
  const choice = near.length ? near : ahead
  let next = choice.reduce((a, b) => (off(b) < off(a) ? b : a))
  const last = aims.get(g)
  const held = last?.from === ground && g.tick - last.tick < HZ / 4 ? last : undefined
  const named = choice.find((q) => q.id === held?.to)
  if (named && (lip - p.z < 4 || off(named) < off(next) + 1.5)) next = named
  const aside = off(next) > (held?.aside && next === named ? 0 : 0.4)
  const aim = { from: ground, to: next.id, tick: g.tick, aside, quiet: held?.quiet ?? 0 }
  aims.set(g, aim)
  const gap = next.z - (next.w ? next.d! / 2 : next.r) - lip
  if (aside) {
    const right = next.x > p.x
    // From a narrow beam the next deck can only be reached in the air.
    const toward = right ? 1 : -1
    const narrow = (next.x - s.x) * toward - half(next) + 0.3 > half(s) - 0.9
    // Close to the edge there is no room left to line up first.
    const late = lip - p.z < off(next) + (gap > 0.6 ? 4.5 : 1)
    // Holding a turn from further back would walk off the side.
    if (narrow && lip - p.z > half(s) + 0.9)
      return [jump, right ? 'Jump to the right · get ready' : 'Jump to the left · get ready']
    if (narrow || late) {
      const key = pad ? (right ? '→' : '←') : right ? 'D' : 'A'
      return [key + ' + ' + jump, right ? 'Jump right at the edge' : 'Jump left at the edge']
    }
    // Let go early enough that a reaction later 07 is lined up, not past it.
    if (Math.abs(next.x - p.x - v.x * 0.2) < half(next) - 0.2) aim.quiet = g.tick + HZ * 0.35
    if (g.tick < aim.quiet && Math.abs(v.x) > 1) return
    return [pad ? (right ? '→' : '←') : right ? 'D' : 'A', right ? 'Steer right' : 'Steer left']
  }
  if (course.pads.includes(next.id) && gap <= 1.1 && Math.abs(next.y - s.y) < 0.1)
    // Keep an active breaker instruction (such as releasing a caught spark) visible.
    return g.breakers.hint ? undefined : [pad ? '↑' : 'W', 'Run onto the coil']
  // Shallow steps can be run straight up.
  if (gap < 0.6 && next.y - s.y < 0.3) return
  if (climbs) return [jump, 'Hold to climb']
  if (next.y - s.y > 2.6) return ['Wait', 'Let the platform come down']
  const depth = next.w ? next.d! : 2 * next.r
  const reach = v.z * jumpTime(next.y - s.y) - gap
  if (course.pads.includes(next.id)) {
    // A coil throws 07 on from wherever the jump lands. Aim past its near
    // end, but don't leap clean over it with a full speed bonus.
    if (reach <= depth + 1) return [jump, 'Jump near the edge']
    return reach - (lip - p.z) < depth * 0.4 ? [jump, 'Jump ahead · get ready'] : [jump, 'Jump now']
  }
  // At speed a jump from the lip clears a short deck altogether.
  if (reach > depth + 0.5) {
    const early = reach - (lip - p.z) < -1
    if (early) return [jump, 'Jump ahead · get ready']
    return [jump, half(next) < 3.7 && !g.gathering && !touch ? 'Jump now, then gather' : 'Jump now']
  }
  if (touch) return [jump, half(next) < 3.7 && !g.gathering ? 'then gather' : 'near the edge']
  return [jump, half(next) < 3.7 && !g.gathering ? 'Jump near the edge, then gather' : 'Jump near the edge']
}

// Advice follows the surface under 07 so a fall or a detour can't put the
// instructions ahead of the player.
export function coach(g: Game, pad: boolean, jump: string, gather: string, touch = false) {
  const { ground, p } = g
  if (g.ride && canRefract(g.ride, g.tick)) return [g.gathering ? 'Mint' : 'Gold', 'Toggle to change path']
  if (!g.tick || g.ride || g.boss.active || g.tunnel || g.branch) return
  const gate = g.course.gates.find((q) => q.z > p.z && q.z - p.z <= 16 && Math.abs(q.y - p.y) < 3)
  if (gate && !g.gathering && !g.armored && !g.breakers.hint && g.level !== 'hopper') {
    // A bonus never hides the jump that comes right after it.
    const deck = g.course.terrain.find((s) => s.id === ground)
    const near = deck && deck.z + (deck.w ? deck.d! / 2 : deck.r) - p.z < 6
    const leap = near ? edge(g, pad, jump, touch) : undefined
    return leap?.[0].includes(jump) ? leap : [gather, 'Gather on amber for a bonus']
  }
  const forward = pad ? '↑' : 'W'
  if (g.level === 'fermi') {
    if (ground === 'runway')
      return p.z < 9.2 ? [forward, 'Run toward either dock'] : [jump, 'Jump to the docks']
    if (ground === 'west' || ground === 'east') {
      const dock = g.course.terrain.find((s) => s.id === ground)!
      const key = g.lifts.find((s) => s.id === 'bank0')!
      // The first key sits under the west approach. A diagonal jump covers
      // less forward distance, so wait until the last five metres of dock.
      if (Math.abs(p.x - key.x) > key.w! / 2 - 0.3) {
        const left = p.x > key.x
        if (dock.z + dock.d! / 2 - p.z > 5)
          return [forward, left ? 'Get ready to jump left' : 'Get ready to jump right']
        const turn = pad ? (left ? '←' : '→') : left ? 'A' : 'D'
        return [turn + ' + ' + jump, left ? 'Jump left to the first key' : 'Jump right to the first key']
      }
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
  if (g.slide) {
    const { slide } = g
    const { x, y } = section(slide, slide.end)
    // Some slides run straight onto the next deck.
    const joined = [...g.course.terrain, ...g.lifts].some(
      (s) => Math.abs(s.y - y) < 0.6 && on({ x, y, z: slide.end + 1 }, s, 0),
    )
    if (joined && g.level === 'turing' && slide.end - p.z < 13) return [gather, 'Run onto the folding spine']
    if (!joined) {
      const left = slide.end - p.z
      // 07 drops back to running speed in the air, so a jump that starts
      // too far up the stripes comes down short.
      const pace = (Math.max(speed, g.v.z) + runningSpeed(null, 0, g.flow)) / 2
      const arrival = g.tick + Math.round(HZ * (Math.max(0, left - 3) / Math.max(speed, g.v.z) + jumpTime()))
      const decks = [...g.course.terrain, ...g.liftsAt(arrival)]
      const gap = Math.min(
        ...decks
          .filter((s) => Math.abs(s.y - y) < 4 && Math.abs(s.x - x) < (s.w ? s.w / 2 : s.r) + 2)
          .map((s) => s.z - (s.w ? s.d! / 2 : s.r) - slide.end)
          .filter((front) => front > 0),
      )
      const reach = pace * jumpTime() - gap - 0.5
      if (left < Math.min(Math.max(2, reach), runout + Math.max(speed, g.v.z) * 0.3))
        return [jump, touch ? 'from the gold stripes' : 'Jump from the gold stripes']
      if (left < runout + Math.max(speed, g.v.z) * 0.3) return [jump, 'Jump ahead · get ready']
    }
    return [pad ? '← / →' : 'A / D', 'Steer through the bends']
  }
  if (g.link?.from.id === 'skyLocal') {
    const bend = p.z - g.link.path[0].z
    if (bend < 17) return [forward, 'Ride up to the first bend']
    if (bend < 25) return [jump, 'Jump left for the three signs']
  }
  if (ground === 'sleeper1') return [jump, 'Jump right to platform nine']
  if (ground === 'signalBox') return [forward, 'Run off the end to platform nine']
  if (ground === 'busbar' && p.z < g.course.stations[0].z + 10)
    return [forward, 'Right spring to the copper roof']
  if (ground === 'pickupBar') return [forward, 'Right for high keys · Left for bass']
  if (ground === 'dryDock') return [forward, 'Left to ride the cranes · Center for tiles']
  if (g.level === 'rubin' && g.link?.from.id === 'ridge' && p.z < 105)
    return [jump, 'Right to the signs · Stay on for the valley']
  if (g.level === 'tesla' && /^k0x[2-4]$/.test(ground)) {
    if (g.coherence.popReady && ground !== 'k0x2') return [gather, 'Spread through the shield']
    if (ground !== 'k0x4') return [gather, 'Stay tight to charge the Pop']
  }
  if (g.level === 'blackwell' && g.ground === 'dispatch')
    return [gather, 'Left to slingshot · Right for the wide orbit']
  if (g.level === 'maxwell' && g.ground === 'dispatch') return [forward, 'Run when the suspended loads meet']
  if (g.level === 'rubin' && g.link?.from.id === 'runway') {
    const left = pad ? '←' : 'A'
    if (atSpur(g)) return [left + ' + ' + jump, 'Jump to gold now']
    if (g.nextBank?.side === -1) return [left, 'Lean left for the gold shortcut']
  }
  // The forecast knows which threads miss the next landing.
  if (!ground && !g.gathering && g.landingVote?.risk) return [gather, 'Pull the crew in']
  if (!g.hopper || p.z > 80 || ground.startsWith('west') || ground.startsWith('east'))
    return edge(g, pad, jump, touch)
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
      return [pad ? (right ? '→' : '←') : right ? 'D' : 'A', 'Aim for amber for a bonus']
    }
    return g.gathering ? undefined : [gather, 'Gather on amber for a bonus']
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
