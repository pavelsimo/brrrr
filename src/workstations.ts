import * as T from 'three'
import { railEdge } from './course.ts'
import { intakeAt } from './turbines.ts'
import { screenAt } from './screen-layout.ts'
import { section } from './slides.ts'
import type { Game } from './sim.ts'
import type { Level } from './levels.ts'

// Stations face the running line. Pitch provides space for the whole
// rotating assembly, including the stroke of the press and the frozen falls.
export const machines = {
  hopper: { part: 'Oscillator', start: 58, pitch: 37, main: 0xffaa33, secondary: 0x43faff },
  volta: { part: 'Inductor', start: 15, pitch: 29, main: 0x12ffbd, secondary: 0x9ca5ff },
  kepler: { part: 'Cryostat', start: 28, pitch: 36, main: 0x39ccff, secondary: 0xc3eeff },
  rubin: { part: 'Crossbar', start: 25, pitch: 23, main: 0xff7041, secondary: 0x1afae0 },
  fermi: { part: 'Resonator', start: 24, pitch: 27, main: 0x65ef94, secondary: 0xffb332 },
  pascal: { part: 'StackPress', start: 28, pitch: 29, main: 0xb5ff21, secondary: 0xff9a0a },
  turing: { part: 'RayGate', start: 24, pitch: 32, main: 0xff3589, secondary: 0x669aff },
  blackwell: { part: 'EventHorizon', start: 32, pitch: 46, main: 0xac5bff, secondary: 0xffb851 },
  ada: { part: 'LightVault', start: 20, pitch: 33, main: 0xee0945, secondary: 0x22dcff },
} as const
export type District = keyof typeof machines
export function onSilicon(level: Level): level is District {
  return Object.hasOwn(machines, level)
}

export function workstations(game: Game) {
  const { level, course: c, halfpipe } = game
  const stations: T.Matrix4[] = []
  if (!onSilicon(level)) return stations
  const spec = machines[level]
  const decks = [...c.terrain, ...c.lifts(0)]
  function place(x: number, y: number, z: number, angle: number, scale: number) {
    const pose = new T.Matrix4().makeRotationY(angle)
    pose.scale(new T.Vector3(scale, scale, scale))
    stations.push(pose.setPosition(x, y, -z))
  }
  for (const s of [-1, 1]) {
    for (let i = 0; ; i++) {
      const z = spec.start + (s < 0 ? 0 : spec.pitch * 0.47) + i * spec.pitch
      if (z > c.arena.z - 46) break
      if (c.tunnel && z > c.tunnel.entry.z - 12 && z < c.tunnel.end + 9) continue
      const slide = c.slides?.find((sl) => z >= sl.z && z <= sl.end)
      const floor = slide
        ? section(slide, z)
        : c.terrain.reduce((a, b) => (Math.abs(a.z - z) < Math.abs(b.z - z) ? a : b))
      const offset = Math.sin(i * 2.39 + s)
      const outer = intakeAt(level, s, z, 11) || (level === 'ada' && screenAt(s, z))
      const scale = outer ? 0.91 : 1 + 0.16 * offset
      // The cranes, rails and banks extend beyond the nearest rectangle.
      // Measure a full bay around it, on each side independently.
      let edge = Math.max(9, halfpipe.edge(s, z, 15), railEdge(c.rails, s, z, 16) + 2.5)
      for (const flume of c.slides ?? []) {
        if (z + 16 < flume.z || z - 16 > flume.end) continue
        // The peak of a bank can be well outside the line between its docks.
        const reach = Math.max(s * flume.x, s * flume.endX) + Math.max(0, s * flume.bend)
        edge = Math.max(edge, reach + flume.width / 2)
      }
      for (const q of decks) {
        if (Math.abs(q.z - z) > 16 + (q.full?.d ?? q.d ?? 2 * q.r) / 2) continue
        edge = Math.max(
          edge,
          s * (q.travel?.center ?? q.x) + (q.travel?.range ?? 0) + (q.full?.w ?? q.w ?? 2 * q.r) / 2,
        )
      }
      const chase = c.chases[0]
      if (chase && z > chase.z - 20) edge = Math.max(edge, 14)
      const width = level === 'kepler' ? 12.5 : level === 'turing' ? 12 : 9
      const x = Math.max(20 + 2 * offset, edge + width * scale + 3, outer ? 34 : 0)
      const y = floor.y + offset * 2 + (outer ? 5 : 0) - (level === 'rubin' ? 6 : 0)
      place(s * x, y, z, -s * (0.96 + 0.24 * offset), scale)
    }
    // A final pair rises with the lift to frame the guardian and the exit.
    // Mirage has her own vault walls and projection screens here.
    if (level !== 'ada') {
      // The ice collector projects beyond the elbow at both end stations.
      const extra = level === 'kepler' ? 5 : 0
      place(c.arena.x + s * (29 + extra), c.arena.y - 6, c.arena.z + 9, -s * 0.92, 1.08)
      place(c.arena.x + s * (19 + extra), c.arena.y - 4, c.finish + 9, -s * 0.58, 0.86)
    }
  }
  return stations
}

// The molten channel continues under the press and the breakaway runway.
// The final caster ends before the lift so its arm clears the arena rim.
export const pours = [
  [19.4, 1.56, 61],
  [13.7, 5.4, 127],
  [-17, 8, 198],
  [16.4, 8, 254],
  [-14.5, 8, 309],
  [19.8, 8, 391],
  [-18, 6, 467],
  [16, 5.3, 537],
  [-16, 4.2, 586],
  [17.6, 3.8, 608],
  [-16, 3.8, 681],
  [17.6, 3.8, 749],
]
