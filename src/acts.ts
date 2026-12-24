import { HZ, rect, type Point, type Surface } from './course.ts'
import type { ChaseSpec } from './chase.ts'
import type { FoeKind, FoeSpec, SyncSpec } from './foes.ts'
import type { Mech } from './machinery.ts'
import type { Level, Power } from './levels.ts'
import type { finale } from './finale.ts'

// Long-form set pieces. Each one turns a GPU idea into something to do.
// tier raises the pressure, flip mirrors the layout.
export type Act = {
  kind:
    | 'pipeline'
    | 'banks'
    | 'cache'
    | 'predicate'
    | 'chase'
    | 'ambush'
    | 'roofline'
    | 'branch'
    | 'registers'
    | 'ferries'
  tier?: 1 | 2 | 3
  flip?: boolean
  foes?: FoeKind[]
}
type Layout = ReturnType<typeof finale> & {
  terrain: Surface[]
  powers: Power[]
  rings: Point[]
  beams: (Point & { width: number; phase: number })[]
  foes: FoeSpec[]
  syncs: SyncSpec[]
  chases: ChaseSpec[]
  checkpoints: string[]
}

const a = (kind: Act['kind'], tier: Act['tier'] = 1, flip = false, ...foes: FoeKind[]): Act => ({
  kind,
  tier,
  flip,
  foes,
})
// [before the last section, after it]. Every course gets its own order,
// its own mix of enemies and one headline idea it returns to.
export const acts: Record<Level, [Act[], Act[]]> = {
  tesla: [
    [a('pipeline'), a('ambush', 1, false, 'interrupt', 'interrupt')],
    [a('banks'), a('chase')],
  ],
  hopper: [
    [a('cache'), a('ambush', 1, false, 'leak', 'interrupt')],
    [a('registers'), a('pipeline', 2)],
  ],
  volta: [
    [a('banks', 1, true), a('ambush', 1, false, 'scoreboard', 'scoreboard')],
    [a('cache', 2, true), a('branch')],
  ],
  ampere: [
    [a('ferries'), a('ambush', 2, false, 'conflict', 'miss')],
    [a('pipeline', 3, true), a('chase', 2)],
  ],
  kepler: [
    [a('branch', 2, true), a('ambush', 2, false, 'miss', 'interrupt', 'miss')],
    [a('predicate'), a('cache', 3)],
  ],
  rubin: [
    [a('roofline'), a('ambush', 2, false, 'scoreboard', 'interrupt', 'scoreboard')],
    [a('ferries', 2), a('chase', 2, true)],
  ],
  fermi: [
    [a('banks', 2), a('ambush', 2, false, 'divergence', 'interrupt')],
    [a('predicate', 2, true), a('banks', 3, true)],
  ],
  maxwell: [
    [a('registers', 2, true), a('ambush', 2, false, 'leak', 'scoreboard', 'leak')],
    [a('pipeline', 3), a('chase', 3)],
  ],
  pascal: [
    [a('roofline', 2, true), a('ambush', 3, false, 'conflict', 'scoreboard', 'miss')],
    [a('cache', 3), a('ferries', 3, true)],
  ],
  turing: [
    [a('predicate', 3), a('ambush', 3, false, 'divergence', 'scoreboard', 'miss')],
    [a('branch', 3), a('chase', 3, true)],
  ],
  blackwell: [
    [a('roofline', 3), a('ambush', 3, false, 'conflict', 'interrupt', 'leak', 'interrupt')],
    [a('predicate', 3, true), a('banks', 3), a('chase', 3)],
  ],
  ada: [
    [a('cache', 3, true), a('ambush', 3, false, 'divergence', 'leak', 'miss', 'interrupt')],
    [a('registers', 3), a('predicate', 3), a('chase', 3, true)],
  ],
}

// Lay out one act from the centre of the last hub. Returns the distance to
// the next hub and how far the course climbed on the way.
export function stageAct({ kind, tier = 1, flip = false, foes = [] }: Act, c: Layout, o: Point, tag: string) {
  const s = flip ? -1 : 1
  let count = 0
  const at = (x: number, z: number, y = 0) => ({ x: o.x + s * x, z: o.z + z, y: o.y + y })
  function road(x: number, start: number, end: number, width: number, y = 0, mech?: Mech) {
    const q = at(x, (start + end) / 2, y)
    const deck = rect(tag + count++, q.x, q.z, q.y, width, end - start)
    if (mech) deck.mech = mech
    c.terrain.push(deck)
    return deck
  }
  // Long stretches save the run partway through.
  const save = (deck: Surface) => c.checkpoints.push(deck.id)
  const ring = (x: number, z: number, y = 0) => c.rings.push(at(x, z, y + 1))
  const item = (k: Power['kind'], x: number, z: number, y = 0) =>
    c.powers.push({ kind: k, ...at(x, z, y + 1) })
  const foe = (k: FoeKind, x: number, z: number, y = 0, extra: Partial<FoeSpec> = {}) =>
    c.foes.push({ kind: k, ...at(x, z, y), ...extra })
  const block = (x: number, z: number, range = 0, y = 0) => c.blockers.push({ ...at(x, z, y), range })
  const beam = (x: number, z: number, width: number, phase: number, y = 0) =>
    c.beams.push({ ...at(x, z, y), width, phase })
  function ferry(x: number, z: number, width: number, depth: number, range: number, phase: number, y = 0) {
    const q = at(x, z, y)
    const deck = rect(tag + 'f' + count++, q.x, q.z, q.y, width, depth)
    c.moving.push((t) => ({ ...deck, x: deck.x + s * range * Math.sin((t / HZ) * 1.5 + phase) }))
  }

  switch (kind) {
    // CUDA streams. The fast lane swaps sides, and it isn't always empty.
    case 'pipeline': {
      const fast = 6 + tier
      for (let i = 0; i < 3; i++) {
        const z = 11 + i * 24
        const side = i % 2 ? 1 : -1
        road(side * 3.1, z, z + 20, 6.2, 0, { kind: 'belt', x: 0, z: fast })
        road(-side * 3.1, z, z + 20, 6.2, 0, { kind: 'belt', x: 0, z: -3 - tier })
        ring(side * 3.1, z + 7)
        if (tier > 1 && i) foe('interrupt', side * 3.1, z + 17)
        if (tier > 2) block(side * 3.1, z + 11, 1.6)
      }
      foe(tier > 2 ? 'conflict' : 'leak', 3.1, 28, 0, { span: 2 })
      item('cache', -3.1, 13)
      return { length: 91, rise: 0 }
    }
    // Bank conflict. Two accesses to one bank can't share a cycle.
    case 'banks': {
      let z = 9.5
      for (let i = 0; i < 8; i++) {
        const phase = (i % 2) as 0 | 1
        const w = tier > 2 ? 5 : 5.8
        road(-3.1, z, z + 6.6, w, 0, { kind: 'bank', phase })
        road(3.1, z, z + 6.6, w, 0, { kind: 'bank', phase: (1 - phase) as 0 | 1 })
        if (i % 3 === 1) ring(phase ? 3.1 : -3.1, z + 3.3)
        z += 8
        if (i === 3) {
          save(road(0, z, z + 16, 11))
          if (tier > 1) foe(tier > 2 ? 'divergence' : 'interrupt', 0, z + 14, 0, { span: 1.8 })
          item(tier > 1 ? 'clone' : 'cache', 0, z + 3)
          z += 17.6
        }
      }
      return { length: z + 7.5, rise: 0 }
    }
    // An LRU cache. Every line is evicted a moment after its first use.
    case 'cache': {
      const lanes = [0, -4.6, 0, 4.6, 0, -4.6, 0, 4.6, 0]
      const w = tier > 2 ? 4.8 : 5.6
      lanes.forEach((x, i) => {
        const z = 10 + i * 8
        if (i === 4) save(road(x, z, z + 6, w + 1.4))
        else road(x, z, z + 6, w, 0, { kind: 'cache' })
        // A second line on some rows lets a wide warp cut the corner.
        if (i % 2 && tier < 3) road(-x, z, z + 6, w, 0, { kind: 'cache' })
        if (i % 2) ring(x, z + 3)
      })
      foe('miss', 0, 58)
      if (tier > 1) foe('miss', 0, 78)
      return { length: 90, rise: 0 }
    }
    // Predicated execution. Each deck runs under a mask: Gather or Spread.
    case 'predicate': {
      let z = 8
      const plan =
        tier > 1 ? ['gather', 'spread', 'gather', 'spread', 'gather'] : ['gather', 'spread', 'gather']
      for (const [i, when] of plan.entries()) {
        const wide = when === 'spread'
        const x = i % 2 ? 1.4 : -1.4
        road(x, z, z + 13, wide ? 11 : 5, 0, { kind: 'mask', when: when as 'gather' | 'spread' })
        ring(x, z + 7)
        z += 13
        if (i === plan.length - 1) break
        const rest = tier > 2 ? 4.5 : 6.5
        const deck = road(0, z, z + rest, 9.5)
        if (i === 2) save(deck)
        z += rest
        if (tier > 1 && wide) foe('miss', x, z - 6)
      }
      return { length: z + 8, rise: 0 }
    }
    // The memory wall. Outrun it or lose threads to the intake.
    case 'chase': {
      const first = c.terrain.length
      road(0, 8, 34, 13)
      block(-3.5, 22, 1.6)
      block(3.5, 28, 1.6)
      item('cache', 0, 14)
      save(road(-3, 38, 57, 8))
      if (tier > 1) foe('interrupt', -3, 55)
      ring(-3, 47)
      road(3, 61, 80, 8)
      block(3, 70, 2.2)
      ring(3, 77)
      road(0, 84, 104, 13, 0, { kind: 'belt', x: 0, z: -2 - tier })
      item('mega', 0, 87)
      foe('leak', -3, 97)
      if (tier > 1) foe('leak', 3.5, 100)
      save(road(0, 108, 125, 5.4))
      ring(0, 116)
      if (tier > 2) foe('divergence', 0, 121, 0, { span: 1.2 })
      road(0, 129, 148, 13)
      item('cache', 0, 131)
      const terminal = { ...at(0, 141), width: 12, phase: 60 }
      c.beams.push(terminal)
      // Strike across the open space between decks, from the side the
      // runner is leaving. The last jump gets both arms at once.
      const grips = [s, -s, tier === 1 ? s : 0, -s, 0].map((side, i) => {
        const deck = c.terrain[first + i]
        const next = c.terrain[first + i + 1]
        return { side, z: (deck.z + deck.d! / 2 + next.z - next.d! / 2) / 2 }
      })
      c.chases.push({ ...at(0, 6), end: o.z + 151, speed: 12.2 + tier * 0.7, grips, terminal })
      return { length: 156, rise: 0 }
    }
    // A warp barrier. The gate opens once the whole wave is done.
    case 'ambush': {
      road(0, 8, 48, 22)
      const n = foes.length
      foes.forEach((k, i) => {
        const x = n === 1 ? 0 : -7 + (14 * i) / (n - 1)
        foe(k, x, 36.5 + 6 * (i % 2), 0, { wave: tag, span: 2.4 })
      })
      ring(-7, 18)
      ring(7, 18)
      item(tier > 1 ? 'clone' : 'salvo', 0, 13)
      c.syncs.push({ id: tag, ...at(0, 47), width: 22 })
      return { length: 56, rise: 0 }
    }
    // The roofline model. Climb the bandwidth slope against the current,
    // then sprint along the flat compute roof.
    case 'roofline': {
      for (let i = 0; i < 5; i++) {
        const z = 9.5 + i * 9.5
        const x = i % 2 ? 1.2 : -1.2
        road(x, z, z + 8.6, 10, 1.6 * (i + 1), { kind: 'belt', x: 0, z: -1 - tier })
        if (i % 2) ring(x, z + 4, 1.6 * (i + 1))
        if (tier > 1 && i === 2) foe('leak', -1.8, z + 6, 4.8)
      }
      save(road(0, 58, 82, 13, 8))
      road(0, 85.5, 110, 13, 8, { kind: 'belt', x: 0, z: 5 })
      item('cache', 0, 60, 8)
      foe('interrupt', -3.5, 78, 8)
      if (tier > 1) foe('interrupt', 3.5, 80, 8)
      beam(0, 71, 12, 30, 8)
      foe(tier > 2 ? 'conflict' : 'scoreboard', 0, 106, 8, { span: 4 })
      if (tier > 2) beam(0, 95, 12, 170, 8)
      ring(4, 66, 8)
      ring(-4, 92, 8)
      return { length: 118, rise: 8 }
    }
    // Warp divergence. One side fights, the other keeps its footing.
    case 'branch': {
      road(0, 8, 14, 15)
      road(-5.2, 14, 46, 7.4)
      road(-5.2, 50, 82, 7.4, 0.6)
      foe('divergence', -5.2, 30, 0, { span: 1.1 })
      foe(tier > 1 ? 'conflict' : 'interrupt', -5.2, 62, 0.6, { span: 1.6 })
      if (tier > 2) foe('scoreboard', -5.2, 79, 0.6)
      item('mega', -5.2, 53, 0.6)
      ring(-5.2, 40)
      ring(-5.2, 72, 0.6)
      for (let i = 0; i < 8; i++) {
        const z = 16.5 + i * 8.2
        road(5.4 + (i % 2 ? 1.6 : -0.6), z, z + 6, 5, 0.05 * i, { kind: 'cache' })
      }
      ring(7, 27.5)
      ring(7, 52)
      item('cache', 4.8, 19)
      return { length: 92, rise: 0 }
    }
    // Register pressure. Not enough room for everyone, and turrets watching.
    case 'registers': {
      const w = 4.6 - 0.4 * tier
      road(0, 8, 27, w)
      save(road(-3, 30.5, 49, w))
      road(3, 52.5, 71, w)
      ring(0, 18)
      ring(-3, 40)
      ring(3, 62)
      item('clone', 0, 10)
      road(10, 33, 39, 6)
      foe('scoreboard', 10, 36)
      if (tier > 1) {
        road(-9.5, 64, 70, 6)
        foe('scoreboard', -9.5, 67)
      }
      foe('divergence', 0, 24, 0, { span: 0.8 })
      if (tier > 2) foe('interrupt', 3, 69)
      return { length: 82, rise: 0 }
    }
    // Little's law. Keep enough in flight and the line never stalls.
    case 'ferries': {
      const range = 2 + tier * 0.7
      for (let i = 0; i < 6; i++) {
        const z = 14.5 + i * 11.6
        ferry(i % 2 ? 1.5 : -1.5, z, 7.6, 8.8, range, i * 1.15)
        if (i % 2) ring(1.5, z)
      }
      foe('miss', 0, 49)
      if (tier > 2) foe('miss', 0, 73)
      item('cache', 0, 5)
      return { length: 88, rise: 0 }
    }
  }
}
