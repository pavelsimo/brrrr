import test from 'node:test'
import assert from 'node:assert/strict'
import { Chain } from '../src/chain.ts'
import { Game } from '../src/sim.ts'
import { frames } from './routes.ts'
import routes from './pilot/routes.json' with { type: 'json' }
const { rail, volta } = routes

function driver() {
  const game = new Game(),
    chain = new Chain()
  const at = (z: number, ...events: string[]) => {
    game.p.z = z
    game.events = events.map((type) => ({ type, value: 0 }))
    return chain.update(game)
  }
  return { chain, at }
}
test('clean chain counts forward jumps once and never rewards repeated ground', () => {
  const { chain, at } = driver()
  at(0, 'jump')
  assert.equal(at(1, 'land'), false)
  at(1, 'jump')
  assert.equal(at(7, 'land'), true)
  at(7, 'jump')
  assert.equal(at(13, 'land', 'loss'), false)
  assert.equal(chain.count, 0)
  assert.equal(chain.best, 1)
  at(0, 'recover')
  at(0, 'jump')
  assert.equal(at(7, 'land'), false)
  assert.equal(chain.falls, 1)
})
test('manual skill events build the same chain, with one award per tick', () => {
  const { chain, at } = driver()
  at(2, 'spring')
  at(12, 'land')
  assert.equal(chain.count, 0)
  at(20, 'dodge')
  at(24, 'smash', 'land')
  at(28, 'strike')
  assert.equal(chain.best, 3)
  at(29, 'crash')
  assert.equal(chain.count, 0)
})
for (const [name, route] of [
  ['hopper', rail],
  ['volta', volta],
] as const) {
  test(name + ' clean chain spans multiple encounters on a complete playthrough', () => {
    const game = new Game(name),
      chain = new Chain()
    let recoveries = 0
    for (const input of frames(route)) {
      game.step(input)
      if (game.events.some((e) => e.type === 'recover')) recoveries++
      chain.update(game)
      if (game.finished) break
    }
    assert.ok(game.finished)
    assert.equal(chain.falls, recoveries)
    assert.ok(chain.best >= 6)
  })
}
