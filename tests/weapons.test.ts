import test from 'node:test'
import assert from 'node:assert/strict'
import { HZ, dist, on } from '../src/course.ts'
import { Bot } from '../src/encounters.ts'
import { courses, levels } from '../src/levels.ts'
import { pickups } from '../src/pickups.ts'
import { Game } from '../src/sim.ts'
import { frames } from './routes.ts'

const patrol = (z: number) => new Bot({ kind: 'collector', x: 0, y: 0, z, range: 0 })

test('Kernel Strike fires in either formation and chains once, even after switching powers', () => {
  for (const gather of [false, true]) {
    const g = new Game('tesla')
    const e = g.encounters
    const [first, second, third] = [patrol(9), patrol(21), patrol(25)]
    e.bots = [third, second, first]
    e.activate(g, 'salvo')
    g.step({ gather, z: 1 })
    assert.equal(e.fireball?.target, first)
    assert.equal(e.smashed, 0)
    e.activate(g, 'clone')
    for (let i = 0; i < HZ; i++) g.step({ gather })
    assert.equal(e.effect, 'clone')
    assert.ok(e.blast && e.arc)
    assert.equal(e.arc.to, second.p)
    assert.ok(first.dead && second.dead && !third.dead)
    assert.equal(e.smashed, 2)
    assert.ok(!e.fireball)
  }
})

test('Tesla introduces the first power after the gate and clears the Collector on approach', () => {
  const g = new Game('tesla')
  for (const i of frames('113 w,55 wja,67 w,200 wjg,110 wjg')) g.step(i)
  assert.equal(g.ground, 'address')
  assert.equal(g.encounters.effect, 'salvo')
  assert.equal(g.encounters.smashed, 1)
  assert.equal(g.lanes, 24)
  assert.equal(g.encounters.used.size, 1)
})

test('all four effects use one timer and each diamond can be picked up only once', () => {
  const g = new Game('tesla')
  const e = g.encounters
  for (const q of e.items) {
    g.tick += HZ
    g.p = { ...q, y: q.y - 1 }
    e.touch(g, g.p.y)
    assert.equal(e.effect, q.kind)
    assert.equal(e.since, g.tick)
    assert.equal(e.until, g.tick + pickups[q.kind].ticks)
  }
  assert.equal(e.used.size, e.items.length)
  e.advance(e.until - 1)
  assert.ok(e.effect)
  g.tick = e.until
  e.advance(g.tick)
  e.touch(g, g.p.y)
  assert.equal(e.effect, null)
})

test('Kernel Strike needs a nearby target, respects cooldown and frees captured threads once', () => {
  const g = new Game('tesla')
  const e = g.encounters
  const captive = patrol(9)
  const far = patrol(35)
  e.bots = [far, captive]
  g.awake = 8
  captive.caught = 4
  g.tick = 1
  g.step({ gather: true })
  assert.ok(!e.fireball)
  e.activate(g, 'salvo')
  for (let i = 0; i < 40; i++) g.step()
  assert.equal(e.rescued, 4)
  assert.equal(g.lanes, 8)
  assert.ok(captive.dead && !far.dead)
  const next = patrol(11)
  e.bots.push(next)
  g.step()
  assert.ok(!e.fireball)
  for (let i = 0; i < HZ; i++) g.step()
  assert.ok(next.dead && !far.dead)
  assert.equal(e.rescued, 4)
  assert.equal(e.smashed, 2)
})

test('runways are clear, diamonds do not overlap rings, and every strike has a patrol ahead', () => {
  for (const id of levels) {
    const c = courses[id]
    for (const p of c.powers) {
      const label = id + ' ' + p.kind + ' at ' + p.z
      assert.ok(!on(p, c.terrain[0]), label)
      for (const ring of c.rings) assert.ok(Math.abs(ring.y - p.y) > 3 || dist(ring, p) >= 3, label)
      for (const other of c.powers) if (p !== other) assert.ok(dist(p, other) >= 6, label)
      if (p.kind !== 'salvo') continue
      assert.ok(
        c.terrain.some((s) => on(p, s, 0) && Math.abs(p.y - 1 - s.y) < 0.01),
        label,
      )
      assert.ok(
        [...c.enemies, ...c.foes].some((q) => q.z > p.z && q.z < p.z + 32),
        label,
      )
    }
  }
})
