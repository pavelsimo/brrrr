import { deckRadius, liftHeight } from './arena.ts'
import { matrixFloors } from './matrix.ts'
import { disc, rect, railAt, railLink } from './course.ts'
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
  volta: ['forkL', 'capacitors', 'discharge'],
  ampere: ['forkR', 'channel', 'bandwidth'],
  blackwell: ['forkL', 'gravity', 'crossfire'],
  kepler: ['forkR', 'iceBreak', 'avalanche'],
  maxwell: ['forkL', 'yard', 'crusher'],
  pascal: ['forkR', 'liftOff', 'penthouse'],
  turing: ['forkL', 'blink', 'race'],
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
  let act = 0
  const perform = (list: readonly Act[]) => {
    for (const next of list) {
      const tag = 'k' + act + 'x'
      const { length, rise } = stageAct(next, layout, { x, y, z }, tag)
      z += length
      y += rise
      hub('hub' + act++)
    }
  }
  const last = programs[level].length - 1
  for (const [i, section] of programs[level].entries()) {
    // The Overclock ramp lands on the second hub, so acts start after it.
    if (i === last) perform(acts[level][0])
    const id = String(i)
    if (section === 'forkL' || section === 'forkR') {
      const side = section === 'forkL' ? -1 : 1
      terrain.push(
        // Flat entry collider only. The halfpipe handles contact after entry.
        rect('mask' + id, x - side * 1.5, z + 15, y, 11, 14),
        rect('uniform' + id, x + side * 7, z + 24, y, 4.6, 32),
      )
      powers.push({ kind: 'clone', x: x + side * 6.2, z: z + 8, y: y + 1 })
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
  const rails = links.map(([from, to, bend]) => {
    const start = terrain.find((s) => s.id === from)
    const end = terrain.find((s) => s.id === to)
    if (!start || !end)
      throw new Error('Unknown rail endpoint on ' + course.name + ' (' + from + ' to ' + to + ')')
    const rail = railLink(start, end, bend)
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
        const last = terrain.findLast((s) => /^hub\d/.test(s.id) && s.z > from.z && s.z < to.z)
        return [last?.id ?? id, pad]
      }),
    )
  const elevator = rect('elevator', x, z + 15, y, 18, 16)
  const arena = disc('dome', x, z + 20, y + liftHeight, deckRadius)
  const finish = arena.z + 24
  terrain.push(elevator, arena, rect('port', x, finish - 2, arena.y, 16, 20))
  return {
    ...course,
    pulses,
    slides: course.slides ? extra.slides : undefined,
    enemies: extra.enemies,
    locks: extra.locks,
    lifts: extra.lifts,
    pads: extra.pads,
    blockers: extra.blockers,
    heat: extra.heat,
    rails,
    terrain,
    matrices: matrixFloors(level, terrain),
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
