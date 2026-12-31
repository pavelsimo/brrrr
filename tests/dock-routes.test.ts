import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/sim.ts'
import { levels } from '../src/levels.ts'
import { docks } from '../src/grid.ts'
import { HZ, jump, gravity } from '../src/course.ts'

for (const level of levels) {
  test(level + ' has no wind rides or competing launch inputs at a race dock', () => {
    const g = new Game(level)
    for (const { surface } of docks[level]) {
      const s = g.course.terrain.find((q) => q.id === surface)!
      assert.ok(s)
      assert.ok(
        [
          g.course.pulses?.[surface],
          g.paths.some((p) => p.from === s),
          g.course.pads.includes(surface),
        ].filter(Boolean).length <= 1,
      )
      g.p = { ...s }
      g.land(s)
      assert.ok(!g.ride)
    }
    assert.equal(g.rings.length, g.course.rings.length)
    assert.ok(!g.course.terrain.some((s) => s.id.startsWith('fanRoof')))
    assert.ok(g.paths.every((p) => !g.course.pulses?.[p.from.id] && !g.course.pads.includes(p.from.id)))
  })
}
for (const [id, dock] of [
  ['west', '41'],
  ['east', '42'],
]) {
  test(
    'Kepler SM ' + dock + ' supports an ordinary jump, a retry and a running transfer in either formation',
    () => {
      for (const gather of [false, true])
        for (const crew of [4, 32]) {
          const g = new Game('kepler')
          const s = g.course.terrain.find((q) => q.id === id)!
          g.tick = 1
          g.lanes = g.awake = crew
          g.gathering = gather
          g.p = { ...s }
          g.land(s)
          assert.equal(g.dock, dock)
          g.step({ jump: true, gather })
          assert.equal(g.v.y, jump - gravity / HZ)
          g.recover()
          assert.equal(g.ground, id)
          for (let i = 0; i < 2 * HZ && !g.slide; i++) {
            g.step({ z: 1, x: Math.abs(g.p.x + 0.12 * g.v.x) > 0.42 ? -Math.sign(g.p.x) : 0, gather })
            assert.ok(!g.ride && g.ground)
          }
          assert.equal(g.ground, 'slide2')
          assert.equal(g.rings.length, g.course.rings.length)
          assert.equal(g.lanes, crew)
        }
    },
  )
}
