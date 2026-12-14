import test from 'node:test'
import assert from 'node:assert/strict'
import { coach } from '../src/coaching.ts'
import { Game } from '../src/sim.ts'
import { frames, rail } from './routes.ts'

test('first-run cues follow the spring, rail and actual landing zone', () => {
  const g = new Game()
  const key = () => coach(g, false, 'Z', 'C')?.[0]
  assert.equal(key(), undefined)
  for (const input of frames(rail)) {
    g.step(input)
    if (g.tick === 75) assert.equal(key(), 'W')
    if (g.tick === 205) assert.equal(key(), 'A')
    if (g.tick === 340) assert.equal(key(), undefined)
    if (g.tick === 800) assert.equal(key(), 'W')
    if (g.tick === 1290) assert.equal(key(), 'Z')
    if (g.tick === 1360) {
      assert.equal(key(), 'C')
      assert.equal(coach(g, true, 'A', 'X')?.[0], 'X')
      break
    }
  }
})
