import { socketCharge, socketRadius } from './boss.ts'
import { shoeOffset, towerPistons } from './city-machines.ts'
import { ringCredits } from './crystals.ts'
import { HZ, type Point, type Surface } from './course.ts'
import type { Game } from './sim.ts'
import { section } from './slides.ts'

const instructions = {
  eye: 'Stomp the gold eye',
  charge: 'Gather to catch the blue spark',
  ram: 'Spread and ram at speed',
  lock: 'Line up the sight, then dodge',
  crystal: 'Gather through the crystal',
  wave: 'Jump the coolant surge',
  rise: 'Jump through the high eye',
  crown: 'Tag the crowned moth',
  high: 'Jump through gold',
  low: 'Gather through mint',
  socket: 'Stay gathered inside mint',
}
export type Counter = keyof typeof instructions

// Give each new traversal mechanic a clear first landing. Repeat the boss
// counter on later approaches, away from ring centres and flight pads.
function placements(g: Game) {
  const targets: Breaker[] = []
  function set(kind: Counter, id: string, dz = 0, dx = 0) {
    const lift = g.lifts.findIndex((s) => s.id === id)
    const slide = g.course.slides?.find((s) => s.id === id)
    const surface = slide
      ? section(slide, slide.z + dz)
      : (g.lifts[lift] ?? g.course.terrain.find((s) => s.id === id)!)
    // The banking lifts a crystal on the racing line above the chute centre.
    if (slide && dx) surface.y = section(slide, surface.z, surface.x + dx).y
    targets.push(new Breaker(kind, surface, lift, dx, slide ? 0 : dz, targets.length))
  }
  switch (g.level) {
    case 'hopper':
      set('eye', 'link', -2.7)
      set('eye', 'link2', -2.7, 1.15)
      // The shuttle carries the crew to the left half of this landing.
      // Stomp here or take the wide right bend past the Collector.
      set('eye', 'bank', -1, -3)
      set('eye', 'join1', -5)
      break
    case 'volta':
      set('charge', 'fuse', 5.5)
      set('charge', 'sprint', 5)
      // Carry the spark down from the socket, release on the earth deck.
      set('charge', 'earth', -4, -3)
      // Catch the live bud on the way down and throw the spark on the rebound.
      set('charge', 'bloom5R', 3)
      break
    case 'ampere':
      set('ram', 'forge', 4, 2.6)
      set('ram', 'feedBelt', 12, -2)
      break
    case 'blackwell':
      set('lock', 'sprint', -2)
      set('lock', 'join1', -4)
      break
    case 'kepler':
      set('crystal', 'slide3', 4)
      set('crystal', 'slide5', 12, 2)
      set('crystal', 'slideCrevasse', 28.5)
      set('crystal', 'join1', -4)
      break
    case 'maxwell':
      set('wave', 'ferry3', 2)
      set('wave', 'ferry6', 0, -2)
      set('wave', 'join1', -4)
      break
    case 'pascal':
      // The middle tower teaches the same rising hit on the single lift.
      for (const i of towerPistons) set('rise', 'piston' + i, 4, i === 6 ? 0 : shoeOffset(i))
      set('rise', 'jackD', 4)
      break
    case 'turing':
      set('crown', 'pulse2')
      set('crown', 'bank4')
      set('crown', 'reset')
      break
    case 'tesla':
      set('low', 'word2', 3)
      set('low', 'byte', 3)
      set('socket', 'k2x0')
      break
    case 'fermi':
      set('ram', 'treble', -4)
      set('ram', 'chord', -4, 2)
      set('ram', 'octave', -4)
      break
    case 'ada':
      set('high', 'rose', -4)
      set('low', 'dawn', 4)
      set('high', 'merge', -5, 5)
      set('low', 'dispatch', -3)
      break
    case 'rubin':
      set('high', 'valley', -3)
      set('low', 'launch', 1, -2)
      set('high', 'join2', -4)
  }
  return targets
}

export class Breaker {
  kind: Counter
  base: Point
  p: Point
  lift: number
  side: number
  index: number
  hit = -1
  bumped = -1
  caught = -1
  lock?: Point
  started = -1
  chargeTicks = 0
  constructor(kind: Counter, surface: Surface, lift: number, side: number, offset: number, index: number) {
    this.kind = kind
    this.side = side
    this.index = index
    this.lift = lift
    this.base = { x: surface.x + side, y: surface.y, z: surface.z + offset }
    this.p = { ...this.base }
  }

  get hint() {
    if (this.kind === 'charge' && this.caught >= 0) return 'Spread to fire'
    if (this.kind === 'lock' && this.lock) return 'Dodge away!'
    return instructions[this.kind]
  }

  // The crowned moth switches lanes once, leaving a stable final approach.
  wing(side: number, tick: number) {
    const u = Math.min(1, this.started < 0 ? 0 : (tick - this.started) / 70)
    const shift = this.index % 2 ? -1 : 1
    return {
      x: this.base.x + shift * side * Math.cos(Math.PI * u) * 2.45,
      y: this.base.y + 1.15 + Math.sin(Math.PI * u) * (1 + side),
      z: this.base.z + side * Math.sin(Math.PI * u),
    }
  }

  update(g: Game) {
    const { p, tick } = g
    const to = this.base.z - p.z
    if (this.kind === 'socket') {
      const inside = Math.abs(p.y - this.base.y) < 1 && Math.hypot(p.x - this.base.x, to) <= socketRadius
      this.chargeTicks = inside && g.ground && g.tight > 0.7 ? this.chargeTicks + 1 : 0
      return this.chargeTicks >= socketCharge
    }
    if (to < -5 || to > 25) return
    const deck = g.lifts[this.lift]
    if (deck) {
      this.base.x = deck.x + this.side
      this.base.y = deck.y
    }
    const kind = this.kind
    if (this.started < 0 && to < 15) this.started = tick
    const t = tick / HZ
    const q = this.p
    Object.assign(q, this.base)
    q.y += 1.05
    if (kind === 'eye') {
      q.x += (this.side ? 0.18 : 0.55) * Math.sin(t * 3 + q.z)
      q.y += 0.14 * Math.sin(t * 5 + q.z)
    }
    if (kind === 'crown') Object.assign(q, this.wing(1, tick))
    if (kind === 'wave') q.z -= 2.6 + Math.sin(t * 3 + q.z) * 2.5
    if (kind === 'high' || kind === 'rise') q.y += 1.8
    if (kind === 'ram') q.x += 1.4 * Math.sin(q.z + t * 2)
    if (to > 14 || to < -3 || Math.abs(q.x - p.x) > 7 || Math.abs(q.y - p.y) > 7) return
    const dz = q.z - p.z
    const dx = Math.abs(q.x - p.x)
    const dy = p.y + 0.8 - q.y
    const near = Math.abs(dz) < 1.65 && dx < 1.65
    switch (kind) {
      case 'eye':
        return near && dx < 1.15 && dy > 0.24 && dy < 1.24 && g.v.y < -2
      case 'charge':
        if (this.caught < 0 && g.tight > 0.66 && dx < 2.3 && to > 0 && to < 7 && Math.abs(dy) < 2.7)
          this.caught = tick
        return this.caught >= 0 && g.tight < 0.5
      case 'ram':
        if (g.level === 'ampere') {
          const approach = (q.x - p.x) * g.v.x + dz * g.v.z
          const distance = Math.hypot(dx, dz)
          return (
            distance <= 2.1 &&
            Math.abs(dy) < 1.9 &&
            g.mega &&
            Math.hypot(g.v.x, g.v.z) > 8 &&
            (approach > 0 || distance < 0.25)
          )
        }
        return near && Math.abs(dy) < 1.9 && (g.armored || (g.tight < 0.28 && g.v.z > 10))
      case 'lock':
        if (!this.lock && dx < 1.8 && to <= 1.4 && to > -1 && Math.abs(dy) < 2.8) this.lock = { ...p }
        return this.lock && Math.hypot(p.x - this.lock.x, p.z - this.lock.z) > 2.6
      case 'crystal':
        return near && Math.abs(dy) < 1.6 && g.tight >= 0.65
      case 'wave':
        return Math.abs(dz) < 0.75 && dx < 4.6 && dy > 0.65 && dy < 3.5 && !g.ground
      case 'rise':
        return near && !g.ground && Math.abs(dy) < 1.05 && g.v.y > 0
      case 'crown':
        return near && Math.abs(dy) < 2.2
      case 'high':
        return near && !g.ground && Math.abs(dy) < 1.2
      case 'low':
        return near && !!g.ground && Math.abs(p.y - this.base.y) < 1 && g.tight > 0.65
    }
  }
}

export class Breakers {
  targets: Breaker[]
  count = 0
  hint?: string
  constructor(g: Game) {
    this.targets = placements(g)
  }
  reset() {
    this.hint = undefined
    for (const q of this.targets) {
      q.bumped = q.caught = q.started = -1
      q.lock = undefined
      q.chargeTicks = 0
    }
  }

  update(g: Game) {
    this.hint = undefined
    if (g.boss.active || g.glide || g.tunnel || g.rail >= 0) return
    let nearest = 13
    for (const q of this.targets) {
      if (q.hit >= 0 || q.bumped >= 0) continue
      if (q.update(g)) {
        q.hit = g.tick
        g.shared = Math.max(4, g.shared)
        if (q.kind === 'crystal') g.emit('credits', ringCredits)
        g.emit('breaker', ++this.count)
        continue
      }
      const dz = q.p.z - g.p.z
      const d = Math.hypot(q.p.x - g.p.x, dz)
      // A missed counter still knocks a red practice beetle out of the way.
      // Keep the crown clear for a descending stomp and retry on recovery.
      if (
        (q.kind === 'eye' || q.kind === 'ram') &&
        (g.v.z || g.v.x) &&
        d < 1.65 &&
        g.p.y < q.p.y + 0.4 &&
        g.p.y > q.p.y - 2
      ) {
        q.bumped = g.tick
        g.emit('bump')
        continue
      }
      if (d < nearest && dz > -1.5 && Math.abs(q.p.y - g.p.y) < 6) {
        this.hint =
          q.kind === 'ram' && g.level === 'ampere'
            ? g.mega
              ? 'Run into the fist at speed'
              : q.index === 0
                ? 'Use the pink forge on the right'
                : 'Grab the pink block on the left'
            : q.hint
        nearest = d
      }
    }
  }
}
