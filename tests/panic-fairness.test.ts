import test from 'node:test'
import assert from 'node:assert/strict'
import { restTicks } from '../src/boss.ts'
import { HZ } from '../src/course.ts'
import type { Level } from '../src/levels.ts'
import { floorState, openTicks, Panic, warnTicks } from '../src/panic.ts'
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
    for (let t = 0; t < HZ; t++) g.step()
    assert.equal(relay.progress, 0)
    const { x, z, high } = relay.beacon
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

test('a destroyed bull is replaced so stampede can still be won', () => {
  const g = arena('hopper')
  const panic = g.boss.panic!
  g.encounters.activate(g, 'clone')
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

test('a breakpoint only tells 07 to attack after its petals open', () => {
  const g = arena('fermi')
  const b = g.boss
  for (let i = 0; i < openTicks; i++) g.step()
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
