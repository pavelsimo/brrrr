import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, shuffleLane, shuffleTicks, slot } from '../src/sim.ts'
import { frames, rail } from './routes.ts'

test('shuffle reads a live lane on the chosen wing, including partial warps', () => {
  assert.equal(shuffleLane(1, 1), undefined)
  assert.equal(shuffleLane(2, -1), undefined)
  assert.equal(shuffleLane(2, 1), 1)
  assert.equal(shuffleLane(5, -1), 4)
  assert.equal(shuffleLane(32, -1), 8)
  assert.equal(shuffleLane(32, 1), 7)
  assert.equal(shuffleLane(32, 0.3), undefined)
})

test('one shuffle saves an off-axis Hopper jump without lifting or slowing the pilot', () => {
  const games = [new Game(), new Game()]
  for (const [j, g] of games.entries()) {
    for (const input of frames(rail).slice(0, 1351)) g.step(input)
    for (const input of frames('37 awj')) g.step(input)
    g.step({ x: 1, z: 1, jump: !!j, brake: !!j })
    assert.deepEqual(g.events, j ? [{ type: 'shuffle', value: 7 }] : [])
    for (let i = 1; i < shuffleTicks; i++) g.step({ z: 1 })
  }
  const [miss, save] = games
  assert.ok(Math.abs(save.p.x - miss.p.x - slot(7, 0).x) < 1e-8)
  assert.equal(miss.p.y, save.p.y)
  assert.equal(miss.p.z, save.p.z)
  assert.equal(save.canShuffle, false)
  for (const g of games) for (const i of frames('44 wg')) g.step(i)
  assert.equal(miss.ground, '')
  assert.equal(save.ground, 'link')
  assert.equal(save.lanes, 32)
  assert.equal(save.shuffle, undefined)
})

test('gather, a solo runner and a late jump buffer never trigger a shuffle', () => {
  for (const mode of ['gather', 'solo', 'late']) {
    const g = new Game('volta')
    for (const i of frames('120 w,' + (mode === 'late' ? 78 : 30) + ' wj')) g.step(i)
    if (mode === 'solo') g.lanes = 1
    g.step({ x: 1, z: 1, jump: true, brake: true, gather: mode === 'gather' })
    assert.equal(g.shuffles, 0)
    assert.equal(g.buffer, 13)
  }
})

test('a second tap alone never shuffles and the deliberate move has a fixed reach', () => {
  for (const lanes of [4, 9, 32]) {
    for (const x of [-1, 1]) {
      for (const brake of [false, true]) {
        const g = new Game('volta')
        for (const i of frames('120 w,22 wj')) g.step(i)
        g.awake = g.lanes = lanes
        g.step({ jump: true, x, brake })
        assert.equal(g.shuffles, Number(brake))
        assert.equal(g.shuffle?.dx, brake ? x * 3.88 : undefined)
      }
    }
  }
})

test('releasing Jump quickly on an ordinary deck cuts more than a metre off the apex', () => {
  function rise(held: boolean) {
    const g = new Game('volta')
    const y = g.p.y
    let peak = y
    for (let i = 0; i < 100; i++) {
      g.step({ jump: i === 0, jumpHeld: held })
      peak = Math.max(peak, g.p.y)
    }
    return peak - y
  }
  assert.ok(rise(true) - rise(false) > 1)
})
