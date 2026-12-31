import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3 } from 'three'
import { battleCamera } from '../src/battle-camera.ts'
import { cores, Panic, styles } from '../src/panic.ts'
import { arenaRadius, liftHeight, liftTicks } from '../src/arena.ts'
import { eyeClose, eyeHeight, eyeRadius, fists, powerUpTicks, reactor } from '../src/boss.ts'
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
    assert.equal(powerUpTicks, HZ)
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
      assert.equal(cue.label, 'GPU power-up · ' + (1 + Math.floor((powerUpTicks - (i + 1)) / HZ)))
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
    assert.ok(g.boss.volley.length <= 1, level)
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
    const g = duel('tesla', x, z)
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
    for (let i = 0; i < 42; i++) {
      g.step({ x: -1 })
      assert.equal(aim(), locked)
    }
    assert.equal(g.lanes, 32)
  }
})

test('Deadlock and Riptide can cut across the arena from either side', () => {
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

test('Blackout gives time to dodge from a standstill after the lock turns red', () => {
  for (const act of [1, 3] as const) {
    const g = duel('blackwell', 0, -6)
    const b = g.boss
    b.act = act
    b.hits = act === 3 ? 1 : 0
    let moveAt = Infinity
    for (let t = 0; t < 2 * HZ && !b.broken.size; t++) {
      if (b.cue(g).action === 'Dodge!') moveAt = Math.min(moveAt, t + 42)
      g.step({ x: Number(t >= moveAt) })
    }
    assert.ok(b.broken.has(1))
    assert.equal(g.lanes, 32)
  }
})

test('Deadlock gives enough warning to jump the slam and stomp with a short tap', () => {
  for (const delay of [0, 24, 42]) {
    const g = duel('hopper', 0, -7)
    const b = g.boss
    let jumpAt = Infinity
    for (let t = 0; t < 2 * HZ && !b.hits; t++) {
      if (b.cue(g).action === 'Jump the slam') jumpAt = Math.min(jumpAt, t + delay)
      g.step({ jump: t === jumpAt, jumpHeld: t >= jumpAt && t < jumpAt + 6 })
    }
    assert.equal(b.hits, 1)
    assert.equal(g.lanes, 32)
  }
})

test('Deadlock previews a miss and recomputes the landing after a steering correction', () => {
  for (const correct of [false, true]) {
    const g = duel('hopper', 0, -3)
    const b = g.boss
    b.age = b.phase = 42
    g.step({ x: 1, jump: true })
    const wide = g.eyeLanding!
    assert.ok(wide.x > b.slam.x + eyeRadius && !wide.hit)
    assert.equal(b.cue(g).action, 'Steer to cyan')
    const input = { x: correct ? 0 : 1 }
    g.step(input)
    const mark = g.eyeLanding!
    assert.equal(mark.hit, correct)
    assert.equal(mark.ticks, wide.ticks - 1)
    assert.equal(b.cue(g).action, correct ? 'Hold steady' : 'Steer to cyan')
    for (let i = 1; i < mark.ticks; i++) g.step(input)
    assert.equal(b.hits, 0)
    g.step(input)
    assert.equal(b.hits, Number(correct))
    assert.ok(Math.abs(g.p.x - b.center.x - mark.x) < 1e-8)
    assert.ok(Math.abs(g.p.z - b.center.z - mark.z) < 1e-8)
    assert.ok(g.p.y - b.center.y <= eyeHeight)
    if (correct) assert.equal(g.eyeLanding, undefined)
  }
})

test('the last gold spring still lands on the closing eye despite held steering', () => {
  const g = duel('hopper', 0, -3)
  const b = g.boss
  b.age = b.phase = 223
  const pad = b.trampolines[0]
  g.p.x += pad.x
  g.p.z = b.center.z + pad.z
  g.step({ x: 1 })
  const mark = g.eyeLanding!
  assert.ok(mark.hit)
  assert.equal(mark.ticks + b.phase, eyeClose)
  assert.equal(b.cue(g).action, 'Auto stomp!')
  for (let i = 0; i < mark.ticks; i++) g.step({ x: -1 })
  assert.equal(b.hits, 1)
  assert.equal(g.eyeLanding, undefined)
})

test('Deadlock keeps the full stomp target in view with enough depth to judge a landing', () => {
  for (const [x, z] of [
    [-9, -12],
    [0, 0],
    [9, 5],
  ]) {
    const g = duel('hopper', x, z)
    const b = g.boss
    for (let t = 0; t < 100; t++) g.step({ jump: t === 44 })
    assert.ok(g.eyeLanding?.hit)
    const pilot = new Vector3(g.p.x, g.p.y, -g.p.z)
    for (const still of [false, true]) {
      const camera = new PerspectiveCamera(49, 16 / 9, 0.08, 160)
      battleCamera(camera, pilot, g, true, still, 1 / 60)
      camera.updateMatrixWorld()
      const rim = (side: number) =>
        new Vector3(
          b.center.x + b.slam.x,
          b.center.y + eyeHeight,
          -b.center.z - b.slam.z + side * eyeRadius,
        ).project(camera)
      const front = rim(1),
        back = rim(-1)
      assert.ok(front.y > -0.7 && back.y < 0.7)
      assert.ok(Math.max(Math.abs(front.x), Math.abs(back.x)) < 0.8)
      // The disc spans at least 14% of the screen vertically in motion
      // and 7.5% at the far wall with a fixed camera.
      assert.ok(back.y - front.y >= (still ? 0.15 : 0.28))
    }
  }
})

test('Stack Overflow confirms the forward flight and drops the lock on a missed approach', () => {
  for (const z of [0, 1]) {
    const g = duel('pascal', -4, -3)
    const b = g.boss
    b.age = b.phase = 51
    g.step({ z: 1 })
    const mark = g.eyeLanding!
    assert.ok(mark.hit)
    assert.equal(b.cue(g).action, 'Steer forward')
    for (let i = 0; i < 34; i++) g.step({ z })
    assert.equal(b.cue(g).action, z ? 'Hold steady' : 'Steer forward')
    for (let i = 34; i < mark.ticks; i++) g.step({ z })
    assert.equal(b.hits, z)
    assert.equal(g.eyeLanding, undefined)
  }
})

test('Arc Flash can be caught and returned after a miss by a solo player in both acts', () => {
  for (const act of [1, 3] as const) {
    const g = duel('volta', 0, -6)
    const b = g.boss
    b.act = act
    b.hits = act === 3 ? 1 : 0
    g.lanes = g.awake = 1
    let caught = 0
    for (let t = 0; t < 18 * HZ && !b.switching && !b.defeated; t += 24) {
      const gather = !!b.attempts && !b.resting && b.cue(g).action !== 'Spread to fire'
      for (let j = 0; j < 24; j++) {
        const dx = b.boltLane + b.center.x - g.p.x
        g.step({ gather, x: Math.abs(dx) < 0.7 ? 0 : Math.sign(dx) })
        if (g.events.some((e) => e.type === 'catch')) caught++
      }
    }
    assert.ok(b.attempts)
    assert.equal(caught, act === 1 ? 3 : 2)
    assert.equal(b.hits, b.spec.hp)
  }
})

test('Surge lets 07 collect a replacement block during the shield and finishes on the visor', () => {
  for (const act of [1, 3] as const) {
    const g = duel('ampere', 0, -6)
    const b = g.boss
    b.act = act
    b.hits = act === 3 ? 1 : 0
    g.lanes = g.awake = 1
    let refill = false
    for (let t = 0; t < 18 * HZ && !b.switching && !b.defeated; t += 18) {
      const target = b.resting || !g.mega ? reactor : fists.find((_, i) => b.ramTarget(i))!
      const steer = (n: number) => (Math.abs(n) < 1 ? 0 : Math.sign(n))
      const input = { x: steer(b.center.x + target.x - g.p.x), z: steer(b.center.z + target.z - g.p.z) }
      for (let j = 0; j < 18; j++) {
        g.step(input)
        if (b.resting && g.events.some((e) => e.type === 'mega')) refill = true
      }
      if (b.hits === 2)
        assert.deepEqual(
          fists.map((_, i) => b.ramTarget(i)),
          [false, false, true],
        )
    }
    assert.equal(b.hits, b.spec.hp)
    assert.ok(b.broken.has(2))
    if (act === 1) assert.ok(refill)
  }
})

test('Kernel Panic keeps all three core rings above the HUD from either end of the arena', () => {
  for (const level of levels) {
    if (styles[level] !== 'stampede' && styles[level] !== 'breakpoints') continue
    for (const [x, z] of [
      [0, 5],
      [-12, 5],
      [12, 5],
      [0, -16],
    ]) {
      const g = duel(level, x, z)
      const b = g.boss
      b.act = 2
      b.panic = new Panic(level)
      b.age = 200
      const c = b.center
      for (const still of [false, true]) {
        const camera = new PerspectiveCamera(49, 5 / 3, 0.08, 160)
        battleCamera(camera, new Vector3(g.p.x, g.p.y, -g.p.z), g, true, still, 1 / 60)
        camera.updateMatrixWorld()
        for (const q of cores) {
          const v = new Vector3(c.x + q.x, c.y, -c.z - q.z).project(camera)
          assert.ok(Math.abs(v.x) < 0.92 && Math.abs(v.y) < 0.65, level + ' ' + v.toArray())
        }
      }
    }
  }
})

test('the first overview tick eases in without cutting away from the guardian', () => {
  for (const level of levels) {
    const g = duel(level, 0, -1)
    const b = g.boss
    b.act = 2
    b.panic = new Panic(level)
    b.age = b.actAt = 100
    const player = new Vector3(g.p.x, g.p.y, -g.p.z)
    const camera = new PerspectiveCamera(49, 16 / 9, 0.08, 160)
    battleCamera(camera, player, g, true, false, 1 / 60)
    const pitch = camera.rotation.x
    b.age++
    battleCamera(camera, player, g, false, false, 1 / 60)
    assert.ok(Math.abs(camera.rotation.x - pitch) < 0.03, level)
  }
})

test('portrait framing keeps the pilot on screen at both sides of the dome', () => {
  for (const level of levels) {
    for (const x of [-12, 12]) {
      const g = duel(level, x, 1)
      g.boss.age = 101
      const pilot = new Vector3(g.p.x, g.p.y, -g.p.z)
      for (const still of [false, true]) {
        const camera = new PerspectiveCamera(76, 390 / 844, 0.08, 160)
        battleCamera(camera, pilot, g, true, still, 1 / 60, true)
        camera.updateMatrixWorld()
        const v = pilot.clone().project(camera)
        assert.ok(Math.abs(v.x) < 0.8 && Math.abs(v.y) < 0.8, level + ' ' + v.toArray())
      }
    }
  }
})
