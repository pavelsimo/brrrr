import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/sim.ts'
import { levels } from '../src/levels.ts'
import { beamStart, blastTick, lockTick, shuffled, reductionTicks } from '../src/boss.ts'

test('all kernels double the course and gate delivery on a local boss', () => {
  for (const id of levels) {
    const g = new Game(id)
    const { terrain, finish, arena } = g.course
    const old = terrain.find((s) => s.id === 'dispatch')!.z + 2
    assert.ok(finish / old > 1.9 && finish / old < 2.2)
    assert.equal(new Set(terrain.map((s) => s.id)).size, terrain.length)
    g.ground = 'port'
    g.p = { x: arena.x, z: finish, y: arena.y }
    g.after()
    assert.equal(g.finished, false)
    const other = new Game(id)
    g.p = { ...arena }
    g.anchor = { ...arena }
    g.ground = 'dome'
    for (let i = 0; i < 200; i++) g.step({ z: 1 })
    assert.ok(g.boss.active)
    assert.ok(g.p.z <= arena.z + 5)
    assert.equal(other.boss.age, 0)
  }
})

test('Gather selects even lanes and release selects odd until the warp rejoins', () => {
  const g = new Game()
  const s = g.course.terrain.find((q) => q.id === 'mask0')!
  g.lanes = g.awake = 32
  g.p = { ...s, z: s.z - 12 }
  g.land(s)
  assert.equal(g.mask, 1)
  g.step({ z: 1, gather: true })
  assert.equal(g.mask, 0)
  for (let n = 1; n < 270; n++) g.step({ z: 1, gather: n < 60 })
  assert.equal(g.mask, 1)
  assert.equal(g.v.z, 6)
  for (let n = 0; n < 320; n++) g.step({ z: 1, gather: n > 100 && n < 190 })
  assert.equal(g.mask, undefined)
  assert.equal(g.v.z, 12)
  assert.equal(g.lanes, 32)
  assert.equal(g.ground, 'join0')
  assert.equal(g.shared, 4)
})
test('the uniform path rewards gathering before crossing the seam', () => {
  for (const tight of [0, 1]) {
    const g = new Game()
    const s = g.course.terrain.find((q) => q.id === 'uniform0')!
    g.lanes = g.awake = 32
    g.tight = tight
    g.p = { ...s, z: s.z - 16 }
    g.land(s)
    assert.equal(g.lanes === 32, !!tight)
    assert.equal(g.mask, undefined)
  }
})
function arena(level: (typeof levels)[number]) {
  const g = new Game(level)
  const c = g.boss.center
  g.tick = 1
  g.boss.age = 1
  g.ground = 'dome'
  g.anchor = { ...c }
  g.p = { ...c, z: c.z - 3 }
  g.lanes = g.awake = 32
  return g
}
test('waiting on the old center pad never beats a boss', () => {
  for (const level of levels) {
    const g = arena(level)
    for (let i = 0; i < 1800; i++) g.step()
    assert.equal(g.boss.hits, 0, level)
    assert.ok(g.lanes >= 1)
  }
})
test('Deadlock takes a descending stomp on its open eye and bounces the player', () => {
  const g = arena('hopper')
  g.boss.phase = 112
  g.step()
  assert.equal(g.boss.hits, 0)
  for (let i = 0; i < 75; i++) g.step({ jump: !i })
  assert.equal(g.boss.hits, 1)
  assert.ok(g.v.y > 0)
})
test('Arc Flash requires a catch and release, and punishes an overloaded charge', () => {
  for (const release of [true, false]) {
    const g = arena('volta')
    g.boss.phase = 180
    g.p.x += g.boss.bolt.x
    g.tight = 1
    g.step({ gather: true })
    assert.ok(g.boss.caught)
    assert.equal(g.boss.hits, 0)
    for (let i = 0; i < 190; i++) g.step({ gather: !release, x: release && i > 76 ? 1 : 0 })
    assert.equal(g.boss.hits, release ? 1 : 0)
    assert.equal(g.lanes, release ? 32 : 30)
  }
})
test('Surge ignores slow contact and protects its visor until both fists break', () => {
  const g = arena('ampere')
  g.boss.phase = 60
  g.encounters.activate(g, 'mega')
  g.p.x -= 5
  g.p.z += 3
  g.step()
  assert.equal(g.boss.hits, 0)
  for (const [x, z, hits] of [
    [0, 3, 0],
    [-5, 0, 1],
    [-5, 0, 1],
    [5, 0, 2],
    [0, 3, 3],
  ]) {
    g.p.x = g.boss.center.x + x
    g.p.z = g.boss.center.z + z
    g.v.x = 10
    g.boss.phase = 60
    g.step({ x: 1 })
    assert.equal(g.boss.hits, hits)
  }
})
test('Blackout locks its aim before impact and cannot break a tower twice', () => {
  const g = arena('blackwell')
  for (let i = 0; i < 2; i++) {
    g.p.z = g.boss.center.z - 6
    g.v.x = 0
    g.p.x = g.boss.center.x
    g.boss.phase = lockTick - 1
    g.step()
    for (let j = lockTick; j < blastTick; j++) g.step({ x: 1 })
    assert.equal(g.boss.hits, 1)
    assert.equal(g.lanes, 32)
  }
})
test('Frostbite needs a moving, gathered warp to collect ice', () => {
  for (const tight of [0, 1]) {
    const g = arena('kepler')
    g.tight = tight
    g.p.z = g.boss.center.z - 8
    g.step({ gather: !!tight })
    assert.equal(g.boss.hits, 0)
    g.v.x = 6
    g.step({ x: 1, gather: !!tight })
    assert.equal(g.boss.hits, tight)
  }
})
test('Overheat takes damage only on a clean firewall jump', () => {
  for (const jump of [true, false]) {
    const g = arena('maxwell')
    g.boss.phase = beamStart + 82
    for (let i = 0; i < 65; i++) g.step({ jump: jump && !i })
    assert.equal(g.boss.hits, jump ? 1 : 0)
    assert.equal(g.lanes, jump ? 32 : 30)
  }
})
test('Stack Overflow requires a piston launch and an aerial eye hit', () => {
  const g = arena('pascal')
  g.step({ z: 1 })
  assert.ok(g.boss.launched)
  for (let i = 0; i < 90; i++) g.step({ z: 1 })
  assert.equal(g.boss.hits, 1)
})
test('Race Condition shuffles the crowned moth and penalizes attacking a decoy', () => {
  for (const correct of [true, false]) {
    const g = arena('turing')
    const before = g.boss.moth(g.boss.real)
    g.boss.phase = shuffled
    assert.notEqual(g.boss.moth(g.boss.real).x, before.x)
    const q = g.boss.moth(correct ? g.boss.real : (g.boss.real + 1) % 3)
    g.p.x += q.x
    g.p.z = g.boss.center.z + q.z
    for (let i = 0; i < 20; i++) g.step({ jump: !i })
    assert.equal(g.boss.hits, correct ? 1 : 0)
    assert.equal(g.lanes, correct ? 32 : 30)
  }
})
test('the last strike reduces 32 partial sums to one before opening the dome', () => {
  const g = arena('hopper'),
    b = g.boss
  b.hits = b.spec.hp - 1
  b.phase = b.slamTick - 1
  g.p.x += b.slam.x
  g.p.y += 1.76
  g.ground = ''
  g.v.y = -6
  g.step()
  assert.ok(b.defeated)
  const counts = new Set<number>()
  for (let i = 0; i < reductionTicks; i++) {
    counts.add(b.reducing)
    assert.ok(b.active)
    g.step()
  }
  assert.deepEqual([...counts], [32, 16, 8, 4, 2, 1])
  assert.ok(b.clear)
  assert.equal(g.finished, false)
  assert.ok(g.events.some((e) => e.type === 'clear'))
})

test('Helix rejects ground contact on a high hoop and an open formation on a low hoop', () => {
  for (const hits of [0, 1]) {
    const g = arena('rubin')
    g.boss.hits = hits
    g.boss.phase = 189
    g.p.x += g.boss.hoop.x
    g.step()
    assert.equal(g.boss.hits, hits)
    assert.equal(g.lanes, 30)
    assert.equal(g.boss.phase, 0)
  }
})

test('missing a bug costs two lanes once, even if the player doubles back', () => {
  const g = new Game()
  const deck = g.course.terrain.find((q) => q.id === 'mask0')!
  g.lanes = g.awake = 32
  g.p = { ...deck, z: deck.z - 12 }
  g.land(deck)
  for (let n = 0; n < 60; n++) g.step({ z: 1 })
  assert.equal(g.lanes, 30)
  for (let n = 0; n < 38; n++) g.step({ z: -1 })
  assert.ok(g.p.z < deck.z - 10)
  for (let n = 0; n < 40; n++) g.step({ z: 1, gather: true })
  assert.equal(g.lanes, 30)
  assert.equal(g.relay?.results.length, 1)
  assert.equal(g.relay?.results[0].hit, false)
  g.recover()
  assert.equal(g.relay, undefined)
})

test('a squad out of reach misses even with the correct color', () => {
  const g = new Game()
  const deck = g.course.terrain.find((q) => q.id === 'mask0')!
  g.lanes = g.awake = 32
  g.p = { ...deck, x: deck.x + 1.1, z: deck.z - 12 }
  g.land(deck)
  for (let n = 0; n < 310; n++) g.step({ z: 1, gather: n < 60 })
  assert.equal(g.lanes, 30)
  assert.deepEqual(
    g.relay!.results.map((r) => r.hit),
    [true, false],
  )
})

test('two clean Hopper squashes open a three-quarter second transfer to mint in place of shared memory', () => {
  function approach(miss = false) {
    const g = new Game()
    const deck = g.course.terrain.find((s) => s.id === 'mask0')!
    g.lanes = g.awake = 32
    g.p = { ...deck, z: deck.z - 12 }
    g.land(deck)
    for (let n = 0; n < 300 && g.relay!.results.length < 2; n++) g.step({ z: 1, gather: !miss && n < 60 })
    return g
  }
  for (const delay of [0, 40, 89]) {
    const g = approach()
    for (let n = 0; n < delay; n++) g.step({ z: 1 })
    assert.ok(g.relay?.canCross(g))
    g.step({ z: 1, x: 1, gather: true })
    assert.equal(g.mask, undefined)
    assert.ok(g.railExit)
    for (let n = 0; n < 100; n++) g.step({ z: 1 })
    assert.equal(g.ground, 'uniform0')
    assert.equal(g.encounters.effect, 'cache')
    assert.equal(g.lanes, 32)
    assert.equal(g.shared, 0)
    for (let n = 0; n < 40; n++) g.step({ z: 1 })
    assert.equal(g.ground, 'join0')
  }
  for (const missed of [false, true]) {
    const g = approach(missed)
    if (!missed) for (let n = 0; n < 90; n++) g.step({ z: 1 })
    assert.equal(g.relay?.canCross(g), false)
    g.step({ z: 1, x: 1, gather: true })
    assert.equal(g.ground, 'mask0')
  }
})
