import test from 'node:test'
import assert from 'node:assert/strict'
import { HZ, highway } from '../src/course.ts'
import { Game } from '../src/sim.ts'
import { capacity } from '../src/coherence.ts'
import { frames } from './routes.ts'

function advance(game: Game, ticks: number, gather = true) {
  for (let i = 0; i < ticks; i++) game.step({ gather })
}

test('Gather warns at 3 and 5 seconds and detaches one follower at 7, 8 and 9 seconds', () => {
  const g = new Game()
  advance(g, HZ)
  assert.equal(g.tick, 0)
  assert.equal(g.coherence.remaining, capacity)
  g.shared = 4
  g.step({ gather: true, jump: true })
  advance(g, 3 * HZ - 2)
  assert.equal(g.coherence.stage, 'stable')
  advance(g, 1)
  assert.equal(g.coherence.stage, 'unstable')
  advance(g, 2 * HZ)
  assert.equal(g.coherence.stage, 'critical')
  advance(g, 2 * HZ - 1)
  for (let lanes = 4; lanes > 1; lanes--) {
    assert.equal(g.lanes, lanes)
    advance(g, 1)
    assert.equal(g.lanes, lanes - 1)
    assert.equal(g.coherence.stage, 'empty')
    assert.deepEqual(g.events, [{ type: 'loss', value: 1 }])
    assert.equal(g.fallen.at(-1)?.tick, g.tick)
    advance(g, HZ - 1)
  }
  advance(g, HZ * 5)
  assert.equal(g.lanes, 1)
  assert.equal(g.shared, 4)
  assert.equal(g.awake, 4)
  assert.equal(g.fallen.length, 0)
})

test('spreading recovers two ticks per tick, including after a loss', () => {
  const g = new Game()
  g.step({ jump: true })
  advance(g, capacity - 1)
  advance(g, 1, false)
  assert.equal(g.coherence.remaining, 3)
  advance(g, 2)
  assert.equal(g.lanes, 4)
  advance(g, 1)
  assert.equal(g.lanes, 3)
  advance(g, capacity / 2 - 1, false)
  assert.equal(g.coherence.remaining, capacity - 2)
  advance(g, 20, false)
  assert.equal(g.coherence.remaining, capacity)
  advance(g, capacity)
  assert.equal(g.lanes, 2)
})

test('automatic rail formation restores coherence even with Gather toggled on', () => {
  const g = new Game()
  for (const action of frames('220 w,90 a')) g.step(action)
  assert.ok(g.rail >= 0)
  advance(g, 200)
  assert.equal(g.tight, 1)
  assert.equal(g.coherence.remaining, capacity)
})

test('Gather works before takeoff across both narrow Hopper gaps', () => {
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

test('Gather never changes acceleration, speed or distance on foot or in the air', () => {
  for (const boost of [false, true]) {
    const wide = new Game()
    const pack = new Game()
    for (const g of [wide, pack]) {
      g.ground = 'bus'
      g.p = { x: highway[0].x, y: highway[0].y, z: 40.1 }
      if (boost) g.encounters.activate(g, 'cache')
    }
    for (let tick = 0; tick < 100; tick++) {
      const input = { z: 1, jump: tick === 40 }
      wide.step(input)
      pack.step({ ...input, gather: tick < 60 || tick >= 90 })
      assert.deepEqual(pack.p, wide.p)
      assert.deepEqual(pack.v, wide.v)
      if (tick === 35) assert.equal(pack.v.z, boost ? 18 : 12)
    }
  }
})
