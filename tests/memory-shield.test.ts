import test from 'node:test'
import assert from 'node:assert/strict'
import { Chain } from '../src/chain.ts'
import { courses, levels } from '../src/levels.ts'
import { shieldReach } from '../src/memory-shield.ts'
import { Game } from '../src/sim.ts'

test('each shield has one clear landing spot away from rings and power-ups', () => {
  for (const level of levels) {
    const c = courses[level]
    assert.ok(c.shields.size)
    for (const [id, p] of c.shields) {
      const deck = c.terrain.find((s) => s.id === id)!
      assert.ok(Math.abs(deck.x - p.x) + shieldReach < deck.w! / 2)
      assert.ok(Math.abs(deck.z - p.z) + shieldReach < deck.d! / 2)
      for (const q of [...c.rings, ...c.powers])
        assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 2.35, level + '/' + id)
    }
  }
})

test('running through Volta’s shield pays once, even after a recovery', () => {
  const g = new Game('volta')
  const chain = new Chain()
  const run = () => {
    g.p.x = g.course.shields.get('runway')!.x
    for (let i = 0; i < 80; i++) {
      g.step({ z: 1 })
      chain.update(g)
    }
  }
  run()
  assert.equal(chain.count, 1)
  assert.equal(g.shared, 4)
  assert.ok(g.shieldsTaken.has('runway'))
  g.shared = 0
  g.recover()
  run()
  assert.equal(g.shared, 0)
  assert.equal(chain.count, 1)
  assert.equal(new Game('volta').shieldsTaken.size, 0)
})

test('crossing the old diagonal without touching the shield does nothing', () => {
  const g = new Game('volta')
  g.tick = 1
  g.p = { x: 0, y: 0, z: 4 }
  g.step({ z: 1 })
  assert.equal(g.shared, 0)
  assert.equal(g.shieldsTaken.size, 0)
})

test('a shield protects future landings only and cannot be claimed from above', () => {
  const g = new Game('maxwell')
  const point = g.course.shields.get('merge')!
  g.tick = 1
  g.lanes = g.awake = 32
  g.ground = ''
  g.p = { ...point, y: point.y + 1, x: point.x + 1 }
  g.step()
  assert.equal(g.shared, 0)
  while (!g.ground && g.tick < 120) g.step()
  assert.equal(g.ground, 'merge')
  assert.equal(g.shared, 4)
  assert.ok(g.lanes < 32)
  assert.ok(!g.events.some((e) => e.type === 'shared'))
  assert.ok(g.events.some((e) => e.type === 'memoryShield'))
  assert.equal(new Chain().update(g), false)
})

test('both Hopper shields can be collected independently', () => {
  const g = new Game()
  for (const [id, p] of g.course.shields) {
    g.ground = ''
    g.p = { ...p, y: p.y + 0.01 }
    g.v = { x: 0, y: -4, z: 0 }
    g.step({ z: 1 })
    assert.equal(g.ground, id)
    assert.ok(g.events.some((e) => e.type === 'memoryShield'))
    assert.equal(g.shared, 4)
  }
  assert.equal(g.shieldsTaken.size, 2)
})
