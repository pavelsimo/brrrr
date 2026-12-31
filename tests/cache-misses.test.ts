import { rehearsal } from './encounter-fixture.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import { dist, on } from '../src/course.ts'
import { diveTicks, diveWindup, spawn } from '../src/foes.ts'
import { Game } from '../src/sim.ts'

// Isolate the captain on a flat approach, without any of the wing drones
// crossing the escape lane. Start gathered so a tap cannot parry at impact.
function approach() {
  const g = rehearsal()
  const gate = g.course.syncs[0]
  g.tick = 1
  g.ground = 'k1x0'
  g.p = { x: 0, y: gate.y, z: gate.z - 32 }
  g.lanes = g.awake = 32
  const [captain] = spawn({ ...g.p, kind: 'miss', z: g.p.z + 9 })
  g.encounters.foes.list = [captain]
  g.step({ gather: true })
  return { g, captain }
}

test('a late sidestep leaves the captain diving at the original mark', () => {
  const { g, captain } = approach()
  const mark = { ...captain.flight!.mark }
  assert.equal(dist(mark, g.p), 0)
  for (let i = 0; i < diveWindup; i++) {
    assert.equal(captain.state, 'windup')
    assert.ok(!captain.dead)
    g.step({ gather: true })
  }
  assert.equal(captain.state, 'charge')
  assert.ok(captain.p.y > g.p.y + 4)
  assert.ok(Math.abs(captain.p.x - mark.x) > 2)
  for (let i = 0; i < diveTicks; i++) g.step({ gather: true, x: 1 })
  assert.deepEqual(captain.flight!.mark, mark)
  assert.ok(dist(mark, captain.p) < 0.001)
  assert.ok(dist(mark, g.p) > 2)
  assert.ok(!captain.dead)
  assert.equal(g.lanes, 32)
})

test('spreading at the dive intercepts the same strike that hits a gathered runner', () => {
  for (const spread of [false, true]) {
    const { g, captain } = approach()
    for (let i = 0; i < diveWindup + diveTicks; i++) {
      g.step({ gather: !spread || i < diveWindup })
    }
    assert.ok(captain.dead)
    assert.equal(captain.crashed, !spread)
    assert.equal(g.lanes, spread ? 32 : 31)
    assert.equal(g.encounters.smashed, spread ? 1 : 0)
  }
})

test('a strike aimed between the Volta pads picks a deck on the approach side', () => {
  for (const side of [-1, 1]) {
    const g = rehearsal('volta', 'cache')
    const foes = g.encounters.foes
    const captain = foes.list.find((f) => f.flight?.slot === 0)!
    const { origin, mark } = captain.flight!
    g.tick = 120
    g.p = { x: 0.1 * side, y: origin.y, z: origin.z - 22 }
    g.v.z = 16
    foes.step(g, { ...g.p })
    assert.equal(captain.state, 'windup')
    assert.equal(Math.sign(mark.x), side)
    const pad = g.tops.find((s) => s.mech?.kind === 'cache' && on(mark, s, 0))!
    assert.equal(mark.y, pad.y)
    assert.ok(pad.w! / 2 - Math.abs(mark.x - pad.x) >= 1)
    assert.ok(pad.d! / 2 - Math.abs(mark.z - pad.z) >= 1)
  }
})

test('the two Kepler squadrons signal separate lanes and attack in staggered pairs', () => {
  const g = rehearsal('kepler')
  const gate = g.course.syncs[0]
  const foes = g.encounters.foes
  g.tick = 1
  g.p = { x: gate.x, y: gate.y, z: gate.z - 25 }
  g.v.z = 12
  foes.armed.set(gate.id, g.tick)
  foes.step(g, g.p)
  const squads = foes.list.filter((f) => f.spec.wave === gate.id && f.flight)
  const leads = squads.filter((f) => f.flight!.slot === 0)
  assert.equal(leads.length, 2)
  const [a, b] = leads.map((f) => f.flight!)
  assert.ok(Math.abs(a.mark.x - b.mark.x) > 4)
  assert.notEqual(a.delay, b.delay)
  for (const flight of [a, b]) {
    const wing = squads.filter((f) => f.flight!.origin === flight.origin)
    const delays = wing.map((f) => f.flight!.delay).sort((a, b) => a - b)
    assert.equal(delays.length, 5)
    assert.ok(delays[0] < delays[1] && delays[1] === delays[2])
    assert.ok(delays[2] < delays[3] && delays[3] === delays[4])
  }
})
