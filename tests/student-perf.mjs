// Run with node tests/student-perf.mjs. Use the same input logs and Node
// version on both revisions. Wall times are diagnostic, never test thresholds.
import assert from 'node:assert/strict'
import { levels } from '../src/levels.ts'
import { Game } from '../src/sim.ts'
import { Demonstration, Student, validateLesson } from '../src/student.ts'
import clears from './pilot/clears.json' with { type: 'json' }
import { decode } from './pilot/tape.ts'

function median(values) {
  return values.sort((a, b) => a - b)[Math.floor(values.length / 2)]
}

function timeDecisions({ game, policy }, player) {
  let elapsed = 0
  for (let i = 0; i < player.tick; i++) {
    const start = performance.now()
    const action = policy.act(game)
    elapsed += performance.now() - start
    game.step(action)
  }
  assert.ok(game.finished)
  assert.equal(game.tick, player.tick)
  assert.equal(game.lanes, player.lanes)
  return elapsed
}

const results = []
for (const level of levels) {
  const demo = new Demonstration()
  const player = new Game(level)
  for (const action of decode(clears[level].tape)) {
    demo.record(action)
    player.step(action)
    if (player.finished) break
  }
  assert.ok(player.finished)

  const saved = validateLesson(level, demo.chunks, 1)
  let student = new Student(level, saved)
  const decisions = [],
    validation = [],
    retry = []
  for (let run = 0; run < 6; run++) {
    const restart = performance.now()
    student = new Student(level, saved, student)
    const setup = performance.now() - restart
    // Time only the lookup on each tick, then separately measure a complete
    // validation including policy construction and both physics runs.
    const elapsed = timeDecisions(student, player)

    const start = performance.now()
    const lesson = validateLesson(level, demo.chunks, 1)
    const total = performance.now() - start
    assert.ok(lesson.passed)
    assert.equal(lesson.ticks, player.tick)
    if (run > 0) {
      retry.push(setup)
      decisions.push(elapsed)
      validation.push(total)
    }
  }
  results.push({
    level,
    ticks: player.tick,
    decisionsMs: median(decisions).toFixed(2),
    validationMs: median(validation).toFixed(2),
    retrySetupMs: median(retry).toFixed(3),
  })
}
console.table(results)
