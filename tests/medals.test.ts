import test from 'node:test'
import assert from 'node:assert/strict'
import { HZ } from '../src/course.ts'
import { medals, targets } from '../src/medals.ts'
import { Storage } from '../src/save.ts'

test('different runs can complete the set even if throughput is lower', () => {
  const storage = new Storage()
  const [pace, chain] = targets.hopper
  const run = { ticks: pace * HZ, lanes: 28, trace: [] }
  storage.submit(run, chain)
  const earned = () => storage.goals('hopper').map((m) => m.earned)
  assert.deepEqual(earned(), [false, true, false])
  // Keep the 32-lane run slower per thread as course lengths change.
  assert.equal(storage.submit({ ...run, ticks: Math.ceil(pace * 1.25) * HZ, lanes: 32 }, 5), false)
  assert.deepEqual(earned(), [true, true, false])
  storage.submit({ ...run, ticks: pace * HZ - 1 }, 3)
  assert.deepEqual(earned(), [true, true, true])
  assert.equal(storage.chains.hopper, chain)
  assert.ok(storage.goals('volta').every((m) => !m.earned))
})

test('retiring a legacy 32-lane ghost keeps the medal after reload', (t) => {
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
  const trace = [0, 0, 0]
  new Storage().submit({ ticks: 4, lanes: 32, trace })
  for (const key of values.keys()) if (key.startsWith('brrrr.full.')) values.delete(key)
  const upgraded = new Storage()
  assert.equal(upgraded.best?.lanes, 32)
  assert.ok(upgraded.submit({ ticks: 2, lanes: 24, trace }))
  assert.ok(new Storage().goals('hopper')[0].earned)
})

test('style points can improve the high score while the faster ghost remains', () => {
  const storage = new Storage()
  const run = { ticks: 80 * HZ, lanes: 32, trace: [] }
  storage.submit(run, 5)
  const before = storage.highScore
  assert.equal(storage.submit({ ...run, ticks: run.ticks + 1 }, 5, 2), false)
  assert.equal(storage.best, run)
  assert.equal(storage.highScore, before + 520)
  storage.submit({ ...run, ticks: run.ticks - 1 }, 1)
  assert.equal(storage.highScore, before + 520)
})
