import test from 'node:test'
import assert from 'node:assert/strict'
import { socketCharge, socketRadius } from '../src/boss.ts'
import { Game } from '../src/sim.ts'
import { levels } from '../src/levels.ts'
import { Chain } from '../src/chain.ts'
import { section, under } from '../src/slides.ts'
import { frames } from './routes.ts'

test('optional practice targets leave space for the ring line on every course', () => {
  for (const level of levels) {
    const g = new Game(level)
    for (const { base } of g.breakers.targets)
      for (const ring of g.course.rings)
        assert.ok(Math.hypot(base.x - ring.x, base.z - ring.z) >= 2.5, level + ' at ' + base.z)
  }
})

test('banked crystals sit on the ice at their racing line', () => {
  const g = new Game('kepler')
  const crystals = g.breakers.targets.filter((q) => under(g.course.slides, q.base.z))
  assert.equal(crystals.length, 3)
  for (const { base } of crystals) {
    const slide = under(g.course.slides, base.z)!
    const floor = section(slide, base.z, base.x)
    assert.ok(Math.abs(floor.x - base.x) < slide.width / 2)
    assert.equal(base.y, floor.y)
  }
})

test('passing a mint target on a lower floor cannot award a practice hit', () => {
  const g = new Game('tesla')
  g.ground = 'runway'
  g.tight = 1
  for (const target of g.breakers.targets) {
    g.p = { ...target.base, y: target.base.y - 4 }
    for (let i = 0; i <= socketCharge; i++) {
      g.tick++
      g.breakers.update(g)
    }
    assert.equal(target.chargeTicks, 0)
    assert.equal(target.hit, -1)
  }
})

test('the forge strip leads straight into a live ram while the bypass stays safe', () => {
  for (const aim of [-2, 2.6]) {
    const g = new Game('ampere')
    const deck = g.course.terrain.find((s) => s.id === 'dispatch')!
    const fist = g.breakers.targets[0]
    g.tick = 1
    g.p = { x: deck.x, y: deck.y, z: deck.z - 5 }
    g.ground = deck.id
    g.anchor = { ...deck }
    g.lanes = g.awake = 32
    g.v.z = 12
    while (g.tick < 500 && g.p.z < fist.base.z + 3) {
      const offset = deck.x + aim - g.p.x - g.v.x * 0.08
      g.step({ z: 1, x: Math.abs(offset) > 0.16 ? Math.sign(offset) : 0 })
    }
    assert.ok(g.p.z >= fist.base.z + 3)
    assert.equal(g.recoveries, 0)
    assert.equal(g.lanes, 32)
    assert.equal(g.mega, aim > 0)
    assert.equal(fist.hit >= 0, aim > 0)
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
