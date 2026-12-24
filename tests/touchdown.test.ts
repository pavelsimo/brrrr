import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { boost, HZ, rect, speed, spring } from '../src/course.ts'
import { fallClearance, landingMotion } from '../src/motion-camera.ts'
import { Game } from '../src/sim.ts'

test('descent cuts thrust, then the suspension loads before the jets relight', () => {
  const fall = landingMotion(1, 0, 14)
  const contact = landingMotion(0, 1, 0)
  assert.equal(fall.power, 0)
  assert.equal(fall.brace, 1)
  assert.equal(contact.trail, fall.trail)
  assert.equal(contact.follow, 0)
  assert.equal(contact.power, 0)
  assert.equal(landingMotion(4 / HZ, 1, 0).power, 0)
  assert.ok(landingMotion(14 / HZ, 1, 0).power > 1)
  assert.deepEqual(landingMotion(0.4, 1, 0), { brace: 0, trail: 0, power: 1, follow: 0 })
})

test('the chase arm carries a hard landing further in one smooth dip', () => {
  const dip = (tick: number, impact: number) => landingMotion(tick / HZ, impact, 0).follow
  for (const impact of [0.3, 0.9, 1.6]) {
    let returning = false
    for (let tick = 1; tick <= HZ / 2; tick++) {
      const current = dip(tick, impact)
      const delta = current - dip(tick - 1, impact)
      if (delta < 0) returning = true
      assert.ok(!returning || delta <= 0)
      assert.ok(current >= 0 && current <= impact)
    }
    assert.equal(dip(HZ / 2, impact), 0)
  }
  assert.ok(dip(10, 1.6) > dip(10, 0.9) && dip(10, 0.9) > dip(10, 0.3))
})

test('a spring keeps the incoming direction and gather state for its contact effect', () => {
  const g = new Game('hopper')
  g.ground = ''
  g.p = { x: spring.x - 0.25, y: spring.y, z: spring.z + 0.5 }
  g.v = { x: -3, y: -11, z: 8 }
  g.tight = 0.75
  g.land(spring)
  assert.equal(g.v.y, boost)
  assert.equal(g.v.z, speed)
  g.step()
  assert.deepEqual(g.touchdown, { surface: spring, x: -0.25, z: 0.5, vx: -3, vz: 8, tight: 0.75 })
})

test('a missed ledge clears the lens while the pilot and rear ranks stay in shot', () => {
  const p = new Vector3(0, -6, -50)
  const eye = new Vector3(0, 3, -38)
  const forward = new Vector3(0, -0.4, -0.92).normalize()
  const ledge = rect('ledge', 0, 42, 0, 7, 6)
  const depth = (z: number, y: number) => new Vector3(0, y, -z).sub(eye).dot(forward)
  const cut = fallClearance(p, eye, forward, [ledge])
  assert.ok(cut > depth(45, -1) && cut < depth(46, -5))
  assert.equal(fallClearance(p, eye, forward, [{ ...ledge, x: 14 }]), 0)
  assert.equal(fallClearance(p, eye, forward, [{ ...ledge, y: -7 }]), 0)
  assert.equal(fallClearance(p, eye, forward, [{ ...ledge, z: 57 }]), 0)
})
