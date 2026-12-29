import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, type Input } from '../src/sim.ts'
import { frames, rail } from './routes.ts'

function checkTouchdown(g: Game, held: Input) {
  const vote = g.landingVote
  assert.ok(vote && !vote.miss)
  assert.equal(g.landingVote, vote)
  for (let t = 0; t < 180 && !g.ground; t++) g.step(held)
  assert.ok(g.ground)
  assert.deepEqual(g.p, { x: vote.x, y: vote.y, z: vote.z })
  assert.equal(g.landingVote, undefined)
  return vote
}

test('the first airborne tick distinguishes a short Volta jump from a close lip catch', () => {
  for (const runup of [70, 71]) {
    const g = new Game('volta')
    for (const i of frames(runup + ' w,1 wj')) g.step(i)
    if (runup === 70) {
      assert.deepEqual(g.landingVote, { x: 0, y: 1, z: 16, risk: 0, miss: true })
      for (const i of frames('105 w')) g.step(i)
      assert.equal(g.ground, '')
    } else {
      checkTouchdown(g, { z: 1 })
      assert.equal(g.ground, 'bus')
    }
  }
})

test('releasing the brake early enough turns a short approach into a safe landing', () => {
  const g = new Game('volta')
  for (const i of frames('95 w,16 wjb')) g.step(i)
  assert.equal(g.landingVote?.miss, true)
  g.step({ z: 1 })
  checkTouchdown(g, { z: 1 })
  assert.equal(g.ground, 'bus')
})

test('the ballot shows only the threads the cap lets go and responds to Gather before the wings fold', () => {
  for (const gather of [false, true]) {
    const g = new Game()
    g.ground = 'bus'
    g.p = { x: -3.38, y: 13.79, z: 54 }
    g.v.z = 12
    g.awake = g.lanes = 32
    g.step({ z: 1, jump: true })
    const spread = g.landingVote!
    const held = { z: 1, gather }
    g.step(held)
    const vote = checkTouchdown(g, held)
    assert.equal(g.ground, 'link')
    assert.equal(vote.risk, gather ? 0 : spread.risk)
    // At full spread only the inner pair in each row fits. The breaker
    // covers four exposed lanes on contact and the cap lets six more go.
    assert.equal(vote.risk.toString(2).replaceAll('0', '').length, gather ? 0 : 6)
    const saved = g.events.find((event) => event.type === 'shared')?.value ?? 0
    assert.equal(32 - g.lanes + saved, gather ? 0 : 10)
    assert.equal(vote.z, spread.z)
  }
})

test('a moving carrier is evaluated at arrival, with camera-relative input and no preview side effects', () => {
  const g = new Game('ampere')
  g.tick = 150
  g.lifts = g.course.lifts(g.tick)
  g.ground = 'bank'
  g.p = { x: 1, y: 2, z: 37 }
  g.v.z = 12
  g.awake = g.lanes = 32
  const held = { x: -1, yaw: Math.PI / 2 }
  g.step({ ...held, jump: true })
  assert.ok(g.lifts[0].x - g.p.x > g.lifts[0].w! / 2)
  const state = () => structuredClone([g.p, g.v, g.lifts, g.events, g.encounters, g.trace, g.taken])
  const before = state()
  assert.ok(g.landingVote)
  assert.deepEqual(state(), before)
  const vote = checkTouchdown(g, held)
  assert.equal(g.ground, 'carrier')
  assert.equal(vote.risk.toString(2).replaceAll('0', '').length, 32 - g.lanes)
})

test('the preview includes the remaining shuffle motion and stays off during spring flight and rail rides', () => {
  const g = new Game()
  for (const i of frames(rail)) {
    g.step(i)
    if (g.flight || g.rail >= 0 || g.ground) assert.equal(g.landingVote, undefined)
    if (g.ground === 'bus' && g.p.z >= 51) break
  }
  assert.equal(g.ground, 'bus')
  for (const i of frames('35 awj,1 wdjb')) g.step(i)
  assert.ok(g.shuffle)
  g.step({ z: 1 })
  checkTouchdown(g, { z: 1 })
})

test('a pickup on descent replaces an active boost in the forecast without consuming it', () => {
  const g = new Game('volta')
  for (const i of frames('95 w,1 wj')) g.step(i)
  g.encounters.activate(g, 'cache')
  const used = g.encounters.used
  assert.ok(g.landingVote)
  assert.equal(used.size, 0)
  assert.equal(g.encounters.effect, 'cache')
  checkTouchdown(g, { z: 1 })
  assert.equal(g.encounters.effect, 'clone')
  assert.equal(used.size, 1)
})

test('successive landing forecasts and live movement reuse each carrier pose once', () => {
  const g = new Game('ampere')
  const sample = g.course.lifts
  const ticks = new Set<number>()
  g.course = {
    ...g.course,
    lifts(tick) {
      assert.ok(!ticks.has(tick), 'duplicate lift sample at ' + tick)
      ticks.add(tick)
      return sample(tick)
    },
  }
  g.tick = 150
  g.lifts = sample(g.tick)
  g.ground = 'bank'
  g.p = { x: 1, y: 2, z: 37 }
  g.v.z = 12
  for (let i = 0; i < 30; i++) {
    g.step({ z: 1, jump: i === 0, gather: i >= 10 })
    assert.ok(g.landingVote)
    assert.deepEqual(g.lifts, sample(g.tick))
  }
  assert.ok(ticks.size > 30)
})
