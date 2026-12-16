import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, type Input } from '../src/sim.ts'
import { Tutorial } from '../src/tutorial.ts'

test('the tutorial waits for each action and delivers a full warp through the real gate', () => {
  const g = new Game('hopper', { bossIntro: true })
  const guide = new Tutorial()
  const run = (input: Input) => {
    for (let n = 0; n < 1000 && !g.finished; n++) {
      const action = guide.input(input)
      if (!action) return
      g.step(action)
      guide.update(g)
      assert.ok(!g.events.some((e) => ['recover', 'shared', 'crash', 'loss'].includes(e.type)))
    }
  }
  const forward = { z: 1 }
  const gather = { z: 1, gather: true }
  run({ jump: true, x: -1 })
  assert.equal(g.tick, 0)
  run(forward)
  assert.equal(g.ground, 'deck')
  assert.equal(g.lanes, 16)
  run({ x: -0.8 })
  assert.equal(g.dock, '02')
  assert.equal(g.shared, 4)
  for (const landing of ['link', 'link2']) {
    run(forward)
    assert.equal(guide.stage, 'jump')
    assert.equal(guide.prompt(false, 'J', 'K')[1], 'W + J')
    const edge: number = g.tick
    run(gather)
    assert.equal(g.tick, edge)
    run({ ...forward, jump: true })
    assert.equal(guide.stage, 'gather')
    assert.equal(guide.prompt(false, 'J', 'K')[1], 'W + K')
    assert.equal(guide.prompt(true, 'A', 'X')[1], 'Stick ↑ + X')
    const apex: number = g.tick
    run(forward)
    assert.equal(g.tick, apex)
    run(gather)
    assert.equal(g.ground, landing)
    assert.equal(g.tight, 1)
    assert.equal(g.lanes, 32)
  }
  run(forward)
  assert.equal(guide.stage, 'stomp')
  assert.equal(g.boss.active, true)
  assert.equal(g.boss.spec.hp, 1)
  assert.equal(new Game().boss.spec.hp, 3)
  run({ jump: true })
  assert.equal(g.boss.clear, true)
  run(forward)
  assert.equal(g.finished, true)
  assert.equal(g.lanes, 32)
})
