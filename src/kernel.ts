import { deckRadius, liftHeight } from './arena.ts'
import { memoryShields } from './memory-shield.ts'
import { cones, disc, rect, railAt, railLink } from './course.ts'
import { Overclock } from './overclock.ts'
import { chute, section, slideDrop } from './slides.ts'
import { finale, build } from './finale.ts'
import type { Course, Level } from './levels.ts'
import { acts, stageAct, type Act } from './acts.ts'
import type { ChaseSpec } from './chase.ts'
import type { FoeKind, FoeSpec, SyncSpec } from './foes.ts'

// Each section includes its exit checkpoint. The next one starts there.
const programs = {
  tesla: ['forkR', 'stride', 'burst'],
  fermi: ['forkL', 'chimes', 'organ'],
  ada: ['forkR', 'spectrum', 'refraction'],
  rubin: ['forkL', 'drop', 'skyline', 'helix'],
  hopper: ['forkR', 'switchyard', 'deadlock'],
  volta: ['forkL', 'capacitors', 'transformer', 'discharge'],
  ampere: ['forkR', 'channel', 'bandwidth'],
  blackwell: ['forkL', 'gravity', 'crossfire'],
  kepler: ['forkR', 'iceBreak', 'crystals', 'avalanche'],
  maxwell: ['forkL', 'yard', 'furnace', 'transfer', 'crusher'],
  pascal: ['forkR', 'liftOff', 'girders', 'penthouse'],
  turing: ['forkL', 'blink', 'shift', 'cascade', 'race'],
} as const satisfies Record<Level, readonly string[]>

export type FinaleSection = Exclude<(typeof programs)[Level][number], 'forkL' | 'forkR' | 'drop'>

// One of the old patrols on each course gives way to its headline enemy, so
// the opening already hints at what waits in the ambush rooms.
const vanguard: Record<Level, FoeKind> = {
  tesla: 'interrupt',
  hopper: 'leak',
  volta: 'scoreboard',
  ampere: 'interrupt',
  kepler: 'miss',
  rubin: 'interrupt',
  fermi: 'miss',
  maxwell: 'leak',
  pascal: 'scoreboard',
  turing: 'miss',
  blackwell: 'interrupt',
  ada: 'miss',
}

export function extend(level: Level, course: Course) {
  const start = course.terrain.find((s) => s.id === 'port')!
  const terrain = course.terrain.map((s) => (s === start ? { ...s, id: 'dispatch' } : s))
  const checkpoints = [...course.checkpoints, 'dispatch']
  const powers = [...course.powers]
  const rings = [...course.rings]
  const beams = [...(course.beams ?? [])]
  const links = [...(course.railLinks ?? [])]
  const extra = finale(course)
  const foes: FoeSpec[] = [...(course.foes ?? [])]
  const syncs: SyncSpec[] = [...(course.syncs ?? [])]
  const chases: ChaseSpec[] = [...(course.chases ?? [])]
  // Never on top of a respawn point, or in the range of a Kernel Strike.
  const decks = terrain.filter((s) => checkpoints.includes(s.id))
  // Tesla keeps its gentle first patrol.
  const patrol = extra.enemies.findLastIndex(
    (e) =>
      level !== 'tesla' &&
      !e.platform &&
      e.kind === 'dropout' &&
      decks.every((s) => Math.hypot(s.x - e.x, s.z - e.z) > 8) &&
      powers.every((p) => p.kind !== 'salvo' || p.z > e.z || p.z < e.z - 45),
  )
  if (patrol >= 0) {
    const [{ x, y, z }] = extra.enemies.splice(patrol, 1)
    foes.push({ kind: vanguard[level], x, y, z })
  }
  const layout = {
    ...extra,
    terrain,
    powers,
    beams,
    railLinks: links,
    rings,
    foes,
    syncs,
    chases,
    checkpoints,
  }
  const x = start.x
  let { z, y } = start
  const hub = (id: string) => {
    const deck = rect(id, x, z, y, 16, 16)
    terrain.push(deck)
    checkpoints.push(deck.id)
    rings.push({ x, z, y: y + 1 })
  }
  const extraPulses: NonNullable<Course['pulses']> = {}
  let act = 0
  const perform = (list: readonly Act[]) => {
    for (const next of list) {
      const tag = 'k' + act + 'x'
      if (next.kind === 'prisms') {
        extraPulses[checkpoints.at(-1)!] = { gather: tag + '0', spread: tag + '1' }
        extraPulses[tag + '2'] = { gather: tag + '3', spread: tag + '4' }
      }
      const { length, rise } = stageAct(next, layout, { x, y, z }, tag, level)
      z += length
      y += rise
      hub('hub' + act++)
    }
  }
  // One common lip, two independent runs. The gold chute sweeps
  // farther out for crystals. The mint chute carries a shield.
  const forks: Partial<Record<Level, [number, number]>> = {
    ampere: [40, -3],
    rubin: [48, 5],
    fermi: [44, -4],
    maxwell: [50, 5.5],
    pascal: [42, 4],
    ada: [52, -6],
  }
  function slideFork([length, bend]: [number, number]) {
    for (const side of [-1, 1]) {
      const gold = Math.sign(bend) === side
      const slide = chute(
        gold ? 'goldChute' : 'mintChute',
        x + side * 4,
        x + side * 4,
        z + 8,
        z + length + 8,
        y,
        8,
        gold ? bend : side * 1.65,
      )
      extra.slides.push(slide)
      for (const fraction of gold ? [0.14, 0.32, 0.5, 0.68, 0.86] : [0.24, 0.76]) {
        const q = section(slide, slide.z + length * fraction)
        rings.push({ x: q.x, y: q.y + 1, z: q.z })
      }
      if (!gold) {
        const q = section(slide, slide.z + length * 0.5)
        powers.push({ kind: 'clone', x: q.x, y: q.y + 1, z: q.z })
      }
    }
    z += length + 16
    y -= slideDrop
    hub('spillway')
  }
  const last = programs[level].length - 1
  for (const [i, section] of programs[level].entries()) {
    // The Overclock ramp lands on the second hub, so acts start after it.
    if (i === last) {
      perform(acts[level][0])
      const fork = forks[level]
      if (fork) slideFork(fork)
    }
    const id = String(i)
    if (section === 'forkL' || section === 'forkR') {
      const side = section === 'forkL' ? -1 : 1
      const glider = level === 'fermi' || level === 'maxwell'
      terrain.push(
        // Flat entry collider only. The halfpipe handles contact after entry.
        rect('mask' + id, x - side * (glider ? 2.5 : 1.5), z + 15, y, glider ? 10.4 : 12.4, 14),
        rect('uniform' + id, x + side * (glider ? 6 : 7), z + 24, y, glider ? 5.6 : 4.6, 32),
      )
      // Tesla's mint branch rewards a clean landing with shared memory.
      if (level !== 'tesla') powers.push({ kind: 'clone', x: x + side * 6.2, z: z + 8, y: y + 1 })
    } else if (section === 'drop') {
      y -= 18
      links.push([checkpoints.at(-1)!, 'join' + id, -10])
    } else {
      y += build(section, layout, { x, y, z })
    }
    z += 48
    hub('join' + id)
  }
  perform(acts[level][1])
  // Patrol the valley under the strips. Use the same positions and
  // swept shell collision as regular Dropouts, including jump clears.
  const pipe = new Overclock({ level, course: { terrain } })
  if (pipe.style === 'slalom' || pipe.style === 'sweep' || pipe.style === 'wall') {
    for (const d of pipe.style === 'slalom' ? [22, 44] : [32]) {
      extra.enemies.push({
        kind: 'dropout',
        x: pipe.center(d),
        y: pipe.floor(d, 0),
        z: pipe.start + d,
        range: 0.6,
      })
    }
  }
  const rails = links.map(([from, to, bend]) => {
    const start = terrain.find((s) => s.id === from)
    const end = terrain.find((s) => s.id === to)
    if (!start || !end)
      throw new Error('Unknown rail endpoint on ' + course.name + ' (' + from + ' to ' + to + ')')
    const rail = railLink(start, end, bend, terrain)
    for (const fraction of [0.23, 0.5, 0.77]) {
      const p = railAt(rail.path.at(-1)!.s * fraction, rail.path)
      rings.push({ ...p, y: p.y + 1 })
    }
    return rail
  })
  // A launch pad belongs on the last hub before its landing, or it would
  // throw 07 clean over the set pieces in between.
  const deckOf = (id: string) => terrain.find((s) => s.id === id)!
  const pulses =
    course.pulses &&
    Object.fromEntries(
      Object.entries(course.pulses).map(([id, pad]) => {
        const from = deckOf(id),
          to = deckOf((pad.gather ?? pad.spread)!)
        const last = terrain.findLast(
          (s) => (/^hub\d/.test(s.id) || s.id === 'spillway') && s.z > from.z && s.z < to.z,
        )
        return [last?.id ?? id, pad]
      }),
    )
  if (pulses) Object.assign(pulses, extraPulses)
  if (level === 'fermi') {
    // Keep an actual gap between the alternating banks. The centre
    // seam used to support 07 during every swap.
    for (const deck of terrain) {
      if (deck.mech?.kind !== 'bank') continue
      deck.x += Math.sign(deck.x - start.x) * 0.85
      if (deck.mech.phase === 0) rings.push({ x: deck.x, z: deck.z, y: deck.y + 1 })
    }
  }
  // Side routes carry their own crystal trail, even with a full warp.
  const prizes: Partial<Record<Level, string[]>> = {
    hopper: cones.map((s) => s.id),
    rubin: ['needle', 'crossbar', 'spire', 'elbow', 'throat'],
    pascal: ['hoist', 'hoist2', 'landingB'],
    turing: ['overtake', 'pass'],
    blackwell: ['eclipse'],
    ada: ['jade'],
  }
  for (const id of prizes[level] ?? []) {
    const q = deckOf(id)
    const offsets = q.r || q.d! < 7 ? [0] : [-3, 0, 3]
    for (const dz of offsets) {
      const z = q.z + dz
      if (powers.every((p) => Math.abs(p.y - q.y - 1) > 3 || Math.hypot(p.x - q.x, p.z - z) >= 3))
        rings.push({ x: q.x, z, y: q.y + 1 })
    }
  }
  const elevator = rect('elevator', x, z + 15, y, 18, 16)
  const arena = disc('dome', x, z + 20, y + liftHeight, deckRadius)
  const finish = arena.z + 24
  terrain.push(elevator, arena, rect('port', x, finish - 2, arena.y, 16, 20))
  return {
    ...course,
    pulses,
    slides: extra.slides.length ? extra.slides : undefined,
    enemies: extra.enemies,
    locks: extra.locks,
    lifts: extra.lifts,
    pads: extra.pads,
    blockers: extra.blockers,
    heat: extra.heat,
    rails,
    terrain,
    shields: memoryShields(level, terrain),
    arena,
    elevator,
    checkpoints,
    powers,
    rings,
    beams,
    foes,
    syncs,
    chases,
    mechs: new Map(terrain.filter((s) => s.mech).map((s) => [s.id, s])),
    finish,
  }
}
