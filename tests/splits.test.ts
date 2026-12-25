import test from 'node:test'
import assert from 'node:assert/strict'
import { Splits } from '../src/splits.ts'
import { Game } from '../src/sim.ts'
import { frames } from './routes.ts'
import routes from './pilot/routes.json' with { type: 'json' }
const { rail } = routes

test('all nine splits tie on identical input and count backtracking only once', () => {
  const g = new Game()
  for (const input of frames(rail)) g.step(input)
  const splits = new Splits(g.course.finish, g.run)
  const replay = new Game()
  const marks = []
  for (const input of frames(rail)) {
    const mark = splits.update(replay.tick, replay.p.z)
    if (mark) {
      assert.equal(mark.delta, 0)
      marks.push(mark.percent)
    }
    replay.step(input)
  }
  assert.deepEqual(marks, [10, 20, 30, 40, 50, 60, 70, 80, 90])
})

test('splits distinguish a lead, a delay and a missing ghost', () => {
  const ghost = { ticks: 24, lanes: 32, trace: [0, 0, 0, 0, 1000, 0, 0, 2000, 0] }
  const splits = new Splits(100, ghost)
  assert.deepEqual(splits.update(0, 10), { percent: 10, delta: -8 })
  assert.equal(splits.update(8, 10), undefined)
  assert.deepEqual(splits.update(32, 20), { percent: 20, delta: 16 })
  assert.equal(new Splits(100).update(24, 22), undefined)
})
