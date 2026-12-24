import test from 'node:test'
import assert from 'node:assert/strict'
import { HZ, jump } from '../src/course.ts'
import { follower, pose } from '../src/motion.ts'
import { Game, slot } from '../src/sim.ts'
import { ThreadFlight } from '../src/thread-flight.ts'

// An actual jump off the side of the runway, with Gather held throughout.
function drop(x = -12, enabled = true) {
  const game = new Game('tesla')
  const flight = new ThreadFlight()
  game.tick = 1
  game.p.x = x
  game.lanes = 32
  game.tight = 1
  game.launch(jump)
  let recovery = Infinity
  function advance(tick: number) {
    while (game.tick < tick) {
      game.step({ gather: true })
      if (game.events.some((e) => e.type === 'recover')) {
        recovery = game.tick
        flight.recover(game.tick / HZ)
      }
      flight.sample(game, enabled, !!game.below, game.tick / HZ, 99)
    }
    return recovery
  }
  function pilot(n: number) {
    const t = game.tick / HZ
    const d = slot(n, game.tight)
    const m = pose(t, 0, game.v.y, 0, game.tight, t, 99, 99, 1, 99)
    const before = follower(n, t, game.tight, m, 99, 99)
    const f = { ...before }
    flight.animate(n, d, f, 0, 0, 0.37)
    assert.deepEqual(d, slot(n, game.tight))
    return { before, f, x: d.x + f.x, depth: -d.z + f.back, height: d.y + f.y }
  }
  return { game, flight, advance, pilot }
}

test('a complete miss alarms the scouts before the rear rows despite an empty risk mask', () => {
  const { game, flight, advance, pilot } = drop()
  advance(63)
  assert.ok(game.landingVote?.miss)
  assert.equal(game.landingVote.risk, 0)
  assert.ok(flight.worry > 0 && pilot(1).f.cheer < -0.5)
  assert.equal(pilot(26).f.cheer, pilot(26).before.cheer)
  advance(79)
  assert.ok(pilot(1).f.jet > pilot(26).f.jet)
  assert.ok(pilot(1).f.arms > pilot(26).f.arms)
  advance(116)
  assert.ok(pilot(1).height > pilot(26).height)
  assert.ok(pilot(26).depth < pilot(1).depth)
  assert.ok(Math.abs(pilot(31).f.roll) > 2)
  assert.equal(game.tight, 1)
  assert.equal(game.lanes, 32)
})

test('the straggler crosses under 07 toward whichever side has the missed edge', () => {
  for (const sign of [-1, 1]) {
    const { advance, pilot } = drop(sign * 12)
    const n = sign === -1 ? 10 : 9
    advance(95)
    assert.ok(pilot(n).x * sign > 0)
    advance(129)
    assert.ok(pilot(n).x * sign < 0 && pilot(n).depth > 3)
  }
})

test('checkpoint recovery keeps relative poses, then settles once without a second flinch', () => {
  const { game, flight, advance, pilot } = drop()
  advance(132)
  const late = pilot(26)
  const recovered = advance(133)
  assert.equal(recovered, game.tick)
  assert.equal(game.ground, 'runway')
  assert.ok(Math.abs(pilot(26).x - late.x) < 0.1)
  advance(recovered + 46)
  assert.deepEqual(pilot(1).f, pilot(1).before)
  assert.notDeepEqual(pilot(26).f, pilot(26).before)
  for (let i = 66; i < 96; i++) {
    advance(recovered + i)
    assert.equal(flight.worry, 0)
    assert.deepEqual(pilot(26).f, pilot(26).before)
  }
})

test('safe jumps keep their width and reduced motion skips even a complete miss', () => {
  const safe = drop(0)
  const reduced = drop(-12, false)
  for (const tick of [12, 39, 68, 87, 118, 144]) {
    safe.advance(tick)
    reduced.advance(tick)
    assert.equal(safe.flight.worry, 0)
    assert.equal(reduced.flight.worry, 0)
    for (let n = 1; n < reduced.game.lanes; n++) {
      const { before, f } = safe.pilot(n)
      assert.equal(f.x, before.x)
      assert.deepEqual(reduced.pilot(n).f, reduced.pilot(n).before)
    }
  }
})
