import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3 } from 'three'
import { Flythrough } from '../src/flythrough.ts'
import { levels } from '../src/levels.ts'
import { Game } from '../src/sim.ts'

for (const level of levels) {
  test(level + ' opens on the crew and flies from dispatch to the live camera without starting a run', () => {
    const game = new Game(level)
    const tour = new Flythrough(game)
    assert.ok(tour.seconds <= 5.5)
    const chase = new PerspectiveCamera()
    chase.position.set(game.p.x, game.p.y + 6, 10 - game.p.z)
    chase.rotation.x = -0.32
    const start = chase.clone()
    const opening = tour.cameraFor(chase)
    const face = new Vector3(game.p.x, game.p.y + 0.8, -game.p.z)
    assert.ok(opening.position.distanceTo(face) < 8)
    assert.ok(opening.getWorldDirection(new Vector3()).z > 0)
    tour.advance(tour.opening)
    const previous = tour.cameraFor(chase).position.clone()
    const dispatch = game.course.terrain.find((s) => s.id === 'dispatch')!
    assert.equal(-previous.z, dispatch.z - 15)
    assert.ok(dispatch.z > 0 && dispatch.z < game.course.finish)
    for (let frame = 1; frame <= 600; frame++) {
      tour.advance((tour.seconds - tour.opening) / 600)
      const camera = tour.cameraFor(chase)
      assert.ok(camera.position.distanceTo(previous) < 3)
      assert.ok(camera.getWorldDirection(new Vector3()).z < 0)
      previous.copy(camera.position)
    }
    tour.advance(0.01)
    assert.equal(tour.progress, 1)
    const end = tour.cameraFor(chase)
    assert.ok(end.position.distanceTo(start.position) < 1e-6)
    assert.ok(end.quaternion.angleTo(start.quaternion) < 1e-6)
    assert.deepEqual(chase.position, start.position)
    assert.ok(chase.quaternion.equals(start.quaternion))
    assert.deepEqual(tour.preview.lifts, game.lifts)
    assert.deepEqual(tour.preview.encounters.bots, game.encounters.bots)
    assert.deepEqual(game, new Game(level))
  })
}

test('moving a landmark redirects the shot, and moving platforms animate independently', () => {
  const game = new Game('ampere')
  const chase = new PerspectiveCamera()
  const original = new Flythrough(game)
  const terrain = game.course.terrain.map((s) => (s.id === 'merge' ? { ...s, x: s.x + 6 } : s))
  game.course = { ...game.course, terrain }
  const edited = new Flythrough(game)
  for (const tour of [original, edited]) tour.advance(tour.opening + (tour.seconds - tour.opening) * 0.25)
  assert.ok(edited.cameraFor(chase).position.x > original.cameraFor(chase).position.x + 3)
  assert.notDeepEqual(original.preview.lifts, game.lifts)
})
