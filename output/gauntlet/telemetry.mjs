// From the matching game checkout, run
// node output/gauntlet/telemetry.mjs output/gauntlet/after.json /tmp/after.json
// Each record includes its full 120 Hz input tape. Only the source and tape
// fields are used as input. Rebuild before.json from the original checkout.
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const load = (path) => import(pathToFileURL(resolve(path)).href)
const { Game } = await load('src/sim.ts')
const { levels } = await load('src/levels.ts')
const { HZ } = await load('src/course.ts')
const { encode, decode } = await load('tests/pilot/tape.ts')
const [input, output] = process.argv.slice(2)
if (!input || !output) throw new Error('Provide input and output JSON filenames')
const records = JSON.parse(readFileSync(input, 'utf8'))
// Frames at 10 Hz include any Jump press or Warp Pop since the last frame.
// Events retain the tick at which they actually occurred.
const round = (n) => Math.round(n * 1000) / 1000
function run(id, source, tape) {
  const g = new Game(id),
    frames = [],
    events = []
  const seconds = () => round(g.tick / HZ)
  const position = () => [g.p.x, g.p.y, g.p.z].map(round)
  function mode() {
    if (g.finished) return 'finish'
    if (g.boss.active) return 'boss' + g.boss.act
    if (g.ascending) return 'elevator'
    if (g.chase.active) return 'chase'
    if (g.tunnel) return 'tunnel'
    if (g.split) return 'split'
    if (g.glide) return 'glide'
    if (g.overclock) return 'overclock'
    if (g.rail >= 0) return 'rail'
    if (g.ride?.kind) return g.ride.kind
    if (!g.ground) return 'air'
    return g.course.slides?.some((s) => s.id === g.ground) ? 'slide' : 'run'
  }
  let jumped = false,
    popped = false
  const sample = (i) => {
    const input = encode([{ ...i, jump: jumped }]).slice(1)
    frames.push([seconds(), ...position(), g.ground, g.lanes, input, popped ? 'warpPop' : mode()])
    jumped = popped = false
  }
  sample({})
  let previous = {}
  for (const i of tape) {
    g.step(i)
    jumped ||= !!i.jump
    const event = (type, value = 0) => events.push([seconds(), type, round(value), ...position()])
    if (i.jump) event('pressJump')
    if (!!i.gather !== !!previous.gather) event(i.gather ? 'gather' : 'spread')
    if ((i.x ?? 0) !== (previous.x ?? 0)) event('steer', i.x ?? 0)
    if (!!i.brake !== !!previous.brake) event('brake', Number(i.brake))
    for (const e of g.events) {
      event(e.type, e.value)
      if (e.type === 'warpPop') popped = true
    }
    if (g.tick % 12 === 0 || g.finished) sample(i)
    previous = i
    if (g.finished) break
  }
  const bossAt = events.find((e) => e[1] === 'dome')?.[0]
  const firstHitAt = events.find((e) => e[1] === 'strike')?.[0]
  const falls = events.filter((e) => e[1] === 'recover').length
  const pops = events.filter((e) => e[1] === 'warpPop').length
  const result = {
    source,
    tape: encode(tape.slice(0, g.tick)),
    seconds: seconds(),
    ticks: g.tick,
    falls,
    pops,
    bossAt,
    firstHitAt,
    finished: g.finished,
    lanes: g.lanes,
    dock: g.dock,
    frames,
    events,
  }
  return result
}
const data = {}

for (const id of levels) {
  function replay(tag) {
    const { source, tape } = records[id][tag]
    const inputs = [...decode(tape)]
    const result = run(id, source, inputs)
    if (
      !result.finished ||
      result.ticks !== inputs.length ||
      !result.firstHitAt ||
      !result.bossAt ||
      result.lanes !== 32
    )
      throw new Error('Incomplete replay for ' + id + ' ' + tag)
    return result
  }
  const ordinary = replay('ordinary'),
    fast = replay('fast')
  if (ordinary.bossAt <= fast.bossAt || ordinary.firstHitAt <= fast.firstHitAt)
    throw new Error('Check route order for ' + id)
  data[id] = { ordinary, fast }
  console.log(id, ordinary.bossAt, fast.bossAt, ordinary.falls, fast.falls)
}
writeFileSync(output, JSON.stringify(data) + '\n')
