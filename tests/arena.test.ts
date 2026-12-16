import test from 'node:test'
import assert from 'node:assert/strict'
import { arenaRadius, liftHeight, liftTicks } from '../src/arena.ts'
import { powerUpTicks } from '../src/boss.ts'
import { HZ } from '../src/course.ts'
import { levels, type Level } from '../src/levels.ts'
import { Game } from '../src/sim.ts'

test('every final checkpoint leads to a protected ascent and exactly one boss entrance', () => {
  for (const level of levels) {
    const g = new Game(level, { bossIntro: true })
    const { terrain, checkpoints, arena, elevator } = g.course
    const pad = terrain.find((s) => s.id === checkpoints.at(-1))!
    g.anchor = { ...pad }
    g.p = { ...pad }
    g.ground = pad.id
    g.lanes = g.awake = 32
    for (let i = 0; i < 160 && !g.ascending; i++) g.step({ z: 1 })
    assert.ok(g.ascending, level)
    assert.ok(g.events.some((e) => e.type === 'elevator'))
    const { x, z } = g.p
    for (let i = 1; i < liftTicks; i++) {
      const previous = g.p.y
      g.step({ x: 1, jump: true, gather: true })
      assert.ok(g.p.y >= previous && g.p.y <= arena.y)
      assert.equal(g.p.x, x)
      assert.equal(g.p.z, z)
      assert.equal(g.boss.age, 0)
      assert.equal(g.lanes, 32)
      if (i === liftTicks / 2) assert.ok(Math.abs(g.p.y - elevator.y - liftHeight / 2) < 1)
    }
    g.step()
    assert.equal(g.p.y, arena.y)
    assert.equal(g.ground, 'dome')
    assert.equal(g.anchor.id, 'dome')
    assert.equal(g.buffer, 0)
    assert.ok(g.events.some((e) => e.type === 'dome'))
    const dock = g.tick
    const position = { ...g.p }
    assert.equal(powerUpTicks, 3 * HZ)
    for (let i = 0; i < powerUpTicks; i++) {
      const b = g.boss
      assert.ok(b.active && b.charging, level)
      assert.equal(b.age, 0)
      assert.equal(b.phase, 0)
      assert.equal(b.volley.length, 0)
      assert.equal(b.hits, 0)
      assert.equal(g.lanes, 32)
      assert.deepEqual(g.p, position)
      const cue = b.cue(g)
      assert.equal(cue.label, 'GPU power-up · ' + (3 - Math.floor(i / HZ)))
      assert.equal(cue.progress, (i + 1) / powerUpTicks)
      assert.equal(cue.warning, false)
      g.step({ z: 1, jump: true, gather: true })
      assert.equal(g.tick, dock)
      assert.deepEqual(g.events, [])
    }
    assert.ok(!g.boss.charging)
    assert.equal(g.boss.age, 1)
    assert.equal(g.boss.phase, 1)
    assert.equal(g.boss.deflecting, false)
    assert.equal(g.buffer, 0)
    assert.ok(g.hopper || g.boss.volley.length > 0, level)
    g.step()
    assert.equal(g.tick, dock + 1)
    assert.equal(g.boss.age, 2)
    assert.ok(!g.events.some((e) => e.type === 'dome'))
  }
})

function duel(level: Level, x: number, z: number) {
  const g = new Game(level)
  const c = g.boss.center
  g.anchor = { ...c }
  g.tick = 1
  g.p = { x: c.x + x, y: c.y, z: c.z + z }
  g.land(c)
  g.lanes = g.awake = 32
  return g
}

test('the expanded flanks and rear are playable and still within reach of volleys', () => {
  for (const [x, z] of [
    [15, 0],
    [-15, 0],
    [0, -15],
  ]) {
    const g = duel('kepler', x, z)
    g.step()
    const { center, volley } = g.boss
    assert.deepEqual([volley[0].x, volley[0].z], [x, z])
    for (let i = 0; i < 80; i++) g.step({ x, z })
    assert.equal(g.ground, 'dome')
    assert.ok(Math.abs(Math.hypot(g.p.x - center.x, g.p.z - center.z) - arenaRadius) < 1e-6)
  }
})

test('dives, hoops and charges lead a moving player, then stay put through a dodge', () => {
  for (const level of ['hopper', 'rubin', 'volta'] as const) {
    const g = duel(level, 1, -6)
    const b = g.boss
    const aim = () => (level === 'hopper' ? b.slam.x : level === 'volta' ? b.boltLane : b.hoop.x)
    g.step({ x: 1 })
    const first = aim()
    while (b.phase < b.aimTicks) g.step({ x: 1 })
    const locked = aim()
    assert.ok(locked > first + 2 && locked > g.p.x - b.center.x, level)
    for (let i = 0; i < 60; i++) {
      g.step({ x: -1 })
      assert.equal(aim(), locked)
    }
    assert.equal(g.lanes, 32)
  }
})

test('Deadlock and Overheat can cut across the arena from either side', () => {
  for (const side of [-1, 1]) {
    const g = duel('hopper', side * 7, -7)
    const b = g.boss
    b.hits = 1
    while (b.phase < b.aimTicks) g.step()
    assert.equal(b.slam.z, -7)
    assert.ok(side * b.sweepX < 7 && side * b.slam.x > 7)
    const wall = duel('maxwell', side * 7, -7)
    wall.boss.hits = 1
    wall.step()
    assert.equal(wall.boss.beamDirection, -side)
    assert.ok(wall.boss.volley.some((s) => s.x === side * 7 && s.z === -7))
  }
})
