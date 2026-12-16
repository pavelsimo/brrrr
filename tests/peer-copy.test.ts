import { test } from 'node:test'
import assert from 'node:assert/strict'
import { HZ, speed } from '../src/course.ts'
import { Game } from '../src/sim.ts'
import { Demonstration, Student, train } from '../src/student.ts'
import { openings, tunnelSpeed, type TunnelRun } from '../src/tunnel.ts'
import { frames, volta } from './routes.ts'

function launch(level: 'volta' | 'maxwell' | 'turing') {
  const g = new Game(level)
  g.anchor = { ...g.course.tunnel!.entry }
  g.recover()
  g.step({ z: 1 })
  assert.ok(g.tunnel)
  return g
}

function route(run: TunnelRun, arm = true) {
  const wall = run.tube.walls[run.next]
  if (!wall) return {}
  if (run.packet === run.next) return { x: Math.sign(wall.packet.x), z: Math.sign(wall.packet.y) }
  const { x, y } = openings[wall.opening]
  return { x, z: y, jump: arm && run.loaded && !run.armed }
}

for (const level of ['volta', 'maxwell', 'turing'] as const) {
  test(level + ' can chain every peer copy and land early without buffering a jump', () => {
    const g = launch(level)
    const run = g.tunnel!
    const { entry, walls, end, exit } = run.tube
    const ordinary = ((end - entry.z) * HZ) / tunnelSpeed
    let received = 0
    const deliveries = []
    while (g.tunnel && g.tick - run.start < ordinary) {
      const previous = g.p.z
      g.step(route(run))
      assert.ok(g.p.z > previous)
      for (const e of g.events) {
        if (e.type === 'pickup') received++
        if (e.type === 'peerCopy') {
          deliveries.push(e.value)
          assert.equal(run.loaded, false)
          assert.equal(run.boost, 1)
          assert.equal(g.shared, deliveries.length > 1 ? 4 : 0)
        }
      }
    }
    assert.equal(received, walls.length)
    assert.deepEqual(
      deliveries,
      walls.map((_, i) => i + 1),
    )
    assert.equal(run.hits, 0)
    assert.ok(g.tick - run.start < ordinary - HZ / 2)
    assert.equal(g.anchor.id, exit.id)
    assert.equal(g.ground, exit.id)
    assert.equal(g.buffer, 0)
    assert.equal(g.v.z, speed)
  })
}

test('collecting without Jump and pressing Jump without a packet retain ordinary flight timing', () => {
  for (const collect of [true, false]) {
    const g = launch('volta')
    const run = g.tunnel!
    const { entry, end, walls } = run.tube
    const ordinary = ((end - entry.z) * HZ) / tunnelSpeed
    let pickups = 0
    for (let n = 0; n < ordinary; n++) {
      const wall = walls[run.next]
      const dir = wall && openings[wall.opening]
      g.step(collect ? route(run, false) : { x: dir?.x, z: dir?.y, jump: true })
      if (g.events.some((e) => e.type === 'pickup')) pickups++
      assert.equal(run.boost, 0)
      if (n < ordinary - 1) assert.ok(g.tunnel)
    }
    assert.equal(pickups, collect ? walls.length : 0)
    assert.equal(run.copies, 0)
    assert.equal(run.hits, 0)
    assert.equal(g.tunnel, undefined)
  }
})

test('a missed delivery drops the packet and breaks the speed chain', () => {
  const g = launch('turing')
  const run = g.tunnel!
  const deliveries = []
  while (run.next < 3 && g.tick < HZ * 5) {
    const crash = run.next === 1 && run.loaded
    g.step(crash ? { z: -1, jump: true } : route(run))
    for (const e of g.events) {
      if (e.type === 'peerCopy') deliveries.push(e.value)
      if (e.type === 'crash') {
        assert.equal(run.armed, false)
        assert.equal(run.loaded, false)
        assert.equal(run.streak, 0)
      }
    }
  }
  assert.equal(run.hits, 1)
  assert.deepEqual(deliveries, [1, 1])
  g.recover()
  g.step({ z: 1 })
  assert.equal(g.tunnel?.copies, 0)
  assert.equal(g.tunnel?.boost, 0)
})

test('07 and 08 deliver a full warp on the faster Volta route', () => {
  // Only the flight inputs change. The same jumps, boss hits and final
  // sprint must still work when the tunnel hands control back 88 ticks early.
  const fast = volta.replace(
    '220 a,150 w,150 d,150 s,110 w',
    '110 aw,1 aj,99 a,61 dw,1 wj,71 w,58 ds,1 dj,70 d,55 as,1 sj,70 s,94',
  )
  const demo = new Demonstration()
  const pilot = new Game('volta')
  const copies: number[] = []
  for (const action of frames(fast)) {
    demo.record(action)
    pilot.step(action)
    assert.equal(pilot.lanes, pilot.awake)
    if (pilot.events.some((e) => e.type === 'peerCopy')) copies.push(pilot.tick)
    if (pilot.finished) break
  }
  assert.equal(pilot.finished, true)
  assert.equal(pilot.tick, 6774)
  assert.equal(pilot.lanes, 32)
  assert.equal(copies.length, 4)
  demo.checkpoint = demo.ticks
  const rival = new Student('volta', train('volta', undefined, demo))
  assert.ok(rival.racing)
  const deliveries: number[] = []
  for (let i = 0; i < pilot.tick; i++) {
    rival.step()
    assert.equal(rival.game.lanes, rival.game.awake)
    if (rival.game.events.some((e) => e.type === 'peerCopy')) deliveries.push(rival.game.tick)
  }
  assert.deepEqual(deliveries, copies)
  assert.equal(rival.game.finished, true)
  assert.equal(rival.game.lanes, 32)
  assert.equal(rival.game.tick, pilot.tick)
})
