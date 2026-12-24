import test from 'node:test'
import assert from 'node:assert/strict'
import { coach } from '../src/coaching.ts'
import { Game, type Input } from '../src/sim.ts'
import { frames, rail } from './routes.ts'

test('first-run cues follow the spring, rail and actual landing zone', () => {
  const g = new Game()
  const key = () => coach(g, false, 'Z', 'C')?.[0]
  assert.equal(key(), undefined)
  for (const input of frames(rail)) {
    g.step(input)
    if (g.tick === 75) assert.equal(key(), 'W')
    if (g.tick === 205) assert.equal(key(), 'A')
    if (g.tick === 340) assert.equal(key(), 'A')
    if (g.tick === 360) assert.equal(key(), 'D')
    if (g.tick === 800) assert.equal(key(), 'W')
    if (g.tick === 1290) assert.equal(key(), 'W')
    if (g.tick === 1330) assert.equal(key(), 'Z')
    if (g.tick === 1360) {
      assert.equal(key(), 'C')
      assert.equal(coach(g, true, 'A', 'X')?.[0], 'X')
      break
    }
  }
})

test('the mint turn and both gap cues allow delayed responses', () => {
  // At 120 Hz, include a key-up gap and a second decision before gathering.
  for (const [turn, gap, jump] of [
    [29, 5, 33],
    [45, 9, 52],
    [61, 6, 70],
  ]) {
    const g = new Game()
    const run = (n: number, input: Input) => {
      for (let i = 0; i < n; i++) g.step(input)
    }
    const waitFor = (text: string, input: Input) => {
      for (let i = 0; i < 900; i++) {
        if (coach(g, false, 'Space', 'Shift')?.[1].startsWith(text)) return
        g.step(input)
      }
      assert.fail('Missing cue: ' + text)
    }
    const forward = { z: 1 }
    waitFor('Turn left onto', forward)
    run(turn, forward)
    run(gap, {})
    run(80, { x: -1 })
    assert.ok(g.rail >= 0)
    waitFor('Hold on landing', {})
    run(44, {})
    waitFor('Get ready for the gap', forward)
    waitFor('Jump now', forward)
    run(jump, forward)
    g.step({ z: 1, jump: true })
    run(32, forward)
    const gathered = { z: 1, gather: true }
    waitFor('Jump now', gathered)
    run(37, gathered)
    g.step({ ...gathered, jump: true })
    run(85, gathered)
    assert.equal(g.ground, 'link2')
    assert.equal(g.lanes, 32)
  }
})

test('the turn cue excludes both unsafe extremes', () => {
  const g = new Game()
  for (let i = 1; i <= 260; i++) {
    g.step({ z: 1 })
    if (i === 160 || i === 260) assert.notEqual(coach(g, false, 'Z', 'C')?.[0], 'A')
  }
})
