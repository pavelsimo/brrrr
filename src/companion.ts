import { HZ } from './course.ts'
import type { Level } from './levels.ts'
import type { Game } from './sim.ts'
import { styles, type Style } from './panic.ts'

const greetings: Record<Level, string> = {
  hopper: 'Hey, 07! Let’s wake the crew!',
  volta: 'See those coils? They’re springs!',
  ampere: 'Gather on orange. We’ll hitch a ride!',
  blackwell: 'Race you to the top, 07!',
  kepler: 'Ice slides! Can we go first?',
  maxwell: 'We’re hopping freight trains!',
  pascal: 'Those pistons go all the way up!',
  turing: 'The pads grow. Watch their edges!',
  tesla: 'Rings wake four of us!',
  fermi: 'Spread on gold. All keys at once!',
  ada: 'Gather goes left. Spread goes right!',
  rubin: 'Spot the gold rail on the left?',
}

// Keep the power-up, first miss and second miss distinct. The boss HUD
// still handles split-second cues, so 08 can talk about the bigger pattern.
const bosses: Record<Level, [string, string, string]> = {
  hopper: [
    'Deadlock! Can we just reboot?',
    'See the eye flash cyan?',
    'Jump before the slam. Stomp the eye!',
  ],
  volta: ['That orb is coming right at us!', 'I bet we can catch it.', 'Gather to catch. Spread to fire!'],
  ampere: [
    'We’re going to need bigger feet.',
    'The pink Thread Block comes back!',
    'Grab pink. Sprint into a fist!',
  ],
  blackwell: [
    'Uh, 07? We’re the target.',
    'It tracks us onto the towers!',
    'Stand by gold. Run when it locks red!',
  ],
  kepler: ['I left my skates at home.', 'Blue crystals look safe to me.', 'Gather and skate through blue!'],
  maxwell: [
    'Is it getting hot in here?',
    'That wall sweeps across the deck!',
    'Jump just before the wall hits!',
  ],
  pascal: ['How do we get up there?', 'That piston reaches the eye!', 'Ride the piston. Steer forward!'],
  turing: ['Three moths. One crown.', 'Keep your eye on the crown.', 'Track it through the swap, then jump!'],
  tesla: ['One socket for all of us?', 'Stay inside the mint ring.', 'Gather and hold still in mint!'],
  fermi: ['Race you to the gold key!', 'It needs a running start.', 'Spread and sprint through gold!'],
  ada: ['Two colors. Two tricks.', 'Check the height of the prism.', 'Jump for gold. Gather for mint!'],
  rubin: ['Those hoops are aiming at us!', 'Gold hoops are up high.', 'Line up. Jump as gold reaches you!'],
}

function tactic(g: Game, direct: boolean) {
  const b = g.boss
  if (g.hopper && b.hits === 1)
    return direct ? 'Run at the sweep. Gather on impact!' : 'It sweeps in from the side!'
  if (g.hopper && b.hits === 2)
    return direct ? 'Chase the dive. Jump the wave!' : 'The eye lands across the deck!'
  if (g.level === 'ampere' && b.hits === 2)
    return direct ? 'Grab pink and ram the visor!' : 'The visor’s down. Our turn!'
  if (g.level === 'rubin' && b.hits === 1)
    return direct ? 'Stay down. Gather through mint!' : 'That mint hoop is much lower!'
  if (b.crossfire) return direct ? 'Jump where the walls cross!' : 'Two walls this time, 07!'
  return bosses[g.level][direct ? 2 : 1]
}

// The second act swaps the rules, so 08 names the new game once.
const panics: Record<Style, string> = {
  wave: 'It called for backup! Clear them out!',
  stampede: 'Let that bull hit the cores for us!',
  rally: 'Gather on amber. Spread after each hit!',
  breakpoints: 'Stomp the core when it turns mint!',
}

const reactions: Record<string, string> = {
  chase: 'The Memory Wall! Run, run, run!',
  outrun: 'Ha! Compute wins this time!',
  ambush: 'A barrier! Nobody leaves till we’re done.',
  sync: 'Everyone’s arrived. Barrier’s down!',
  sidestep: 'Smooth! It never touched you.',
  warpPop: 'WARP POP! Feel that surge!',
  overheat: 'Whoa, too hot! Spread before redline!',
  recover: 'I’m still with you, 07.',
  regroup: 'There you are! I counted twice.',
  exit: 'NVLink! Usually only data rides that.',
  coalesce: 'All 32 on that tiny deck?!',
  shuffle: 'Nice swap! That’s a warp shuffle.',
  snatch: 'Stomp Collectors to save our friends!',
  hit: 'Try bouncing off the next one!',
  shared: 'Shared memory caught us!',
  breaker: 'Remember that move for the boss!',
  slipstream: 'We’re surfing a CUDA stream!',
  rail: 'I could ride these rails all day!',
}

// Read only 07’s run. A racing 08 can be a whole section ahead.
export class Companion {
  private seen = new Set<string>()
  private until = 0
  private line = ''
  private misses = 0
  private hits = 0
  private attempts = 0
  private lastProgress = 0
  private retry: boolean

  constructor(retry = false) {
    this.retry = retry
  }

  private say(g: Game, id: string, line: string) {
    this.seen.add(id)
    this.line = line
    this.until = g.tick + Math.round(HZ * (line.length > 30 ? 3 : 2.5))
  }

  update(g: Game) {
    const b = g.boss
    if (b.defeated) {
      if (!this.seen.has('win') && b.contactAge >= 0)
        this.say(g, 'win', g.hopper ? 'We did it! No reboot!' : 'We did it, 07! To the gate!')
      return
    }
    if (b.active) {
      for (const { type } of g.events) {
        if (type === 'panic') this.say(g, type, panics[styles[g.level]])
        if (type === 'overdrive') {
          this.hits = b.hits
          this.attempts = b.attempts
          this.misses = 0
          this.lastProgress = b.age
          this.say(g, type, 'It’s overclocking! Finish it, 07!')
        }
      }
      if (b.act === 2) return
      if (b.charging || this.hits !== b.hits) {
        this.hits = b.hits
        this.misses = 0
        this.lastProgress = b.age
        this.until = 0
      }
      // The skating and ramming fights have no discrete retries.
      const continuous = g.level === 'ampere' || g.level === 'kepler'
      if (b.attempts !== this.attempts || (continuous && b.age - this.lastProgress >= 8 * HZ)) {
        this.attempts = b.attempts
        this.lastProgress = b.age
        this.misses++
        if (this.misses <= 2) this.say(g, 'boss', tactic(g, this.misses === 2))
      }
      return
    }
    if (g.ascending || g.tunnel || g.overclock || g.split || g.glide) {
      this.until = 0
      return
    }
    // Leave room to read, then a short silence. Drop incidental reactions
    // instead of queuing up out-of-date advice after a busy stretch.
    if (g.tick < 2 * HZ || (this.until && g.tick < this.until + HZ * 1.5)) return
    for (const { type } of g.events) {
      if (this.seen.has(type)) continue
      let line = reactions[type]
      if (type === 'exit' && g.course.tunnel?.name === 'InfiniBand')
        line = 'InfiniBand! Beat you to the switch!'
      if (type === 'wake' && g.lanes === 32) line = 'All 32! Now that’s a warp.'
      if (type === 'dock' && g.shared) line = 'Shared memory! Four saves in the bank.'
      if (line) {
        this.say(g, type, line)
        return
      }
    }
    if (
      g.level !== 'tesla' &&
      !this.seen.has('rings') &&
      g.tick < 4 * HZ &&
      g.awake > 4 &&
      g.awake < 32 &&
      !this.retry
    )
      this.say(g, 'rings', 'Each ring wakes four more of us!')
    else if (!this.seen.has('charge') && g.ground && g.drainingCoherence && g.coherence.stage === 'critical')
      this.say(g, 'charge', 'Spread when it’s safe to recharge!')
    else if (!this.seen.has('fork') && g.ground === 'dispatch')
      this.say(
        g,
        'fork',
        g.splitRoute && !g.splitUsed && g.lanes > 1
          ? 'Twin arrows on the left! Let’s split!'
          : 'Purple halfpipe! Ride the gold strips!',
      )
  }

  message(g: Game, racing: boolean) {
    if (g.boss.charging) return bosses[g.level][0]
    if (g.tick < this.until) return this.line
    if (
      !g.boss.entered &&
      !g.tunnel &&
      !g.glide &&
      !g.overclock &&
      g.tick < HZ * 2 &&
      (g.level !== 'tesla' || g.p.z < 5)
    )
      return racing
        ? 'I know the way! Race you, 07!'
        : this.retry
          ? 'Let’s give it another go!'
          : greetings[g.level]
  }
}
