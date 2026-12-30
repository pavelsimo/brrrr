import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3 } from 'three'
import { liftHeight, liftTicks, liftTravel } from '../src/arena.ts'
import { dist, on } from '../src/course.ts'
import { dockLights } from '../src/dock-routes.ts'
import { docks } from '../src/grid.ts'
import { courses, levels } from '../src/levels.ts'
import { liftShot, railApproach, railShot } from '../src/motion-camera.ts'
import { Game } from '../src/sim.ts'
import { frames } from './routes.ts'
import routes from './pilot/routes.json' with { type: 'json' }

test('rings, wings and other pickups have separate positions on every course', () => {
  for (const level of levels) {
    const g = new Game(level)
    const { rings, powers, shields } = g.course
    for (const [i, p] of rings.entries()) {
      for (const q of rings.slice(i + 1))
        assert.ok(Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) >= 2, level + ' ring ' + i)
    }
    for (const { from, pad } of g.paths) {
      const location = level + '/' + from.id
      for (const q of [...rings, ...powers, ...shields.values()]) {
        if (Math.abs(q.y - pad.y) < 3) assert.ok(dist(pad, q) > 3.7, location)
      }
      assert.ok(!g.updrafts.some((fan) => fan.deck === from), location)
    }
  }
})

test('docks with launches or pickups carry their race lights at the edges', () => {
  for (const level of levels) {
    const g = new Game(level)
    for (const { surface } of docks[level]) {
      const s = g.course.terrain.find((q) => q.id === surface)!
      const wing = g.paths.find((path) => path.from === s)
      const pickup = [...g.rings, ...g.course.powers].some((p) => Math.abs(p.y - s.y) < 2 && dist(p, s) < 3)
      if (!wing && !g.course.pulses?.[surface] && !pickup) continue
      const lights = dockLights(g, s)
      assert.ok(lights, level + '/' + surface)
      const { x, z, scale } = lights
      const corner = { x: s.x + x + 1.125 * scale, y: s.y, z: s.z - z - 0.28 * scale }
      assert.ok(on(corner, s, 0), level + '/' + surface)
      if (wing) assert.ok(wing.pad.z - (s.z - z + 0.28 * scale) > 2.4)
    }
  }
})

test('Pascal can collect the west crystal on foot or while banking into the first flight', () => {
  for (const fly of [true, false]) {
    const g = new Game('pascal')
    for (const i of frames('120 w,72 waj,20 w')) g.step(i)
    assert.equal(g.ground, 'west')
    const ring = g.rings[1]
    assert.ok(ring.x < g.paths[0].pad.x - 2 && ring.z > g.paths[0].pad.z + 4)
    assert.ok(!g.crystals.has(1))
    for (let i = 0; i < 60; i++) g.step({ z: 1, x: fly ? -1 : 0, jump: fly && !i, gather: fly && !i })
    assert.equal(!!g.glide, fly)
    assert.ok(g.crystals.has(1))
  }
})

test('the HBM route earns all six landings and three airborne rings on separate ticks', () => {
  const g = new Game('hopper')
  for (const i of frames(routes.pads)) {
    g.step(i)
    if (g.dock) break
  }
  assert.equal(g.dock, '06')
  const stack = [...g.crystals].filter(([i]) => g.rings[i].x > 7 && g.rings[i].z < 32)
  assert.equal(new Set(stack.map(([, tick]) => tick)).size, 9)
})

test('a dive turns into the switchback before the catch and ignores a clear miss', () => {
  const { rails } = courses.rubin
  const ridge = rails.find((r) => r.from.id === 'ridge')!
  const velocity = { x: 0, y: -21, z: 16 }
  const p = { x: -2.8, y: 16, z: 110.5 }
  const approach = railApproach(rails, p, velocity, true)!
  assert.ok(approach.weight > 0.2 && approach.weight < 0.6)
  assert.ok(approach.offset.x > 5)
  const near = railApproach(rails, { ...p, y: 11, z: 113.7 }, { ...velocity, y: -29 }, true)!
  assert.ok(near.weight > 0.9)
  assert.ok(near.offset.distanceTo(railShot(ridge.path, 28.4, true).offset) < 1)
  assert.equal(railApproach(rails, { ...p, x: -20 }, velocity, true), undefined)
  assert.equal(railApproach(rails, p, velocity, true, 0.6), undefined)
})

test('the camera starts to turn while rising into an uphill rail', () => {
  const p = { x: -3.3, y: 2.64, z: 17.3 }
  const approach = railApproach(courses.rubin.rails, p, { x: -8.7, y: 3.4, z: 8.6 }, false)!
  assert.ok(approach.weight > 0.3 && approach.weight < 0.8)
  assert.ok(approach.offset.x > 2)
})

test('the enlarged chase arm clears the outside guard on both downhill bends', () => {
  for (const { path, from, to } of courses.rubin.rails) {
    if (to.y >= from.y) continue
    // Outermost striped fin on the near side of the second transformer.
    const side = Math.sign(path[Math.round((path.length - 1) * 0.304)].x - path[0].x)
    const fin = path[Math.round((path.length - 1) * (0.696 - 6 * 0.027))]
    const guard = new Vector3(fin.x - side * 6.34, fin.y + 1.5, -fin.z)
    for (const q of path) {
      const { offset } = railShot(path, q.s, true)
      const eye = new Vector3(q.x, q.y, -q.z).add(offset)
      assert.ok(eye.distanceTo(guard) > 0.85, from.id + ' at ' + q.s)
    }
  }
})

test('the lift keeps the pilot on screen and arrives at the opening arena shot', () => {
  const camera = new PerspectiveCamera(49, 16 / 9, 0.08, 160)
  const center = { x: 4, z: 550 }
  for (const reduced of [true, false]) {
    for (const x of [-9, 0, 9]) {
      for (const z of [-3, 5, 13]) {
        for (let age = 0; age <= liftTicks; age++) {
          const height = liftHeight * liftTravel(age)
          const p = new Vector3(center.x + x, height, z - center.z)
          const { eye, aim } = liftShot(p, center, age, reduced)
          camera.position.copy(eye)
          camera.lookAt(aim)
          camera.updateMatrixWorld()
          p.y += 0.9
          p.project(camera)
          assert.ok(Math.abs(p.x) < 1 && p.y > -1 && p.y < 0 && p.z < 1)
          if (reduced && !x) assert.equal(eye.x, center.x)
          if (age === liftTicks) {
            assert.deepEqual(eye.toArray(), [center.x, height + 7, 24 - center.z])
            assert.deepEqual(aim.toArray(), [center.x, height + 1.65, -center.z - 1])
          }
        }
      }
    }
  }
})
