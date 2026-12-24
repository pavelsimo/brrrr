import test, { type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { Storage } from '../src/save.ts'
import { Demonstration, readLesson, Student } from '../src/student.ts'
import { blackwell, frames, rail } from './routes.ts'

function saves(t: TestContext) {
  const values = new Map<string, string>()
  const localStorage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  }
  const descriptors = Object.getOwnPropertyDescriptors(globalThis)
  for (const [key, value] of Object.entries({ window: { localStorage }, localStorage })) {
    Object.defineProperty(globalThis, key, { value, configurable: true })
    t.after(() => {
      if (descriptors[key]) Object.defineProperty(globalThis, key, descriptors[key])
      else Reflect.deleteProperty(globalThis, key)
    })
  }
  return values
}

function legacy(script: string, sm?: string) {
  const demo = new Demonstration()
  for (const input of frames(script)) demo.record({ ...input, brake: false })
  return { chunks: demo.chunks, sm, version: 7, reached: 1, ticks: 1, lanes: 1, passed: true }
}

const hopper = 'brrrr.student.hopper.acts1'
test('Gather toggles by default for returning players and remembers an explicit hold preference', (t) => {
  const values = saves(t)
  values.set('brrrr.warp.settings', JSON.stringify({ gatherToggle: false }))
  const storage = new Storage()
  assert.equal(storage.settings.holdGather, false)
  storage.settings.holdGather = true
  storage.writeSettings()
  assert.equal(new Storage().settings.holdGather, true)
})

test('NVLink ghosts keep steering offsets on the new bends and only move once', (t) => {
  const values = saves(t)
  // Each ghost is steering up at the midpoint. The spawn sample must stay put.
  for (const [level, z, x, y, newX, newY] of [
    ['volta', 13300, 0, 1645, 0, 3045],
    ['maxwell', 18700, -300, 945, 500, 2245],
    ['turing', 28200, -200, 2345, 1200, 2345],
  ] as const) {
    const key = 'brrrr.warp.best.' + level + '.acts1'
    const original = JSON.stringify({ ticks: 16, lanes: 28, trace: [0, 0, 0, x, z, y] })
    values.set(key, original)
    const storage = new Storage()
    storage.level = level
    const moved = { ticks: 16, lanes: 28, trace: [0, 0, 0, newX, z, newY] }
    assert.deepEqual(storage.best, moved)
    assert.equal(values.get(key), original)
    const improved = { ...moved, lanes: 32 }
    assert.ok(storage.submit(improved))
    assert.deepEqual(new Storage().records[level], improved)
  }
})

test('a legacy demonstration and its SM copy validate once and retain their generations', (t) => {
  const values = saves(t)
  values.set(hopper, JSON.stringify(legacy(rail)))
  values.set(hopper + '.02', JSON.stringify({ ...legacy(rail, '02'), version: 4 }))
  const step = t.mock.method(Student.prototype, 'step')
  const first = new Storage()
  assert.equal(first.plan?.passed, true)
  assert.equal(first.plan?.sm, '02')
  assert.equal(first.plan?.lanes, 32)
  assert.equal(first.plan?.ticks, 5724)
  assert.equal(first.plan?.version, 7)
  assert.equal(first.paths.hopper.get('02')?.version, 4)
  assert.equal(step.mock.callCount(), first.plan?.ticks)
  const reload = new Storage()
  assert.deepEqual(reload.plan, first.plan)
  assert.equal(step.mock.callCount(), first.plan?.ticks)
  values.delete(hopper + '.02')
  assert.equal(new Storage().paths.hopper.get('02')?.passed, true)
})

test('old success flags cannot start a race or alter the saved ghost, medals or settings', (t) => {
  const values = saves(t)
  const prior = new Storage()
  prior.submit({ ticks: 4, lanes: 32, trace: [0, 0, 0] }, 15)
  prior.settings.muted = true
  prior.writeSettings()
  const records = [...values]
  const stale = legacy('100 w', '02')
  values.set(hopper, JSON.stringify(stale))
  values.set(hopper + '.02', JSON.stringify({ ...stale, layout: 6 }))
  assert.equal(new Student('hopper', stale).racing, false)
  assert.equal(readLesson(values.get(hopper)!)?.passed, false)
  const first = new Storage()
  assert.equal(first.plan?.passed, false)
  assert.equal(first.paths.hopper.size, 0)
  assert.deepEqual(first.plan?.chunks, stale.chunks)
  assert.ok(first.plan!.ticks > stale.ticks)
  assert.equal(JSON.parse(values.get(hopper + '.02')!).passed, false)
  const step = t.mock.method(Student.prototype, 'step')
  const reload = new Storage()
  assert.equal(step.mock.callCount(), 0)
  assert.deepEqual(reload.plan, first.plan)
  assert.deepEqual(reload.best, prior.best)
  assert.deepEqual(reload.goals('hopper'), prior.goals('hopper'))
  assert.equal(reload.settings.muted, true)
  for (const [key, value] of records) assert.equal(values.get(key), value)
})

test('an obsolete preferred route falls back to a passing SM and cannot run as reserve', (t) => {
  const values = saves(t)
  const model = 'brrrr.student.blackwell.acts1'
  values.set(model, JSON.stringify(legacy('100 w', '32')))
  values.set(model + '.32', values.get(model)!)
  values.set(model + '.31', JSON.stringify(legacy(blackwell, '31')))
  values.set('brrrr.plan.blackwell.acts1', JSON.stringify('32'))
  for (const storage of [new Storage(), new Storage()]) {
    storage.level = 'blackwell'
    assert.equal(storage.plan?.sm, '31')
    assert.ok(storage.plan?.passed)
    assert.equal(storage.reserve, undefined)
    assert.deepEqual([...storage.paths.blackwell.keys()], ['31'])
  }
})

test('current demonstrations store Gather and brake independently, older ones retain their pace', () => {
  const demo = new Demonstration()
  demo.record({ gather: true })
  demo.record({ brake: true })
  demo.record({ gather: true, brake: true })
  const saved = { ...legacy('1 w'), chunks: demo.chunks, sm: '02', layout: 13 }
  assert.deepEqual(
    readLesson(JSON.stringify(saved))?.chunks.map((chunk) => chunk[4]),
    [2, 4, 6],
  )
  const old = { ...legacy('1 wg,1 wjg'), layout: 12 }
  assert.deepEqual(
    readLesson(JSON.stringify(old))?.chunks.map((chunk) => chunk[4]),
    [6, 7],
  )
})

test('an existing B binding never engages the new brake with Gather', (t) => {
  const values = saves(t)
  values.set('brrrr.warp.settings', JSON.stringify({ keys: { gather: 'KeyB' } }))
  const { keys } = new Storage().settings
  assert.equal(keys.gather, 'KeyB')
  assert.notEqual(keys.brake, keys.gather)
})

test('the three-act course keeps its records separate from the previous Blackwell run', (t) => {
  const values = saves(t)
  const key = 'brrrr.warp.best.blackwell.fabric1'
  const original = JSON.stringify({ ticks: 8, lanes: 32, trace: [0, 0, 0] })
  values.set(key, original)
  const storage = new Storage()
  storage.level = 'blackwell'
  assert.equal(storage.best, undefined)
  const run = { ticks: 16, lanes: 24, trace: [0, 0, 0, 325, 21000, 1750] }
  assert.ok(storage.submit(run))
  assert.equal(values.get(key), original)
  assert.deepEqual(new Storage().records.blackwell, run)
})
