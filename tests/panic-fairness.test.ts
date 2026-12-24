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
  test(level + ' can return every serve by reacting to the HUD after missing the first one', () => {
    // At the net, the last serve travels only two ticks. From the far
    // corner, a serve used to veer several units past a stationary player.
    for (const [x, z] of [
      [0, 5],
      [-8, -13],
    ]) {
      for (const delay of [0, 24, 36]) {
        const g = arena(level, x, z)
        const b = g.boss
        let tap = -HZ,
          serves = 0,
          returns = 0
        for (let t = 0; t < 35 * HZ && b.act === 2; t++) {
          if (serves > 1 && t > tap + 18 && b.cue(g).action === 'Tap Gather now!') tap = t + delay
          g.step({ gather: t >= tap && t < tap + 18 })
          if (g.events.some((e) => e.type === 'packet')) serves++
          if (g.events.some((e) => e.type === 'parry')) returns++
        }
        assert.equal(b.act, 3, `at ${x},${z} after ${delay} ticks`)
        assert.equal(returns, 2 + 3 + 4)
        assert.equal(serves, returns + 1)
      }
    }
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

test('Overdrive always gives the full floor warning after the shield drops', () => {
  const b = arena('ada').boss
  b.act = 3
  b.hits = b.spec.hp - 1
  // The old schedule was already live 250 ticks into the act.
  b.restUntil = b.actAt + 34 + restTicks
  b.age = b.restUntil
  let warnings = 0
  for (; b.age < b.restUntil + 3 * HZ; b.age++) {
    const floor = floorState(b)
    if (floor?.live) break
    if (floor) warnings++
  }
  assert.ok(floorState(b)?.live)
  assert.equal(warnings, warnTicks)
})
