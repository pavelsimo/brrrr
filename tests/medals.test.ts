import test from 'node:test'
import assert from 'node:assert/strict'
import { medals } from '../src/medals.ts'
import { Storage } from '../src/save.ts'
import { Chain } from '../src/chain.ts'
import { Game } from '../src/sim.ts'
import { levels } from '../src/levels.ts'
import * as routes from './routes.ts'

for (const level of levels) {
  test(level + ' has a verified three-medal route', () => {
    const game = new Game(level)
    const chain = new Chain()
    for (const input of routes.frames(routes[level === 'hopper' ? 'rail' : level])) {
      game.step(input)
      chain.update(game)
      if (game.finished) break
    }
    assert.ok(game.finished)
    assert.ok(medals(level, game.tick, game.lanes, chain.best).every((m) => m.earned))
  })
}
test('different runs can complete the set even if throughput is lower', () => {
  const storage = new Storage()
  const run = { ticks: 6000, lanes: 28, trace: [] }
  storage.submit(run, 15)
  const earned = () => storage.goals('hopper').map((m) => m.earned)
  assert.deepEqual(earned(), [false, true, false])
  assert.equal(storage.submit({ ...run, ticks: 7200, lanes: 32 }, 5), false)
  assert.deepEqual(earned(), [true, true, false])
  storage.submit({ ...run, ticks: 5999 }, 3)
  assert.deepEqual(earned(), [true, true, true])
  assert.equal(storage.chains.hopper, 15)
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
