import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/sim.ts'
import { frames } from './routes.ts'
import routes from './pilot/routes.json' with { type: 'json' }

// The route names identify the opening. The complete input tapes include
// missed jumps, rescues, all three boss acts and the final run to the gate.
// A full pack at the finish must not hide an extra recovery on the way.
for (const [route, level, dock, maxFalls] of [
  ['rail', 'hopper', '02', 6],
  ['wings', 'hopper', '02', 4],
  ['pads', 'hopper', '06', 8],
  ['tunnel', 'hopper', '04', 7],
  ['splitRun', 'hopper', '02', 5],
  ['volta', 'volta', '11', 1],
  ['blackwell', 'blackwell', '31', 4],
  ['core', 'blackwell', '33', 8],
  ['right', 'blackwell', '32', 8],
] as const) {
  test(level + ' via ' + route + ' reaches the gate from spawn with a full warp', () => {
    const g = new Game(level)
    const inputs = frames(routes[route])
    let falls = 0
    for (const input of inputs) {
      g.step(input)
      if (g.events.some((e) => e.type === 'recover')) falls++
      if (g.finished) break
    }
    assert.ok(g.finished)
    assert.equal(g.tick, inputs.length)
    assert.equal(g.dock, dock)
    assert.equal(g.lanes, 32)
    assert.ok(falls <= maxFalls, falls + ' recoveries')
  })
}
