import { stageAct, type Act } from '../src/acts.ts'
import { rect } from '../src/course.ts'
import { finale } from '../src/finale.ts'
import { Encounters } from '../src/encounters.ts'
import { Game } from '../src/sim.ts'
import type { Level } from '../src/levels.ts'

// Exercise the actual attack, wave and eviction rules independently of
// which cities currently schedule combat rooms. Never mutate the campaign.
export function rehearsal(level: Level = 'volta', kind: Act['kind'] = 'ambush') {
  const g = new Game(level)
  const c = g.course
  const scene: Parameters<typeof stageAct>[1] = {
    ...finale(c),
    terrain: [],
    rings: [],
    beams: [],
    railLinks: [],
    foes: [],
    stations: [],
    syncs: [],
    chases: [],
    checkpoints: [],
    enemies: [],
    heat: [],
    blockers: [],
  }
  const foes: Act['foes'] =
    level === 'kepler'
      ? ['miss', 'interrupt', 'miss']
      : level === 'volta'
        ? ['scoreboard', 'scoreboard']
        : ['leak', 'interrupt']
  if (kind === 'banks') scene.terrain.push(rect('approach', 0, 200, 8, 16, 16))
  stageAct({ kind, tier: kind === 'cache' ? 2 : 1, foes }, scene, { x: 0, y: 8, z: 200 }, 'k1x', level)
  g.course = {
    ...c,
    ...scene,
    terrain: scene.terrain,
    slides: [],
    rails: [],
    tunnel: undefined,
    mechs: new Map(scene.terrain.filter((s) => s.mech).map((s) => [s.id, s])),
  }
  g.encounters = new Encounters(g.course)
  g.tick = 1
  return g
}
