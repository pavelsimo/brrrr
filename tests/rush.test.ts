import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/sim.ts'
import { Overdrive } from '../src/overdrive.ts'
import { levels } from '../src/levels.ts'
import { reductionTicks } from '../src/boss.ts'

test('Overdrive wraps through nine unique fights and banks only accepted results', () => {
  let round = new Overdrive('pascal')
  const seen = new Set()
  for (const [i] of levels.entries()) {
    seen.add(round.level)
    assert.equal(round.last, i === 8)
    const game = new Game(round.level)
    assert.throws(() => round.bank(game))
    game.tick = 700 + i
    game.boss.hits = game.boss.spec.hp
    game.boss.age = reductionTicks
    game.boss.lastHit = 0
    game.lanes = round.lanes
    if (i === 0) {
      game.lanes -= 2
      game.boss.lastDamage = 10
    }
    const next = round.bank(game)
    assert.equal(next.lanes, 30)
    assert.equal(round.lanes, i ? 30 : 32)
    assert.equal(next.perfect, i)
    assert.equal(next.ticks, round.ticks + game.tick)
    round = next
  }
  assert.equal(round.level, 'pascal')
  assert.equal(seen.size, 9)
})
