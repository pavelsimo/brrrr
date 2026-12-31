import test from 'node:test'
import assert from 'node:assert/strict'
import { beat, flight } from '../src/beetle.ts'
import { HZ, on } from '../src/course.ts'
import { Game } from '../src/sim.ts'

test('Tesla introduces the pair before the byte, guards both routes and keeps the chase clear', () => {
  const { course } = new Game('tesla')
  const [chase] = course.chases
  const onDeck = (id: string) => {
    const deck = course.terrain.find((s) => s.id === id)!
    return [...course.enemies, ...course.foes]
      .filter((a) => a.y === deck.y && on(a, deck, 0))
      .map((a) => a.kind)
  }
  assert.deepEqual(onDeck('bus'), ['dropout', 'dropout'])
  assert.deepEqual(onDeck('buffer'), ['collector'])
  assert.deepEqual(onDeck('runout'), ['dropout'])
  assert.deepEqual(onDeck('interleave'), ['collector'])
  assert.deepEqual(onDeck('burstEnd'), ['dropout'])
  assert.deepEqual(onDeck('k2x0'), ['interrupt'])
  for (const a of [...course.enemies, ...course.foes]) assert.ok(a.z < chase.z || a.z > chase.end)
})

test('Tesla beetles plant for the full pause and travel only while airborne, including the flythrough', () => {
  const { encounters, course } = new Game('tesla')
  for (const bot of encounters.bots) {
    if (bot.spec.kind !== 'dropout') continue
    const { x, y, z, range } = bot.spec
    const deck = course.terrain.find((s) => s.y === y && on(bot.spec, s, 0))!
    let airborne = 0
    bot.update(-2 * beat)
    for (let tick = 1 - 2 * beat; tick <= 2 * beat; tick++) {
      bot.update(tick)
      const p = bot.p
      assert.ok(p.y >= y && p.y <= y + 1.1)
      if (p.y > y) airborne++
      else {
        assert.ok(Math.abs(Math.abs(p.x - x) - range) < 1e-6)
        if (bot.previous.y === y) assert.equal(p.x, bot.previous.x)
      }
      assert.ok(Math.abs(p.x - bot.previous.x) < 0.06)
      for (const side of [-1, 1]) assert.ok(on({ x: p.x + side * 1.55, y, z }, deck, 0), deck.id)
    }
    assert.equal(airborne, 4 * (flight - 1))
  }
})

test('Tesla patrols keep the wing pads, updrafts and shields accessible through a full sweep', () => {
  const g = new Game('tesla')
  const pickups = [
    ...g.paths.map((p) => p.pad),
    ...g.updrafts.map((u) => u.fan),
    ...g.course.shields.values(),
  ]
  for (let tick = 0; tick < 4 * HZ; tick++) {
    g.encounters.advance(tick)
    for (const bot of g.encounters.bots) {
      for (const pad of pickups)
        assert.ok(Math.hypot(bot.p.x - pad.x, bot.p.z - pad.z) >= 3.6, bot.spec.kind + ' at ' + bot.p.z)
    }
  }
})
