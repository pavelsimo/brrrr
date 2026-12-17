import { HZ, type Point, type Surface } from './course.ts'
import type { Game } from './sim.ts'
import { section } from './slides.ts'

const instructions = {
  eye: 'Stomp the gold eye',
  charge: 'Gather to catch the blue spark',
  ram: 'Spread and ram at speed',
  lock: 'Line up the sight, then dodge',
  crystal: 'Gather through the crystal',
  wave: 'Jump the moving firewall',
  rise: 'Jump through the high eye',
  crown: 'Tag the crowned moth',
  high: 'Jump through gold',
  low: 'Gather through mint',
}
export type Counter = keyof typeof instructions

// Each target is a one-shot, optional encounter. Its origin is anchored to
// the actual course, including moving ferries and the exits of long tunnels.
function placements(g: Game) {
  const targets: Breaker[] = []
  function set(kind: Counter, id: string, dz = 0, dx = 0) {
    const lift = g.lifts.findIndex((s) => s.id === id)
    const slide = g.course.slides?.find((s) => s.id === id)
    const surface = slide
      ? section(slide, slide.z + dz)
      : (g.lifts[lift] ?? g.course.terrain.find((s) => s.id === id)!)
    targets.push(new Breaker(kind, surface, lift, dx, slide ? 0 : dz, targets.length))
  }
  switch (g.level) {
    case 'hopper':
      set('eye', 'link', -2.7)
      set('eye', 'link2', -2.7, 1.15)
      set('eye', 'east2', -2)
      set('eye', 'dispatch', -5.8)
      set('eye', 'join1', -5)
      set('eye', 'join2', -4)
      break
    case 'volta':
      set('charge', 'fuse', 4)
      set('charge', 'pin2', 2)
      set('charge', 'sprint', 5)
      set('charge', 'join1', -1)
      set('charge', 'anode', -1)
      set('charge', 'join3')
      set('charge', 'earth', 5)
      break
    case 'ampere':
      set('ram', 'bank', -3, 3)
      set('ram', 'cacheBend', 2)
      set('ram', 'east2', 3)
      set('ram', 'carrier2')
      set('ram', 'sprint', -2)
      set('ram', 'northBus', 3)
      set('ram', 'ram', 1)
      break
    case 'blackwell':
      set('lock', 'pin1')
      set('lock', 'shiftB')
      set('lock', 'stair3')
      set('lock', 'dispatch', -3)
      set('lock', 'join1', -4)
      set('lock', 'join2', -4)
      break
    case 'kepler':
      set('crystal', 'slide1', 9)
      set('crystal', 'slide2', 23, -0.5)
      set('crystal', 'slide3', 17)
      set('crystal', 'slide4', 15, -0.8)
      set('crystal', 'slide5', 17, 0.6)
      set('crystal', 'iceShelf')
      set('crystal', 'frozenLake', 1)
      set('crystal', 'join4', -4)
      break
    case 'maxwell':
      set('wave', 'ferry0')
      set('wave', 'ferry3')
      set('wave', 'ferry6')
      set('wave', 'dispatch', -2)
      set('wave', 'join1', -2)
      set('wave', 'join3', -2)
      set('wave', 'palletB')
      set('wave', 'join6', -2)
      break
    case 'pascal':
      for (let i = 0; i < 12; i++) set('rise', 'piston' + i, 4, i % 2 ? -0.7 : 0.7)
      set('rise', 'jackA', 4)
      set('rise', 'jackC', 4)
      set('rise', 'jackD', 4)
      break
    case 'turing':
      set('crown', 'pulse0')
      set('crown', 'bank1')
      set('crown', 'bank2', -2)
      set('crown', 'bank3')
      set('crown', 'bank4')
      set('crown', 'dispatch', -4)
      set('crown', 'reset')
      set('crown', 'join2', -2)
      set('crown', 'join4', -4)
      set('crown', 'sweep')
      set('crown', 'join7', -4)
      set('crown', 'join8', -4)
      set('crown', 'surge', -1)
      set('crown', 'join10', -4)
      break
    case 'tesla':
      for (const id of ['word1', 'word2', 'word3', 'word4', 'word5', 'write']) set('low', id)
      break
    case 'fermi':
      for (let i = 0; i < 6; i++) set('ram', 'bank' + i)
      set('ram', 'bassOut')
      break
    case 'ada':
      set('high', 'rose', -4)
      set('low', 'dawn', 3)
      set('high', 'facet', -4)
      set('low', 'focus', 3)
      set('high', 'green', -4)
      set('low', 'jade', 4)
      break
    case 'rubin':
      set('high', 'west', -6, 1)
      set('high', 'east', -6, -1)
      set('low', 'valley', 4)
      set('high', 'launch', -6)
      set('low', 'dispatch', 0)
      set('high', 'needle', -1)
      set('low', 'join2', -4)
      set('high', 'runout', 7)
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
  caught = -1
  lock?: Point
  started = -1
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
        return near && !!g.ground && g.tight > 0.65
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
      q.caught = q.started = -1
      q.lock = undefined
    }
  }

  update(g: Game) {
    this.hint = undefined
    if (g.boss.active || g.glide || g.tunnel || g.rail >= 0) return
    let nearest = 13
    for (const q of this.targets) {
      if (q.hit >= 0) continue
      if (q.update(g)) {
        q.hit = g.tick
        g.shared = Math.max(4, g.shared)
        g.emit('breaker', ++this.count)
        continue
      }
      const dz = q.p.z - g.p.z
      const d = Math.hypot(q.p.x - g.p.x, dz)
      if (d < nearest && dz > -1.5 && Math.abs(q.p.y - g.p.y) < 6) {
        this.hint = q.hint
        nearest = d
      }
    }
  }
}
