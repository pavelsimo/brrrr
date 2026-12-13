import { disc, rect, railAt, railLink } from './course.ts'
import type { Course, Level } from './levels.ts'

// Each instruction spans three platform pitches. The last platform is a
// checkpoint shared with the next instruction.
type Section = 'forkL' | 'forkR' | 'rise' | 'fall' | 'left' | 'right' | 'dash' | 'slalom' | 'pins' | 'drop'
const programs: Record<Level, Section[]> = {
  rubin: ['forkL', 'drop', 'pins', 'dash'],
  hopper: ['forkR', 'right', 'pins'],
  volta: ['forkL', 'pins', 'dash', 'rise', 'left', 'fall'],
  ampere: ['forkR', 'slalom', 'dash'],
  blackwell: ['forkL', 'rise', 'slalom'],
  kepler: ['forkR', 'dash', 'left', 'dash', 'right'],
  maxwell: ['forkL', 'left', 'slalom', 'dash', 'forkR', 'pins', 'right'],
  pascal: ['forkR', 'rise', 'pins', 'rise'],
  turing: ['forkL', 'dash', 'right', 'rise', 'slalom', 'dash', 'forkR', 'left', 'fall', 'dash', 'pins'],
}

export function extend(level: Level, course: Course) {
  const start = course.terrain.find((s) => s.id === 'port')!
  const terrain = course.terrain.map((s) => (s === start ? { ...s, id: 'dispatch' } : s))
  const checkpoints = [...course.checkpoints, 'dispatch']
  const powers = [...course.powers]
  const rings = [...course.rings]
  const beams = [...(course.beams ?? [])]
  const links = [...(course.railLinks ?? [])]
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
    } else if (section === 'dash') {
      terrain.push(rect('burst' + id, x, z + 24, y, 12, 32))
      powers.push({ kind: 'cache', x, z: z + 9, y: y + 1 })
      for (const offset of [18, 34])
        beams.push({ x, z: z + offset, y, width: 12, phase: i * 53 + offset * 9 })
    } else {
      const rise = section === 'rise' ? 1.5 : section === 'fall' ? -1.5 : 0
      const offset = section === 'left' ? -5 : section === 'right' ? 5 : section === 'slalom' ? 3 : 0
      for (const n of [1, 2]) {
        y += rise
        const dx = n === 2 && section === 'slalom' ? -offset : offset
        const width = section === 'pins' ? 4.5 : rise ? 8 : 7
        terrain.push(rect('step' + id + '-' + n, x + dx, z + n * 16, y, width, 12))
        if (n === 1)
          powers.push({
            kind: section === 'pins' ? 'clone' : rise ? 'tensor' : 'mega',
            x: x + dx,
            z: z + 16,
            y: y + 1,
          })
      }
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
  const arena = disc('dome', x, z + 20, y, 14)
  const finish = arena.z + 24
  terrain.push(arena, rect('port', x, finish - 2, y, 16, 20))
  return {
    ...course,
    rails,
    terrain,
    arena,
    checkpoints,
    powers,
    rings,
    beams,
    finish,
  }
}
