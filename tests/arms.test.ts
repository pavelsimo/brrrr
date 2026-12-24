import assert from 'node:assert/strict'
import test from 'node:test'
import { Group, Vector3 } from 'three'
import { EscortArms, PilotArms } from '../src/gestures.ts'
import { pose } from '../src/motion.ts'
import { Game } from '../src/sim.ts'

test('the visible-only scene traversal keeps the gloves attached at race distances', () => {
  const arms = new EscortArms()
  const carrier = new Group()
  carrier.add(arms.mesh)
  carrier.position.set(13, 26, -715)
  carrier.rotation.set(-0.2, 0.6, 0.45)
  carrier.scale.set(0.84, 0.65, 0.79)
  carrier.traverseVisible((part) => part.updateWorldMatrix(false, false, true))
  arms.mesh.computeBoundingBox()
  const { min, max } = arms.mesh.boundingBox!
  assert.ok(min.x < -1 && min.x > -2 && max.x > 1 && max.x < 2)
  assert.ok(min.y > -1 && max.y < 1)
  const other = new EscortArms()
  const original = arms.mesh.geometry
  arms.mesh.repaint(0xff2464)
  assert.notEqual(arms.mesh.geometry, original)
  assert.equal(other.mesh.geometry, original)
  arms.mesh.repaint()
  assert.equal(arms.mesh.geometry, original)
  assert.notEqual(other.mesh.skeleton, arms.mesh.skeleton)
})

test('07 alternates the leading fist and pushes off one hand at a time', () => {
  const g = new Game('tesla')
  const hull = new Group(),
    arms = new PilotArms()
  hull.position.y = 0.93
  const [a, b] = arms.hands
  const sample = (t: number, jump: number, land: number) => {
    g.tick = Math.round(t * 120)
    const m = pose(t, 12, 0, 0, 0, jump, 2, land, 1, 2)
    arms.fly(g, hull, m, t, jump, land, 2, 0, 0, g.ground ? 0 : 4)
    return b.palm.position.y - a.palm.position.y
  }
  g.ground = ''
  arms.signal('jump', 1)
  assert.ok(sample(1.17, 0.17, 2) > 0.8)
  arms.signal('jump', 2)
  assert.ok(sample(2.17, 0.17, 2) < -0.8)
  g.ground = 'runway'
  sample(2.8, 0.8, 0.04)
  assert.ok(a.palm.position.y < -0.46 && b.palm.position.y < -0.46)
  for (let n = 1; n <= 10; n++) sample(2.8 + n / 60, 0.8 + n / 60, 0.04 + n / 60)
  assert.ok(a.palm.position.y > b.palm.position.y + 0.35)
})

test('one burst of hits drives one punch, then the opposite hand takes over', () => {
  const g = new Game('kepler')
  const arms = new PilotArms()
  const hull = new Group()
  const [a, b] = arms.hands
  const sample = (tick: number) => {
    g.tick = tick
    const t = tick / 120
    const m = pose(t, 12, 0, 0, 0, 2, 2, 2, 1, 2)
    hull.rotation.set(m.pitch, 0, m.roll, 'YXZ')
    hull.position.y = 0.95
    arms.fly(g, hull, m, t, 2, 2, 2, 0, 0, 0)
  }
  arms.signal('smash', 1)
  arms.signal('smash', 1)
  sample(130)
  assert.ok(a.palm.position.z > 0.7 && b.palm.position.z < -0.4)
  arms.signal('smash', 1.1)
  for (let tick = 132; tick <= 144; tick += 2) sample(tick)
  assert.ok(a.palm.position.y > 0.5)
  arms.signal('parry', 2)
  sample(250)
  assert.ok(b.palm.position.z > 0.7 && a.palm.position.z < -0.4)
})

test('a ground roll clears the deck with both gloves and returns to hover height', () => {
  const g = new Game('ada')
  const arms = new PilotArms()
  const hull = new Group(),
    model = new Group()
  model.scale.setScalar(0.85)
  model.rotation.y = Math.PI
  hull.add(model)
  model.add(arms.mesh)
  const point = new Vector3()
  let apex = 0
  for (let n = 0; n < 42; n++) {
    const t = n / 60
    g.tick = 2 * n
    const m = pose(t, 12, 0, 0, 0, 2, t, 2, 1, 2)
    hull.rotation.set(m.pitch, 0, m.roll, 'YXZ')
    hull.position.y = 0.93
    arms.fly(g, hull, m, t, 2, 2, 2, 0, 0, 0)
    hull.traverseVisible((part) => part.updateWorldMatrix(false, false, true))
    apex = Math.max(apex, hull.position.y)
    for (let i = 0; i < arms.mesh.geometry.attributes.position.count; i++) {
      arms.mesh.getVertexPosition(i, point).applyMatrix4(arms.mesh.matrixWorld)
      assert.ok(point.y > -0.01)
    }
  }
  assert.ok(apex > 1.4 && hull.position.y === 0.93)
})

test('08 waves, cups one cheek in alarm and can return to a still pose', () => {
  const companion = new EscortArms()
  const [a, b] = companion.hands
  const rest = a.palm.position.clone()
  companion.respond(1, 0.42, 0, 1, 0, 0, 0, 0)
  assert.ok(b.palm.position.y > 0.5 && a.palm.position.y < 0)
  companion.respond(2, Infinity, 0, 1, 0, 1, 0, 0)
  assert.ok(Math.abs(a.palm.position.x) < 0.7 && b.palm.position.x > 1.3)
  assert.ok(a.palm.position.z > 0.7)
  companion.rest()
  assert.ok(rest.distanceTo(a.palm.position) < 1e-6)
})
