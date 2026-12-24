// Re-record the reference clears after changing a course, an enemy or a
// guardian: node tests/pilot/record.ts [level…]
// SEEDS=1,2,3 picks other attempts. The fastest finish is kept, but one that 08
// can learn and repeat always beats one that it can't (`taught`).
import { execFile } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { availableParallelism, tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { Demonstration, train } from '../../src/student.ts'
import { levels } from '../../src/levels.ts'
import type { Level } from '../../src/levels.ts'
import { encode } from './tape.ts'

type Clear = { ticks: number; lanes: number; taught: boolean; tape: string }
const run = promisify(execFile)
const file = new URL('./clears.json', import.meta.url)
const script = new URL('./pilot.ts', import.meta.url).pathname
const wanted = process.argv.length > 2 ? process.argv.slice(2) : [...levels]
const seeds = (process.env.SEEDS ?? '7,21,33').split(',')
const fresh: Record<string, Clear> = {}
const temp = mkdtempSync(join(tmpdir(), 'brrrr-pilot-'))
let clears: Record<string, Clear> = {}
try {
  clears = JSON.parse(readFileSync(file, 'utf8'))
} catch {
  // First recording.
}
const jobs = wanted.flatMap((level) => seeds.map((seed) => ({ level, seed })))
await Promise.all(
  Array.from({ length: Math.max(1, availableParallelism() - 2) }, async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const { level, seed } = job
      const out = join(temp, level + seed + '.json')
      const { stdout } = await run('node', [script, level, out, seed, '26', '300'], { maxBuffer: 1 << 26 })
      console.log(stdout.trim())
      if (!stdout.includes('CLEAR')) continue
      const { game, tape } = JSON.parse(readFileSync(out, 'utf8'))
      const demo = new Demonstration()
      for (const input of tape) demo.record(input)
      demo.checkpoint = demo.ticks
      const lesson = train(level as Level, undefined, demo)
      const taught = !!lesson?.passed && lesson.ticks === game.tick && lesson.lanes === game.lanes
      const old = fresh[level]
      if (old && (Number(old.taught) - Number(taught) || game.tick - old.ticks) >= 0) continue
      fresh[level] = { ticks: game.tick, lanes: game.lanes, taught, tape: encode(tape) }
    }
  }),
)
Object.assign(clears, fresh)
const sorted = Object.fromEntries(levels.filter((id) => clears[id]).map((id) => [id, clears[id]]))
writeFileSync(file, JSON.stringify(sorted, null, 2) + '\n')
const missing = wanted.filter((id) => !fresh[id])
if (missing.length) {
  console.error('No clear for ' + missing.join(', '))
  process.exitCode = 1
}
