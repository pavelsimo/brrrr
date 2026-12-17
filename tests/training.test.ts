import test from 'node:test'
import assert from 'node:assert/strict'
import { HZ } from '../src/course.ts'
import { Game } from '../src/sim.ts'
import { Storage } from '../src/save.ts'
import { Student, Demonstration, Policy, readLesson, train } from '../src/student.ts'
import {
  frames,
  rail,
  pads,
  tunnel,
  volta,
  ampere,
  blackwell,
  kepler,
  maxwell,
  pascal,
  turing,
  rubin,
  tesla,
  fermi,
  ada,
} from './routes.ts'
import { type Level } from '../src/levels.ts'

function teach(level: Level, script: string) {
  const g = new Game(level),
    demo = new Demonstration()
  const contacts = new Set<string>(),
    events = new Set<string>()
  for (const action of frames(script)) {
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
const series = (prefix: string, count: number, start = 0) =>
  Array.from({ length: count }, (_, i) => prefix + (i + start))
for (const [level, script, required] of [
  ['hopper', rail, ['02']],
  ['hopper', pads, ['06']],
  ['hopper', tunnel, ['bus']],
  ['volta', volta, ['pin1', 'pin2', 'pin3']],
  ['ampere', ampere, ['carrier', 'carrier2', 'carrier3']],
  ['blackwell', blackwell, ['shiftA', 'shiftB', 'shiftC', 'peak']],
  ['kepler', kepler, series('slide', 5, 1)],
  ['maxwell', maxwell, series('ferry', 10)],
  ['pascal', pascal, series('piston', 12)],
  ['turing', turing, [...series('slide', 6, 1), ...series('pulse', 6)]],
  ['rubin', rubin, ['roof', 'west', 'ridge', 'valley', 'launch', 'dispatch', 'join1']],
  ['tesla', tesla, ['west', 'bus', 'address', 'buffer', 'byte', 'burstEnd']],
  ['fermi', fermi, ['east', 'treble', 'pinA', 'pinB', 'chord', 'octave', 'crescendo']],
  ['ada', ada, ['west', 'sky', 'prism', 'sun', 'flare', 'jade']],
] as const) {
  test(
    level + ' via ' + required[0] + ': 07 and the saved student independently finish with 32 lanes',
    () => {
      const { demo, g, contacts, events } = teach(level, script)
      assert.ok(g.finished)
      assert.equal(g.lanes, 32)
      assert.ok(!events.has('recover'))
      for (const id of required) assert.ok(contacts.has(id), id)
      const saved = readLesson(JSON.stringify(train(level, undefined, demo)))
      assert.ok(saved?.passed)
      assert.equal(saved.ticks, g.tick)
      const rival = new Student(level, saved)
      for (let i = 0; i < saved.ticks; i++) rival.step()
      assert.ok(rival.game.finished)
      assert.equal(rival.game.lanes, 32)
      assert.equal(rival.game.tick, g.tick)
    },
  )
}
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
  const { demo, g } = teach('volta', volta)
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
  g.p = { ...bot.p }
  enc.touch(g, g.p.y)
  assert.equal(g.lanes, 8)
  assert.equal(bot.caught, 4)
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
  g.lanes += 4
  g.encounters.touch(g, g.p.y)
  assert.equal(g.lanes, 5)
})
test('Overclock protects coherence for three seconds without changing Gather speed', () => {
  const g = new Game('volta'),
    e = g.encounters
  g.p = { ...e.items[0], y: 1 }
  g.ground = 'bus'
  e.touch(g, g.p.y)
  assert.equal(e.effect, 'clock')
  g.tight = 1
  g.v.z = 12
  g.step({ z: 1, gather: true })
  assert.equal(g.v.z, 12)
  assert.equal(g.coherence.remaining, 7 * HZ)
  e.advance(3 * HZ)
  e.touch(g, g.p.y)
  assert.equal(e.effect, null)
  g.step({ z: 1, gather: true })
  assert.equal(g.v.z, 12)
  assert.equal(g.coherence.remaining, 7 * HZ - 1)
})
test('Megacore protects the entire team and smashes on contact for four seconds', () => {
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
