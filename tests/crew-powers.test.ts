import test from 'node:test'
import assert from 'node:assert/strict'
import { HZ, on } from '../src/course.ts'
import { Game } from '../src/sim.ts'
import { levels } from '../src/levels.ts'
import type { CrewKind } from '../src/districts.ts'
import { spinTicks, shotTicks, tileCount } from '../src/crew-powers.ts'
import { briefing } from '../src/briefing.ts'
import { frames } from './routes.ts'
import routes from './pilot/routes.json' with { type: 'json' }

test('every course triples the start-to-gate distance and teaches each crew power at least twice', () => {
  const oldGates = {
    tesla: 689.05,
    hopper: 569,
    volta: 643,
    ampere: 667.425,
    kepler: 496,
    rubin: 802.625,
    fermi: 602.6,
    maxwell: 898.2,
    pascal: 588,
    turing: 1152.2,
    blackwell: 748.2,
    ada: 784.2,
  }
  const plans = new Set<string>()
  for (const level of levels) {
    const g = new Game(level),
      c = g.course
    assert.ok(c.finish - g.p.z >= 3 * (oldGates[level] - g.p.z), level)
    const { sectors, stations } = c.district
    plans.add(sectors.map((s) => s.kind).join(','))
    for (const kind of ['bridge', 'runners', 'beam'])
      assert.ok(stations.filter((s) => s.kind === kind).length >= 2, level + ' ' + kind)
    for (const s of stations) {
      const deck = c.terrain.find((q) => q.id === s.deck)!
      assert.ok(on(s, deck, 0))
      assert.equal(s.y, deck.y)
      if (s.kind === 'bridge') {
        assert.ok(c.checkpoints.includes(s.deck))
        assert.ok(deck.z < s.z - 2.1)
      }
      if (s.kind === 'beam') {
        const pack = c.foes.filter((f) => f.z > s.z && f.z < s.end)
        assert.ok(new Set(pack.map((f) => f.kind)).size >= 2)
        assert.ok(pack.every((f) => !f.wave))
      }
    }
  }
  assert.equal(plans.size, levels.length)
})

test('a straight run can cross each bridge with one tap and collect both side lanes at each runner pad', () => {
  for (const level of levels) {
    for (const s of new Game(level).course.district.stations) {
      if (s.kind === 'beam') continue
      const g = new Game(level)
      g.tick = HZ
      g.lanes = g.awake = 32
      g.ground = s.deck
      g.p = { x: s.x, y: s.y, z: s.z - 5 }
      const label = level + '/' + s.deck
      let tapped = false
      for (let i = 0; i < 10 * HZ && g.p.z < s.end + 4 && !g.recoveries; i++) {
        const gather: boolean = s.kind === 'bridge' && g.p.z > s.z && !tapped
        g.step({ z: 1, gather })
        tapped ||= gather
      }
      assert.ok(!g.recoveries && g.p.z >= s.end + 4, label)
      if (s.kind === 'runners') {
        const collected = g.rings.filter(
          (r, i) => g.taken.has(i) && Math.abs(r.x - s.x) > 6 && r.z >= s.z && r.z <= s.end,
        )
        assert.equal(collected.length, 16, label)
      }
    }
  }
})

test('both shoulders of every beam encounter can be run without a shot, stomp or jump', () => {
  for (const level of levels) {
    for (const pad of new Game(level).course.district.stations) {
      if (pad.kind !== 'beam') continue
      for (const side of [-1, 1]) {
        const g = new Game(level)
        g.tick = 6 * HZ + 1
        g.lanes = g.awake = 32
        g.ground = pad.deck
        g.p = { x: pad.x + side * 6, y: pad.y, z: pad.z - 5 }
        for (let i = 0; i < 10 * HZ && g.p.z < pad.end + 4 && !g.recoveries; i++) g.step({ z: 1 })
        assert.ok(!g.recoveries && g.p.z >= pad.end + 4, level + '/' + pad.deck + ' side ' + side)
        assert.equal(g.crew.spent, undefined)
      }
    }
  }
})

function atPad(kind: CrewKind, lanes = 32) {
  const g = new Game('tesla')
  const s = g.course.district.stations.find((s) => s.kind === kind)!
  g.tick = HZ
  g.lanes = g.awake = lanes
  g.p = { x: s.x, y: s.y, z: s.z }
  g.ground = s.deck
  g.step()
  assert.equal(g.crew.active, s)
  return { g, s }
}

test('the bridge waits for Gather, stays under a stopped player and resets at the far bank', () => {
  const { g, s } = atPad('bridge')
  for (let i = 0; i < 10 * HZ; i++) g.step()
  assert.equal(g.crew.active, s)
  assert.equal(g.crew.tiles.length, 0)
  g.step({ gather: true })
  assert.equal(g.crew.tiles.length, tileCount)
  assert.equal(new Game('tesla').tops.filter((d) => d.id.startsWith('span')).length, 0)
  for (let i = 0; i < 3 * HZ && g.p.z < s.z + 19; i++) g.step({ z: 1 })
  for (let i = 0; i < 10 * HZ; i++) g.step()
  assert.match(g.ground, /^span/)
  assert.equal(g.crew.tiles.length, tileCount)
  for (let i = 0; i < 3 * HZ && g.p.z < s.end + 4; i++) g.step({ z: 1 })
  assert.match(g.ground, /Land$/)
  assert.equal(g.crew.tiles.length, 0)
  assert.equal(g.recoveries, 0)
})

test('walking away, missing the pad and falling without using it all leave a route back', () => {
  const { g, s } = atPad('bridge')
  for (let i = 0; i < HZ && g.p.z > s.z - 6; i++) g.step({ z: -1 })
  assert.ok(g.crew.available(s, g.tick))
  g.p.x = s.x + 4
  for (let i = 0; i < 2 * HZ && g.p.z < s.z + 4; i++) g.step({ z: 1 })
  assert.match(briefing(g, 'Shift')![1], /cyan pad/)
  g.p.x = s.x
  for (let i = 0; i < 3 * HZ && !g.recoveries; i++) g.step({ z: 1 })
  assert.equal(g.recoveries, 1)
  assert.equal(g.ground, s.deck)
  assert.ok(g.p.z < s.z && g.crew.available(s, g.tick))
  for (let i = 0; i < 3 * HZ && g.recoveries === 1; i++) g.step({ z: 1 })
  assert.equal(g.recoveries, 2)
  assert.ok(g.crew.available(s, g.tick))
  for (let i = 0; i < 3 * HZ && !g.crew.tiles.length; i++) g.step({ z: 1, gather: true })
  assert.equal(g.crew.tiles.length, tileCount)
})

test('Hopper can finish by jumping both pairs of piers without building either bridge', () => {
  const g = new Game('hopper')
  const piers = new Set<string>()
  for (const i of frames(routes.rail)) {
    g.step(i)
    if (g.ground.includes('Pier')) piers.add(g.ground)
    assert.equal(g.crew.tiles.length, 0)
  }
  assert.equal(piers.size, 4)
  assert.equal(g.recoveries, 0)
  assert.ok(g.finished)
})

test('different threads fly to both sides, collect on contact once and return to formation', () => {
  const { g, s } = atPad('runners')
  for (let i = 0; i < 5; i++) g.step()
  const flights = [...g.crew.runners.values()]
  assert.equal(flights.length, 2)
  const [a, b] = flights
  assert.ok((g.rings[a.ring].x - s.x) * (g.rings[b.ring].x - s.x) < 0)
  g.collectRing(a.ring, true)
  while (g.tick < a.hit - 1) g.step()
  assert.equal(g.taken.size, 0)
  g.step()
  assert.equal(g.taken.size, 2)
  assert.equal(g.events.filter((e) => e.type === 'credits').length, 1)
  assert.equal(g.events.filter((e) => e.type === 'ring').length, 2)
  g.step()
  g.collectRing(b.ring)
  assert.equal(g.events.length, 0)
  for (let i = 0; i < HZ; i++) g.step()
  assert.equal(g.crew.runners.size, 0)
  assert.equal(g.lanes, 32)
  assert.equal(g.banked.size, 2)
})

test('a solo player receives a helper to start retrieving rings', () => {
  const { g } = atPad('runners', 1)
  for (let i = 0; i < 2 * HZ; i++) g.step()
  assert.equal(g.banked.size, 2)
  assert.ok(g.lanes > 1)
})

test('one Gather tap spins up a forward beam, clears a mixed pack and recharges the socket', () => {
  const { g, s } = atPad('beam')
  const foes = g.encounters.foes.list
  const pack = foes.filter((f) => f.p.z > s.z && f.p.z < s.end)
  const alive = foes.filter((f) => !f.dead && !pack.includes(f))
  g.step({ z: 1, gather: true })
  assert.equal(g.crew.spinning, g.tick)
  for (let i = 0; i < spinTicks - 1; i++) g.step({ z: 1 })
  assert.ok(pack.every((f) => !f.dead))
  g.step({ z: 1 })
  assert.equal(g.crew.shot?.start, g.tick)
  for (let i = 0; i < shotTicks; i++) g.step({ z: 1 })
  assert.equal(g.encounters.smashed, 4)
  assert.ok(pack.every((f) => f.dead))
  assert.ok(alive.every((f) => !f.dead))
  assert.equal(g.crew.available(s, g.tick), false)
  for (let i = 0; i < 4 * HZ && !g.crew.active; i++) g.step({ z: -1 })
  assert.equal(g.crew.active, s)
})
