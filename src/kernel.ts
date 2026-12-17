import { deckRadius, liftHeight } from './arena.ts'
import { matrixFloors } from './matrix.ts'
import { disc, rect, railAt, railLink } from './course.ts'
import { finale, build } from './finale.ts'
import type { Course, Level } from './levels.ts'

// Each section includes its exit checkpoint. The next one starts there.
const programs = {
  tesla: ['forkR', 'stride', 'burst'],
  fermi: ['forkL', 'chimes', 'organ'],
  ada: ['forkR', 'spectrum', 'refraction'],
  rubin: ['forkL', 'drop', 'skyline', 'helix'],
  hopper: ['forkR', 'switchyard', 'deadlock'],
  volta: ['forkL', 'capacitors', 'arc', 'transformer', 'overload', 'discharge'],
  ampere: ['forkR', 'channel', 'bandwidth'],
  blackwell: ['forkL', 'gravity', 'crossfire'],
  kepler: ['forkR', 'iceBreak', 'crystals', 'frost', 'avalanche'],
  maxwell: ['forkL', 'yard', 'furnace', 'firewall', 'forkR', 'transfer', 'crusher'],
  pascal: ['forkR', 'liftOff', 'girders', 'penthouse'],
  turing: [
    'forkL',
    'blink',
    'flip',
    'toggle',
    'mirror',
    'sweep',
    'forkR',
    'shift',
    'cascade',
    'surge',
    'race',
  ],
} as const satisfies Record<Level, readonly string[]>

export type FinaleSection = Exclude<(typeof programs)[Level][number], 'forkL' | 'forkR' | 'drop'>

export function extend(level: Level, course: Course) {
  const start = course.terrain.find((s) => s.id === 'port')!
  const terrain = course.terrain.map((s) => (s === start ? { ...s, id: 'dispatch' } : s))
  const checkpoints = [...course.checkpoints, 'dispatch']
  const powers = [...course.powers]
  const rings = [...course.rings]
  const beams = [...(course.beams ?? [])]
  const links = [...(course.railLinks ?? [])]
  const extra = finale(course)
  const layout = { ...extra, terrain, powers, beams, railLinks: links }
  const x = start.x
  let { z, y } = start
  for (const [i, section] of programs[level].entries()) {
    const id = String(i)
    if (section === 'forkL' || section === 'forkR') {
      const side = section === 'forkL' ? -1 : 1
      terrain.push(
        rect('mask' + id, x - side * 1.5, z + 24, y, 11, 32),
        rect('uniform' + id, x + side * 7, z + 24, y, 4.6, 32),
      )
      powers.push({ kind: 'clock', x: x + side * 6.2, z: z + 8, y: y + 1 })
    } else if (section === 'drop') {
      y -= 18
      links.push([checkpoints.at(-1)!, 'join' + id, -10])
    } else {
      y += build(section, layout, { x, y, z })
    }
    z += 48
    const hub = rect('join' + id, x, z, y, 16, 16)
    terrain.push(hub)
    checkpoints.push(hub.id)
    rings.push({ x, z, y: y + 1 })
  }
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
  const elevator = rect('elevator', x, z + 15, y, 18, 16)
  const arena = disc('dome', x, z + 20, y + liftHeight, deckRadius)
  const finish = arena.z + 24
  terrain.push(elevator, arena, rect('port', x, finish - 2, arena.y, 16, 20))
  return {
    ...course,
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
    finish,
  }
}
