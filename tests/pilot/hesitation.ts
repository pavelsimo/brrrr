// Optional slower check for the companion. Start each search with a missed
// turn and a pause, then teach the student every input including the fall.
import { execFile } from 'node:child_process'
import { availableParallelism } from 'node:os'
import { promisify } from 'node:util'
import assert from 'node:assert/strict'
import { HZ } from '../../src/course.ts'
import { levels } from '../../src/levels.ts'
import { Game, type Input } from '../../src/sim.ts'
import { Demonstration, train } from '../../src/student.ts'
import { pilot } from './pilot.ts'

const wanted = process.argv.slice(2)
// These searches are independent. Bound concurrency and keep the same
// three deterministic mistakes and assertions in each child.
if (!wanted.length) {
  const queue = [...levels]
  const run = promisify(execFile)
  await Promise.all(
    Array.from({ length: Math.min(10, Math.max(1, availableParallelism() - 2)) }, async () => {
      while (queue.length) {
        const level = queue.shift()!
        const { stdout } = await run(process.execPath, [process.argv[1], level])
        process.stdout.write(stdout)
      }
    }),
  )
}
for (const level of levels.filter((id) => wanted.includes(id))) {
  for (const seed of [7, 11, 33]) {
    const demo = new Demonstration()
    const from = new Game(level)
    const start = (input: Input) => {
      from.step(input)
      demo.record(input)
    }
    for (let t = 0; t < 350 && !from.recoveries; t++) start({ x: 1 })
    for (let t = 0; t < HZ + seed * 2; t++) start({})
    const { game, tape } = pilot(level, { from, width: 21, seed, seconds: 165 })
    assert.ok(game.finished, level + ' pilot seed ' + seed)
    assert.ok(game.recoveries > 0)
    for (const input of tape) demo.record(input)
    demo.checkpoint = demo.ticks
    const lesson = train(level, undefined, demo)
    assert.ok(lesson?.passed, level + ' student seed ' + seed)
    assert.equal(lesson.ticks, game.tick)
    assert.equal(lesson.lanes, game.lanes)
    console.log(level, seed, game.recoveries, 'recoveries,', game.tick, 'ticks')
  }
}
