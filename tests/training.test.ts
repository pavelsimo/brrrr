import test from 'node:test'
import assert from 'node:assert/strict'
import { capacity } from '../src/coherence.ts'
import { HZ, speed } from '../src/course.ts'
import { Game } from '../src/sim.ts'
import { Storage } from '../src/save.ts'
import { Student, Demonstration, Policy, readLesson, train } from '../src/student.ts'
import { frames, volta, ampere } from './routes.ts'
import { levels, type Level } from '../src/levels.ts'
import type { Input } from '../src/sim.ts'
import { readFileSync } from 'node:fs'
import { decode } from './pilot/tape.ts'

const clears = JSON.parse(readFileSync(new URL('./pilot/clears.json', import.meta.url), 'utf8')) as Record<
  Level,
  { lanes: number; taught: boolean; tape: string }
>

function teach(level: Level, script: string | Iterable<Input>) {
  const g = new Game(level),
    demo = new Demonstration()
  const contacts = new Set<string>(),
    events = new Set<string>()
  for (const action of typeof script === 'string' ? frames(script) : script) {
    const anchor = g.anchor.id
    g.step(action)
    demo.record(action)
    contacts.add(g.ground)
    for (const e of g.events) events.add(e.type)
    if (g.anchor.id !== anchor || g.finished) demo.checkpoint = demo.ticks
    if (g.finished) break
  }
  return { demo, g, contacts, events }
}
// Full clears recorded by the autopilot. Re-record with tests/pilot/record.ts.
// 08 skips a demonstrator's pauses, so it can't repeat every clear.
for (const level of levels.filter((id) => clears[id].taught)) {
  test(level + ': 07 and the saved student independently finish the same run', () => {
    const { tape, lanes } = clears[level]
    const { demo, g } = teach(level, decode(tape))
    assert.ok(g.finished)
    assert.equal(g.lanes, lanes)
    const saved = readLesson(JSON.stringify(train(level, undefined, demo)))
    assert.ok(saved?.passed)
    assert.equal(saved.ticks, g.tick)
    const rival = new Student(level, saved)
    for (let i = 0; i < saved.ticks; i++) rival.step()
    assert.ok(rival.game.finished)
    assert.equal(rival.game.lanes, lanes)
    assert.equal(rival.game.tick, g.tick)
  })
}
test('a saved Tesla lesson preserves the arc of a quick jump tap', () => {
  const pilot = new Game('tesla')
  const demo = new Demonstration()
  const positions = []
  for (const action of frames('113 w,55 wja,67 w')) {
    const input = { ...action, jumpHeld: false }
    pilot.step(input)
    demo.record(input)
    positions.push({ ...pilot.p })
  }
  assert.equal(pilot.ground, 'west')
  demo.checkpoint = demo.ticks
  const saved = readLesson(JSON.stringify(train('tesla', undefined, demo)))
  assert.ok(saved)
  const rival = new Student('tesla', saved)
  for (const position of positions) {
    rival.step()
    assert.deepEqual(rival.game.p, position)
  }
})

test('08 uses observations to pick a jump even with a different clock and slightly different position', () => {
  const { demo } = teach('volta', volta)
  const student = new Student('volta', train('volta', undefined, demo))
  const player = new Game('volta')
  assert.ok(!student.policy.act(player).jump)
  for (let i = 0; i < 120; i++) player.step({ z: 1 })
  player.tick += 50
  player.p.x += 0.1
  assert.ok(student.policy.act(player).jump)
  assert.equal(student.game.tick, 0)
})
test('08 breaks distance ties by demonstration order even when running backwards', () => {
  for (const z of [-1, 1]) {
    const policy = new Policy('volta', [
      [1, 0, z, 0, 0],
      [1, 0, z, 0, 1],
    ])
    const g = new Game('volta')
    g.step({ z })
    // Halfway between the two observations, including velocity and jump grace.
    g.p.z /= 2
    g.v.z /= 2
    g.coyote /= 2
    assert.equal(policy.act(g).jump, true)
    // Jump grace can make the earlier example closer even at the later Z.
    g.p.z *= 2
    g.coyote = 0
    assert.equal(policy.act(g).jump, false)
  }
})
test('a retry keeps the policy only for the same course and lesson and resets race state', () => {
  const { demo } = teach('volta', '120 w,110 wj,120 w')
  const lesson = train('volta', undefined, demo)!
  assert.ok(lesson)
  const first = new Student('volta', lesson)
  first.step()
  first.watching = true
  const retry = new Student('volta', lesson, first)
  assert.equal(retry.policy, first.policy)
  assert.equal(retry.game.tick, 0)
  assert.equal(first.game.tick, 1)
  assert.equal(retry.watching, false)
  assert.notEqual(new Student('volta', { ...lesson, chunks: [] }, first).policy, first.policy)
  assert.notEqual(new Student('hopper', lesson, first).policy, first.policy)
})
test('untrained 08 returns to watch after missing the first jump', () => {
  const student = new Student('volta'),
    game = new Game('volta')
  for (const i of frames('120 w,110 wj')) {
    game.step(i)
    student.follow(game)
  }
  assert.equal(game.ground, 'bus')
  assert.ok(student.watching)
})
test('a damaged lesson cannot stall the grid at spawn, but leading idle inputs still work', () => {
  const { demo } = teach('fermi', '30,118 w,71 wdj,40 w')
  demo.checkpoint = demo.ticks
  const lesson = train('fermi', undefined, demo)
  assert.ok(lesson)
  const valid = new Student('fermi', lesson)
  valid.step()
  assert.equal(valid.game.tick, 1)
  assert.equal(valid.out, false)

  const damaged = readLesson(JSON.stringify({ ...lesson, passed: true, chunks: [[30, 0, 0, 0, 0]] }))
  const stuck = new Student('fermi', damaged)
  assert.ok(stuck.racing)
  stuck.step()
  assert.equal(stuck.game.tick, 0)
  assert.ok(stuck.out)
})
test('only checkpointed demonstrations train 08 and a weaker model cannot displace a clear', () => {
  const storage = new Storage()
  storage.level = 'volta'
  assert.equal(storage.teach(teach('volta', '55 w').demo), undefined)
  const early = teach('volta', '120 w,110 wj,120 w')
  const partial = storage.teach(early.demo)
  assert.ok(partial && !partial.passed)
  assert.equal(
    partial.chunks.reduce((sum, c) => sum + c[0], 0),
    early.demo.checkpoint,
  )
  const { demo, g } = teach('volta', decode(clears.volta.tape))
  const complete = storage.teach(demo)
  assert.ok(complete?.passed)
  assert.equal(complete.version, 2)
  assert.equal(storage.teach(early.demo), complete)
  assert.ok(storage.submit(g.run))
  storage.level = 'ampere'
  assert.equal(storage.best, undefined)
  assert.equal(storage.lessons.ampere, undefined)
  assert.equal(storage.lessons.volta, complete)
  assert.equal(readLesson('invalid'), undefined)
  assert.equal(readLesson(JSON.stringify({ ...complete, chunks: [[9999999, 0, 1, 0, 0]] })), undefined)
})
test('the Collector flees with lanes, a stomp rescues them once and bounces 07', () => {
  const g = new Game('volta'),
    enc = g.encounters
  const bot = enc.bots.find((b) => b.spec.kind === 'collector')!
  g.lanes = g.awake = 12
  g.p = { ...bot.p, z: bot.p.z - 2 }
  enc.touch(g, g.p.y)
  assert.equal(g.lanes, 8)
  assert.equal(bot.caught, 4)
  assert.ok(!bot.dead)
  g.tick = 30
  enc.advance(g.tick)
  assert.ok(bot.p.z > bot.spec.z)
  g.p = { ...bot.p, y: bot.p.y + 1.69 }
  g.v.y = -5
  g.ground = ''
  g.step()
  assert.equal(g.lanes, 12)
  assert.ok(g.v.y > 0)
  assert.ok(bot.dead)
  enc.touch(g, g.p.y)
  assert.equal(enc.rescued, 4)
})
test('Dropout contact costs up to four lanes once, leaving the player alive', () => {
  const g = new Game('volta'),
    bot = g.encounters.bots[0]
  g.p = { ...bot.p }
  g.encounters.touch(g, g.p.y)
  assert.equal(g.lanes, 1)
  assert.ok(bot.dead)
  g.lanes += 4
  g.encounters.touch(g, g.p.y)
  assert.equal(g.lanes, 5)
})
test('Warp Shield protects for four seconds without changing charge or speed', () => {
  const g = new Game('volta')
  const e = g.encounters
  const shield = e.items.find((p) => p.kind === 'clone')!
  g.p = { ...shield, y: shield.y - 1 }
  g.ground = 'bus'
  e.touch(g, g.p.y)
  assert.equal(e.effect, 'clone')
  g.coherence.remaining = capacity - 3
  g.v.z = speed
  g.step({ z: 1, gather: true })
  assert.equal(g.v.z, speed)
  assert.equal(g.coherence.remaining, capacity - 4)
  g.tick = 4 * HZ
  e.advance(g.tick)
  e.touch(g, g.p.y)
  assert.equal(e.effect, null)
  g.step({ z: 1, gather: true })
  assert.equal(g.v.z, speed)
  assert.equal(g.coherence.remaining, capacity - 5)
})
test('Thread Block protects the entire team and smashes on contact for four seconds', () => {
  const g = new Game('ampere'),
    e = g.encounters
  g.p = { ...e.items[0] }
  e.touch(g, g.p.y)
  assert.ok(g.mega)
  g.checkFormation(() => false)
  g.p = { ...e.bots[1].p }
  e.touch(g, g.p.y)
  assert.equal(e.smashed, 1)
  assert.equal(g.lanes, 4)
  e.advance(4 * HZ)
  assert.ok(!g.mega)
  g.checkFormation(() => false)
  assert.equal(g.lanes, 1)
})

test('a slow retry does not time out while the demonstration is still in progress', () => {
  const d = new Demonstration()
  const g = new Game('pascal')
  const apply = (i: Input) => {
    g.step(i)
    d.record(i)
  }
  for (let i = 0; i < 350 && !g.recoveries; i++) apply({ x: 1 })
  assert.equal(g.recoveries, 1)
  for (let i = 0; i < 22 * HZ; i++) apply({})
  for (let i = 0; i < 40; i++) apply({ z: 1 })
  d.checkpoint = d.ticks
  const lesson = train(g.level, undefined, d)!
  const rival = new Student(g.level, lesson)
  for (let i = 0; i < d.ticks; i++) rival.step()
  assert.equal(rival.game.tick, g.tick)
  assert.deepEqual(rival.game.p, g.p)
})
