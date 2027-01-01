import test from 'node:test'
import assert from 'node:assert/strict'
import { boardHeight, on } from '../src/course.ts'
import { intakeAt } from '../src/turbines.ts'
import { courses, levels } from '../src/levels.ts'

test('each roadside cannon stands on its own lane, clear of the chase', () => {
  for (const id of levels) {
    const c = courses[id]
    for (const f of c.foes.filter((f) => f.sentry)) {
      const label = id + ' at ' + f.z
      assert.equal(f.kind, 'scoreboard')
      assert.ok(
        c.terrain.some((s) => s.y === f.y && [-1, 1].every((dx) => on({ ...f, x: f.x + dx }, s, 0))),
        label,
      )
      assert.ok(!c.chases.some((run) => f.z >= run.z && f.z <= run.end), label)
    }
  }
})

test('the circuit and memory chips stay below the last Kepler chute and elevator', () => {
  const c = courses.kepler
  const top = boardHeight(c.terrain) + 1.3
  assert.ok(top < c.elevator.y - 10)
  assert.ok(c.terrain.every((deck) => deck.y - top > 10))
})

test('both ends of every Rubin train track clear the fan housings', () => {
  const metro = courses.rubin.lifts(0).filter((s) => s.id.startsWith('metro'))
  assert.ok(metro.length)
  for (const train of metro) {
    for (const side of [-1, 1]) {
      assert.equal(intakeAt('rubin', side, train.z, train.d! / 2 + 1.5), false, train.id)
    }
  }
})
