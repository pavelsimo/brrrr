import test from 'node:test'
import assert from 'node:assert/strict'
import { restTicks } from '../src/boss.ts'
import { HZ } from '../src/course.ts'
import type { Level } from '../src/levels.ts'
import { cores, floorState, openTicks, Panic, warnTicks } from '../src/panic.ts'
import { Game } from '../src/sim.ts'

function arena(level: Level, x = 0, z = -3) {
  const g = new Game(level)
  const b = g.boss
  g.tick = 1
  g.ground = 'dome'
  g.anchor = { ...b.center }
  g.p = { x: b.center.x + x, y: b.center.y, z: b.center.z + z }
  g.lanes = g.awake = 1
  b.age = b.actAt = 1
  b.act = 2
  b.hits = b.spec.hp
  b.panic = new Panic(level)
  return g
}

for (const level of ['volta', 'rubin', 'ada'] as const) {
  test(level + ' relay announces the height and keeps the beacon after a miss', () => {
    const g = arena(level)
    const b = g.boss
    const relay = b.panic!
    // On Ada the first mirror shot takes over the HUD within a second.
    const { x, z, high } = relay.beacon
    assert.match(b.cue(g).action, high ? /Jump.*Tensor Core/ : /Run.*Tensor Core/)
    for (let t = 0; t < HZ; t++) g.step()
    assert.equal(relay.progress, 0)
    assert.match(b.cue(g).action, high ? /Jump/ : /Run/)
    g.p.x = b.center.x + x
    g.p.z = b.center.z + z
    g.step()
    if (high) {
      assert.equal(relay.progress, 0)
      g.step({ jump: true })
      for (let t = 0; t < 28; t++) g.step()
    }
    assert.equal(relay.progress, 1)
  })
}

test('Arc Flash fires at a stationary player without adding more guards or moving the Tensor Core', () => {
  const g = arena('volta')
  const relay = g.boss.panic!
  const target = relay.beacon
  g.lanes = g.awake = 8
  for (let i = 0; i < 3 * HZ; i++) g.step()
  assert.ok(g.lanes < 8)
  assert.deepEqual(relay.beacon, target)
  assert.deepEqual(
    relay.foes.map((f) => f.kind),
    ['scoreboard'],
  )
})

test('Volta adds one group per Tensor Core and clears guards and live shots on the final pickup', () => {
  const g = arena('volta')
  const { center, panic } = g.boss
  const relay = panic!
  const guards = relay.foes
  for (const [round, kind] of ['scoreboard', 'interrupt', 'miss'].entries()) {
    const before = guards.length
    for (let i = 0; i < HZ / 2; i++) g.step()
    assert.equal(guards.length - before, kind === 'miss' ? 5 : 1)
    assert.ok(guards.slice(before).every((f) => f.kind === kind && !f.dead))
    if (round === 2) assert.ok(g.encounters.foes.packets.length)
    const { x, z, high } = relay.beacon
    g.p = { x: center.x + x, y: center.y, z: center.z + z }
    g.step({ jump: high })
    for (let i = 0; i < 24 && relay.progress === round; i++) g.step()
    assert.equal(relay.progress, round + 1)
  }
  assert.ok(g.boss.switching)
  assert.equal(guards.length, 0)
  assert.ok(g.encounters.foes.list.every((f) => f.spec.y < center.y || f.dead))
  assert.equal(g.encounters.foes.packets.length, 0)
})

test('Surge warns before charging a stationary player and keeps the core open after a hit', () => {
  const g = arena('ampere')
  const panic = g.boss.panic!
  g.lanes = g.awake = 8
  const events: string[] = []
  for (let t = 0; t < 2 * HZ; t++) {
    g.step()
    events.push(...g.events.map((e) => e.type))
  }
  assert.ok(events.includes('warning') && events.indexOf('warning') < events.indexOf('hit'))
  assert.ok(g.lanes < 8)
  assert.equal(panic.foes.length, 1)
  assert.equal(panic.live, 0)
  assert.ok(panic.open(g.boss))
})

test('Surge guards each core once and the last Warp Pop clears the arena', () => {
  const g = arena('ampere')
  const b = g.boss
  const panic = b.panic!
  g.lanes = g.awake = 32
  for (const [round, core] of cores.entries()) {
    g.p = { x: b.center.x + core.x, y: b.center.y, z: b.center.z + core.z + 2 }
    const before = panic.foes.length
    for (let t = 0; t < openTicks; t++) g.step({ gather: t >= 10 })
    const arrivals = panic.foes.slice(before)
    assert.equal(arrivals.length, round === 2 ? 5 : 1)
    assert.ok(arrivals.every((f) => f.kind === ['interrupt', 'scoreboard', 'miss'][round]))
    assert.equal(panic.live, round)
    g.step()
    assert.equal(panic.progress, round + 1)
  }
  assert.ok(g.events.some((e) => e.type === 'smash'))
  assert.ok(b.switching)
  assert.ok(g.encounters.foes.list.every((f) => f.spec.y < b.center.y || f.dead))
  assert.equal(g.encounters.foes.packets.length, 0)
})

test('a destroyed bull is replaced so stampede can still be won', () => {
  const g = arena('hopper')
  const panic = g.boss.panic!
  for (let t = 0; t < 30; t++) g.step()
  g.encounters.foes.kill(g, panic.foes[0])
  for (let t = 0; t < 2 * HZ; t++) g.step()
  assert.ok(panic.foes[0].dead)
  assert.ok(panic.foes.some((f) => !f.dead))
  assert.equal(panic.progress, 0)
})

test('the wave counter includes both halves of a split Leak', () => {
  const g = arena('tesla')
  const b = g.boss
  const p = b.panic!
  p.progress = 2
  for (let i = 0; i < 50; i++) g.step()
  const leak = p.foes.find((f) => f.kind === 'leak')!
  for (const f of p.foes) if (f !== leak) g.encounters.foes.kill(g, f)
  g.p = { ...leak.p, y: leak.p.y + leak.height + 0.1 }
  g.ground = ''
  g.v.y = -8
  for (let i = 0; i < 6; i++) g.step()
  assert.ok(leak.dead)
  assert.match(b.cue(g).action, /^2 left/)
  assert.equal(p.progress, 2)
})

test('Discord guards the high Tensor Core with one charger and a firing turret until the jump', () => {
  const g = arena('fermi')
  const b = g.boss
  const p = b.panic!
  g.lanes = g.awake = 32
  p.progress = 1
  const beacon = p.beacon
  assert.ok(beacon.high)
  const events = []
  for (let i = 0; i < 210; i++) {
    g.step()
    events.push(...g.events.map((e) => e.type))
  }
  assert.deepEqual(
    p.foes.map((f) => f.kind),
    ['scoreboard', 'interrupt'],
  )
  assert.ok(events.includes('warning') && events.indexOf('warning') < events.indexOf('hit'))
  assert.equal(g.encounters.foes.packets.length, 1)
  assert.deepEqual(p.beacon, beacon)
  g.p = { x: b.center.x + beacon.x, y: b.center.y, z: b.center.z + beacon.z }
  g.step()
  assert.equal(p.progress, 1)
  g.step({ jump: true })
  for (let i = 0; i < 24 && p.progress === 1; i++) g.step()
  assert.equal(p.live, 0)
  assert.equal(g.encounters.foes.packets.length, 0)
  assert.ok(g.encounters.foes.list.every((f) => f.spec.y < b.center.y || f.dead))
  for (let i = 0; i < 30; i++) g.step()
  assert.equal(p.foes.length, 5)
  assert.ok(p.foes.every((f) => f.kind === 'miss'))
})

test('a breakpoint only tells 07 to attack after its petals open', () => {
  const g = arena('fermi')
  const b = g.boss
  for (let i = 0; i < openTicks; i++) g.step()
  assert.deepEqual(
    b.panic!.foes.map((f) => f.kind),
    ['interrupt'],
  )
  assert.match(b.panic!.hint(b, g)[1], /Wait/)
  g.step()
  assert.match(b.panic!.hint(b, g)[1], /stomp/)
})

test('the floor gives a full warning during recovery and stays quiet during Overdrive', () => {
  const b = arena('ada').boss
  b.act = 3
  b.hits = b.spec.hp - 1
  b.restUntil = b.age + restTicks
  let warnings = 0
  for (; b.age < b.restUntil; b.age++) {
    const floor = floorState(b)
    if (floor && !floor.live) warnings++
  }
  assert.equal(warnings, warnTicks)
  for (let i = 0; i < 5 * HZ; i++, b.age++) assert.equal(floorState(b), undefined)
})

test('a mixed wave with a crash requires a replacement victory', () => {
  const g = arena('tesla')
  const b = g.boss,
    p = b.panic!
  p.progress = 1
  b.age = 90
  p.step(b, g, 0, 0, -3)
  assert.equal(p.foes.length, 2)
  for (const f of p.foes) g.encounters.foes.kill(g, f, f.kind !== 'interrupt')
  assert.ok(p.foes.some((f) => f.crashed))
  p.step(b, g, 0, 0, -3)
  assert.equal(p.progress, 1)
  assert.equal(p.foes.length, 1)
  assert.ok(!p.foes[0].dead)
  g.encounters.foes.kill(g, p.foes[0])
  p.step(b, g, 0, 0, -3)
  assert.equal(p.progress, 2)
})

test('Frostbite guards the breakpoint between waves without counting the turret as a wave', () => {
  const g = arena('kepler')
  const b = g.boss
  const p = b.panic!
  p.progress = 1
  for (let i = 0; i < 210; i++) g.step()
  assert.equal(p.live, 1)
  assert.deepEqual(
    p.foes.map((f) => f.kind),
    ['scoreboard'],
  )
  assert.equal(g.encounters.foes.packets.length, 1)
  g.p = { x: b.center.x, y: b.center.y + 2.6, z: b.center.z + cores[1].z }
  g.ground = ''
  g.v.y = -4
  g.step()
  assert.equal(p.style, 'wave')
  assert.equal(g.encounters.foes.packets.length, 0)
  for (let i = 0; i < 30; i++) g.step()
  assert.deepEqual(
    p.foes.map((f) => f.kind),
    ['divergence'],
  )
})
