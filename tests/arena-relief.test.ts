import test from 'node:test'
import assert from 'node:assert/strict'
import { machineDeck } from '../src/arena-floor.ts'
import { contour, pipeKey } from '../src/arena-relief.ts'
import { restTicks, reductionTicks } from '../src/boss.ts'
import { levels, type Level } from '../src/levels.ts'
import { hot } from '../src/panic.ts'
import { Game } from '../src/sim.ts'

function reply(level: Level, x: number, z: number) {
  const g = new Game(level)
  const b = g.boss
  g.tick = b.age = b.lastHit = 1
  b.hits = 1
  b.restUntil = b.age + restTicks
  g.anchor = { ...b.center }
  g.p = { x: b.center.x + x, y: b.center.y, z: b.center.z + z }
  g.land(b.center)
  return g
}

test('the organ drives five of eight keys and a held chord has no notch between adjacent keys', () => {
  for (let k = 0; k < 8; k++) {
    let on = 0
    for (let i = 0; i < 8; i++) {
      const x = -14 + i * 4
      const high = pipeKey(i, k)
      on += Number(high)
      assert.equal(hot('fermi', k, x, -5, []), high)
      if (high && i < 7 && pipeKey(i + 1, k)) assert.ok(contour('fermi', k, x + 2, -5, []) > 1)
    }
    assert.equal(on, 5)
  }
})

test('the drawn deck and the support of a jumper use the same moving contour in every arena', () => {
  for (const level of levels) {
    const g = reply(level, 1, -3),
      b = g.boss
    const model = machineDeck(level)
    model.update(b, false)
    const geo = model.geometry,
      pos = geo.getAttribute('position'),
      profile = geo.getAttribute('machining')
    for (let i = 0; i < 106; i++) g.step()
    model.update(b, false)
    assert.ok(b.lift > 1, level)
    assert.equal(model.press.value.x, b.lift)
    let up = 0,
      down = 0
    for (let i = 0; i < pos.count; i++) {
      if (pos.getZ(i) < 0) continue
      const x = pos.getX(i),
        z = pos.getY(i)
      const y = b.elevation(x, z)
      assert.ok(Math.abs(profile.getY(i) * b.lift - y) < 1e-5, level)
      assert.equal(profile.getX(i) > 0, hot(level, b.plates.cycle, x, z, b.plates.echo), level)
      if (y > 1) up++
      if (y === 0) down++
    }
    assert.ok(up && down, level)
    geo.dispose()
  }
})

test('a key carries the runner, gives a higher takeoff and settles after the shield drops', () => {
  const raised = reply('fermi', -14, -4),
    low = reply('fermi', -10, -4)
  for (const g of [raised, low]) {
    for (let i = 0; i < 94; i++) {
      g.step()
      assert.equal(g.ground, 'dome')
      assert.equal(g.p.y, g.below?.y)
    }
    g.step({ jump: true, jumpHeld: true })
    assert.equal(g.ground, '')
  }
  assert.ok(raised.p.y > low.p.y + 1)
  for (let i = 0; i < 64; i++) {
    raised.step({ jumpHeld: true })
    low.step({ jumpHeld: true })
  }
  assert.ok(raised.p.y > low.p.y + 1)
  while (raised.boss.resting) raised.step()
  assert.ok(raised.p.y > raised.boss.center.y + 0.4)
  // Shield recovery now ends during the return stroke. The deck still
  // has to settle by the end of its full mechanical cycle.
  for (let i = 0; i < 256 - restTicks; i++) raised.step()
  assert.equal(raised.p.y, raised.boss.center.y)
  assert.equal(raised.boss.lift, 0)
})

test('a finishing blow releases the plates before the clock stops at the exit', () => {
  const g = reply('blackwell', 5, 0),
    b = g.boss
  for (let i = 0; i < 94; i++) g.step()
  assert.ok(b.lift > 1)
  b.act = 3
  b.hits = b.spec.hp
  b.lastHit = b.age
  for (let i = 0; i < reductionTicks; i++) g.step()
  assert.ok(b.clear)
  assert.equal(b.lift, 0)
  assert.equal(g.p.y, b.center.y)
  for (let i = 0; i < 320 && !g.finished; i++) g.step({ z: 1 })
  assert.ok(g.finished)
})
