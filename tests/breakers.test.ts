import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/sim.ts'
import { levels } from '../src/levels.ts'
import { Chain } from '../src/chain.ts'
import { on } from '../src/course.ts'

test('optional practice targets leave space for the ring line on every course', () => {
  for (const level of levels) {
    const g = new Game(level)
    for (const { base } of g.breakers.targets)
      for (const ring of g.course.rings)
        assert.ok(Math.hypot(base.x - ring.x, base.z - ring.z) >= 2.5, level + ' at ' + base.z)
  }
})

test('Kepler has no practice crystals on the course', () => {
  const g = new Game('kepler')
  assert.deepEqual(g.breakers.targets, [])
})

test('passing a mint target on a lower floor cannot award a practice hit', () => {
  const g = new Game('tesla')
  g.ground = 'runway'
  g.tight = 1
  for (const target of g.breakers.targets) {
    g.p = { ...target.base, y: target.base.y - 4 }
    g.breakers.update(g)
    assert.equal(target.hit, -1)
  }
})

for (const level of ['tesla', 'rubin', 'maxwell', 'pascal', 'turing', 'ada'] as const) {
  test(level + ' breaker pays for the right counter once, and misses never take lanes', () => {
    const g = new Game(level)
    const target = g.breakers.targets[0]
    const chain = new Chain()
    g.tick = 100
    g.p = { ...target.base }
    g.breakers.update(g)
    assert.equal(g.breakers.count, 0)
    assert.equal(g.lanes, 4)
    assert.equal(g.shared, 0)
    const q = target.p
    g.p = { x: q.x, y: q.y - 0.8, z: q.z }
    switch (target.kind) {
      case 'low':
        g.tight = 1
        break
      case 'wave':
        g.p.y += 1.2
        g.ground = ''
        break
      case 'rise':
      case 'high':
        g.ground = ''
        g.v.y = 3
        break
    }
    g.breakers.update(g)
    assert.equal(g.breakers.count, 1)
    assert.equal(g.shared, 4)
    assert.equal(g.lanes, 4)
    assert.ok(chain.update(g))
    g.events.length = 0
    g.shared = 0
    g.breakers.update(g)
    assert.equal(g.shared, 0)
    assert.equal(g.events.length, 0)
  })
}

test('live patrols replace the practice beetles on their own decks', () => {
  for (const [level, id, kind] of [
    ['hopper', 'localLine', 'divergence'],
    ['volta', 'fuse', 'leak'],
    ['volta', 'sector0Spine', 'miss'],
    ['ampere', 'forge', 'conflict'],
    ['fermi', 'dispatch', 'miss'],
    ['blackwell', 'sector0Spine', 'interrupt'],
  ] as const) {
    const g = new Game(level)
    assert.deepEqual(g.breakers.targets, [], level)
    const deck = g.course.terrain.find((s) => s.id === id)!
    assert.ok(
      g.course.foes.some((f) => f.kind === kind && !f.wave && f.y === deck.y && on(f, deck, 0)),
      id,
    )
  }
})
