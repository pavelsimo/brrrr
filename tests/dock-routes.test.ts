import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/sim.ts'
import { levels } from '../src/levels.ts'
import { docks } from '../src/grid.ts'
import { extraRingSlots } from '../src/dock-routes.ts'
import { frames, kepler } from './routes.ts'

function approach() {
  const g = new Game('kepler')
  const tape = frames(kepler).slice(0, 251)
  for (const input of tape) g.step(input)
  return g
}

function run(g: Game, script: string) {
  const events: string[] = []
  for (const input of frames(script)) {
    g.step(input)
    events.push(...g.events.map((e) => e.type))
  }
  assert.ok(!events.includes('recover') && !events.includes('loss'))
  return events
}

test('Kepler fan reaches a solid roof with a choice of rings and a return to the slide', () => {
  const g = approach()
  const base = g.course.rings.length
  const flight = run(g, '228 wj')
  assert.equal(g.dock, '41')
  assert.equal(g.ground, 'fanRoof0')
  assert.equal(g.below?.id, 'fanRoof0')
  assert.ok(flight.includes('updraft'))
  assert.equal(flight.filter((e) => e === 'crystal').length, 3)
  assert.equal(g.lanes, 28)
  const exit = run(g, '32 wd,190 w')
  assert.equal(g.lanes, 32)
  assert.ok(exit.includes('downdraft'))
  assert.ok(g.crystals.has(base + 4))
  assert.equal(g.ground, 'slide2')
  assert.equal(g.course.rings.length, base)
  assert.equal(new Game('kepler').rings.length, base)
  run(g, '12 w,94 wjg')
  assert.equal(g.ground, 'bank1')
})

test('Gather stays below the fan and Spread on the rotor catches the draft again after recovery', () => {
  const g = approach()
  run(g, '92 wjg')
  assert.equal(g.ground, 'west')
  assert.equal(g.shared, 4)
  assert.equal(g.ride, undefined)
  const activation = run(g, '1 w')
  assert.ok(activation.includes('updraft'))
  const count = g.rings.length
  g.recover()
  g.step()
  assert.equal(g.ride, undefined)
  const retry = run(g, '140 w,1 wj')
  assert.ok(retry.includes('updraft') && retry.includes('downdraft'))
  assert.equal(g.rings.length, count)
})

test('the updraft lifts straight up from the point of contact even while steering', () => {
  const g = approach()
  run(g, '92 wj')
  const ride = g.ride
  assert.equal(ride?.kind, 'updraft')
  const { x, y, z } = g.p
  assert.equal(g.currentSpeed, 0)
  assert.equal(g.updraft!.opening(g), 1)
  const bonus = g.rings.slice(g.course.rings.length)
  assert.equal(bonus.length, 5)
  for (const ring of bonus.slice(0, 3)) {
    assert.equal(ring.x, x)
    assert.equal(ring.z, z)
    assert.ok(ring.y > y && ring.y < ride.to.y + 1)
  }
  for (let i = 0; i < ride.duration; i++) {
    g.step({ x: 1, z: 1 })
    assert.equal(g.p.x, x)
    assert.equal(g.p.z, z)
    assert.equal(g.v.x, 0)
    assert.equal(g.v.z, 0)
    if (g.p.y >= ride.to.y && g.v.y > 0) assert.equal(g.below?.id, 'west')
    if (g.updraft!.opening(g) === 0) assert.equal(g.below?.id, 'fanRoof0')
  }
  assert.equal(g.p.y, y + 8)
  assert.equal(g.ground, 'fanRoof0')
  g.step()
  assert.equal(g.p.z, z)
})

test('Kepler’s right dock takes the low road in either formation', () => {
  for (const script of ['92 wdj', '92 wdjg']) {
    const g = approach()
    const events = run(g, script)
    assert.equal(g.dock, '42')
    assert.equal(g.ground, 'east')
    assert.ok(!events.includes('updraft'))
    assert.equal(g.rings.length, g.course.rings.length)
  }
})

for (const level of levels) {
  test(level + ' keeps ordinary jumps on race docks except Kepler’s left fan', () => {
    for (const dock of docks[level]) {
      const g = new Game(level)
      const s = g.course.terrain.find((q) => q.id === dock.surface)!
      g.tick = 100
      g.p = { x: s.x, y: s.y, z: s.z }
      g.ground = s.id
      g.step({ z: 1 })
      assert.equal(g.dock, dock.id)
      if (level === 'kepler' && dock.surface === 'west') {
        assert.equal(g.ride?.kind, 'updraft')
        continue
      }
      assert.equal(g.ride, undefined)
      g.step({ z: 1, jump: true })
      assert.ok(g.events.some((e) => e.type === 'jump'))
      assert.equal(g.rings.length, g.course.rings.length)
    }
  })
}

for (const level of levels) {
  test(level + ' has two optional vertical fans with separate rewards and playable exits', () => {
    const g = new Game(level)
    g.tick = 100
    g.lanes = g.awake = 32
    assert.ok(g.updrafts.length >= 2)
    assert.equal(new Set(g.updrafts.map((u) => u.deck.id)).size, g.updrafts.length)
    for (const [i, lift] of g.updrafts.entries()) {
      const { deck, fan, roof, exit } = lift
      assert.ok(!g.course.pulses?.[deck.id] && !g.paths.some((p) => p.from === deck))
      assert.ok(roof.y > deck.y && roof.y > exit.y && exit.z > roof.z + roof.d! / 2)
      if (!lift.onDock) assert.ok(Math.abs(deck.x - fan.x) > fan.radius + 0.28)
      g.p = { x: fan.x, y: fan.y, z: fan.z - 4 }
      g.v = { x: 0, y: 0, z: 0 }
      g.ground = deck.id
      run(g, '39 wg')
      assert.ok(lift.onFan(g))
      assert.equal(g.ground, deck.id)
      run(g, '1 w')
      const ride = lift.lifting(g)
      assert.ok(ride)
      const { x, z } = g.p
      for (let t = 0; t < ride.duration; t++) {
        g.step({ x: -1, z: 1 })
        assert.equal(g.p.x, x)
        assert.equal(g.p.z, z)
      }
      assert.equal(g.ground, roof.id)
      assert.equal(g.below, roof)
      assert.equal(g.rings.length, g.course.rings.length + (i + 1) * 5)
      const start = g.rings.length - 5
      for (let n = start; n < start + 3; n++) assert.ok(g.crystals.has(n))
      for (let t = 0; t < 180 && g.ground === roof.id; t++) g.step({ z: 1 })
      const down = g.ride
      assert.equal(down?.kind, 'downdraft')
      const events = run(g, down.duration + ' w')
      assert.equal(g.ground, exit.id)
      assert.equal(events.includes('slide'), !!g.slide)
      assert.equal(g.lanes, 32)
      assert.equal(g.recoveries, 0)
    }
    assert.ok(g.rings.length - g.course.rings.length <= extraRingSlots)
  })
}
