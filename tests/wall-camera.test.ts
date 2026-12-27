import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3 } from 'three'
import { HZ } from '../src/course.ts'
import { courses, levels, type Level } from '../src/levels.ts'
import { Clock, Game } from '../src/sim.ts'
import { WallCamera, wallTickLength } from '../src/wall-camera.ts'

function enter(level: Level, offset = 0, distance = 0.1) {
  const g = new Game(level)
  const run = g.course.chases[0]
  g.p = { x: run.x + offset, y: run.y, z: run.z + distance }
  g.land(run.start)
  g.tick = 1
  g.chase.step(g)
  return { g, run }
}

function pilot(g: Game) {
  return new Vector3(g.p.x, g.p.y, -g.p.z)
}

function visible(lens: PerspectiveCamera, point: Vector3, label: string) {
  const { x, y, z } = point.project(lens)
  assert.ok(Math.abs(x) < 0.95 && Math.abs(y) < 0.95 && Math.abs(z) < 1, label + ' ' + [x, y, z].join(', '))
}

test('the reveal holds for 1.5 real seconds and restores full speed before steering', () => {
  for (const level of levels) {
    if (!courses[level].chases.length) continue
    for (const fps of [12, 30, 60, 144]) {
      const { g, run } = enter(level)
      const wall = new WallCamera()
      const clock = new Clock()
      const base = new PerspectiveCamera(49, 16 / 9)
      const advance = () =>
        clock.advance(
          1 / fps,
          () => g.step({ z: 1 }),
          () => wallTickLength(g, false),
        )
      for (let i = 0; i < fps * 1.5; i++) {
        advance()
        const p = pilot(g)
        const lens = wall.frame(g, p, base, false, 1 / fps)!
        assert.ok(lens.position.z < p.z && Math.abs(lens.position.x - p.x) < 0.01, level)
      }
      assert.ok(Math.abs(g.p.z - g.chase.entryZ - run.speed * 0.3) < 0.001)
      for (let i = 0; i < fps * 1.75; i++) advance()
      assert.equal(wallTickLength(g, false), 1)
      assert.ok(g.p.z - run.z >= 13.3 && g.p.z - run.z < 26)
      assert.ok(wall.frame(g, pilot(g), base, false, 1 / fps)!.position.z > -g.p.z)
    }
  }
})

test('a long frame entering the runway switches playback speed on the entry tick', () => {
  const { g, run } = enter('tesla')
  g.chase.reset()
  const clock = new Clock()
  const alpha = clock.advance(
    0.25,
    () => {
      if (!g.chase.active) g.chase.step(g)
      else g.step({ z: 1 })
    },
    () => wallTickLength(g, false),
  )
  // One tick to enter, five complete slow ticks and four fifths of another.
  assert.ok(Math.abs(g.p.z - g.chase.entryZ - (5 * run.speed) / HZ) < 0.001)
  assert.ok(Math.abs(alpha - 0.8) < 0.001)
})

test('the Memory Wall sweep keeps 07 in frame and shows all lanes before the first shutter', () => {
  for (const level of levels) {
    if (!courses[level].chases.length) continue
    for (const aspect of [16 / 9, 390 / 844]) {
      for (const edge of [-5.7, 0, 5.7]) {
        const { g, run } = enter(level, edge)
        const base = new PerspectiveCamera(49, aspect, 0.08, 300)
        const wall = new WallCamera()
        const label = level + ' ' + aspect + ' ' + edge
        while (g.p.z - run.z < 16) {
          const p = pilot(g)
          const lens = wall.frame(g, p, base, false, 1 / HZ)!
          lens.updateMatrixWorld()
          visible(lens, p.clone().setY(run.y + 0.8), label)
          if (g.tick === 1) {
            assert.ok(lens.position.z < p.z)
            visible(lens, new Vector3(run.x, run.y + 5, -g.chase.z), label)
          }
          if (g.p.z - run.z >= 14) {
            assert.ok(lens.position.z > p.z)
            for (const x of [-4, 0, 4]) visible(lens, new Vector3(run.x + x, run.y + 1, -run.z - 26), label)
          }
          g.step({ z: 1 })
        }
        assert.equal(base.position.length(), 0)
        assert.equal(base.fov, 49)
      }
    }
  }
})

test('late entries skip the reveal and the close Wall widens the chase view', () => {
  const { g } = enter('tesla', 0, 6)
  assert.equal(wallTickLength(g, false), 1)
  const base = new PerspectiveCamera(49, 16 / 9)
  const wall = new WallCamera()
  const p = pilot(g)
  const lens = wall.frame(g, p, base, false, 1 / 60)!
  assert.ok(lens.position.z > p.z)
  const { fov } = lens
  const { blur } = wall
  g.chase.z = g.p.z - 2
  assert.ok(wall.frame(g, p, base, false, 1 / 60)!.fov > fov)
  assert.ok(wall.blur > blur && blur > 0)
  g.recover()
  assert.equal(wall.frame(g, pilot(g), base, false, 1 / 60), undefined)
  assert.equal(wall.blur, 0)
})

test('all three exit shots last 1.3 seconds and release the camera on the same safe deck', () => {
  for (const level of ['tesla', 'ampere', 'rubin', 'ada'] as const) {
    for (const fps of [10, 30, 60, 120]) {
      const { g, run } = enter(level)
      const base = new PerspectiveCamera()
      const wall = new WallCamera()
      const clock = new Clock()
      g.p.z = run.end
      g.chase.step(g)
      const start = g.tick
      const advance = () =>
        clock.advance(
          1 / fps,
          () => g.step({ z: 1 }),
          () => wallTickLength(g, false),
        )
      // The first render can land several ticks after the finish event.
      for (let i = 1; i < 1.3 * fps; i++) {
        advance()
        const p = pilot(g)
        assert.ok(wall.frame(g, p, base, false, 1 / fps)!.position.z < p.z, level)
      }
      advance()
      assert.equal(g.tick - start, 0.65 * HZ)
      assert.ok(g.ground && !g.ascending)
      assert.equal(wallTickLength(g, false), 1)
      assert.equal(wall.frame(g, pilot(g), base, false, 1 / fps), undefined)
    }
  }
})

test('jumping off the exit deck cancels both the look back and slow motion', () => {
  const { g, run } = enter('ampere')
  g.p.z = run.end
  g.chase.step(g)
  assert.equal(wallTickLength(g, false), 2)
  g.step({ jump: true, z: 1 })
  assert.ok(!g.ground)
  assert.equal(wallTickLength(g, false), 1)
  assert.equal(new WallCamera().frame(g, pilot(g), new PerspectiveCamera(), false, 1 / 60), undefined)
})

test('reduced motion holds a forward view without banking, speed effects or reverse cuts', () => {
  const { g, run } = enter('maxwell')
  assert.equal(wallTickLength(g, true), 1)
  const base = new PerspectiveCamera(49, 16 / 9)
  const wall = new WallCamera()
  const p = pilot(g)
  const lens = wall.frame(g, p, base, true, 1 / 60)!
  assert.ok(lens.position.z > p.z)
  const before = lens.clone()
  g.chase.z = g.p.z - 2
  g.v.x = 13
  g.v.z = 6
  g.tick += HZ
  wall.frame(g, p, base, true, 1 / 60)
  assert.deepEqual(lens.position, before.position)
  assert.ok(lens.quaternion.equals(before.quaternion))
  assert.equal(lens.fov, before.fov)
  assert.equal(wall.blur, 0)
  g.p.z = run.end
  g.chase.step(g)
  assert.equal(wallTickLength(g, true), 1)
  assert.equal(wall.frame(g, pilot(g), base, true, 1 / 60), undefined)
})
