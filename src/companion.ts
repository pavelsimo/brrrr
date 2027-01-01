import { HZ } from './course.ts'
import type { Level } from './levels.ts'
import type { Game } from './sim.ts'
import type { Style } from './panic.ts'
import { foeNames } from './briefing.ts'
import type { Foe, FoeKind } from './foes.ts'

const greetings: Record<Level, string> = {
  hopper: 'Hey, 07! Let’s wake the crew!',
  volta: 'See those coils? They’re springs!',
  ampere: 'Jump when the carriers line up!',
  blackwell: 'Race you to the top, 07!',
  kepler: 'Ice slides! Can we go first?',
  maxwell: 'Ride the water blocks, 07!',
  pascal: 'Those pistons go all the way up!',
  turing: 'The pads grow. Watch their edges!',
  tesla: 'Mirage cut the power. Rings wake four!',
  fermi: 'Play all three moving keys!',
  ada: 'Gather goes left. Spread goes right!',
  rubin: 'Spot the gold rail on the left?',
}

// Keep the power-up, first miss and second miss distinct. The boss HUD
// still handles split-second cues, so 08 can talk about the bigger pattern.
const bosses: Record<Level, [string, string, string]> = {
  hopper: [
    'Deadlock! Stomp the cyan eye!',
    'Gold springs bounce us onto the eye!',
    'Jump before the slam. Stomp the eye!',
  ],
  volta: [
    'Gather the orb. Spread to fire!',
    'Gather as the orb reaches us!',
    'Gather to catch. Spread to fire!',
  ],
  ampere: [
    'Step on pink and ram the fists!',
    'Parry the hammer to forge a block!',
    'Use the forge. Sprint into a fist!',
  ],
  blackwell: [
    'Lure the beam to a gold tower!',
    'It tracks us onto the towers!',
    'Stand by gold. Run when it locks red!',
  ],
  kepler: [
    'Gather and skate through blue fans!',
    'Skate clear of the red circle!',
    'Gather through blue to clear the guard!',
  ],
  maxwell: [
    'Jump the blue wave as it reaches us!',
    'Tap Gather when the vent erupts!',
    'Jump just before the wave hits!',
  ],
  pascal: [
    'Ride the piston into the eye!',
    'That piston reaches the eye!',
    'Ride the piston. Steer forward!',
  ],
  turing: [
    'Jump at the moth with the mint badge!',
    'Keep your eye on the crown.',
    'Track it through the swap, then jump!',
  ],
  tesla: [
    'Gather inside the mint fan until it fills!',
    'Stay inside the mint ring.',
    'Gather and hold still in mint!',
  ],
  fermi: [
    'Spread and sprint through gold keys!',
    'It needs a running start.',
    'Spread and sprint through gold!',
  ],
  ada: [
    'Mirage! Jump for gold. Gather for mint!',
    'Jump high or gather on the ground!',
    'Jump for gold. Gather for mint!',
  ],
  rubin: [
    'Jump through gold. Gather for mint!',
    'Gold hoops are up high.',
    'Line up. Jump as gold reaches you!',
  ],
}

function tactic(g: Game, direct: boolean) {
  const b = g.boss
  if (b.sealed)
    return b.waves === 1 ? 'Jump the ring to open the fan!' : b.waves + ' rings! Jump or parry each one!'
  if (g.hopper && b.hits === 1)
    return direct ? 'Run at the sweep. Gather on impact!' : 'It sweeps in from the side!'
  if (g.hopper && b.hits === 2)
    return direct ? 'Chase the dive. Jump the wave!' : 'The eye lands across the deck!'
  if (g.level === 'ampere' && b.hits === 2)
    return direct ? 'Use the forge and ram the visor!' : 'The visor’s down. Our turn!'
  if (g.level === 'rubin' && b.hits === 1)
    return direct ? 'Stay down. Gather through mint!' : 'That mint hoop is much lower!'
  if (b.crossfire) return direct ? 'Jump where the waves cross!' : 'Warp Pop at the center valve!'
  return bosses[g.level][direct ? 2 : 1]
}

// The second act swaps the rules, so 08 names the new game once.
const panics: Record<Style, string> = {
  wave: 'It called for backup! Clear them out!',
  stampede: 'Let that bull hit the fans for us!',
  relay: 'Grab the Turbo Fans! Jump for gold!',
  breakpoints: 'Stomp or Warp Pop when it turns mint!',
}

const reactions: Record<string, string> = {
  chase: 'Follow the rings. Just steer!',
  outrun: 'Ha! Compute wins this time!',
  sync: 'Gate open! We’ve got backup!',
  sidestep: 'Smooth! It never touched you.',
  overheat: 'Too hot! Spread to save the crew!',
  recover: 'I’m still with you, 07.',
  regroup: 'There you are! I counted twice.',
  exit: 'NVLink! Usually only data rides that.',
  coalesce: 'All 32 on that tiny deck?!',
  shuffle: 'Nice swap! That’s a warp shuffle.',
  snatch: 'Stomp Collectors to save our friends!',
  hit: 'Try bouncing off the next one!',
  shared: 'Shared memory caught us!',
  breaker: 'Remember that move for the boss!',
  rail: 'I could ride these rails all day!',
}

// Read only 07’s run. A racing 08 can be a whole section ahead.
export class Companion {
  private seen = new Set<string>()
  private until = 0
  private expires = 0
  defer(g: Game) {
    if (this.until > g.tick && this.until < this.expires && !g.boss.active) this.until++
  }
  private line = ''
  // What the line is about. It ends with its subject.
  private about?: (g: Game) => boolean
  private style?: Style
  private misses = 0
  private hits = 0
  private attempts = 0
  private lastProgress = 0
  private retry: boolean

  constructor(retry = false) {
    this.retry = retry
  }

  private say(g: Game, id: string, line: string, about?: (g: Game) => boolean) {
    this.seen.add(id)
    this.line = line
    this.about = about
    this.expires = g.tick + HZ * 5
    this.until = g.tick + Math.round(HZ * (line.length > 30 ? 3 : 2.5))
  }

  private near(g: Game, f: Foe, reach: number) {
    if (f.dead || Math.abs(f.p.y - g.p.y) > 4 || (!g.boss.active && f.p.z < g.p.z - 2)) return false
    return Math.hypot(f.p.x - g.p.x, f.p.z - g.p.z) < reach
  }
  private enemy(g: Game) {
    let closest = 21
    let advice: FoeKind | undefined
    for (const f of g.encounters.foes.list) {
      if (f.spec.captain || f.spec.escort || !this.near(g, f, closest)) continue
      closest = Math.hypot(f.p.x - g.p.x, f.p.z - g.p.z)
      advice = f.kind
    }
    if (!advice || this.seen.has(advice)) return
    const [name, move] = foeNames[advice]
    this.say(
      g,
      advice,
      advice === 'miss' ? 'Warp Pop can clear the swarm!' : name + '! ' + move.replace('{gather}', 'Gather'),
      (g) => g.encounters.foes.list.some((f) => f.kind === advice && this.near(g, f, 26)),
    )
  }

  update(g: Game) {
    const b = g.boss
    if (b.defeated) {
      if (!this.seen.has('win') && b.contactAge >= 0)
        this.say(
          g,
          'win',
          g.hopper
            ? 'We did it! No reboot!'
            : g.level === 'ada'
              ? 'Mirage is down! The cities are safe!'
              : 'We did it, 07! To the gate!',
        )
      return
    }
    if (b.active) {
      for (const { type } of g.events) {
        if (type === 'overdrive') {
          this.hits = b.hits
          this.attempts = b.attempts
          this.misses = 0
          this.lastProgress = b.age
          this.say(g, type, tactic(g, true))
        }
      }
      if (b.act === 2) {
        const panic = b.panic!
        if (panic.style !== this.style && !panic.done) {
          this.style = panic.style
          const key = 'panic-' + this.style
          this.until = 0
          if (!this.seen.has(key)) {
            let line = panics[this.style]
            if (g.hammer && this.style === 'wave') line = 'Gather till gold. Spread for a hammer!'
            if (g.level === 'volta') line = 'Dodge the guards! Grab the Turbo Fans!'
            if (g.level === 'ampere') line = 'Warp Pop the guards and the mint fan!'
            if (g.level === 'fermi' && this.style === 'relay') line = 'Sidestep! Jump for the Turbo Fan!'
            this.say(g, key, line)
          }
        } else if (panic.style === 'wave' && g.tick >= this.until) this.enemy(g)
        return
      }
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
    if (!g.chase.active) this.enemy(g)
    if (this.until > g.tick) return
    for (const { type, value } of g.events) {
      if (type === 'ambush' && value) {
        this.say(g, 'captain', 'Three gold plates! Let’s knock them off!')
        return
      }
      if (this.seen.has(type)) continue
      let line = reactions[type]
      if (type === 'ambush') {
        if (g.level === 'ada') line = 'Two guns up high! Send the shots back!'
        else if (g.level === 'rubin') line = 'Beam it or Warp Pop up close!'
        else line = 'Hold on! Clear the guards to leave early!'
      }
      if (type === 'sync' && g.level === 'hopper') line = 'Cyan pad! Let’s ride those steps up!'
      if (type === 'sync' && g.level === 'ada' && g.encounters.foes.opened.has('prismLock'))
        line = 'We broke through! Here comes Prismfang!'
      if (type === 'exit' && g.course.tunnel?.kind === 'orbit') line = 'NVLink! Beat you to the last switch!'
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
      this.say(
        g,
        'charge',
        'Spread before we lose a thread!',
        (g) => g.drainingCoherence && g.coherence.stage === 'critical',
      )
    else if (g.halfpipe.enabled && !this.seen.has('fork') && g.ground === 'dispatch')
      this.say(
        g,
        'fork',
        g.splitRoute && !g.splitUsed && g.lanes > 1 && g.p.z < g.splitRoute.pad.z + g.splitRoute.pad.d / 2
          ? 'Twin arrows on the right! Let’s split!'
          : {
              wide: 'Left bank, then right! Follow the gold.',
              carve: 'Purple halfpipe! Ride the gold strips!',
              slalom: 'Dodge the bots! Cross between strips.',
              sweep: 'Stay on the gold bank past the bot!',
              rollers: 'Purple halfpipe! Ride the gold strips!',
              wall: 'Hold right! Ride high above the bot.',
              rhythm: 'Jump on the lit keys! Land on gold.',
              stairs: 'Climb both shelves on the left!',
            }[g.halfpipe.style],
        (g) => (g.ground || g.anchor.id) === 'dispatch',
      )
  }

  message(g: Game, racing: boolean) {
    if (g.boss.charging) return bosses[g.level][0]
    if (g.tick < this.until && (this.about?.(g) ?? true)) return this.line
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
