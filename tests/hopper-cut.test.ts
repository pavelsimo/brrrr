import test from 'node:test'
import assert from 'node:assert/strict'
import { coach } from '../src/coaching.ts'
import { HZ, jump } from '../src/course.ts'
import { canCutHopper } from '../src/rail-cuts.ts'
import { Game } from '../src/sim.ts'
import { frames } from './routes.ts'

const approach = '220 w,202 a,95 d,'
function ride(turn: number) {
  const g = new Game('hopper')
  for (const input of frames(approach + turn + ' a')) g.step(input)
  return g
}

test('every displayed jump cue reaches 02 with the team intact, even after releasing the bank', () => {
  for (let delay = 0; delay < 0.4 * HZ; delay++) {
    const g = ride(89 + delay)
    assert.equal(coach(g, false, 'Z', 'C')?.[0], 'Z')
    g.step({ jump: true })
    assert.equal(g.rail, -1)
    assert.ok(g.railExit && !g.ride && !g.ground)
    let apex = g.p.y
    for (let i = 0; !g.ground && i < HZ; i++) {
      g.step()
      apex = Math.max(apex, g.p.y)
    }
    assert.ok(apex > g.p.y)
    assert.equal(g.ground, '02')
    assert.equal(g.dock, '02')
    assert.equal(g.lanes, 28)
    assert.equal(g.shared, 4)
    assert.equal(g.flight, 0)
    assert.ok(g.tick < 727)
  }
})

test('jumping on the last bank tick works, and holding forward chains the rooftop catapult', () => {
  const g = ride(88)
  assert.equal(coach(g, true, 'A', 'X')?.[0], '←')
  g.step({ x: -1, jump: true })
  assert.ok(g.railExit)
  for (const input of frames('210 w')) g.step(input)
  assert.equal(g.ground, '04')
  assert.equal(g.dock, '02')
  assert.equal(g.route, 'PCIe Rail')
  assert.equal(g.lanes, 28)
})

test('earlier, missed and late bank jumps retain their normal free trajectory', () => {
  const missed = ride(50)
  for (const input of frames('60 w')) missed.step(input)
  for (const g of [ride(70), missed, ride(137)]) {
    assert.ok(g.rail >= 0)
    assert.ok(!canCutHopper(g))
    g.step({ jump: true })
    assert.equal(g.v.y, jump)
    assert.equal(g.rail, -1)
    assert.equal(g.railExit, false)
    assert.equal(g.flight, 0)
  }
})
