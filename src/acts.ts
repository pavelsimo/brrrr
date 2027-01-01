import { copperLoop, foundry } from './world-one.ts'
import { glacier, skyline, rhythm, quay } from './world-two.ts'
import { irisWing, gravityWell, prismLock } from './world-three.ts'
import { concourse, winchHouse } from './interchanges.ts'
import { stageCity, type CityAct } from './city-machines.ts'
import { shape } from './contours.ts'
import { HZ, disc, rect, type Point, type Surface } from './course.ts'
import { revealTicks, type ChaseSpec } from './chase.ts'
import type { FoeKind, FoeSpec, SyncSpec } from './foes.ts'
import type { Mech } from './machinery.ts'
import type { Level } from './levels.ts'
import type { finale } from './finale.ts'

// Long-form set pieces. Each one turns a GPU idea into something to do.
// tier raises the pressure, flip mirrors the layout.
export type Act = {
  kind:
    | CityAct
    | 'foundry'
    | 'prismLock'
    | 'gravityWell'
    | 'irisWing'
    | 'quay'
    | 'rhythm'
    | 'skyline'
    | 'glacier'
    | 'concourse'
    | 'winchHouse'
    | 'guardRun'
    | 'ringRun'
    | 'highRail'
    | 'summit'
    | 'banks'
    | 'cache'
    | 'predicate'
    | 'chase'
    | 'ambush'
    | 'cage'
  tier?: 1 | 2 | 3
  flip?: boolean
  foes?: FoeKind[]
}
export type Layout = ReturnType<typeof finale> & {
  terrain: Surface[]
  railLinks: [string, string, number][]
  rings: Point[]
  beams: (Point & { width: number; phase: number })[]
  foes: FoeSpec[]
  stations: import('./crew-powers.ts').Station[]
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
// Stage acts before the final city section, before the district and (optionally)
// after the district. Keep the last chase close to the lift when it closes the run.
export const acts: Record<Level, [Act[], Act[], Act[]?]> = {
  tesla: [[], [a('ringRun')], [a('chase'), a('guardRun')]],
  hopper: [[a('train'), a('concourse')], []],
  volta: [[], [a('garden')]],
  ampere: [[a('press'), a('foundry')], [a('chase', 2)]],
  kepler: [[], [a('glacier')]],
  rubin: [[], [a('skyline')], [a('chase', 2, true)]],
  fermi: [[], [a('rhythm'), a('cadence')]],
  maxwell: [[], [a('quay')], [a('chase', 3)]],
  pascal: [[a('winchHouse')], []],
  turing: [[a('predicate', 1), a('irisWing')], [], [a('chase', 3, true)]],
  blackwell: [[], [a('chase', 3), a('gravityWell')]],
  ada: [[], [a('reflections', 3)], [a('prismLock'), a('chase', 3)]],
}

// Lay out one act from the centre of the last hub. Returns the distance to
// the next hub and how far the course climbed on the way.
export function stageAct(
  { kind, tier = 1, flip = false, foes = [] }: Act,
  c: Layout,
  o: Point,
  tag: string,
  level: Level,
): { length: number; rise: number } {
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
    } else if (kind === 'guardRun') {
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
    } else if ((kind === 'predicate' && level !== 'blackwell') || kind === 'banks') {
      shape(
        deck,
        [
          [0, width],
          [0, width + 1.7],
          [0, width],
        ],
        kind === 'predicate',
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
    }
    c.terrain.push(deck)
    return deck
  }
  // Long stretches save the run partway through.
  const save = (deck: Surface) => c.checkpoints.push(deck.id)
  const ring = (x: number, z: number, y = 0) => c.rings.push(at(x, z, y + 1))
  const foe = (k: FoeKind, x: number, z: number, y = 0, extra: Partial<FoeSpec> = {}) =>
    c.foes.push({ kind: k, ...at(x, z, y), ...extra })
  const block = (x: number, z: number, range = 0, y = 0) => c.blockers.push({ ...at(x, z, y), range })
  const beam = (x: number, z: number, width: number, phase: number, y = 0) =>
    c.beams.push({ ...at(x, z, y), width, phase })
  switch (kind) {
    case 'foundry':
      return foundry(c, o)
    case 'glacier':
      return glacier(c, o)
    case 'skyline':
      return skyline(c, o)
    case 'rhythm':
      return rhythm(c, o)
    case 'quay':
      return quay(c, o)
    case 'irisWing':
      return irisWing(c, o)
    case 'gravityWell':
      return gravityWell(c, o)
    case 'prismLock':
      return prismLock(c, o)
    case 'concourse':
      return concourse(c, o)
    case 'winchHouse':
      return winchHouse(c, o)
    case 'train':
    case 'garden':
    case 'press':
    case 'reflections':
    case 'cadence':
      return stageCity(kind, c, o, tag)
    case 'guardRun': {
      road(0, 8, 40, 14)
      // The guard winds up after the chase camera settles, before the beam.
      foe('interrupt', 3, 26)
      beam(0, 33, 9, 120)
      ring(0, 13)
      ring(0, 35)
      return { length: 48, rise: 0 }
    }
    case 'ringRun': {
      // One flowing copper trace. Every seam has the same width and
      // tangent on both sides. Stay tight through the waist, Pop on exit.
      const xs = [0, -4, -7, -3, 3, 7, 0]
      const widths = [14, 12, 10, 5, 5, 13, 16]
      for (let i = 0; i < 6; i++) {
        const x = (xs[i] + xs[i + 1]) / 2
        const z = 8 + i * 14
        const step = road(x, z, z + 14, 14)
        shape(step, [
          [xs[i] - x, widths[i]],
          [0, (widths[i] + widths[i + 1]) / 2],
          [xs[i + 1] - x, widths[i + 1]],
        ])
        if (i === 1) save(step)
        for (const t of [0.25, 0.75]) ring(xs[i] * (1 - t) + xs[i + 1] * t, z + 14 * t)
      }
      // Two contacts outside the bend trade a charged breakthrough for
      // deliberate landings. The gap down the centre stays fully runnable.
      for (const [i, x, z] of [
        [0, -8.6, 58],
        [1, -5.7, 68],
      ]) {
        const p = at(x, z)
        c.terrain.push(disc('contact' + i, p.x, p.z, p.y, 3.55))
        ring(x, z)
      }
      foe('conflict', 6.1, 81, 0, { span: 1.35 })
      return copperLoop(c, o)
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
          z += 17.6
        }
      }
      return { length: z + 7.5, rise: 0 }
    }
    // An LRU cache. Every line is evicted a moment after its first use.
    case 'cache': {
      const stride = 8
      const depth = stride - 2
      const lanes = [0, -4.6, 0, 4.6, 0, -4.6, 0, 4.6, 0]
      const w = tier > 2 ? 4.8 : 5.6
      lanes.forEach((x, i) => {
        const z = 10 + i * stride
        if (i === 4) save(road(x, z, z + depth, w + 1.4))
        else road(x, z, z + depth, w, 0, { kind: 'cache' })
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
        road(x, z, z + 13, wide ? 11 : 5.4, 0, { kind: 'mask', when: when as 'gather' | 'spread' })
        ring(x, z + 7)
        z += 13
        if (i === plan.length - 1) break
        const rest = tier > 2 ? 4.5 : 6.5
        const deck = road(0, z, z + rest, 10.5)
        if (i === 1) save(deck)
        z += rest
        if (wide) foe('miss', x, z - 6)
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
      c.syncs.push({ id: tag, ...at(0, 47), width: 22 })
      return { length: 56, rise: 0 }
    }
  }
}
