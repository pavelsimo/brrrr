import test from 'node:test'
import assert from 'node:assert/strict'
import { Chain } from '../src/chain.ts'
import { HZ } from '../src/course.ts'
import { levels } from '../src/levels.ts'
import { Game } from '../src/sim.ts'

test('checkpoint centres are safe throughout a full patrol sweep, even with no pickups left', () => {
  for (const level of levels) {
    const g = new Game(level)
    const e = g.encounters
    // Hunters give a respawn a second of quiet instead. See acts.test.ts.
    e.foes.list = []
    for (const id of Object.keys(e.strips)) e.used.add(id)
    for (const id of g.course.checkpoints) {
      const deck = g.course.terrain.find((s) => s.id === id)!
      g.p = { ...deck }
      for (let t = 0; t < 4 * HZ; t += 4) {
        g.tick = t
        e.advance(t, g.course.lifts(t))
        e.touch(g, deck.y)
        assert.equal(g.events.length, 0, level + ' ' + id + ' at tick ' + t)
      }
    }
  }
})

test('running into the Tesla patrol after the byte jump breaks the chain without a smash', () => {
  const g = new Game('tesla')
  const chain = new Chain()
  const bot = g.encounters.bots.find((b) => b.spec.kind === 'dropout')!
  g.ground = 'byte'
  g.p = { x: -0.8, y: 6, z: 145 }
  const hits = []
  for (let i = 0; i < 166; i++) {
    g.step({ z: 1, jump: i === 40, gather: i > 40 })
    chain.update(g)
    for (const e of g.events) if (e.type === 'hit') hits.push(e.value)
  }
  assert.deepEqual(hits, [3])
  assert.equal(g.lanes, 1)
  assert.ok(bot.dead && bot.crashed && g.p.z > bot.p.z)
  assert.equal(g.encounters.smashed, 0)
  assert.ok(chain.best > 0)
  assert.equal(chain.count, 0)
  assert.equal(g.loose.length, 1)
  assert.equal(g.loose[0].count, 3)
})

test('a solo runner still bursts a bot and registers an impact without losing 07', () => {
  const g = new Game('volta')
  const bot = g.encounters.bots.find((b) => b.spec.kind === 'dropout')!
  g.lanes = 1
  g.p = { ...bot.p }
  g.encounters.touch(g, g.p.y)
  assert.ok(bot.dead)
  assert.deepEqual(g.events, [{ type: 'hit', value: 0 }])
  assert.equal(g.lanes, 1)
  assert.equal(g.loose.length, 0)
})

test('a near miss clears the shell, but clipping the edge just below the stomp height hurts', () => {
  const g = new Game('volta')
  const bot = g.encounters.bots.find((b) => b.spec.kind === 'dropout')!
  g.p = { ...bot.p, x: bot.p.x + 1.5 }
  g.encounters.touch(g, g.p.y)
  assert.ok(!bot.dead)
  g.p.x = bot.p.x + 1.25
  g.p.y = bot.p.y + 1.35
  g.encounters.touch(g, g.p.y)
  assert.ok(!bot.dead)
  g.p.y = bot.p.y + 1.2
  g.encounters.touch(g, g.p.y)
  assert.ok(bot.crashed)
  assert.equal(g.lanes, 1)
})

test('Gather avoids suction but a direct Collector collision still costs four threads', () => {
  const g = new Game('hopper')
  const bot = g.encounters.bots.find((b) => b.spec.kind === 'collector')!
  g.tight = 1
  g.lanes = g.awake = 12
  g.p = { ...bot.p, z: bot.p.z - 2 }
  g.encounters.touch(g, g.p.y)
  assert.equal(g.lanes, 12)
  g.p.z = bot.p.z
  g.encounters.touch(g, g.p.y)
  assert.equal(g.lanes, 8)
  assert.ok(bot.dead)
  assert.deepEqual(g.events, [{ type: 'hit', value: 4 }])
})

test('a fleeing Collector spills its catch on impact without a second loss or a free rescue', () => {
  const g = new Game('ampere')
  const bot = g.encounters.bots.find((b) => b.spec.kind === 'collector')!
  g.lanes = g.awake = 12
  g.ground = 'southBus'
  g.p = { x: bot.p.x, y: bot.p.y, z: bot.p.z - 2 }
  const contacts = []
  for (let i = 0; i < 60 && !bot.dead; i++) {
    g.step({ z: 1 })
    for (const e of g.events) if (e.type === 'snatch' || e.type === 'hit') contacts.push(e)
  }
  assert.deepEqual(contacts, [
    { type: 'snatch', value: 4 },
    { type: 'hit', value: 0 },
  ])
  // A late smash can't pay out the same cargo again.
  g.encounters.smash(g, bot)
  assert.ok(bot.dead)
  assert.equal(bot.caught, 0)
  assert.equal(g.encounters.rescued, 0)
  assert.equal(g.lanes, 8)
  assert.equal(g.loose.length, 1)
  assert.equal(g.loose[0].count, 4)
  const [q] = g.loose
  for (let i = 0; i < 160 && g.loose.length; i++)
    g.step({ x: Math.sign(q.x - g.p.x), z: Math.sign(q.z - g.p.z) })
  assert.equal(g.lanes, 12)
  assert.equal(g.loose.length, 0)
})

test('Shared Memory protects a landing but does not smash a bot', () => {
  const g = new Game('volta')
  const bot = g.encounters.bots.find((b) => b.spec.kind === 'dropout')!
  g.shared = 4
  g.p = { ...bot.p }
  g.encounters.touch(g, g.p.y)
  assert.ok(bot.crashed)
  assert.equal(g.lanes, 1)
  assert.equal(g.shared, 4)
  assert.equal(g.encounters.smashed, 0)
})

test('a pulse launch from Tesla address lands cleanly on buffer', () => {
  const g = new Game('tesla')
  const deck = g.course.terrain.find((s) => s.id === 'address')!
  g.ground = 'address'
  g.p = { x: deck.x, y: deck.y, z: deck.z }
  g.lanes = g.awake = 12
  g.gathering = true
  g.tight = 1
  g.step({ jump: true, gather: true, z: 1 })
  assert.equal(g.ride?.kind, 'pulse')
  for (let n = 0; g.ride && n < 3 * HZ; n++) g.step({ z: 1, gather: true })
  assert.equal(g.ground, 'buffer')
})

test('crossing a moving patrol between ticks registers only at overlapping heights', () => {
  for (const high of [true, false]) {
    const g = new Game('volta')
    const bot = g.encounters.bots.find((b) => b.spec.kind === 'dropout')!
    const from = { x: 0, y: bot.p.y + (high ? 6 : 0), z: bot.p.z }
    g.p = { ...from, y: bot.p.y }
    bot.previous = { ...bot.p, x: -3 }
    bot.p.x = 3
    g.encounters.patrols(g, from)
    assert.equal(bot.crashed, !high)
  }
})

test('a grounded shoulder clip slows 07 but an open lane keeps full speed', () => {
  for (const [offset, hit] of [
    [1.44, true],
    [1.6, false],
  ] as const) {
    const g = new Game('volta')
    const bot = g.encounters.bots.find((b) => b.spec.kind === 'dropout')!
    g.p = { ...bot.p, x: bot.p.x + offset }
    g.v.z = 15
    g.encounters.touch(g, g.p.y)
    assert.equal(bot.crashed, hit)
    assert.equal(g.v.z, hit ? 4.5 : 15)
  }
})
