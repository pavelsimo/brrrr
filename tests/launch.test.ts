import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3 } from 'three'
import { Launch } from '../src/launch/entrance.ts'
import { crew, duration, flight, launch, path, pose, takeoff } from '../src/launch/trajectory.ts'
import { levels } from '../src/levels.ts'
import { Game } from '../src/sim.ts'

for (const level of levels) {
  test(level + ' launches from the pad and returns to the live camera before the race', () => {
    const game = new Game(level)
    const shot = new Launch(game)
    const chase = new PerspectiveCamera(55, 16 / 9)
    chase.position.copy(shot.origin).add(new Vector3(0, 6, 10))
    chase.rotation.x = -0.32
    const start = chase.clone()
    const pad = shot.origin.clone().add(launch)
    assert.ok(shot.cameraFor(chase).position.distanceTo(pad) < 6)
    assert.equal(shot.caption, 0)
    shot.advance(0.25)
    assert.ok(shot.progress * duration <= 0.051)
    for (let frame = 0; frame < 90; frame++) shot.advance(1 / 60)
    assert.equal(shot.caption, 1)
    assert.ok(shot.cameraFor(chase).position.y > chase.position.y)
    for (let frame = 0; frame < 100; frame++) shot.advance(1 / 60)
    assert.equal(shot.progress, 1)
    assert.equal(shot.caption, 0)
    const end = shot.cameraFor(chase)
    assert.ok(end.position.distanceTo(start.position) < 1e-6)
    assert.ok(end.quaternion.angleTo(start.quaternion) < 1e-6)
    assert.equal(end.fov, start.fov)
    assert.deepEqual(chase.position, start.position)
    assert.deepEqual(shot.preview.lifts, game.lifts)
    assert.deepEqual(shot.preview.encounters.bots, game.encounters.bots)
    assert.deepEqual(game, new Game(level))
  })
}

test('every crew member clears the pad and settles into formation before handoff', () => {
  for (const [i, member] of crew.entries()) {
    const landing = new Vector3(i - 2, 0.5, 1)
    const position = new Vector3()
    const middle = takeoff + member.wait + flight / 2
    assert.ok(path(position, i, middle, landing).y > launch.y + 3)
    assert.ok(path(position, i, duration, landing).distanceTo(landing) < 1e-6)
    const p = pose(i, duration)
    assert.equal(p.facing, 0)
    assert.equal(p.stretch, 0)
    assert.ok(p.bounce < 1e-6)
  }
})
