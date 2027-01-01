// Re-record the reference clears after changing a course, an enemy or a
// guardian: node tests/pilot/record.ts [level…]
// Revalidate the previous choreography (or REHEARSALS file) from spawn.
// SEEDS=1,2,3 forces a fresh search. Prefer a teachable full crew, then
// fewer rescues, then time. Never trust metadata from a previous layout.
import { execFile } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { availableParallelism, tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { Demonstration, train } from '../../src/student.ts'
import { levels } from '../../src/levels.ts'
import type { Level } from '../../src/levels.ts'
import { Game, type Input } from '../../src/sim.ts'
import { Chain } from '../../src/chain.ts'
import { targets } from '../../src/medals.ts'
import { HZ } from '../../src/course.ts'
import { decode, encode } from './tape.ts'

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
const best = new Map<string, number>()
function record(level: Level, inputs: Iterable<Input>) {
  const g = new Game(level),
    chain = new Chain(),
    demo = new Demonstration()
  const tape: Input[] = []
  const used = new Set<string>()
  for (const input of inputs) {
    g.step(input)
    chain.update(g)
    demo.record(input)
    tape.push(input)
    for (const e of g.events) used.add(e.type)
    if (g.finished) break
  }
  if (!g.finished || tape.length !== g.tick) return false
  demo.checkpoint = demo.ticks
  const lesson = train(level, undefined, demo)
  const taught = !!lesson?.passed && lesson.ticks === g.tick && lesson.lanes === g.lanes
  const actions = { runners: 'runners', beam: 'beamFire', bridge: 'buildBridge' }
  const complete =
    (!g.breakers.targets.length || g.breakers.count > 0) &&
    g.course.stations.every((p) => used.has(actions[p.kind])) &&
    chain.best >= targets[level][1] &&
    g.tick < targets[level][0] * HZ
  const cost =
    Number(!taught) * 1e10 + Number(!complete) * 1e9 + (32 - g.lanes) * 1e7 + g.recoveries * 1e5 + g.tick
  if (cost < (best.get(level) ?? Infinity)) {
    best.set(level, cost)
    fresh[level] = { ticks: g.tick, lanes: g.lanes, taught, tape: encode(tape) }
  }
  return taught && complete && g.lanes === 32 && !g.recoveries
}
const source: Record<string, Clear> = process.env.REHEARSALS
  ? JSON.parse(readFileSync(process.env.REHEARSALS, 'utf8'))
  : clears
const jobs = wanted.flatMap((level) => {
  if (!process.env.SEEDS && source[level] && record(level as Level, decode(source[level].tape))) {
    console.log(level, 'CLEAR', fresh[level].ticks, 'ticks, 32 threads, no rescues, 08 passed')
    return []
  }
  return seeds.map((seed) => ({ level, seed }))
})
await Promise.all(
  Array.from({ length: Math.max(1, availableParallelism() - 2) }, async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const { level, seed } = job
      const out = join(temp, level + seed + '.json')
      const { stdout } = await run('node', [script, level, out, seed, '26', '300'], { maxBuffer: 1 << 26 })
      console.log(stdout.trim())
      if (!stdout.includes('CLEAR')) continue
      const { tape } = JSON.parse(readFileSync(out, 'utf8'))
      record(level as Level, tape)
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
