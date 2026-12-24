import assert from 'node:assert/strict'
import test from 'node:test'
import { InstancedMesh, Matrix4, PerspectiveCamera, Vector3 } from 'three'
import { disc, rect } from '../src/course.ts'
import {
  CameraHandoff,
  ChaseLine,
  deckPitch,
  diveHeight,
  fallClearance,
  liftShot,
  railJump,
  tunnelCamera,
} from '../src/motion-camera.ts'
import { section } from '../src/slides.ts'
import { Game } from '../src/sim.ts'

test('a banked rail launch preserves the pilot position through a change of heading', () => {
  const camera = new PerspectiveCamera(60, 16 / 9)
  const pilot = new Vector3(3, 5, -12)
  const handoff = new CameraHandoff()
  camera.rotation.set(0.1, 0.94, 0.13, 'YXZ')
  const ray = new Vector3(0, 0.17, 1)
  camera.position.copy(ray).multiplyScalar(7).applyQuaternion(camera.quaternion).add(pilot)
  handoff.capture(camera, pilot)
  camera.updateMatrixWorld()
  const start = pilot.clone().project(camera)
  for (let frame = 0; frame <= 21; frame++) {
    pilot.add(new Vector3(-0.2, 0.12, -0.25))
    camera.rotation.set(-0.4, 0, 0, 'YXZ')
    camera.position.copy(ray).multiplyScalar(12).applyQuaternion(camera.quaternion).add(pilot)
    handoff.apply(camera, pilot, frame / 21)
    camera.updateMatrixWorld()
    const projected = pilot.clone().project(camera)
    assert.ok(Math.hypot(projected.x - start.x, projected.y - start.y) < 1e-6)
  }
})

test('the rear ranks stay in line until the lens has swung off the rail', () => {
  const handoff = new CameraHandoff()
  const lanes = new InstancedMesh(undefined, undefined, 31)
  const pilot = new Vector3(1, 2, 3)
  const before = new Matrix4().makeScale(0.3, 0.3, 0.3).setPosition(1, 2, 7)
  lanes.setMatrixAt(30, before)
  handoff.capture(new PerspectiveCamera(), pilot, lanes)
  const after = new Matrix4().makeScale(0.7, 0.7, 0.7).setPosition(-3, 2, 6)
  lanes.setMatrixAt(30, after)
  pilot.z -= 1
  const start = after.clone()
  handoff.release(start, pilot, 30, 0.15)
  assert.equal(start.elements[14], 6)
  assert.equal(start.elements[12], 1)
  assert.ok(Math.abs(start.elements[0] - 0.3) < 1e-6)
  const end = after.clone()
  handoff.release(end, pilot, 30, 1.25)
  assert.deepEqual(end, after)
})

test('the camera leads a descending bend and holds height across successive jumps', () => {
  const g = new Game('kepler')
  const ramp = g.course.slides![0]
  g.p = { x: ramp.x, y: ramp.y, z: ramp.z - 1 }
  g.v = { x: 0, y: 0, z: 16 }
  const line = new ChaseLine()
  line.update(g, 1 / 60, true, true, false)
  assert.ok(line.pan < 0 && line.grade > 0)
  g.ground = ''
  for (let i = 0; i < 40; i++) line.update(g, 1 / 60, false, true, false)
  g.ground = ramp.id
  line.update(g, 1 / 60, false, true, false)
  assert.ok(line.air > 0.85)
  line.update(g, 1 / 60, true, false, false)
  assert.equal(line.pan, 0)
  assert.equal(line.grade, 0)
  assert.equal(line.air, 0)
  assert.equal(line.drive, 0)
})

test('the arm rises before a rectangular or round lip and holds through brief contact', () => {
  const g = new Game('rubin')
  for (const deck of [rect('step', 0, 25, 4, 10, 12), disc('pad', 0, 25, 4, 6)]) {
    for (const hz of [30, 60, 120]) {
      const line = new ChaseLine()
      g.p = { x: 0, y: 4, z: 30 }
      g.v = { x: 0, y: 0, z: 16 }
      g.ground = deck.id
      line.update(g, 1 / hz, true, true, false, deck)
      assert.ok(line.air > 0.5)
      g.ground = ''
      for (let i = 0; i < hz / 2; i++) line.update(g, 1 / hz, false, true, false)
      g.ground = deck.id
      g.p.z = 20
      const high = line.air
      for (let i = 0; i < hz / 6; i++) line.update(g, 1 / hz, false, true, false, deck)
      assert.equal(line.air, high)
      for (let i = 0; i < hz; i++) line.update(g, 1 / hz, false, true, false, deck)
      assert.ok(line.air < 0.06)
    }
  }
})

test('Rubin missed steps block the sightline and tuck only the rows at the lip', () => {
  const g = new Game('rubin')
  const step = g.tops.find((s) => s.id === 'k0x3')!
  const eye = new Vector3(-1, 24, -378)
  const pilot = new Vector3(-1.22, 14.16, -388.16)
  const ray = pilot.clone().sub(eye).normalize()
  assert.ok(fallClearance(pilot, eye, ray, [step]) > 0)
  for (const deck of [step, disc('pad', 1.2, 390.3, 15.4, 4.3)]) {
    const height = (x: number, z: number) => diveHeight([deck], x, 16, -z, 0.72)
    assert.equal(height(1.2, 384), 16)
    assert.ok(height(1.2, 385) < 16)
    assert.ok(height(1.2, 386) < deck.y - 1)
    assert.equal(height(10, 386), 16)
    assert.equal(diveHeight([deck], 1.2, 12, -388, 0.72), 12)
  }
})

test('the forecast follows the slide and flattens at its runout', () => {
  const slides = new Game('kepler').course.slides!
  const ramp = slides[0]
  const z = (ramp.z + ramp.end) / 2
  const y = section(ramp, z).y
  assert.ok(deckPitch(slides, z, y) < 0)
  assert.equal(deckPitch(slides, z, y + 3), 0)
  assert.equal(deckPitch(slides, ramp.end - 1, section(ramp, ramp.end - 1).y), 0)
})

test('a mid-bend launch passes under the rail magnet and releases on the far side', () => {
  const rail = new Game('ada').course.rails.find((r) => r.from.id === 'sun')!
  const bar = rail.path[Math.round((rail.path.length - 1) * 0.696)]
  const p = { x: -2.55, y: 16, z: 149.75 }
  const pass = railJump(rail, p)!
  assert.equal(pass.turn, 0)
  assert.ok(p.x + pass.offset.x > bar.x)
  assert.ok(p.y + pass.offset.y < bar.y + 6.5)
  assert.ok(Math.abs(p.z - pass.offset.z - bar.z) < 1)
  const exit = railJump(rail, { ...p, z: bar.z + 11 })!
  assert.ok(exit.weight > 0 && exit.weight < pass.weight)
  assert.equal(railJump(rail, { ...p, z: bar.z + 16 }), undefined)
})

test('the tunnel exit frames the deck before control returns, with and without camera motion', () => {
  for (const id of ['volta', 'blackwell', 'maxwell', 'turing'] as const) {
    const tube = new Game(id).course.tunnel!
    for (const reduced of [false, true]) {
      const camera = new PerspectiveCamera(49, 16 / 9)
      const pilot = new Vector3(tube.exit.x, tube.exit.y, -tube.end)
      tunnelCamera(camera, pilot, tube, reduced)
      camera.updateMatrixWorld()
      const body = pilot
        .clone()
        .add(new Vector3(0, 0.87, 0))
        .project(camera)
      const deck = pilot
        .clone()
        .add(new Vector3(0, 0, -4))
        .project(camera)
      assert.ok(Math.abs(body.x) < 0.01 && body.y < -0.18 && body.y > -0.45)
      assert.ok(deck.y > body.y && deck.y < 0.4)
    }
  }
})

test('the elevator takes over without a first-frame cut or a residual offset', () => {
  const camera = new PerspectiveCamera()
  const handoff = new CameraHandoff()
  const pilot = new Vector3(-2, 9, -15)
  const eye = new Vector3(-1, 17, -3)
  camera.position.copy(eye)
  camera.rotation.set(-0.33, 0.07, 0.04, 'YXZ')
  const facing = camera.quaternion.clone()
  handoff.capture(camera, pilot)
  for (const age of [0, 30]) {
    const shot = liftShot(pilot, { x: 0, z: 20 }, age, false)
    camera.position.copy(shot.eye)
    camera.lookAt(shot.aim)
    const target = camera.quaternion.clone()
    handoff.apply(camera, pilot, age / 30)
    assert.ok(camera.position.distanceTo(age ? shot.eye : eye) < 1e-6)
    assert.ok(camera.quaternion.angleTo(age ? target : facing) < 1e-6)
  }
})
