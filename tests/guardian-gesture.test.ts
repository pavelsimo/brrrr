import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, InstancedMesh, Object3D } from 'three'
import { expression } from '../src/arena-expression.ts'
import { followThrough, linkage, stops } from '../src/arena-linkage.ts'
import { machineDeck } from '../src/arena-floor.ts'
import { Game } from '../src/sim.ts'
import { restTicks } from '../src/boss.ts'

function surge(broken: number[], x: number) {
  const g = new Game('ampere'),
    b = g.boss
  g.tick = b.age = b.lastHit = 1
  b.hits = broken.length
  b.impact.x = broken.at(-1) === 1 ? 5 : -5
  b.broken = new Set(broken)
  b.restUntil = 1 + restTicks
  g.anchor = { ...b.center }
  g.p = { x: b.center.x + x, y: b.center.y, z: b.center.z - 3 }
  g.land(b.center)
  for (let i = 0; i < 110; i++) g.step()
  return g
}

test('either cannon can be knocked out, opening its own lane on the very next pulse', () => {
  for (const i of [0, 1]) {
    const x = i ? 5 : -5
    const safe = surge([i], x),
      live = surge([i], -x)
    const b = safe.boss
    const face = expression()
    face.update(b, false, 0)
    assert.equal(face.uniforms.motors.value.getComponent(i), 0)
    assert.ok(face.uniforms.motors.value.getComponent(1 - i) > 0.5)
    assert.equal(b.elevation(x, -3), 0)
    assert.ok(b.elevation(-x, -3) > 1)
    assert.equal(b.cue(safe).warning, false)
    assert.equal(live.boss.cue(live).warning, true)
    const deck = machineDeck('ampere')
    deck.update(b, false)
    const pos = deck.geometry.getAttribute('position'),
      profile = deck.geometry.getAttribute('machining')
    for (let j = 0; j < pos.count; j++) {
      if (pos.getZ(j) < 0) continue
      assert.equal(profile.getX(j) > 0, Math.abs(pos.getX(j) + x) < 3.2)
    }
    deck.geometry.dispose()
    for (let t = 0; t < 25; t++) {
      safe.step()
      live.step()
    }
    assert.ok(safe.boss.lastDamage < 0)
    assert.ok(live.boss.lastDamage > 0)
  }
})
test('the exposed visor leaves both destroyed gun lanes grounded', () => {
  const b = surge([1, 0], 5).boss
  assert.ok(b.elevation(0, -3) > 1)
  assert.equal(b.elevation(-5, -3), 0)
  assert.equal(b.elevation(5, -3), 0)
})

test('one shared piston draw loses the severed arm and keeps its partner above the raised lane', () => {
  const b = surge([0], -5).boss
  const arena = new Group(),
    core = new Object3D(),
    head = new Object3D()
  const wings = [new Object3D(), new Object3D()]
  head.position.set(0, 4, -8)
  wings[0].visible = false
  wings[1].position.set(3.2, 1, 1)
  const update = linkage(arena, 'ampere', core, head, wings)
  const rig = arena.children[0] as InstancedMesh
  assert.ok(rig instanceof InstancedMesh)
  const full = rig.count
  stops(core, head, wings, 'ampere')(b)
  assert.ok(wings[1].position.y - 1.66 >= b.elevation(5, -3))
  update(b, false)
  assert.equal(rig.count, full / 2)
  assert.equal(arena.children.length, 1)
  rig.dispose()
  rig.geometry.dispose()
})
test('a contact shuts the struck eye longer and a reduced-motion pose stays steady', () => {
  const b = new Game('volta').boss
  const rig = expression()
  b.lastHit = 12
  b.impact.x = -3
  b.age = 44
  rig.update(b, false, 0)
  const { face } = rig.uniforms
  assert.ok(face.value.x < 0.2 && face.value.y > 1)
  rig.update(b, true, 0)
  assert.equal(face.value.x, face.value.y)
})
test('the arm completes a cast across a phase reset and releases its pose on retry', () => {
  const b = new Game('blackwell').boss
  const arm = new Object3D()
  const draw = followThrough([arm])
  b.age = b.phase = 215
  arm.position.x = 4
  draw(b, false)
  b.phase = 0
  b.age++
  arm.position.x = -4
  draw(b, false)
  assert.equal(arm.position.x, 4)
  b.age += 11
  arm.position.x = -4
  draw(b, false)
  assert.ok(Math.abs(arm.position.x) < 1e-5)
  arm.position.x = 3
  draw(new Game('blackwell').boss, false)
  assert.equal(arm.position.x, 3)
})
