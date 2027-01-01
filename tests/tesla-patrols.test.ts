import test from 'node:test'
import assert from 'node:assert/strict'
import { beat, flight } from '../src/beetle.ts'
import { HZ, on } from '../src/course.ts'
import { Game } from '../src/sim.ts'

test('Tesla keeps the chase clear and posts an Interrupt on the final bend', () => {
  const { course } = new Game('tesla')
  const [chase] = course.chases
  const onDeck = (id: string) => {
    const deck = course.terrain.find((s) => s.id === id)!
    return [...course.enemies, ...course.foes]
      .filter((a) => a.y === deck.y && on(a, deck, 0))
      .map((a) => a.kind)
  }
  assert.deepEqual(onDeck('bus'), [])
  assert.deepEqual(onDeck('buffer'), ['scoreboard'])
  assert.deepEqual(onDeck('runout'), ['dropout'])
  assert.deepEqual(onDeck('interleave'), ['collector'])
  assert.deepEqual(onDeck('burstEnd'), [])
  assert.deepEqual(onDeck('k0x5'), ['conflict'])
  assert.deepEqual(onDeck('anode'), ['miss'])
  assert.deepEqual(onDeck('k2x0'), ['interrupt'])
  for (const a of [...course.enemies, ...course.foes]) assert.ok(a.z < chase.z || a.z > chase.end)
})

test('the final guard can be parried after the chase and before the beam', () => {
  const g = new Game('tesla')
  const [chase] = g.course.chases
  const guard = g.encounters.foes.list.find((f) => f.spec.z > chase.end && f.kind === 'interrupt')!
  const beam = g.course.beams.find((b) => b.z > chase.end)!
  assert.ok(g.breakers.targets.every((q) => q.base.z < chase.end))
  g.tick = 1
  g.ground = 'hub1'
  g.p = { x: chase.x, y: chase.y, z: chase.end + 1 }
  g.v.z = chase.speed
  for (let i = 0; i < 3 * HZ && !guard.dead; i++) {
    g.step({ z: 1, gather: guard.state === 'charge' && guard.p.z - g.p.z < 5 })
  }
  assert.equal(guard.strike?.move, 'parry')
  assert.equal(g.ground, 'k2x0')
  assert.ok(g.p.z < beam.z)
})

test('Tesla’s swarm dives head-on across the upper jump and leaves the road below clear', () => {
  for (const route of ['cathode', 'busbar']) {
    const g = new Game('tesla')
    const deck = g.course.terrain.find((s) => s.id === route)!
    const anode = g.course.terrain.find((s) => s.id === 'anode')!
    const captain = g.encounters.foes.list.find((f) => f.flight?.slot === 0)!
    const flight = captain.flight!
    g.p = { x: 2, z: deck.z, y: deck.y }
    g.land(deck)
    g.lanes = g.awake = 32
    let jumpedOff = false
    for (let t = 0; t < 7 * HZ && !g.chase.active; t++) {
      const leaving = g.ground === 'anode' && g.p.z >= anode.z + anode.d! / 2 - 3
      const jump = leaving || (g.ground === 'cathode' && g.p.z >= deck.z + deck.d! / 2 - 4)
      g.step({ z: 1, jump, jumpHeld: true })
      jumpedOff ||= leaving && !g.ground
      if (flight.launched === g.tick) {
        assert.ok(captain.p.z > g.p.z && captain.dir.z < 0)
        assert.ok(on(flight.mark, anode, 0))
      }
    }
    assert.ok(g.chase.active)
    assert.equal(jumpedOff, route === 'cathode')
    assert.equal(flight.launched >= 0, route === 'cathode')
  }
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

test('Tesla patrols keep the takeoffs accessible through a full sweep', () => {
  const g = new Game('tesla')
  const pickups = g.paths.map((p) => p.pad)
  for (let tick = 0; tick < 4 * HZ; tick++) {
    g.encounters.advance(tick)
    for (const bot of g.encounters.bots) {
      for (const pad of pickups)
        assert.ok(Math.hypot(bot.p.x - pad.x, bot.p.z - pad.z) >= 3.6, bot.spec.kind + ' at ' + bot.p.z)
    }
  }
})
