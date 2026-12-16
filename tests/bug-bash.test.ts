import test from 'node:test'
import assert from 'node:assert/strict'
import { frames, rail } from './routes.ts'
import { Demonstration, train } from '../src/student.ts'
import { Game } from '../src/sim.ts'
import { Chain } from '../src/chain.ts'
import { levels } from '../src/levels.ts'
import { bashRange } from '../src/relay.ts'

function start(g: Game, id = 'mask0') {
  const deck = g.course.terrain.find((s) => s.id === id)!
  g.anchor = { ...g.course.terrain.find((s) => s.z === deck.z - 24 && s.y === deck.y)! }
  g.p = { ...deck, z: deck.z - 15 }
  g.land(deck)
  return g.relay!
}

test('every purple branch rewards each squad once and a full set of bashes earns turbo', () => {
  for (const level of levels) {
    for (const deck of new Game(level).relays.keys()) {
      const times = []
      for (const bash of [false, true]) {
        const g = new Game(level)
        const relay = start(g, deck.id)
        const chain = new Chain()
        let turbos = 0
        while (g.relay) {
          const bug = relay.next
          const jump = bash && relay.canBash(g)
          // Switch squads immediately after tapping Jump.
          g.step({ z: 1, gather: relay.bashing ? bug.mask === 1 : bug?.mask === 0, jump })
          chain.update(g)
          if (g.events.some((e) => e.type === 'debugged')) {
            turbos++
            assert.equal(g.mask, undefined)
            assert.equal(g.v.z, 18)
          }
          assert.ok(g.tick < 750, level)
        }
        assert.equal(
          relay.results.length,
          relay.bugs.length,
          level + ' ' + deck.id + ' ' + g.ground + ' ' + g.tick,
        )
        assert.ok(relay.results.every((r) => r.hit && r.bash === bash))
        assert.equal(chain.best, relay.bugs.length)
        assert.equal(g.shared, 4)
        assert.equal(turbos, Number(bash))
        assert.equal(g.lanes, 4 + (bash ? relay.bugs.length * 2 : 0))
        assert.equal(g.ground, deck.id.replace('mask', 'join'))
        times.push(g.tick)
      }
      assert.ok(times[0] - times[1] > 120, level)
    }
  }
})

test('only an aligned Jump inside the ring starts a dash and recovery cancels it', () => {
  for (const mode of ['early', 'wrong squad', 'far', 'ready']) {
    const g = new Game()
    const relay = start(g)
    g.p.z = relay.next.z - bashRange + (mode === 'early' ? -0.01 : 0.01)
    if (mode === 'far') g.p.x -= 2
    g.step({ jump: true, gather: mode !== 'wrong squad', z: 1 })
    assert.equal(relay.bashing, mode === 'ready')
    if (mode === 'ready') {
      assert.equal(g.ground, 'mask0')
      g.recover()
      assert.ok(!relay.bashing)
      assert.equal(g.relay, undefined)
    } else assert.ok(g.v.y > 0)
  }
})

test('a lone thread can bash either color and win lost threads back', () => {
  const g = new Game()
  g.lanes = 1
  g.awake = 32
  const relay = start(g)
  while (g.relay && g.tick < 600)
    g.step({ z: 1, gather: g.mask !== undefined && relay.next?.mask === 0, jump: relay.canBash(g) })
  assert.ok(relay.results.every((r) => r.bash))
  assert.equal(g.lanes, 1 + 2 * relay.bugs.length)
  assert.equal(g.ground, 'join0')
})

test('07 and 08 can finish Hopper after bashing all three bugs from a running start', () => {
  const blocks = rail.split(',')
  const script = [
    ...blocks.slice(0, 39),
    '161 w,25 wg,16 wjg,60 w,46 wa,46 w,16 wj,12 w,46 wd,38 w,40 wg,20 wjg,163 w',
    ...blocks.slice(48),
  ].join(',')
  const g = new Game(),
    demo = new Demonstration()
  for (const input of frames(script)) {
    demo.record(input)
    g.step(input)
    if (g.finished) break
  }
  assert.ok(g.finished)
  assert.equal(g.lanes, 32)
  assert.equal(g.tick, 5516)
  assert.equal([...g.relays.values()][0].results.filter((r) => r.bash).length, 3)
  demo.checkpoint = demo.ticks
  const lesson = train('hopper', undefined, demo)
  assert.ok(lesson?.passed)
  assert.equal(lesson.ticks, g.tick)
  assert.equal(lesson.lanes, 32)
})
