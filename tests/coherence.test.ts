import test from 'node:test'
import assert from 'node:assert/strict'
import { HZ, highway } from '../src/course.ts'
import { Game } from '../src/sim.ts'
import { capacity, overheatCooldown } from '../src/coherence.ts'
import { frames } from './routes.ts'

function advance(game: Game, ticks: number, gather = true) {
  for (let i = 0; i < ticks; i++) game.step({ gather })
}

test('Thermal Overclock charges Warp Pop on hold and safely blows off at redline without losing threads', () => {
  const g = new Game()
  advance(g, HZ)
  assert.equal(g.tick, 0)
  assert.equal(g.coherence.remaining, capacity)
  g.step({ gather: true, jump: true })
  advance(g, Math.round(0.8 * HZ))
  assert.equal(g.coherence.popReady, true)
  assert.equal(g.coherence.stage, 'hot')
  // Release in the sweet spot fires a Warp Pop speed surge!
  g.step({ gather: false })
  assert.ok(g.events.some((e) => e.type === 'warpPop'))
  assert.equal(g.warpPops, 1)
  assert.ok(g.warpPopBoost > 0.9)
  assert.equal(g.lanes, 4)

  // Holding all the way to redline triggers a safe thermal blow-off (zero silent thread deletion).
  advance(g, capacity + 2, true)
  assert.ok(g.coherence.overheat > 0)
  assert.equal(g.coherence.stage, 'overheat')
  assert.equal(g.lanes, 4)
  advance(g, overheatCooldown + 2, false)
  assert.equal(g.coherence.overheat, 0)
})

test('automatic rail formation restores thermal charge even with Gather held', () => {
  const g = new Game()
  for (const action of frames('220 w,90 a')) g.step(action)
  assert.ok(g.rail >= 0)
  advance(g, 200)
  assert.equal(g.tight, 1)
  assert.equal(g.coherence.remaining, capacity)
})

test('Gather works cleanly before takeoff across narrow Hopper gaps', () => {
  const g = new Game()
  g.lanes = g.awake = 32
  g.ground = 'bus'
  g.p = { x: highway[0].x, y: highway[0].y, z: 53 }
  for (const [edge, landing] of [
    [55, 'link'],
    [66.5, 'link2'],
  ] as const) {
    for (let n = 0; g.p.z < edge && n < 240; n++) g.step({ z: 1, gather: true })
    g.step({ z: 1, gather: true, jump: true })
    for (let n = 0; !g.ground && n < 120; n++) g.step({ z: 1, gather: true })
    assert.equal(g.ground, landing)
    assert.equal(g.lanes, 32)
  }
})

test('a one-tick release cannot recycle a Warp Pop while the crew stays folded', () => {
  const g = new Game()
  g.step({ jump: true, gather: true })
  advance(g, HZ)
  g.step({})
  assert.equal(g.warpPops, 1)
  for (let i = 0; i < 3; i++) {
    advance(g, HZ)
    assert.equal(g.warpPopBoost, 0)
    g.step({})
    assert.ok(g.tight > 0.9)
    assert.equal(g.warpPops, 1)
  }
  advance(g, 20, false)
  advance(g, HZ)
  g.step({})
  assert.equal(g.warpPops, 2)
})
