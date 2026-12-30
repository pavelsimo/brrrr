import test from 'node:test'
import assert from 'node:assert/strict'
import { coach } from '../src/coaching.ts'
import { Game, type Input } from '../src/sim.ts'
import { briefing } from '../src/briefing.ts'
import { spawn } from '../src/foes.ts'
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
    if (g.tick === 1290) assert.equal(key(), 'Z')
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
    waitFor('Jump ahead', forward)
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

test('Fermi cues the first moving key from either dock, allowing time to turn', () => {
  for (const side of [-1, 1]) {
    for (const delay of [0, 24, 40]) {
      const g = new Game('fermi')
      const waitForJump = () => {
        while (g.tick < 360 && !coach(g, false, 'Space', 'Shift')?.[0].includes('Space')) g.step({ z: 1 })
        assert.ok(g.tick < 360)
      }
      const jump = (x: number) => {
        for (let i = 0; i < delay; i++) g.step({ z: 1 })
        for (let i = 0; i < 72; i++) g.step({ x, z: 1, jump: !i })
      }
      waitForJump()
      jump(side)
      waitForJump()
      const east = side > 0
      assert.equal(g.ground, east ? 'east' : 'west')
      assert.equal(coach(g, false, 'Space', 'Shift')?.[0], east ? 'A + Space' : 'Space')
      assert.equal(coach(g, true, 'A', 'X')?.[0], east ? '← + A' : 'A')
      assert.equal(coach(g, true, 'Jump', 'Gather', true)?.[0], east ? '← + Jump' : 'Jump')
      jump(east ? -1 : 0)
      while (!g.ground && g.tick < 450) g.step({ z: 1 })
      assert.equal(g.ground, 'bank0')
      assert.equal(g.recoveries, 0)
    }
  }
})

for (const [level, id, from, next] of [
  ['pascal', 'winch', 'join0', 'winch2'],
  ['pascal', 'hoist', 'spillway', 'hoist2'],
  ['volta', 'coilC', 'join0', 'coilD'],
  ['blackwell', 'orbitC', 'hub1', null],
  ['turing', 'overtake', 'hub1', null],
] as const) {
  test(level + ' runs onto ' + id + ' and previews the bounce during the launch', () => {
    const g = new Game(level)
    const drum = g.course.terrain.find((s) => s.id === id)!
    const hub = g.course.terrain.find((s) => s.id === from)!
    g.tick = 100
    g.ground = from
    g.anchor = { ...hub }
    g.p = { x: drum.x, y: hub.y, z: hub.z + hub.d! / 2 - 2 }
    g.v.z = 12.2
    assert.deepEqual(coach(g, false, 'Z', 'C'), ['W', 'Run onto the coil'])
    for (let i = 0; i < 50 && !g.flight; i++) g.step({ z: 1 })
    assert.equal(g.flight, 25)
    const vote = g.landingVote
    assert.ok(vote)
    if (!next) return
    assert.ok(!vote.miss)
    assert.equal(vote.surface?.id, next)
    for (let i = 0; i < vote.ticks; i++) g.step({ z: 1 })
    assert.equal(g.p.z, vote.z)
    assert.equal(g.encounters.effect, 'cache')
    assert.ok(g.events.some((e) => e.type === 'spring'))
  })
}

test('a swarm on a narrow deck does not tell 07 to spread', () => {
  const g = new Game('hopper')
  const deck = g.course.terrain.find((s) => s.mech?.kind === 'cache' && s.w! < 8)!
  g.tick = 100
  g.ground = deck.id
  g.p = { ...deck }
  g.encounters.foes.list = spawn({ kind: 'miss', x: deck.x, z: deck.z + 3, y: deck.y })
  assert.equal(briefing(g, 'C')?.[1], 'Gather for the narrow landing')
})

test('Volta keeps the blue spark instructions visible on the approach to a launch coil', () => {
  const g = new Game('volta')
  for (let i = 0; i < 383; i++) {
    g.step({ z: 1, jump: i === 120 || i === 259, gather: i >= 259 })
    if (i !== 299 && i !== 382) continue
    assert.equal(g.breakers.hint, i === 299 ? 'Gather to catch the blue spark' : 'Spread to fire')
    assert.equal(briefing(g, 'C'), undefined)
    assert.equal(coach(g, false, 'Z', 'C'), undefined)
  }
})
