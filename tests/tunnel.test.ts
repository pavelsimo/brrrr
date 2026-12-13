import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/sim.ts'
import { HZ, speed } from '../src/course.ts'
import { blockerX, blockerY } from '../src/hazards.ts'
import { center, radius, tunnelSpeed } from '../src/tunnel.ts'
import { frames, volta, maxwell, turing } from './routes.ts'

for (const [level, script, count] of [
  ['volta', volta, 4],
  ['maxwell', maxwell, 5],
  ['turing', turing, 6],
] as const) {
  test(level + ' follows the bends without input and gives at least a second per dodge', () => {
    const g = new Game(level)
    const tube = g.course.tunnel!
    const { entry, walls, end } = tube
    g.anchor = { ...entry }
    g.recover()
    g.step({ z: 1 })
    assert.equal(tunnelSpeed, 2 * speed)
    const straight = { x: entry.x, y: entry.y + radius }
    assert.deepEqual(center(tube, entry.z), straight)
    assert.deepEqual(center(tube, end), straight)
    let last = entry.z
    for (const wall of walls) {
      assert.ok((wall.z - last) / tunnelSpeed >= 1)
      last = wall.z
    }
    let maxTurn = 0
    for (let n = 0; n < 9 * HZ && g.p.z < walls.at(-1)!.z; n++) {
      g.step()
      if (g.p.z < entry.z + 14) continue
      const axis = center(tube, g.p.z)
      maxTurn = Math.max(maxTurn, Math.abs(axis.x - entry.x))
      assert.ok(Math.abs(g.p.x - axis.x) < 1e-6)
      assert.ok(Math.abs(g.p.y + 0.8 - axis.y) < 1e-6)
    }
    assert.ok(maxTurn > 4)
    assert.equal(g.tunnel?.hits, count)
  })

  test(level + ' crosses the tunnel and returns control on a new checkpoint', () => {
    const g = new Game(level)
    const tube = g.course.tunnel!
    let start = 0,
      dodges = 0
    const seen = new Set(tube.walls.map((w) => w.opening))
    assert.equal(seen.size, 4)
    for (const action of frames(script)) {
      g.step(action)
      for (const event of g.events) {
        if (event.type === 'tunnel') start = g.tick
        if (event.type === 'dodge') dodges++
        if (event.type !== 'exit') continue
        assert.equal(dodges, count)
        assert.equal(event.value, count)
        assert.equal(g.tick - start, ((tube.end - tube.entry.z) * HZ) / tunnelSpeed)
        assert.equal(g.tunnel, undefined)
        assert.equal(g.ground, tube.exit.id)
        assert.equal(g.anchor.id, tube.exit.id)
        assert.deepEqual(g.v, { x: 0, y: 0, z: speed })
        g.step({ jump: true })
        assert.ok(g.v.y > 0)
        g.recover()
        assert.equal(g.p.z, tube.exit.z)
        return
      }
    }
    assert.fail('missing tunnel exit')
  })
}

test('no steering hits every wall exactly once, without killing 07 or stalling', () => {
  const g = new Game('volta')
  for (const input of frames(volta)) {
    g.step(input)
    if (g.tunnel) break
  }
  assert.ok(g.tunnel)
  g.lanes = 10
  const hits = []
  while (g.tunnel && g.tick < 1500) {
    const z = g.p.z
    g.step({ jump: true, gather: true })
    assert.ok(g.p.z > z)
    for (const e of g.events) if (e.type === 'crash') hits.push(e.value)
  }
  assert.deepEqual(hits, [4, 4, 1, 0])
  assert.equal(g.lanes, 1)
  assert.equal(g.ground, 'tunnelExit')
  assert.equal(g.buffer, 0)
})

test('recovery at the mouth allows re-entry, and steering stays screen-relative', () => {
  const g = new Game('volta')
  const { entry } = g.course.tunnel!
  g.anchor = { ...entry }
  g.recover()
  g.step({ z: 1 })
  assert.ok(g.tunnel)
  for (let i = 0; i < 210; i++) g.step({ x: -0.75, yaw: Math.PI })
  assert.ok(g.events.some((e) => e.type === 'dodge'))
  g.recover()
  assert.equal(g.tunnel, undefined)
  assert.equal(g.ground, entry.id)
})

test('a live beam can be jumped or timed and only drains one group of lanes', () => {
  const g = new Game()
  const beam = g.course.beams![0]
  const hazards = g.encounters.hazards
  g.lanes = g.awake = 16
  g.p = { ...beam }
  g.tick = 200 - beam.phase
  hazards.touch(g, g.p.y)
  g.tick = 300 - beam.phase
  g.p.y += 1.4
  hazards.touch(g, g.p.y)
  assert.equal(g.lanes, 16)
  g.p.y = beam.y
  hazards.touch(g, g.p.y)
  hazards.touch(g, g.p.y)
  assert.equal(g.lanes, 12)
})

test('sweeping blocks ride the pistons, with a safe side and clone protection', () => {
  for (const shield of [true, false]) {
    const g = new Game('pascal')
    const block = g.course.blockers!.find((q) => q.piston === 2)!
    g.tick = 1180
    g.lifts = g.course.lifts(g.tick)
    const y = blockerY(block, g)
    assert.ok(y > block.y + 4)
    const x = blockerX(block, g.tick)
    g.p = { x: block.x, y, z: block.z }
    const hazards = g.encounters.hazards
    hazards.touch(g, y)
    assert.equal(g.lanes, 4)
    if (shield) g.encounters.activate(g, 'clone')
    g.p.x = x
    hazards.touch(g, y)
    assert.equal(g.lanes, shield ? 4 : 1)
  }
})
