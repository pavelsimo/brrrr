import { rehearsal } from './encounter-fixture.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { Foe } from '../src/foes.ts'
import { Knockouts } from '../src/knockout.ts'
import { Game } from '../src/sim.ts'

function parry() {
  const g = rehearsal()
  const gate = g.course.syncs[0]
  g.tick = 120
  g.p = { x: 0, y: gate.y, z: gate.z - 7 }
  const f = new Foe({ ...g.p, kind: 'interrupt', wave: gate.id, x: -0.5, z: gate.z - 4 })
  f.set('charge', g.tick - 1)
  g.tapAt = g.tick
  g.encounters.foes.armed.set(gate.id, g.tick - 1)
  g.encounters.foes.list = [f]
  g.encounters.foes.step(g, g.p)
  assert.equal(f.strike?.move, 'parry')
  const fx = new Knockouts()
  function frame(age: number, reduced = false, low = false) {
    g.tick = f.burstAt + age
    const root = new T.Group()
    const axle = new T.Group()
    axle.position.set(0, 0.44, -0.3)
    const body = new T.Group()
    const ram = new T.Group()
    ram.position.set(0, 0.65, 0.8)
    root.add(body, axle, ram)
    root.position.set(f.p.x, f.p.y, -f.p.z)
    const parts = new Map([
      ['interrupt_body', body],
      ['interrupt_wheels', axle],
      ['interrupt_ram', ram],
    ])
    fx.begin()
    fx.draw(g, f, root, parts, 0xff4a28, 0, reduced, low)
    fx.finish()
    return { root, axle, ram, marks: fx.mesh.count }
  }
  return { g, f, gate, frame }
}

test('a parried charger squashes, rolls away and sheds its axle without changing its hit position', () => {
  const { g, f, gate, frame } = parry()
  const at = { ...f.p }
  const hit = frame(0)
  assert.ok(hit.root.scale.y < hit.root.scale.x)
  const pose = frame(37)
  assert.ok(pose.root.position.y > f.p.y + 2)
  assert.ok(pose.root.position.x < f.p.x)
  assert.ok(pose.axle.position.length() > 1)
  assert.ok(pose.ram.position.distanceTo(pose.axle.position) > 1)
  assert.notDeepEqual(pose.ram.position, hit.ram.position)
  assert.ok(-pose.root.position.z < gate.z)
  g.p.x = -12
  frame(64)
  const seek = frame(37)
  assert.deepEqual(seek.root.position, pose.root.position)
  assert.ok(seek.axle.quaternion.equals(pose.axle.quaternion))
  assert.deepEqual(seek.ram.position, pose.ram.position)
  assert.deepEqual(f.p, at)
  assert.equal(g.encounters.smashed, 1)
  assert.ok(!frame(90).root.visible)
})

test('reduced motion stays at contact and low detail omits the trail and shortens the tumble', () => {
  const { f, frame } = parry()
  const reduced = frame(10, true)
  assert.equal(reduced.root.position.x, f.p.x)
  assert.equal(reduced.root.position.y, f.p.y)
  assert.equal(Math.abs(reduced.root.rotation.x), 0)
  assert.ok(!frame(21, true).root.visible)
  assert.ok(frame(16, false, true).marks < frame(16).marks)
  assert.ok(!frame(64, false, true).root.visible)
  assert.ok(frame(64).root.visible)
})

test('wave cleanup does not invent a hit', () => {
  const g = new Game('tesla')
  const f = new Foe({ ...g.p, kind: 'interrupt' })
  g.encounters.foes.kill(g, f, false)
  assert.ok(f.dead)
  assert.equal(f.strike, undefined)
  assert.equal(g.encounters.smashed, 0)
})
