import { shape } from './contours.ts'
import { HZ, rect, type Point, type Surface } from './course.ts'
import { revealTicks, type ChaseSpec } from './chase.ts'
import type { FoeKind, FoeSpec, SyncSpec } from './foes.ts'
import type { Mech } from './machinery.ts'
import type { Level, Power } from './levels.ts'
import type { finale } from './finale.ts'

// Long-form set pieces. Each one turns a GPU idea into something to do.
// tier raises the pressure, flip mirrors the layout.
export type Act = {
  kind:
    | 'socketRun'
    | 'ringRun'
    | 'highRail'
    | 'coilRun'
    | 'organ'
    | 'freight'
    | 'summit'
    | 'pipeline'
    | 'banks'
    | 'cache'
    | 'iceCache'
    | 'predicate'
    | 'chase'
    | 'ambush'
    | 'cage'
    | 'roofline'
    | 'branch'
    | 'registers'
    | 'prisms'
    | 'ferries'
  tier?: 1 | 2 | 3
  flip?: boolean
  foes?: FoeKind[]
}
type Layout = ReturnType<typeof finale> & {
  terrain: Surface[]
  railLinks: [string, string, number][]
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
  tesla: [[], [a('ringRun'), a('chase'), a('socketRun')]],
  hopper: [
    [a('cache'), a('ambush', 1, false, 'leak', 'interrupt')],
    [a('registers'), a('highRail', 1)],
  ],
  volta: [
    [a('banks', 1, true), a('ambush', 1, false, 'scoreboard', 'scoreboard')],
    [a('cache', 2, true), a('cage', 1, false, 'interrupt', 'leak'), a('coilRun')],
  ],
  ampere: [
    [a('ferries'), a('ambush', 2, false, 'conflict', 'miss')],
    [a('pipeline', 3, true), a('cage', 1, true, 'miss', 'interrupt'), a('chase', 2)],
  ],
  kepler: [
    [a('branch', 2, true), a('ambush', 2, false, 'miss', 'interrupt', 'miss')],
    [a('predicate'), a('cage', 1, false, 'leak', 'divergence'), a('iceCache', 3)],
  ],
  rubin: [
    [a('roofline'), a('ambush', 2, false, 'scoreboard', 'interrupt', 'scoreboard')],
    [a('highRail', 2), a('chase', 2, true)],
  ],
  fermi: [
    [a('banks', 2), a('ambush', 2, false, 'divergence', 'interrupt')],
    [a('predicate', 2, true), a('organ', 3, true)],
  ],
  maxwell: [
    [a('registers', 2, true), a('ambush', 2, false, 'leak', 'scoreboard', 'leak')],
    [a('freight'), a('cage', 2, true, 'interrupt', 'conflict'), a('chase', 3)],
  ],
  pascal: [
    [a('roofline', 2, true), a('ambush', 3, false, 'conflict', 'scoreboard', 'miss')],
    [a('cache', 3), a('cage', 2, false, 'miss', 'leak'), a('summit')],
  ],
  turing: [
    [a('predicate', 3), a('ambush', 3, false, 'divergence', 'scoreboard', 'miss')],
    [a('branch', 3), a('cage', 2, true, 'divergence', 'miss'), a('chase', 3, true)],
  ],
  blackwell: [
    [a('roofline', 3), a('ambush', 3, false, 'conflict', 'interrupt', 'leak', 'interrupt')],
    [a('predicate', 3, true), a('banks', 3), a('cage', 3, false, 'conflict', 'miss'), a('chase', 3)],
  ],
  ada: [
    [a('cache', 3, true), a('ambush', 3, false, 'divergence', 'leak', 'miss', 'interrupt')],
    [
      a('registers', 3),
      a('prisms', 3),
      a('cage', 3, true, 'leak', 'conflict'),
      a('roofline', 3),
      a('chase', 3),
    ],
  ],
}

// Lay out one act from the centre of the last hub. Returns the distance to
// the next hub and how far the course climbed on the way.
export function stageAct(
  { kind, tier = 1, flip = false, foes = [] }: Act,
  c: Layout,
  o: Point,
  tag: string,
  level: Level,
) {
  const s = flip ? -1 : 1
  let count = 0
  const at = (x: number, z: number, y = 0) => ({ x: o.x + s * x, z: o.z + z, y: o.y + y })
  function road(x: number, start: number, end: number, width: number, y = 0, mech?: Mech) {
    const q = at(x, (start + end) / 2, y)
    const deck = rect(tag + count++, q.x, q.z, q.y, width, end - start)
    if (mech) deck.mech = mech
    else if (kind === 'ringRun') {
      const hand = x < 0 ? -1 : 1
      shape(deck, [
        [0, width],
        [hand * 0.95, width + 1.9],
        [hand * 1.6, width + 3.2],
        [0, width],
      ])
    } else if (kind === 'socketRun') {
      shape(deck, [
        [0, 14],
        [1.8, 13],
        [2.5, 12],
        [0, 10],
        [-2.2, 12],
        [0, 14],
      ])
    } else if (kind === 'highRail') {
      // Dual-width shoes preserve the straight section of the rail catch.
      shape(deck, [
        [0, width],
        [s * 1.4, width + 2.8],
        [0, width],
      ])
    } else if (kind === 'coilRun') {
      shape(deck, [
        [0, width],
        [0, width + 2],
        [0, width + 2.8],
        [0, width],
      ])
    } else if (kind === 'prisms') {
      shape(
        deck,
        [
          [0, width],
          [Math.sign(x) * 1.6, width + 2.6],
          [0, width],
        ],
        true,
      )
    } else if (
      kind === 'iceCache' ||
      (kind === 'predicate' && level !== 'blackwell') ||
      kind === 'banks' ||
      kind === 'freight'
    ) {
      shape(
        deck,
        [
          [0, width],
          [0, width + 1.7],
          [0, width],
        ],
        kind === 'predicate',
      )
    } else if (kind === 'branch' && start > 8) {
      // A fattened fighting line bows away from the fast cache landings.
      const bow = (level === 'turing' ? 2.8 : 2) * Math.sign(q.x)
      shape(
        deck,
        [
          [0, width],
          [bow, width + 2 * Math.abs(bow)],
          [0, width],
        ],
        level === 'turing',
      )
    } else if (kind === 'ambush' && width === 8) {
      shape(deck, [
        [0, width],
        [Math.sign(x) * 1.5, width + 3],
        [0, width],
      ])
    } else if (kind === 'cage') {
      // Recesses at the ends leave enemies and the sync gate on flat ground.
      shape(
        deck,
        [
          [0, 18],
          [0, 22],
          [0, 24],
          [0, 22],
          [0, 22],
        ],
        level === 'ada' || level === 'turing',
      )
    } else if (kind === 'roofline' && level !== 'rubin') {
      shape(
        deck,
        [
          [0, width],
          [s * 1.7, width + 3.4],
          [0, width],
        ],
        level === 'ada' || level === 'pascal',
      )
    } else if (kind === 'registers' && end - start > 14) {
      const offset = x > 0 || (x === 0 && level === 'hopper') ? 1.2 : -1.2
      shape(
        deck,
        [
          [0, width],
          [offset, width + 2.4],
          [0, width],
        ],
        level !== 'hopper',
      )
    }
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
    deck.travel = { center: deck.x, range }
    c.moving.push((t) => ({ ...deck, x: deck.x + s * range * Math.sin((t / HZ) * 1.5 + phase) }))
  }

  switch (kind) {
    case 'socketRun': {
      // The chase camera has time to settle before the first live socket.
      road(0, 8, 40, 14)
      ring(0, 13)
      ring(0, 35)
      return { length: 48, rise: 0 }
    }
    case 'ringRun': {
      // A slalom up two staircases. Follow the rings to charge for the wall.
      for (let i = 0; i < 6; i++) {
        const x = [-3, -7, -4, 2, 7, 3][i],
          z = 10 + i * 14,
          y = 1.2 * (i + 1)
        const step = road(x, z, z + 11, 10, y)
        if (i === 2) save(step)
        for (const offset of [2, 5, 8]) ring(x, z + offset, y)
        if (i === 1 || i === 4) block(x + 2, z + 6, 1.3, y)
      }
      return { length: 100, rise: 7.2 }
    }
    case 'highRail': {
      const first = road(0, 8, 19, 12)
      const roof = road(tier === 1 ? -8 : 9, 47, 63, 12, 7)
      save(roof)
      const last = road(0, 95, 111, 14, tier === 1 ? 3 : 15)
      c.railLinks.push([first.id, roof.id, tier === 1 ? 4 : -6], [roof.id, last.id, tier === 1 ? -4 : 7])
      if (tier === 1) {
        // Hopper can fight across the rooftops instead of riding the second rail.
        for (let i = 0; i < 3; i++) {
          road(-1 + 4 * i, 65 + i * 10, 73 + i * 10, 9, 7 - i)
          ring(-1 + 4 * i, 69 + i * 10, 7 - i)
        }
        foe('leak', 3, 79, 6)
      } else beam(0, 106, 13, 35, 15)
      return { length: 119, rise: last.y - o.y }
    }
    case 'coilRun': {
      for (let i = 0; i < 3; i++) {
        const z = 10 + i * 30,
          x = [-3, 5, -2][i],
          y = i * 4
        const pad = road(x, z, z + 7, 10, y)
        c.pads.push(pad.id)
        ring(x, z + 10, y + 6)
        const top = road(x, z + 18, z + 28, 12, y + 4)
        if (i === 1) save(top)
        ring(x, z + 23, y + 4)
      }
      return { length: 107, rise: 12 }
    }
    case 'organ': {
      for (let i = 0; i < 8; i++) {
        const x = 6 * Math.sin((i * Math.PI) / 4),
          z = 10 + i * 11,
          y = 1.05 * i
        const key = road(x, z, z + 9, 10, y)
        if (i === 4) save(key)
        ring(x, z + 4, y)
        if (i % 3 === 2) beam(x, z + 5, 9, i * 60, y)
      }
      return { length: 106, rise: 7.35 }
    }
    case 'freight': {
      for (let i = 0; i < 5; i++) {
        const x = [4, 7, 2, -5, -4][i],
          z = 17 + i * 17,
          y = i * 1.35
        if (i === 2) save(road(x, z - 7, z + 7, 14, y))
        else ferry(x, z, 11, 14, 3.8, i * 1.7, y)
        ring(x, z, y)
      }
      item('mega', 2, 46, 2.7)
      c.locks.push(at(2, 54, 2.7))
      return { length: 102, rise: 5.4 }
    }
    case 'summit': {
      for (let i = 0; i < 5; i++) {
        const x = 4 * Math.sin((i * Math.PI) / 2),
          z = 16 + i * 14,
          y = 1.1 * i
        const q = at(x, z, y)
        const deck = rect(tag + 'jack' + i, q.x, q.z, q.y, 12, 12)
        c.moving.push((t) => ({ ...deck, y: q.y + 0.9 * (1 - Math.cos(t / 45 + i)) }))
        ring(x, z, y + 1)
      }
      return { length: 88, rise: 5.5 }
    }
    // Ada's second prism reverses the height advantage. Take the high
    // path for extra rings or go low to pick up the shield.
    case 'prisms': {
      for (let i = 0; i < 2; i++) {
        const z = 48 * i
        const rise = 4 * i
        for (const side of [-1, 1]) {
          const high = (i === 0) === side < 0
          const y = rise + (high ? 6 : 2.5)
          road(side * 6, z + 20, z + 37, high ? 7 : 10, y)
          ring(side * 6, z + 27, y)
          if (high) {
            ring(side * 6, z + 33, y)
            foe('divergence', side * 6, z + 35, y, { span: 1 })
          } else item('clone', side * 6, z + 30, y)
        }
        if (!i) save(road(0, 40, 56, 16, 4))
      }
      return { length: 96, rise: 8 }
    }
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
        if (tier > 2) block(-side * 3.1, z + 11, 1.6)
      }
      foe(tier > 2 ? 'conflict' : 'leak', 3.1, 28, 0, { span: 2 })
      item('cache', -3.1, 13)
      return { length: 91, rise: 0 }
    }
    // Bank conflict. Two accesses to one bank can't share a cycle.
    case 'banks': {
      let z = 9.5
      // Leave a 1.8-unit gap on Volta so neither bank can catch a straight run.
      const lane = level === 'volta' ? 3.8 : 3.1
      // Each side of the crossing is one bank. Its whole column lights
      // together, so a slightly long or short jump still finds the glow.
      for (let i = 0; i < 8; i++) {
        // Fermi's banks fan out like piano keys. Stay inside to switch
        // quickly or run out to the tips for an extra pickup.
        const flare = level === 'fermi' ? [0, 2, 4, 2][i % 4] : 0
        const w = (tier > 2 ? 5 : 5.8) + flare
        const offset = lane + flare / 2
        road(-offset, z, z + 7.4, w, 0, { kind: 'bank', phase: 0 })
        road(offset, z, z + 7.4, w, 0, { kind: 'bank', phase: 1 })
        if (flare === 4) ring(i < 4 ? -8 : 8, z + 3.3)
        // Fermi also places a center ring on every left bank.
        if (i % 3 === 1) ring(level === 'fermi' || i % 2 ? lane : -lane, z + 3.3)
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
    case 'iceCache':
    case 'cache': {
      // Match the stride of a full-speed diagonal hop on Kepler.
      const stride = kind === 'iceCache' ? 10.5 : 8
      const depth = stride - 2
      const lanes = [0, -4.6, 0, 4.6, 0, -4.6, 0, 4.6, 0]
      const w = tier > 2 ? 4.8 : 5.6
      lanes.forEach((x, i) => {
        const z = 10 + i * stride
        if (i === 4) save(road(x, z, z + depth, w + 1.4))
        else road(x, z, z + depth, w, 0, { kind: 'cache', ice: kind === 'iceCache' })
        // A second line on some rows lets a wide warp cut the corner.
        if (i % 2 && tier < 3) road(-x, z, z + depth, w, 0, { kind: 'cache' })
        // Volta connects alternate pairs along the outside. A runner
        // can stay on one side for three hops before crossing back.
        if (level === 'volta' && (i === 2 || i === 6)) {
          const outside = i === 2 ? -7 : 7
          road(outside, z, z + depth, w, 0, { kind: 'cache' })
          ring(outside, z + depth / 2)
        }
        if (i % 2) ring(x, z + depth / 2)
      })
      foe('miss', 0, 10 + 6 * stride)
      if (tier > 1) foe('miss', 0, 14 + 8 * stride)
      return { length: 18 + 9 * stride, rise: 0 }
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
    // The pursuit. Lose speed at a shutter and the pursuer closes in.
    case 'chase': {
      // Consecutive rows have a clear three-metre lane. Rings mark
      // the line, even when the shutters on later courses are moving.
      const routes: Partial<Record<Level, [ChaseSpec['pursuer'], number[]]>> = {
        tesla: ['Memory Wall', [-1, 1, 0, -1, 1]],
        ampere: ['Firehawk', [1, 0, -1, 0, 1, 0]],
        rubin: ['Stingwing', [0, -1, 1, 1, -1, 0]],
        maxwell: ['Railjaw', [1, 1, 0, -1, 1, 0, -1]],
        turing: ['Pulseclaw', [-1, 1, 0, 1, 0, -1, 1]],
        blackwell: ['Nullkraken', [0, -1, 0, 1, -1, 1, 0]],
        ada: ['Prismfang', [-1, 0, 1, -1, 1, 0, -1, 1]],
      }
      const [pursuer, pattern] = routes[level]!
      const spacing = 98 / (pattern.length - 1)
      // Keep every strike between shutters, including Ada's 14 m gaps.
      const offset =
        pursuer === 'Firehawk' ? 10.8 : pursuer === 'Stingwing' ? 11.4 : Math.min(11.5, spacing * 0.6)
      const shots: Point[] = []
      // Run at full speed facing the pursuer, then allow 26 m for the turn and first dodge.
      const speed = 13 + tier
      const turn = 8 + (speed * revealTicks) / HZ
      const first = turn + 26
      const end = first + 114
      const start = road(0, 8, first, 13)
      const runway = road(0, first, end, 13)
      pattern.forEach((lane, i) => {
        const z = first + i * spacing
        ring(lane * 3.8, z)
        // Hit the lane just vacated. Split around aligned gates, or cover
        // both sides on later approaches to the centre ring.
        const next = pattern[i + 1]
        const split = lane === next || (tier > 1 && pursuer !== 'Stingwing' && i >= 2 && next === 0)
        for (const other of [-1, 0, 1]) {
          if (other !== lane) block(other * 3.8, z, tier === 3 && i % 2 ? 0.65 : 0)
          if (next !== undefined && other !== next && (split || other === lane))
            shots.push(at(other * 3.8, z + offset))
        }
      })
      c.chases.push({
        ...at(0, 8),
        pursuer,
        shots,
        approach: c.terrain.find((s) => s.id === c.checkpoints.at(-1))!,
        start,
        runway,
        turnZ: o.z + turn,
        end: o.z + end,
        speed,
      })
      return { length: end + 8, rise: 0 }
    }
    // A second, short fight. Clearing the guards beats the clock.
    case 'cage': {
      road(0, 8, 39, 22)
      const wave = tag
      foes.forEach((kind, i) => foe(kind, i ? 5 : -5, i ? 32 : 27, 0, { wave, span: 2 }))
      // Mirage covers the middle between the two roaming guards.
      if (level === 'ada') foe('scoreboard', 0, 31, 0, { wave })
      ring(0, 13)
      c.syncs.push({ id: tag, ...at(0, 37), width: 22, duration: (4 + tier) * HZ })
      return { length: 47, rise: 0 }
    }
    // A warp barrier. The gate opens once the whole wave is done.
    case 'ambush': {
      // The fight always takes place on solid ground. Change the
      // approach and the firing lines without putting holes under foes.
      const narrow = level === 'pascal' || level === 'rubin'
      const split = level === 'ada' || level === 'fermi' || level === 'kepler'
      if (split) {
        road(0, 26, 48, 22)
        for (const side of [-1, 1]) road(side * 5, 8, 26, 8)
      } else if (narrow) {
        road(0, 22, 48, 22)
        road(0, 8, 22, 9)
      } else road(0, 8, 48, 22)
      const n = foes.length
      foes.forEach((k, i) => {
        const x = n === 1 ? 0 : -7 + (14 * i) / (n - 1)
        foe(k, x, level === 'blackwell' || level === 'maxwell' ? 42 - 9 * (i % 2) : 36.5 + 6 * (i % 2), 0, {
          wave: tag,
          span: 2.4,
        })
      })
      ring(narrow ? -2 : -7, 18)
      ring(narrow ? 2 : 7, 18)
      item('clone', narrow ? 0 : flip ? 8 : -8, 15)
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
      beam(0, 76, 12, 30, 8)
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
      const rise = level === 'turing' ? 1.65 : 0.6
      road(-5.2, 50, 82, 7.4, rise)
      foe('divergence', -5.2, 30, 0, { span: 1.1 })
      foe(tier > 1 ? 'conflict' : 'interrupt', -5.2, 62, rise, { span: 1.6 })
      if (tier > 2) foe('scoreboard', -5.2, 79, rise)
      item('mega', -5.2, 53, rise)
      ring(-5.2, 40)
      ring(-5.2, 72, rise)
      for (let i = 0; i < 8; i++) {
        const z = 16.5 + i * 8.2
        road(5.4 + (i % 2 ? 1.6 : -0.6), z, z + 6, 5, 0.05 * i, { kind: 'cache', ice: level === 'kepler' })
      }
      // Keep the outside trail's tiers, then fill two inside landings.
      for (const i of [1, 3, 5, 7, 2, 4]) ring(i % 2 ? 7 : 4.8, 19.5 + i * 8.2, 0.05 * i)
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
