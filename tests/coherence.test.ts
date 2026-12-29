import test from 'node:test'
import assert from 'node:assert/strict'
import { HZ, highway } from '../src/course.ts'
import { Bot } from '../src/encounters.ts'
import { inBlast } from '../src/foes.ts'
import { Game } from '../src/sim.ts'
import { capacity } from '../src/coherence.ts'
import { frames } from './routes.ts'

function advance(game: Game, ticks: number, gather = true) {
  for (let i = 0; i < ticks; i++) game.step({ gather })
}

test('Gather charges Warp Pop and releasing early keeps the crew together', () => {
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
})

test('heat warns, sheds one thread per second and leaves a single rescue after Warp Pop', () => {
  const g = new Game('tesla')
  g.tick = 1
  advance(g, Math.round(3.4 * HZ))
  assert.equal(g.coherence.stage, 'unstable')
  assert.ok(g.events.some((e) => e.type === 'heatWarning'))
  advance(g, Math.round(0.9 * HZ))
  assert.equal(g.coherence.stage, 'critical')
  advance(g, g.coherence.remaining - 1)
  assert.equal(g.lanes, 4)
  advance(g, 1)
  assert.equal(g.coherence.stage, 'overheat')
  assert.ok(g.events.some((e) => e.type === 'overheat'))
  assert.equal(g.lanes, 3)
  advance(g, HZ - 1)
  assert.equal(g.lanes, 3)
  advance(g, 1)
  assert.equal(g.lanes, 2)
  assert.equal(g.gathering, true)
  assert.equal(g.tight, 1)
  assert.equal(g.loose.length, 0)
  advance(g, 1, false)
  assert.equal(g.coherence.remaining, capacity)
  assert.equal(g.coherence.overheat, 0)
  assert.equal(g.warpPops, 1)
  assert.deepEqual(
    g.loose.map((q) => q.count),
    [2],
  )
  g.p = { ...g.loose[0] }
  advance(g, 25, false)
  assert.equal(g.lanes, 4)
  assert.equal(g.loose.length, 0)
})

test('07 survives prolonged heat and can still fire a Pop', () => {
  const g = new Game()
  g.tick = 1
  advance(g, 10 * HZ)
  assert.equal(g.lanes, 1)
  assert.equal(g.fallen.length, 0)
  advance(g, 1, false)
  assert.equal(g.warpPops, 1)
  assert.deepEqual(
    g.loose.map((q) => q.count),
    [3],
  )
})

test('an immediate re-tuck still allows a safe exit when the heat warning sounds', () => {
  const g = new Game('tesla')
  g.tick = 1
  advance(g, HZ)
  advance(g, 1, false)
  advance(g, capacity - 1)
  assert.ok(g.coherence.popReady)
  advance(g, 1, false)
  assert.equal(g.warpPops, 2)
  assert.equal(g.lanes, 4)
})

test('the Memory Wall takes over a charged Gather without firing or losing a thread to heat', () => {
  const g = new Game('tesla')
  const chase = g.course.chases[0]
  g.tick = 1
  g.p = { x: chase.x, y: chase.y, z: chase.z + 0.1 }
  g.ground = chase.start.id
  g.coherence.remaining = 2
  advance(g, 1)
  assert.ok(g.chase.active)
  advance(g, 40)
  assert.equal(g.warpPops, 0)
  assert.equal(g.lanes, 4)
  assert.ok(g.coherence.remaining > 100)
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
    g.step({})
    assert.ok(g.tight > 0.9)
    assert.equal(g.warpPops, 1)
  }
  assert.equal(g.warpPopBoost, 0)
  advance(g, 20, false)
  advance(g, HZ)
  g.step({})
  assert.equal(g.warpPops, 2)
})

test('a cold charge fills once, marks nearby enemies on every side and bursts from the release point', () => {
  const g = new Game('tesla')
  g.tick = 1
  advance(g, 45)
  assert.equal(g.coherence.charge, 0.5)
  advance(g, 44)
  assert.ok(!g.coherence.popReady)
  advance(g, 1)
  assert.ok(g.events.some((e) => e.type === 'popReady'))
  assert.equal(g.coherence.charge, 1)
  advance(g, 1)
  assert.ok(!g.events.some((e) => e.type === 'popReady'))

  const patrol = (x: number, z: number, y = 0) => new Bot({ kind: 'dropout', x, y, z, range: 0 })
  const bots = [
    patrol(4.7, 0),
    patrol(-4.7, 0),
    patrol(0, -4.7),
    patrol(0, 4.7),
    patrol(4.9, 0),
    patrol(0, 1, 4),
  ]
  g.encounters.bots.push(...bots)
  const [guard] = g.encounters.foes.add({ kind: 'conflict', x: 3, y: 0, z: 3 })
  const targets = [...bots, guard]
  const marks = targets.map((bot) => inBlast(g, bot))
  assert.deepEqual(marks, [true, true, true, true, false, false, true])
  const origin = { ...g.p }
  g.step({ z: 1 })
  assert.deepEqual(
    targets.map((bot) => bot.dead),
    marks,
  )
  assert.equal(g.warpPops, 1)
  assert.equal(g.coherence.charge, 0)
  for (let i = 0; i < 20; i++) g.step({ z: 1 })
  assert.ok(g.p.z > origin.z)
  assert.deepEqual(g.shockwave, { ...origin, radius: 4.8 })
  g.recover()
  assert.equal(g.shockwave, undefined)
})

test('an early spread never fires a partial Warp Pop', () => {
  const g = new Game()
  g.tick = 1
  advance(g, 89)
  advance(g, 1, false)
  assert.equal(g.warpPops, 0)
  assert.equal(g.shockwave, undefined)
})

test('charging again preserves Warp Pop speed on the ground and in the air', () => {
  for (const jump of [false, true]) {
    const run = new Game('tesla')
    const charging = new Game('tesla')
    const braking = new Game('tesla')
    for (const g of [run, charging, braking]) {
      g.step({ z: 1 })
      advance(g, HZ)
      for (let i = 0; i < 24; i++) g.step({ z: 1 })
      assert.equal(g.warpPopBoost, 1)
    }
    for (let i = 0; i < 90; i++) {
      const move = { z: 1, jump: jump && i === 5 }
      run.step(move)
      charging.step({ ...move, gather: true })
      braking.step({ ...move, brake: true })
      assert.deepEqual(charging.v, run.v)
      assert.deepEqual(charging.p, run.p)
    }
    assert.ok(charging.coherence.popReady)
    assert.ok(charging.warpPopBoost > 0)
    assert.equal(braking.warpPopBoost, 0)
    assert.ok(braking.p.z < run.p.z)
  }
})
