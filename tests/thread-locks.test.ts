import { test } from 'node:test'
import assert from 'node:assert/strict'
import { levels } from '../src/levels.ts'
import { Game } from '../src/sim.ts'
import { on, dist } from '../src/course.ts'
import { fanHitTicks, fanReturnTicks, socketCharge } from '../src/boss.ts'
import { Panic, relayReadyTicks } from '../src/panic.ts'
import { shotTravel, threadFlight } from '../src/thread-locks.ts'

for (const level of levels) {
  test(level + ' offers two reachable, single-use Thread Locks with patrols in range', () => {
    for (const index of [0, 1]) {
      const g = new Game(level)
      const lock = g.locks.list[index]
      const deck = g.course.terrain.find((s) => s.id === lock.deck)!
      assert.ok(on(lock, deck, 0))
      assert.ok(g.course.rings.every((r) => dist(r, lock) > 2.5))
      g.tick = 100
      g.p = { x: lock.x, y: lock.y, z: lock.z }
      g.ground = deck.id
      g.locks.touch(g, false)
      assert.equal(lock.opened, undefined)
      if (lock.kind === 'snap') {
        g.ground = ''
        g.p.y += 0.1
        g.v.y = -14
      } else g.v.z = 12
      g.step({ z: 1 })
      assert.equal(lock.opened, 101)
      assert.equal(lock.shots.length, index ? 3 : 1)
      const victims = new Set(lock.shots.map((q) => q.target))
      const { start, target } = lock.shots[0]
      for (let i = 1; i <= threadFlight; i++) {
        g.tick++
        g.locks.update(g)
        if (i === start + shotTravel - 1) assert.equal(target.dead, false)
        if (i === start + shotTravel) assert.equal(target.dead, true)
      }
      assert.equal(g.encounters.smashed, victims.size)
      const lanes = g.lanes
      assert.ok(lanes >= 5)
      g.ground = deck.id
      g.v.z = 12
      g.locks.touch(g, true)
      assert.equal(lock.opened, 101)
      g.locks.reset()
      g.locks.touch(g, true)
      assert.equal(g.lanes, lanes)
      assert.equal(lock.shots.length, index ? 3 : 1)
    }
  })
}
test('Memory Slot skips sealed waves, dead targets, other floors and the rear lane', () => {
  const g = new Game('tesla'),
    q = g.locks.list[1]
  g.encounters.bots = []
  const foes = g.encounters.foes
  foes.list = []
  const { x, y, z } = q
  const bad = foes.add(
    { kind: 'scoreboard', x, y, z: z + 4, wave: 'gate' },
    { kind: 'scoreboard', x, y: y + 9, z: z + 5 },
    { kind: 'interrupt', x, y, z: z - 3 },
    { kind: 'leak', x, y, z: z + 2 },
  )
  bad.at(-1)!.burstAt = 0
  const good = foes.add(...[9, 15, 20].map((d) => ({ kind: 'scoreboard' as const, x, y, z: z + d })))
  g.p = { x, y, z }
  g.ground = q.deck
  g.v.z = 12
  g.locks.touch(g, false)
  assert.deepEqual(
    q.shots.map((s) => s.target),
    good,
  )
  g.locks.reset()
  for (let i = 1; i <= threadFlight; i++) {
    g.tick++
    g.locks.update(g)
  }
  assert.ok(good.every((f) => !f.dead))
})
test('holding Gather on a Tesla fan sends one counter and one returning thread', () => {
  const g = new Game('tesla'),
    b = g.boss
  b.age = 1
  g.ground = 'dome'
  g.p = { x: b.center.x + b.socket.x, y: b.center.y, z: b.center.z + b.socket.z }
  g.tight = 1
  for (let i = 0; i < socketCharge - 1; i++) b.step(g)
  assert.equal(b.fanFlights.length, 0)
  b.step(g)
  assert.equal(b.fanFlights.length, 1)
  assert.equal(b.damage, 1)
  assert.equal(g.lanes, 4)
  for (let i = 1; i <= fanReturnTicks; i++) {
    b.step(g)
    assert.equal(g.events.filter((e) => e.type === 'strike').length, Number(i >= fanHitTicks))
    assert.equal(g.lanes, i === fanReturnTicks ? 5 : 4)
  }
  assert.equal(b.fanFlights.length, 0)
  assert.equal(b.damage, 1)
})
test('a relay fan keeps its launch coordinates when the next target moves', () => {
  const g = new Game('volta'),
    b = g.boss
  b.act = 2
  b.hits = b.spec.hp
  b.age = relayReadyTicks
  const panic = (b.panic = new Panic('volta'))
  const { x, z } = panic.beacon
  g.p = { x: b.center.x + x, y: b.center.y, z: b.center.z + z }
  g.ground = 'dome'
  b.step(g)
  assert.equal(panic.progress, 1)
  assert.notEqual(panic.beacon.x, x)
  assert.equal(b.fanFlights[0].x, x)
  assert.equal(b.fanFlights[0].z, z)
  assert.equal(b.contactAge, -fanHitTicks)
})
