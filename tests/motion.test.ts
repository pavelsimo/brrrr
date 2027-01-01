import { routeFrame } from '../src/route-camera.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import type { Rail } from '../src/course.ts'
import { courses } from '../src/levels.ts'
import { follower, pose, ThreadTrail } from '../src/motion.ts'
import { slot } from '../src/sim.ts'
import { railShot, railTransfer } from '../src/motion-camera.ts'

test('07 compresses harder on a fast landing, rebounds, and settles before the next jump', () => {
  const landing = (age: number, impact: number) => pose(1, 12, 0, 0, 0, 2, 2, age, impact, 2)
  assert.ok(landing(0, 1).stretch < landing(0, 0.4).stretch)
  assert.ok(landing(0, 0.4).stretch < 0)
  assert.ok(landing(0.18, 1).stretch > 0)
  assert.ok(Math.abs(landing(0.31, 1).stretch) < 1e-8)
  const spring = pose(1, 12, 20, 0, 0, 0, 0, 0, 1, 2)
  assert.equal(spring.land, 0)
  assert.ok(spring.stretch > 0)
})

test('the landing travels through the formation and gather removes additional trailing distance', () => {
  const pack = pose(1, 12, 0, 0, 0, 2, 2, 0, 1, 2)
  const front = follower(1, 1, 0, pack, 0, 1)
  const rear = follower(31, 1, 0, pack, 0, 1)
  assert.ok(front.scale < rear.scale)
  assert.ok(follower(31, 1, 0, pack, 0.135, 1).scale < rear.scale)
  for (let n = 1; n < 32; n++) assert.equal(follower(n, 1, 1, pack, 1, 1).back, 0)
})

test('both wings follow a turn, reverse from front to back and settle on their slots', () => {
  for (const tight of [0, 1]) {
    const trail = new ThreadTrail()
    let x = 0
    const move = (dx: number, ticks: number) => {
      for (let i = 0; i < ticks; i++) {
        trail.record(x)
        x += dx
      }
    }
    const lag = (n: number) => trail.offset(-slot(n, tight).z, tight, x, 1)
    move(0.08, 32)
    assert.ok(lag(31) < lag(1) && lag(1) < 0)
    assert.equal(lag(1), lag(2))
    move(-0.08, 6)
    assert.ok(lag(1) > 0 && lag(31) < 0)
    move(-0.08, 26)
    assert.ok(lag(31) > lag(1) && lag(1) > 0)
    move(0, 32)
    assert.ok(Math.abs(lag(31)) < 1e-8)
  }
})

test('the trail interpolates between ticks and forgets the previous path on recovery', () => {
  const trail = new ThreadTrail()
  for (let i = 0; i < 32; i++) trail.record(i * 0.05)
  for (const alpha of [0, 0.5, 1]) {
    const x = (31 + alpha) * 0.05
    assert.ok(Math.abs(trail.offset(1, 0, x, alpha) + 0.65) < 1e-8)
  }
  trail.clear()
  assert.equal(trail.offset(1, 0, 80, 1), 0)
  trail.record(80)
  assert.equal(trail.offset(1, 0, 80, 1), 0)
})

function checkRailCamera({ path }: Rail, swing: number) {
  const end = path.at(-1)!.s
  const shots = path.map((p) => railShot(path, p.s))
  assert.ok(shots.some((shot) => shot.turn < -swing))
  assert.ok(shots.some((shot) => shot.turn > swing))
  assert.equal(shots[0].weight, 0)
  for (const { offset, weight } of shots) {
    assert.ok(offset.y > 0 && offset.z > 3)
    assert.ok(weight >= 0 && weight <= 1)
  }
  assert.equal(railShot(path, end).weight, 1)
  assert.equal(railShot(path, end + 10).weight, 0)
}

test('the Rubin camera follows each bend, stays behind the rider and clears the landing', () => {
  const rails = courses.rubin.rails.filter(({ from }) => from.id !== 'skyLocal' && from.id !== 'returnLine')
  assert.equal(rails.length, 7)
  for (const rail of rails) checkRailCamera(rail, 0.5)
})

test('the two longer Rubin lines pan in both directions on their shallower bends', () => {
  for (const [id, swing] of [
    ['skyLocal', 0.25],
    ['returnLine', 0.45],
  ] as const) {
    const rail = courses.rubin.rails.find(({ from }) => from.id === id)
    assert.ok(rail)
    checkRailCamera(rail, swing)
  }
})

test('a rail transfer has one dip and one rebound with no residual camera displacement', () => {
  assert.equal(railTransfer(0), 0)
  assert.ok(railTransfer(0.045) > 0.9)
  assert.ok(railTransfer(0.24) < -0.3)
  assert.equal(railTransfer(0.34), 0)
  assert.equal(railTransfer(2), 0)
})

test('the crossing camera reveals both routes and gives way to manual look', () => {
  for (const [level, checkpoint] of [
    ['kepler', 'join1'],
    ['rubin', 'join1'],
    ['pascal', 'join0'],
    ['volta', 'join0'],
    ['turing', 'join1'],
  ] as const) {
    const { z } = courses[level].terrain.find((s) => s.id === checkpoint)!
    assert.equal(routeFrame(level, z - 7, 0), 0)
    assert.equal(routeFrame(level, z + 15, 0), 1)
    assert.equal(routeFrame(level, z + 15, -1), 0)
    assert.equal(routeFrame(level, z + 50, 0), 0)
  }
})
