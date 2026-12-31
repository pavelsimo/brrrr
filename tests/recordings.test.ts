import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/sim.ts'
import { frames } from './routes.ts'
import routes from './pilot/routes.json' with { type: 'json' }

// The route names identify the opening. The complete input tapes include
// missed jumps, rescues, all three boss acts and the final run to the gate.
// A full pack at the finish must not hide an extra recovery on the way.
for (const [route, level, dock, maxFalls] of [
  ['rail', 'hopper', '02', 0],
  ['wings', 'hopper', '02', 0],
  ['pads', 'hopper', '06', 2],
  ['tunnel', 'hopper', '04', 5],
  ['splitRun', 'hopper', '02', 0],
  ['volta', 'volta', '11', 1],
  ['blackwell', 'blackwell', '31', 2],
  ['core', 'blackwell', '33', 1],
  ['right', 'blackwell', '32', 2],
] as const) {
  test(level + ' via ' + route + ' reaches the gate from spawn with a full warp', () => {
    const g = new Game(level)
    const inputs = frames(routes[route])
    let falls = 0,
      copies = 0,
      gates = 0
    for (const input of inputs) {
      g.step(input)
      for (const e of g.events) {
        if (e.type === 'recover') falls++
        if (e.type === 'peerCopy') copies++
        if (e.type === 'exit') gates = e.value
      }
      if (g.finished) break
    }
    assert.ok(g.finished)
    assert.equal(g.tick, inputs.length)
    assert.equal(g.dock, dock)
    assert.equal(g.lanes, 32)
    assert.ok(falls <= maxFalls, falls + ' recoveries')
    if (g.course.tunnel) {
      assert.equal(gates, g.course.tunnel.walls.length)
      assert.equal(copies, route === 'core' ? 0 : gates)
    }
    if (route === 'wings') {
      const { depart, clock, caught } = g.machines
      assert.ok(depart && clock && caught && depart < clock && clock < caught)
    }
  })
}
