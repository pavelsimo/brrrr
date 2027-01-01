// Run with node tests/pilot/pacing.ts. Fork the recorded clears every third
// of a second and see how far forward alone takes the pilot. Long windows
// are review candidates: a lucky line through live hazards can also pass.
import assert from 'node:assert/strict'
import { HZ } from '../../src/course.ts'
import { levels, type Level } from '../../src/levels.ts'
import { Game, type Input } from '../../src/sim.ts'
import { frames } from '../routes.ts'
import { clone } from './pilot.ts'
import { decode } from './tape.ts'
import clears from './clears.json' with { type: 'json' }
import routes from './routes.json' with { type: 'json' }

function running(g: Game) {
  return !(
    g.boss.entered ||
    g.ascending ||
    g.glide ||
    g.ride ||
    g.link ||
    g.tunnel ||
    g.overclock ||
    g.split ||
    g.chase.active
  )
}

const interrupts = new Set(['hit', 'crash', 'heat', 'snatch', 'loss', 'recover', 'fall', 'shield', 'ambush'])
function coast(start: Game) {
  const g = clone(start)
  let air = 0
  // Allow short steps down. Stop on lost footing, a forced stop, damage
  // or a change in controls. Rings, checkpoints and speed pads don't count.
  for (let i = 0; i < 20 * HZ; i++) {
    g.step({ z: 1 })
    air = g.ground ? 0 : air + 1
    if (!running(g) || air > HZ * 0.18 || g.v.z < 3 || g.events.some((e) => interrupts.has(e.type))) break
  }
  return {
    start: start.p.z,
    end: g.p.z,
    seconds: (g.tick - start.tick) / HZ,
    from: start.ground,
    to: g.ground || 'air',
  }
}

function inspect(level: Level, name: string, inputs: Iterable<Input>) {
  const g = new Game(level)
  const windows: ReturnType<typeof coast>[] = []
  let next = 0
  for (const input of inputs) {
    g.step(input)
    if (g.ascending || g.boss.entered) break
    if (g.tick < next || !g.ground || !running(g) || g.v.z < 6) continue
    next = g.tick + HZ / 3
    windows.push(coast(g))
  }
  assert.ok(g.ascending || g.boss.entered, name + ' did not reach the lift')
  assert.ok(windows.length, name + ' has no running samples')
  const longest: typeof windows = []
  for (const w of windows.sort((a, b) => b.seconds - a.seconds)) {
    if (longest.length && w.seconds < 4) break
    if (longest.some((r) => r.start < w.end && w.start < r.end)) continue
    longest.push(w)
  }
  console.log(
    name,
    longest
      .map(
        ({ seconds, from, to, start, end }) =>
          `${seconds.toFixed(1)}s ${from} → ${to} (${Math.round(start)}–${Math.round(end)} m)`,
      )
      .join(' | '),
  )
}

for (const level of levels) inspect(level, level, decode(clears[level].tape))
for (const [level, names] of [
  ['hopper', ['rail', 'wings', 'pads', 'tunnel', 'splitRun']],
  ['volta', ['volta']],
  ['blackwell', ['blackwell', 'right', 'core']],
] as const)
  for (const name of names) inspect(level, level + '/' + name, frames(routes[name]))
