import { aligned, secondStar } from './orbit.ts'
import { crewNames, liftingBridge } from './crew-powers.ts'
import { boarding, canRelease } from './crane.ts'
import { onShoe, shoeReady, towerPistons } from './city-machines.ts'
import { pistonBase } from './expansion.ts'
import { HZ, gravity, speed, type Surface } from './course.ts'
import { inRoom, popOffer, type FoeKind } from './foes.ts'
import { jumpTime } from './landing.ts'
import { bankAge, beat, overlap, masked } from './machinery.ts'
import type { Game } from './sim.ts'

// Name each new threat after the hardware idea behind it, and say how to beat
// it. Lines stop once 07 has shown the counter twice.
export const foeNames: Record<FoeKind, [name: string, counter: string]> = {
  interrupt: ['Interrupt', 'Jump and land on its head'],
  scoreboard: ['Scoreboard', 'Tap {gather} to reflect'],
  divergence: ['Divergence', 'Jump the tether or stomp'],
  leak: ['Memory Leak', 'Stomp it before it grows'],
  conflict: ['Bank Conflict', 'Warp Pop or stomp twice'],
  miss: ['Cache Misses', 'Spread · Dodge the dive'],
}

// A tap only reflects while it folds the pack, so open up first.
const refold = 'Spread, then gather'
function chargeHint(state: string, key: string, gathered: boolean): [string, string] {
  if (state === 'windup') return ['Bull aiming', 'Step out of the red lane']
  if (state === 'charge') return ['Bull charging', gathered ? refold : 'Tap ' + key + ' on contact']
  if (state === 'stun') return ['Bull stunned', 'Run into it to finish']
  return foeNames.interrupt
}

function counterFor(g: Game, kind: FoeKind, key: string, locked = false) {
  // Clearing the tether is safe, but only a smash opens the barrier.
  if (kind === 'divergence' && locked) return 'Stomp either half'
  if (kind === 'miss' && g.lanes < 8) return 'Warp Pop the swarm'
  if (kind === 'scoreboard' && g.gathering) return refold
  return foeNames[kind][1].replace('{gather}', key)
}

// Both lights swap while 07 is in the air, and a fast jump clears a whole
// row, so work out where and when a jump to each side would come down.
function bankSide(g: Game, first: Surface): 'left' | 'right' {
  const { p, v, ground } = g
  const pace = Math.max(speed, Math.hypot(v.x, v.z))
  const deck = g.tops.find((s) => s.id === ground)
  // Most jumps start a stride short of the edge.
  const run = deck?.w ? Math.max(0, deck.z + deck.d! / 2 - 1.2 - p.z) : 0
  const fall = 1.24 * gravity
  const rise = first.y - p.y
  const air = ground
    ? jumpTime(rise)
    : v.y / gravity + Math.sqrt((2 * Math.max(0, v.y ** 2 / (2 * gravity) - rise)) / fall)
  const value = (side: number) => {
    let best = -Infinity
    for (const s of g.course.mechs.values()) {
      if (s.mech?.kind !== 'bank' || s.z < first.z) continue
      if (Math.sign(s.x - g.course.arena.x) !== side) continue
      // Every metre sideways costs about 0.4 m of forward ground.
      const across = Math.max(0, Math.abs(s.x - p.x) - s.w! / 2 + 0.6)
      const lost = 0.41 * across
      const z = p.z + run + pace * air - (run ? Math.max(0, lost - 0.3 * run) : lost)
      const wide = Math.abs(z - s.z) - s.d! / 2
      if (wide > 1.5) continue
      const age = bankAge(s.mech.phase, g.tick + Math.round(HZ * ((run + (run ? lost : 0)) / pace + air)))
      // Prefer the middle of the glow, and count one that is about to light
      // as a near miss.
      const since = age > 1.5 * beat ? age - 2 * beat : age
      best = Math.max(best, Math.min(since, beat + overlap - 20 - since) - 20 * Math.max(0, wide))
    }
    return best
  }
  return value(-1) >= value(1) ? 'left' : 'right'
}

const bankLine = (side: string): [string, string] => ['Memory banks', 'Jump ' + side + ' for the next light']

// The memory bank call. Crossing over to obey it costs forward speed, so it
// has to stand from the approach until 07 lands or lets the light go by.
type Call = { z: number; line: [string, string]; until: number; settled: boolean; next?: 'left' | 'right' }
const calls = new WeakMap<Game, Call>()

// Rows come up faster than a new call can be read. Once 07 is over the side it
// was sent to, say which way the jump after this one goes.
function preview(g: Game, call: Call): [string, string] | undefined {
  const { p, v } = g
  if (call.next) return ['Memory banks', 'Land, then jump ' + call.next]
  if (v.y > 4) return
  const { x: middle } = g.course.arena
  const banks = [...g.course.mechs.values()].filter((s) => s.mech!.kind === 'bank')
  const row = banks.find((s) => s.z === call.z)
  if (!row) return
  const fall = 1.24 * gravity
  const drop = Math.max(0, p.y - row.y + Math.max(0, v.y) ** 2 / (2 * gravity))
  const down = Math.min(0, v.y)
  const air = Math.max(0, v.y) / gravity + (down + Math.sqrt(down ** 2 + 2 * fall * drop)) / fall
  const z = p.z + v.z * air
  const under = banks.find((s) => Math.abs(s.z - z) < s.d! / 2 + 0.3 && Math.abs(s.x - p.x) < s.w! / 2 + 0.3)
  if (!under || Math.sign(under.x - middle) !== (call.line[1].includes('left') ? -1 : 1)) return
  const lip = under.z + under.d! / 2
  if (!banks.some((s) => s.z > lip && s.z < lip + 10)) return
  const run = Math.max(0, lip - 1.2 - z)
  const pace = Math.max(speed, Math.hypot(v.x, v.z))
  const lands = g.tick + Math.round(HZ * (air + run / pace + jumpTime()))
  // How far the light on each side is from going out or coming on.
  const margin = (side: number) => {
    const s = banks.find((q) => q.z > lip && Math.sign(q.x - middle) === side)!
    const age = bankAge((s.mech as { phase: number }).phase, lands)
    const since = age > 1.5 * beat ? age - 2 * beat : age
    return Math.min(since, beat + overlap - since)
  }
  call.next = margin(-1) >= margin(1) ? 'left' : 'right'
  return ['Memory banks', 'Land, then jump ' + call.next]
}

export function briefing(
  g: Game,
  gather: string,
  jumpSoon = false,
  lineUp = false,
): [string, string] | undefined {
  if (g.boss.active || g.tunnel || g.glide || g.ride || !g.tick) return
  const { p } = g
  if (g.chase.active) return
  if (!g.crew.active && !g.crew.shot) {
    for (const pad of g.course.stations) {
      const ahead = pad.z - p.z
      if (
        ahead > 27 ||
        ahead < -11 ||
        Math.abs(p.y - pad.y) > 5 ||
        Math.abs(p.x - pad.x) > 9 ||
        !g.crew.available(pad, g)
      )
        continue
      const title = crewNames[pad.kind]
      if (ahead >= 0) {
        if (pad.kind === 'beam') return [title, 'Tap ' + gather + ' on gold to break the wall']
        if (liftingBridge(pad)) return [title, 'Tap ' + gather + ' on cyan · Ride the steps up']
        if (pad.kind === 'runners') return [title, 'Hit the pad to send out threads']
        return [title, 'Step on the pad and tap ' + gather]
      }
      if (pad.kind === 'bridge' && g.ground === pad.deck)
        return [title, 'Back to the cyan pad, then tap ' + gather]
    }
  }
  const { foes } = g.encounters
  const gate = g.course.syncs.find((s) => foes.armed.has(s.id) && !foes.opened.has(s.id) && inRoom(s, p))
  if (gate?.captain) return
  if (gate?.destructible) {
    if (g.crew.active?.kind === 'beam' || g.crew.shot) return
    if (g.coherence.popReady && gate.z - p.z <= g.blastRadius)
      return ['Warp Pop', gather === 'Gather' ? 'Tap Blast to break the wall' : 'Spread to break the wall']
    return ['Break the wall', 'Charge a Warp Pop up close']
  }
  if (g.level === 'hopper' && g.ground === 'hub0')
    return ['Ticket hall', 'Dodge the train and stomp its roof']
  if (g.level === 'kepler' && g.ground === 'neve')
    return ['Cornice', 'Vault left or steer into the ice chute']
  if (g.level === 'turing' && g.ground === 'hub0')
    return ['Iris bridge', 'Left for folding wings · Right for tiles']
  if (g.level === 'blackwell' && g.ground === 'hub0')
    return ['Gravity well', 'Left coil to orbit · Dive straight ahead']
  if (
    (g.level === 'ampere' && g.ground === 'sector0Gallery' && foes.opened.has('castingWall')) ||
    (g.level === 'blackwell' && g.ground === 'sector1Gallery' && foes.opened.has('gravitySeal')) ||
    (g.ground === 'sector1Shutter' && g.encounters.foes.opened.has('gravitySeal'))
  )
    return ['Split track', 'Jump at the gold arrows or take either side']
  if (g.level === 'ada' && g.ground === 'sector0')
    return ['Prism lock', 'Leap left for the roof · Cut right below']
  if (g.level === 'hopper') {
    if (g.ground === 'join1') return ['Clock express', 'Board the rear car straight ahead']
    if (g.ground === 'expressRear') return ['Clock express', 'Jump right from the gold arrows']
    if (g.ground === 'stationClock') return ['Clock express', 'Jump left to catch the front car']
  }
  if (g.level === 'volta') {
    if (g.ground === 'join2') return ['Canopy', 'Run onto the right coil to grow flowers']
    if (g.canopyRow >= 0 && g.canopyRow < 7 && g.canopyRow % 2 === 0)
      return ['Canopy', 'Aim for either opening flower']
    if (g.canopyRow === 7) return ['Canopy', 'Left for the seed pod · Center to drop']
    if (g.canopyRow >= 0 && g.canopyRow < 7) return ['Canopy', 'Steer back to the middle flower']
  }
  if (g.level === 'tesla') {
    if (g.ground === 'bus' && g.drainingCoherence && g.coherence.popReady && p.z < 67)
      return ['Warp Pop', gather === 'Gather' ? 'Tap Blast for speed' : 'Spread for speed']
    const patrol = g.encounters.bots[0]
    if ((g.ground === 'byte' || g.ground === 'runout') && patrol && !patrol.dead && p.z < patrol.p.z)
      return g.gathering
        ? ['Warp Pop', (gather === 'Gather' ? 'Blast' : 'Spread') + ' when the bot lights up']
        : [gather, 'Gather to charge Warp Pop']
  }
  if (g.level === 'ampere') {
    if (g.ground === 'hub0') return ['Feed belt', 'Pink block on the left · Ram both guards']
    if (g.ground === 'join1' || g.ground === 'anvilRest')
      return ['Stamping press', 'Gather now · Pop when the plates glow']
    if (g.ground.startsWith('stamp') && g.v.z < 1)
      return ['Stamping press', 'Ride the plate up or jump the lip']
    const pad = g.course.terrain.find((s) => s.id === 'ampLaunch')!
    const lip = pad.z - pad.d! / 2
    if (g.bounce === 1) {
      const target = g.course.terrain.find((s) => s.id === 'ampCatch')!
      return ['Double bounce', p.x < target.x - 1 ? 'Steer right onto the next coil' : 'Ease off the turn']
    }
    if (p.z > lip - 17 && p.z <= lip && p.y >= pad.y - 0.3) return ['Double bounce', 'Run onto the left coil']
    if (g.bounce === 2 && g.v.y > -6) return ['Double bounce', 'Left for more rings']
  }
  if (g.level === 'rubin') {
    if (g.ground === g.course.crossing) return ['Maglev crossing', 'Board the train on the right']
    if (g.ground === 'metroA') return ['Maglev crossing', 'Jump left from the far edge']
    if (g.ground === 'metroB') return ['Maglev crossing', 'Jump right from the far edge']
    if (g.ground === 'metroC') return ['Maglev crossing', 'Keep left on this roof']
  }
  if (g.level === 'fermi') {
    if (g.ground === 'pinA') return ['Organ pipes', 'Strike the right drum to lift the keys']
    if (g.ground === 'chord')
      return [
        'Organ pipes',
        g.lanes < 32 ? 'Gather · Play three keys to wake eight' : 'Spread + Jump to vault the keys',
      ]
    if (g.ground === g.course.crossing) return ['Drum break', 'Jump to either drum']
    if (g.ground === 'tomL' || g.ground === 'tomR')
      return ['Drum break', 'Jump to the center before it drops']
    if (g.ground === 'kick') return ['Drum break', 'Left for more rings']
    if (g.ground === 'snareL' || g.ground === 'snareR') return ['Drum break', 'Jump to the gold deck']
  }
  if (g.level === 'maxwell') {
    if (g.ground === g.course.crossing) return ['Freight express', 'Run between the mint stripes']
    if (g.link && g.nextBank)
      return ['Freight express', g.nextBank.side > 0 ? 'Lean right to boost' : 'Lean left to boost']
    if (g.link) return ['Freight express', 'Aim for the landing ring']
  }
  if (g.level === 'pascal') {
    if (g.ground === 'join1') return ['Winch house', 'Climb left or fire from the right']
    if (g.ground === 'winding') return ['Counterweights', 'Left hook skips the moving steps']
    for (const i of towerPistons) {
      if (g.ground === 'girder' + i) return ['Girder', 'Jump back toward the tower']
      if (g.ground !== 'piston' + i) continue
      const piston = g.lifts[i]
      if (onShoe(piston, p, i) && shoeReady(piston, pistonBase(i)))
        return ['Double lift', 'Hold Jump to skip a floor']
      return ['Double lift', 'Jump from gold at the top or step out']
    }
    if (g.ground === g.course.crossing) return ['Sky crane', 'Jump from the edge onto the cargo']
    if (g.ground === 'skyCrane') {
      const start = g.course.terrain.find((s) => s.id === g.course.crossing)!
      const load = g.lifts.find((s) => s.id === 'skyCrane')!
      return [
        'Sky crane',
        canRelease(load.z - start.z - boarding) ? 'Jump forward to either dock' : 'Right for more rings',
      ]
    }
  }
  if (g.level === 'ada') {
    if (g.ground === 'join2') return ['Clock tower', 'Jump in Gather · Spread early to bridge']
    if (g.ground === 'k0x2') return ['Reflection', 'Jump in Spread · Gather early to bridge']
    if (g.ground === 'k0x1' || g.ground === 'k0x3')
      return ['Rooftops', g.machines.hands[g.ground] ? 'Run across the lit bridges' : 'Jump the two gaps']
    if (g.ground === g.course.crossing) return ['Binary stars', 'Jump onto the first orbit']
    if (g.ground.startsWith('orbit')) {
      const hub = g.course.terrain.find((s) => s.id === g.course.crossing)!
      const disc = g.lifts.find((s) => s.id === g.ground)!
      if (aligned(disc, hub))
        return ['Binary stars', secondStar(disc.id) ? 'Jump to the exit!' : 'Jump to the next orbit!']
      return ['Binary stars', 'Jump when the rim turns mint']
    }
  }
  // Masks first: the wrong formation drops straight through the deck.
  for (const s of g.course.mechs.values()) {
    const m = s.mech!
    if (m.kind !== 'mask') continue
    const front = s.z - s.d! / 2 - p.z
    if (front > 9 || front < -s.d! + 2) continue
    if (masked(m.when, g.gathering ? 1 : 0)) {
      const action = m.when === 'gather' ? 'Gather' : 'Spread'
      const deck = m.when === 'gather' ? 'mint decks' : 'pink decks'
      if (gather === 'Gather') return [action, 'For ' + deck]
      return [gather, action + ' for ' + deck]
    }
    if (front < -2) return
  }
  if (gate) {
    const rest = foes.list.filter((f) => !f.dead && f.spec.wave === gate.id)
    if (g.tick - foes.armed.get(gate.id)! > popOffer) return ['Sync barrier', 'Warp Pop to clear the room']
    if (!rest.length) return ['Sync barrier', 'One more incoming']
    // Reaching the fight comes first while there is still a gap to line up for.
    const deck = lineUp ? g.tops.find((s) => s.id === g.ground && s.w) : undefined
    if (deck && rest.every((f) => f.p.z > deck.z + deck.d! / 2)) return
    const target = rest.reduce<(typeof rest)[number] | undefined>(
      (near, f) =>
        !near || Math.hypot(f.p.x - p.x, f.p.z - p.z) < Math.hypot(near.p.x - p.x, near.p.z - p.z) ? f : near,
      undefined,
    )
    if (target && target.p.z >= p.z - 3) {
      if (target.kind === 'interrupt') return chargeHint(target.state, gather, g.gathering)
      const [name, counter] = foeNames[target.kind]
      return [name + ' · ' + rest.length + ' left', counterFor(g, target.kind, gather, true)]
    }
    const count = rest.length + (rest.length === 1 ? ' bot' : ' bots')
    return [
      'Sync barrier',
      'Clear ' + count + (rest.every((f) => f.p.z < p.z - 3) ? ' behind you' : ' to open'),
    ]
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
      if (g.armored) continue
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
    if (f.kind === 'interrupt') {
      line = chargeHint(f.state, gather, g.gathering)
      continue
    }
    const [name, counter] = foeNames[f.kind]
    if (f.kind === 'miss') {
      const under = g.course.terrain.find((s) => s.id === g.ground) ?? g.lifts.find((s) => s.id === g.ground)
      if ((under && (under.w ?? under.r * 2) < 8) || (!under && g.landingVote?.risk)) {
        line = [name, 'Gather for the narrow landing']
        continue
      }
    }
    line = [name, counterFor(g, f.kind, gather)]
  }
  if (line && !jumpSoon && nearest < 6) return line
  if (!jumpSoon && !g.breakers.hint) {
    if (
      g.course.gates.some(
        (q) => q.z > p.z && q.z - p.z < 12 && Math.abs(q.y - p.y) < 2 && Math.abs(q.x - p.x) < 6,
      )
    )
      return ['Amber lane', 'Gather here to protect 4 threads']
  }

  if (p.z < 2) return
  const call = calls.get(g)
  // Anyone waiting for the light gets a live call. It sticks once they run.
  const moving = Math.hypot(g.v.x, g.v.z) > 5
  if (
    call &&
    Math.abs(call.z - p.z) < 20 &&
    (g.ground ? moving && g.tick < call.until && call.z > p.z + 3 : call.z > p.z - 14)
  ) {
    // The exact takeoff settles which row 07 reaches. Correct the call once.
    if (!g.ground && !call.settled) {
      call.settled = true
      const first = [...g.course.mechs.values()].find((s) => s.mech!.kind === 'bank' && s.z === call.z)
      if (first && g.v.y > 0) call.line = bankLine(bankSide(g, first))
    }
    return (!g.ground && preview(g, call)) || call.line
  }
  calls.delete(g)
  for (const s of g.course.mechs.values()) {
    if (s.r) continue
    const front = s.z - s.d! / 2 - p.z
    if (front > (s.mech!.kind === 'bank' ? 18 : 11) || front < 0) continue
    if (s.mech!.kind === 'bank') {
      // Keep the word given in the air for the jump after landing.
      const line = bankLine(call?.next ?? bankSide(g, s))
      if (g.ground) {
        const pace = Math.max(speed, Math.hypot(g.v.x, g.v.z))
        calls.set(g, { z: s.z, line, until: g.tick + (HZ * front) / pace + 60, settled: false })
      }
      return line
    }
    if (s.mech!.kind === 'cache' && g.level === 'kepler') return ['Cache lines', 'Tap jump for a short hop']
    if (!jumpSoon && s.mech!.kind === 'cache') return ['Cache lines', 'One use · Keep moving']
  }
  if (!jumpSoon) return line
}
