import test from 'node:test'
import assert from 'node:assert/strict'
import { socketCharge, socketRadius } from '../src/boss.ts'
import { Game } from '../src/sim.ts'
import { levels } from '../src/levels.ts'
import { Chain } from '../src/chain.ts'
import { frames } from './routes.ts'

test('optional practice targets leave space for the ring line on every course', () => {
  for (const level of levels) {
    const g = new Game(level)
    for (const { base } of g.breakers.targets)
      for (const ring of g.course.rings)
        assert.ok(Math.hypot(base.x - ring.x, base.z - ring.z) >= 2.5, level + ' at ' + base.z)
  }
})

for (const level of levels) {
  test(level + ' breaker pays for the right counter once, and misses never take lanes', () => {
    const g = new Game(level)
    const target = g.breakers.targets[0]
    const chain = new Chain()
    g.tick = 100
    g.p = { ...target.base }
    g.breakers.update(g)
    assert.equal(g.breakers.count, 0)
    assert.equal(g.lanes, 4)
    assert.equal(g.shared, 0)
    const q = target.p
    g.p = { x: q.x, y: q.y - 0.8, z: q.z }
    switch (target.kind) {
      case 'eye':
        g.p.y += 0.7
        g.v.y = -5
        break
      case 'charge':
        g.p.z -= 4
        g.tight = 1
        g.breakers.update(g)
        assert.equal(g.breakers.count, 0)
        assert.match(g.breakers.hint!, /Spread/)
        g.tight = 0
        break
      case 'ram':
        if (level === 'ampere') g.encounters.activate(g, 'mega')
        g.v.z = 12
        break
      case 'lock':
        g.p.x += 3
        break
      case 'crystal':
      case 'low':
        g.tight = 1
        break
      case 'wave':
        g.p.y += 1.2
        g.ground = ''
        break
      case 'rise':
      case 'high':
        g.ground = ''
        g.v.y = 3
        break
    }
    g.breakers.update(g)
    assert.equal(g.breakers.count, 1)
    assert.equal(g.shared, 4)
    assert.equal(g.lanes, 4)
    assert.ok(chain.update(g))
    g.events.length = 0
    g.shared = 0
    g.breakers.update(g)
    assert.equal(g.shared, 0)
    assert.equal(g.events.length, 0)
  })
}

test('the second gold eye takes a steering correction without changing either landing', () => {
  const approach = '220 w,90 a,289,216 w,85 wjg,'
  for (const steer of [false, true]) {
    const g = new Game()
    for (const i of frames(approach + (steer ? '38 wjg,16 wdg,41 wg' : '95 wjg'))) g.step(i)
    assert.equal(g.ground, 'link2')
    assert.equal(g.breakers.count, steer ? 2 : 1)
    assert.equal(g.lanes, 32)
  }
})

test('checkpoint recovery drops a held spark without rearming completed encounters', () => {
  const g = new Game('volta')
  const target = g.breakers.targets[0]
  g.p = { ...target.base, z: target.base.z - 4 }
  g.tight = 1
  g.breakers.update(g)
  assert.ok(target.caught >= 0)
  g.recover()
  assert.equal(target.caught, -1)
  g.p = { ...target.base }
  g.tight = 0
  g.breakers.update(g)
  assert.equal(g.breakers.count, 0)
})

test('a side impact sends a practice beetle flying once without a stomp reward', () => {
  const g = new Game('hopper')
  const eye = g.breakers.targets[0]
  g.p = { ...eye.base, z: eye.base.z - 2 }
  g.v.z = 12
  g.ground = 'link'
  let bumps = 0
  for (let i = 0; i < 24; i++) {
    g.step({ z: 1 })
    if (g.events.some((event) => event.type === 'bump')) bumps++
  }
  assert.equal(bumps, 1)
  assert.equal(eye.hit, -1)
  assert.equal(g.shared, 0)
  assert.equal(g.lanes, 4)
  g.recover()
  assert.equal(eye.bumped, -1)
})

test('Tesla teaches the Short Circuit hold on a safe deck after the chase', () => {
  const g = new Game('tesla')
  const target = g.breakers.targets.find((q) => q.kind === 'socket')!
  g.tick = 1
  g.p = { ...target.base }
  g.ground = 'k2x0'
  g.tight = 1
  const hold = (ticks: number) => {
    for (let i = 0; i < ticks; i++) g.step({ gather: true })
  }
  hold(socketCharge - 1)
  assert.equal(g.breakers.count, 0)
  g.p.x += socketRadius + 0.1
  hold(1)
  g.p.x = target.base.x
  hold(socketCharge - 1)
  assert.equal(g.breakers.count, 0)
  hold(1)
  assert.equal(g.breakers.count, 1)
  assert.equal(g.shared, 4)
})
