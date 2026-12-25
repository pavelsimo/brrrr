import test from 'node:test'
import assert from 'node:assert/strict'
import { Grid, readGrid, recharge } from '../src/grid.ts'
import { Game } from '../src/sim.ts'
import { Storage } from '../src/save.ts'
import { Demonstration, Student } from '../src/student.ts'
import { HZ } from '../src/course.ts'
import { runningSpeed } from '../src/landing.ts'
import { frames, volta, ampere } from './routes.ts'
import routes from './pilot/routes.json' with { type: 'json' }
const { rail, pads, blackwell, right, core, tunnel } = routes

function run(game: Game, script: string, grid?: Grid) {
  const events = new Set<string>(),
    demo = new Demonstration()
  for (const input of frames(script)) {
    game.step(input)
    demo.record(input)
    grid?.follow()
    for (const e of game.events) events.add(e.type)
    if (game.finished) {
      demo.checkpoint = demo.ticks
      break
    }
  }
  return { demo, events }
}
test('A solo finish teaches a block without taking credit for another delivery', () => {
  const a = new Game(),
    grid = new Grid(a, new Student('hopper'))
  run(a, rail, grid)
  assert.ok(a.finished)
  assert.equal(grid.resolve(), undefined)
})
test('Different launchers overlap, a busy one adds transfer latency without retiming either run', () => {
  const storage = new Storage()
  storage.teach(run(new Game(), rail).demo)
  for (const [script, delay] of [
    [pads, 0],
    [rail, recharge],
  ] as const) {
    const a = new Game(),
      b = new Student('hopper', storage.plan),
      grid = new Grid(a, b)
    run(a, script, grid)
    const solo = a.tick
    const team = grid.resolve()!
    assert.equal(a.tick, solo)
    assert.equal(team.lanes, 64)
    assert.equal(b.game.tick, frames(rail).length)
    assert.equal(team.ticks, Math.max(solo, frames(rail).length + delay))
    assert.equal(team.blocks[1].delay, delay)
    const previous = storage.grids.hopper
    assert.equal(storage.submitGrid(team), !previous || team.ticks < previous.ticks)
    assert.equal(storage.submitGrid(team), false)
    assert.deepEqual(readGrid(JSON.stringify(team)), team)
  }
  assert.equal(readGrid('{"blocks":[]}'), undefined)
  assert.equal(readGrid('invalid'), undefined)
})
test('training another SM preserves the first plan, and switching uses the selected policy', () => {
  const storage = new Storage()
  storage.teach(run(new Game(), rail).demo)
  storage.teach(run(new Game(), pads).demo)
  storage.teach(run(new Game(), tunnel).demo)
  assert.equal(storage.paths.hopper.size, 3)
  assert.equal(storage.plan?.sm, '02')
  storage.choosePlan('04')
  assert.equal(storage.plan?.sm, '04')
  assert.equal(storage.plan?.ticks, frames(tunnel).length)
  storage.choosePlan('02')
  assert.equal(storage.plan?.sm, '02')
  assert.equal(storage.plan?.ticks, frames(rail).length)
})
test('Blackwell runs 3 independently trained routes and keeps two distinct record tables', () => {
  const storage = new Storage()
  storage.level = 'blackwell'
  storage.teach(run(new Game('blackwell'), blackwell).demo)
  assert.equal(storage.reserve, undefined)
  const a = new Game('blackwell'),
    duo = new Grid(a, new Student(a.level, storage.plan))
  const second = run(a, right, duo)
  assert.ok(storage.submitGrid(duo.resolve()!))
  storage.teach(second.demo)
  const c = new Game('blackwell'),
    trio = new Grid(c, new Student(c.level, storage.plan), new Student(c.level, storage.reserve))
  run(c, core, trio)
  const score = trio.resolve()!
  assert.deepEqual(
    score.blocks.map((b) => b.sm),
    ['33', '31', '32'],
  )
  assert.equal(score.lanes, 96)
  assert.equal(score.ticks, Math.max(...[right, core, blackwell].map((s) => frames(s).length)))
  assert.ok(storage.submitGrid(score))
  assert.equal(storage.grids.blackwell?.lanes, 64)
  assert.equal(storage.trio?.lanes, 96)
})
test('Hopper launch and Ampere stream are opt-in assisted jumps with safe landings', () => {
  const a = new Game()
  assert.ok(run(a, '220 w,90 a,600,115 w').events.has('catapult'))
  assert.equal(a.ground, '04')
  assert.equal(a.lanes, 28)
  const b = new Game('ampere')
  assert.ok(
    run(b, ampere.split(',').slice(0, 6).join(',') + ',45 wdj,27 wdg,135 wg').events.has('slipstream'),
  )
  assert.equal(b.ground, 'sync')
  assert.equal(b.lanes, 20)
})
test('a gathered landing charges shared memory once and protects only four lanes', () => {
  const g = new Game('blackwell')
  run(g, '310 w,28 wj,60 wg')
  assert.equal(g.shared, 4)
  const before = g.lanes
  g.checkFormation(() => false)
  assert.equal(g.lanes, before - 6)
  assert.equal(g.fallen.length, 6)
  g.recover()
  assert.equal(g.shared, 0)
})
test('gathering on a Volta coil activates Thread Block and clears the Collector', () => {
  const g = new Game('volta')
  const { events } = run(g, volta.split(',').slice(0, 4).join(',') + ',245 wg')
  assert.ok(events.has('mega'))
  assert.ok(events.has('smash'))
  assert.ok(g.mega)
  g.encounters.advance(g.encounters.until)
  assert.ok(!g.mega)
})
test('waiting on a platform never forces a checkpoint reset', () => {
  for (const [level, id] of [
    ['hopper', 'bus'],
    ['volta', 'bank'],
    ['volta', 'sync'],
    ['ampere', 'bus'],
    ['blackwell', 'bus'],
    ['blackwell', 'peak'],
  ] as const) {
    const g = new Game(level)
    const s = g.course.terrain.find((s) => s.id === id)!
    g.tick = 1
    g.p = { x: s.x, y: s.y, z: s.z - 2 }
    g.ground = id
    const start = { ...g.p }
    const { events } = run(g, String(10 * HZ))
    assert.ok(!events.has('recover'), level + ' ' + id)
    assert.equal(g.ground, id)
    assert.deepEqual(g.p, start)
  }
})
test('a clone breaks the deadlock on contact', () => {
  const h = new Game()
  const played = run(h, tunnel)
  assert.ok(played.events.has('clone') && played.events.has('unlock'))
  assert.ok(h.encounters.hazards.locks.some((lock) => lock.broken))
})
test('thermal throttle hits once per burst, and Warp Boost returns to normal pace with ring momentum', () => {
  const g = new Game('blackwell')
  g.tick = 3 * HZ - 12
  g.p = { ...g.course.heat[0] }
  g.lanes = 12
  g.encounters.touch(g, g.p.y)
  g.encounters.touch(g, g.p.y)
  assert.equal(g.lanes, 8)
  const a = new Game('ampere')
  a.encounters.activate(a, 'cache')
  run(a, '32 w')
  assert.equal(a.v.z, 20)
  a.encounters.advance(a.encounters.until)
  run(a, '12 w')
  assert.ok(a.flow > 0)
  assert.equal(a.v.z, runningSpeed(null, 0, a.flow))
})

test('the first shielded hit keeps the clone intact and the lock spends it at the impact point', () => {
  const g = new Game('rubin')
  const h = g.encounters.hazards
  g.encounters.activate(g, 'clone')
  g.tick = 10
  h.strike(g, g.course.blockers![0])
  assert.equal(h.shieldHit, g.tick)
  assert.equal(h.shattered, undefined)
  assert.ok(g.clone)
  g.tick++
  const { x, y, z } = h.locks[0]
  g.p = { x, y, z }
  h.touch(g, y)
  assert.ok(!g.clone)
  g.p.z++
  assert.deepEqual(h.shattered, { x, y, z, tick: 11 })
})
