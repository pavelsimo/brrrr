import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/sim.ts'
import { Panic } from '../src/panic.ts'
import { arrival, wave, windup } from '../src/mirage.ts'

function arena(act: 1 | 2 | 3, hits = 0) {
  const g = new Game('ada')
  const b = g.boss
  g.tick = b.age = b.actAt = 1
  b.act = act
  b.hits = act === 2 ? b.spec.hp : hits
  if (act === 2) b.panic = new Panic('ada')
  g.ground = 'dome'
  g.p = { ...b.center, z: b.center.z - 5 }
  g.anchor = { ...b.center }
  g.lanes = g.awake = 16
  return g
}

test('the Warden locks each prism until the blast and rewards a timed counter on impact', () => {
  for (const hits of [0, 1, 2]) {
    const g = arena(1, hits)
    const b = g.boss
    const q = b.socket
    g.p.x = b.center.x + q.x
    g.p.z = b.center.z + q.z
    g.step()
    const shot = b.volley[0]
    assert.equal(shot.x, q.x)
    assert.equal(shot.z, q.z)
    assert.equal(b.cue(g).action, 'Wait for amber')
    while (b.phase < shot.land && b.hits === hits) {
      const left = shot.land - b.phase
      assert.equal(b.prismCharging, true)
      g.step({ jump: q.high && left === 32, jumpHeld: q.high, gather: q.gather && left <= 32 })
      if (left > 1) assert.equal(b.hits, hits)
    }
    assert.equal(b.hits, hits + 1)
    assert.equal(g.lanes, 16)
  }
})

test('the two reflections alternate locked shots and leave the relay in place', () => {
  const g = arena(2)
  const b = g.boss
  const sources = []
  for (let i = 0; i < 350; i++) {
    g.step()
    const shot = b.volley[0]
    if (shot?.start === b.phase) {
      sources.push(shot.fromX)
      assert.equal(shot.z, -5)
      g.p.z = b.center.z
    }
    if (shot?.land === b.phase) g.p.z = b.center.z - 5
  }
  assert.deepEqual(sources, [-7, 7, -7])
  assert.equal(g.lanes, 16)
  assert.equal(b.panic?.progress, 0)
})

test('the moving prism stays sealed even if 07 is in position before the ring', () => {
  const g = arena(3, 1)
  const b = g.boss
  g.tight = 1
  for (let i = 0; i < windup; i++) {
    const q = b.socket
    g.p.x = b.center.x + q.x
    g.p.z = b.center.z + q.z
    g.step({ gather: true })
    assert.equal(b.hits, 1)
    assert.ok(b.sealed)
  }
  assert.equal(wave(b, 0).radius, 0)
})

test('each Eclipse prism requires one more crossing and taking a hit never opens it', () => {
  for (const hits of [0, 1, 2]) {
    const g = arena(3, hits)
    const b = g.boss
    assert.equal(b.waves, hits + 1)
    for (let i = 0; i < 240 && !b.attempts; i++) g.step()
    assert.equal(b.attempts, 1)
    assert.equal(b.hits, hits)
    assert.ok(b.sealed)
  }
})

test('missing the third ring resets the sequence but preserves the first eight hits', () => {
  const g = arena(3, 2)
  const b = g.boss
  for (let i = 0; i < 300 && b.crossed < 2; i++)
    g.step({ jump: Math.ceil(arrival(b, 0, -5)) === 32, jumpHeld: true })
  assert.equal(b.crossed, 2)
  assert.equal(b.cue(g).label, 'Eclipse ring · 3 / 3')
  for (let i = 0; i < 150 && !b.attempts; i++) g.step()
  assert.equal(g.lanes, 14)
  assert.equal(b.attempts, 1)
  assert.equal(b.damage, 8)
  assert.equal(b.phase, 0)
  assert.equal(b.crossed, 0)
  assert.ok(b.sealed)
})

test('a jump, timed parry and second jump expose the last prism without losing threads', () => {
  const g = arena(3, 2)
  const b = g.boss
  const events = new Set<string>()
  for (let i = 0; i < 440 && b.sealed; i++) {
    const left = arrival(b, 0, -5)
    g.step({
      jump: b.crossed !== 1 && Math.ceil(left) === 32,
      jumpHeld: true,
      gather: b.crossed === 1 && left < 20,
    })
    for (const event of g.events) events.add(event.type)
  }
  assert.ok(events.has('evade') && events.has('parry'))
  assert.equal(b.crossed, 3)
  assert.equal(b.sealed, false)
  assert.equal(g.lanes, 16)
  assert.equal(b.cue(g).action, 'Jump into gold')
})

test('the ring cue calls for a jump when an early parry will expire before impact', () => {
  const g = arena(3)
  const b = g.boss
  for (let i = 0; i < 100 && arrival(b, 0, -5) > 60; i++) g.step()
  g.step({ gather: true })
  for (let i = 0; i < 24; i++) g.step()
  assert.ok(b.deflecting)
  assert.equal(b.cue(g).action, 'Jump now!')
})

test('a crew shield covers only the first ring and two jumps finish the fight', () => {
  const g = arena(3, 2)
  const b = g.boss
  g.p.x += 5
  b.crewShield = true
  for (let i = 0; i < 440 && b.sealed; i++)
    g.step({ jump: b.crossed > 0 && Math.ceil(arrival(b, 5, -5)) === 32, jumpHeld: true })
  assert.equal(b.crewShield, false)
  // The jump also meets the high prism on the same tick.
  assert.equal(b.attempts, 0)
  assert.ok(b.defeated)
  assert.equal(g.lanes, 16)
})

test('waiting at the front rim cannot open an Eclipse prism during damage immunity', () => {
  const g = arena(3)
  const b = g.boss
  g.p.z = b.center.z + 5
  // The next wave reaches this spot just before the damage cooldown expires.
  for (let i = 0; i < 150; i++) g.step()
  assert.equal(g.lanes, 14)
  assert.equal(b.attempts, 2)
  assert.ok(b.sealed)
})

test('a Warp Pop into consecutive Eclipse rings still needs a second defense', () => {
  const g = arena(3, 2)
  const b = g.boss
  g.p.z = b.center.z - 8
  b.crewShield = true
  for (let i = 0; i < 215; i++) g.step(i < 125 ? { gather: true } : { z: 1 })
  assert.equal(g.warpPops, 1)
  assert.equal(b.crewShield, false)
  assert.equal(b.attempts, 1)
  assert.equal(b.crossed, 0)
  assert.equal(g.lanes, 16)
})

test('the three high prism exits punish a straight run but leave room to jump the tether', () => {
  for (const id of ['jade', 'k3x0', 'k3x4']) {
    for (const jump of [false, true]) {
      const g = new Game('ada')
      const deck = g.course.terrain.find((s) => s.id === id)!
      g.p = { ...deck }
      g.ground = id
      g.lanes = g.awake = 32
      const events = new Set<string>()
      for (let i = 0; i < 80; i++) {
        g.step({ z: 1, jump: jump && i === 5 })
        for (const event of g.events) events.add(event.type)
      }
      assert.equal(events.has('crash'), !jump, id)
      assert.equal(events.has('sidestep'), jump, id)
    }
  }
})
