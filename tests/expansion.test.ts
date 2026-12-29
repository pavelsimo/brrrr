import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/sim.ts'
import { HZ, speed, jump, gravity } from '../src/course.ts'
import { runout } from '../src/slides.ts'
import { frames, pascal, turing } from './routes.ts'

test('Kepler accelerates without forward input, Gather preserves slide speed, and ignoring the first bend drops 07', () => {
  const fast = new Game('kepler'),
    gathered = new Game('kepler'),
    slow = new Game('kepler')
  for (const g of [fast, gathered, slow]) {
    for (const action of frames('100 w')) g.step(action)
    assert.equal(g.ground, 'slide1')
    for (let i = 0; i < 60; i++) g.step({ gather: g === gathered, brake: g === slow })
    assert.equal(g.ground, 'slide1')
  }
  assert.deepEqual(gathered.p, fast.p)
  assert.deepEqual(gathered.v, fast.v)
  assert.ok(fast.p.z > slow.p.z + 1)
  assert.ok(fast.p.y < slow.p.y)
  while (fast.ground && fast.tick < 3 * HZ) fast.step()
  assert.equal(fast.ground, '')
  assert.ok(fast.p.z < fast.course.slides![0].end)
  while (!fast.ground && fast.tick < 5 * HZ) fast.step()
  assert.equal(fast.ground, 'runway')
  assert.equal(fast.p.y, fast.course.terrain[0].y)
})

test('Kepler patrols build from single crossings to pairs, end with a drone swarm, and leave the takeoffs clear', () => {
  const { slides, enemies } = new Game('kepler').course
  const crossings = slides!.map((s) => {
    const bots = enemies.filter((b) => b.z > s.z && b.z <= s.end)
    for (const bot of bots) {
      assert.equal(bot.kind, 'dropout')
      assert.ok(bot.z < s.end - runout)
    }
    return bots.length
  })
  assert.deepEqual(crossings, [1, 1, 2, 2, 1])
  assert.equal(enemies.filter((b) => b.kind === 'collector').length, 2)
  const last = slides!.at(-1)!
  const swarm = new Game('kepler').course.foes.find((f) => f.z > last.z && f.z <= last.end)
  assert.equal(swarm?.kind, 'miss')
})

test('a direct hit on the first Kepler slide costs four lanes once while sliding', () => {
  const g = new Game('kepler')
  let hits = 0
  for (const action of frames('220 w')) {
    const before = g.lanes
    g.step(action)
    if (g.events.some((e) => e.type === 'hit')) {
      assert.equal(g.ground, 'slide1')
      assert.equal(g.lanes, before - 4)
      hits++
    }
  }
  assert.equal(hits, 1)
})

test('Maxwell patrols stay on the moving freight platforms throughout the crossing', () => {
  const g = new Game('maxwell')
  const riders = g.encounters.bots.filter((b) => b.spec.platform)
  assert.equal(riders.length, 5)
  for (const wave of g.breakers.targets.filter((q) => q.lift >= 0))
    assert.ok(!riders.some((bot) => bot.spec.platform === g.lifts[wave.lift].id))
  for (let t = 1; t <= HZ * 6; t++) {
    g.step({ z: t === 1 ? 1 : 0 })
    for (const bot of riders) {
      const ferry = g.lifts.find((s) => s.id === bot.spec.platform)!
      assert.ok(Math.abs(bot.p.x - ferry.x) <= bot.spec.range + 0.001)
      assert.equal(bot.p.z, ferry.z)
    }
  }
})

test('standing, sideways and backward jumps on Pascal keep the normal jump height', () => {
  for (const id of ['piston0', 'ledge2']) {
    for (const dir of [{}, { x: 1 }, { z: -1 }]) {
      const g = new Game('pascal')
      g.tick = 300
      g.lifts = g.course.lifts(g.tick)
      const s = [...g.lifts, ...g.course.terrain].find((q) => q.id === id)!
      g.ground = id
      g.p = { x: s.x, y: s.y, z: s.z }
      g.step({ ...dir, jump: true, jumpHeld: true })
      assert.equal(g.v.y, jump - gravity / HZ)
      const start = g.p.y - g.v.y / HZ
      while (g.v.y > 0) g.step({ ...dir, jumpHeld: true })
      assert.ok(g.p.y - start <= jump ** 2 / (2 * gravity))
    }
  }
})

test('Pascal climbs one step at a time across the piston cycle', () => {
  for (let i = 0; i < 12; i++) {
    for (let t = 300; t < 600; t += 25) {
      const g = new Game('pascal')
      g.tick = t
      g.lifts = g.course.lifts(t)
      const s = g.lifts[i]
      const to = i === 11 ? 'dispatch' : i % 3 === 2 ? 'ledge' + i : 'piston' + (i + 1)
      const dest = [...g.lifts, ...g.course.terrain].find((q) => q.id === to)!
      g.ground = s.id
      g.p = { x: (s.x + dest.x) / 2, y: s.y, z: s.z + s.d! / 2 - 0.35 }
      g.v.z = speed
      g.step({ z: 1, jump: true, jumpHeld: true })
      const vote = g.landingVote
      assert.ok(vote && !vote.miss)
      assert.equal(vote.surface.id, to)
      for (let j = 0; j < HZ && !g.ground; j++) {
        g.step({ z: 1, jumpHeld: true })
        assert.ok(g.p.y - s.y < 6, s.id + ' launched too high at ' + t)
      }
      assert.equal(g.ground, to)
    }
  }
})

test('a rising Pascal lift catches 07 just before the jump peaks', () => {
  const g = new Game('pascal')
  // This delay makes the lift overtake the jump while 07 is still rising.
  for (const action of frames('120 w,72 waj,310,80 w,48 wj')) g.step(action)
  assert.ok(g.p.y > g.lifts[0].y)
  assert.ok(g.v.y > 0)
  g.step({ z: 1 })
  assert.equal(g.ground, 'piston0')
  for (let t = 0; t < HZ; t++) {
    g.step()
    assert.equal(g.p.y, g.lifts[0].y)
    assert.equal(g.ground, 'piston0')
  }
})

test('Pascal keeps a rider planted on the rim while the piston descends', () => {
  const g = new Game('pascal')
  g.tick = 640
  g.lifts = g.course.lifts(g.tick)
  const lift = g.lifts[0]
  g.ground = lift.id
  g.p = { x: lift.x + lift.w! / 2 + 0.18, y: lift.y, z: lift.z }
  for (let t = 0; t < HZ; t++) {
    g.step()
    assert.equal(g.ground, lift.id)
    assert.equal(g.p.y, g.lifts[0].y)
  }
})

test('short jumps cannot travel through the wide Pascal checkpoint platforms', () => {
  const g = new Game('pascal')
  for (const ledge of g.course.terrain.filter((s) => s.id.startsWith('ledge') || s.id === 'dispatch')) {
    const edge = ledge.z - ledge.d! / 2
    g.anchor = { ...ledge }
    g.tick = 1
    g.ground = ''
    // The jump peaks just below the lip. Holding forward must not lift us through it.
    g.p = { x: ledge.x, y: ledge.y - 0.52, z: edge - 0.5 }
    g.v = { x: 0, y: 5, z: 12 }
    for (let i = 0; i < 36; i++) {
      g.step({ z: 1 })
      assert.ok(g.p.z < edge, ledge.id)
      assert.equal(g.ground, '')
    }
    // A little more clearance on the same approach should land normally.
    g.p = { x: ledge.x, y: ledge.y - 0.32, z: edge - 0.5 }
    g.v = { x: 0, y: 5, z: 12 }
    for (let i = 0; i < 36; i++) g.step({ z: 1 })
    assert.equal(g.ground, ledge.id)
  }
})

test('Pascal carries a waiting player through an entire piston cycle', () => {
  const g = new Game('pascal')
  for (const action of frames(pascal)) {
    g.step(action)
    if (g.ground === 'piston0') break
  }
  const heights = []
  for (let t = 0; t < 420; t++) {
    g.step()
    assert.equal(g.ground, 'piston0')
    assert.equal(g.p.y, g.lifts[0].y)
    heights.push(g.p.y)
  }
  assert.ok(Math.max(...heights) - Math.min(...heights) > 4)
})

test('Turing retracts under an edge rider while the center stays safe', () => {
  const edge = new Game('turing'),
    center = new Game('turing')
  for (const action of frames(turing)) {
    edge.step(action)
    center.step(action)
    if (edge.ground === 'pulse0') break
  }
  for (const g of [edge, center]) {
    assert.equal(g.ground, 'pulse0')
    g.v = { x: 0, y: 0, z: 0 }
    g.p.x = g.lifts[0].x
    g.p.z = g.lifts[0].z
  }
  edge.p.x += edge.lifts[0].w! * 0.45
  for (let t = 0; t < 4 * HZ; t++) {
    edge.step()
    center.step()
    assert.equal(center.ground, 'pulse0')
  }
  assert.equal(edge.ground, 'runway')
})

test('Kepler accelerates down the ice and keeps the exit speed through takeoff', () => {
  const g = new Game('kepler')
  const s = g.course.slides![0]
  g.ground = s.id
  g.p = { x: s.endX, y: s.y - s.drop, z: s.end - runout }
  g.v.z = 16.4
  for (let i = 0; i < 24; i++) g.step({ z: 1 })
  assert.ok(g.v.z > 19)
  for (let i = 0; i < 12; i++) g.step({ z: 1, jump: i === 0, jumpHeld: true })
  assert.ok(g.v.z > 19 && !g.ground)
})
