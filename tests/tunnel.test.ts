import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3 } from 'three'
import { Game } from '../src/sim.ts'
import { HZ, speed } from '../src/course.ts'
import { blockerX, blockerY } from '../src/hazards.ts'
import { aperture, bank, center, gateFor, openings, passage, radius } from '../src/tunnel.ts'
import { tunnelCamera } from '../src/motion-camera.ts'
import { frames } from './routes.ts'
import { decode } from './pilot/tape.ts'
import clears from './pilot/clears.json' with { type: 'json' }

test('diagonals bank as far as cardinal gates and releasing both axes centers 07', () => {
  for (const [name, dir] of Object.entries(openings))
    assert.ok(Math.abs(Math.hypot(dir.x, dir.y) - (name === 'center' ? 0 : 1)) < 1e-9)
})

function launch(level: 'volta' | 'maxwell' | 'turing' | 'blackwell') {
  const g = new Game(level)
  g.anchor = { ...g.course.tunnel!.entry }
  g.recover()
  g.step({ z: 1 })
  assert.ok(g.tunnel)
  return g
}

// Approach each mouth from spawn. Replay the complete mint line by hand
// without asking the simulation to select the correct input at each gate.
for (const [level, script, count] of [
  ['volta', '510 a,270', 4],
  ['maxwell', '480 s,270 w,120', 5],
  ['turing', '210 s,240,120 w,120 ds,120 aw,120', 6],
  ['blackwell', '168 a,120 w,120 d,120 s,120 a,96', 5],
] as const) {
  test(level + ' follows the bends without input and gives at least a second per dodge', () => {
    const g = new Game(level)
    const tube = g.course.tunnel!
    const { entry, walls, end } = tube
    g.anchor = { ...entry }
    g.recover()
    g.step({ z: 1 })
    assert.equal(tube.name, 'NVLink')
    assert.equal(tube.speed, level === 'blackwell' ? 30 : 24)
    const straight = { x: entry.x, y: entry.y + radius }
    assert.deepEqual(center(tube, entry.z), straight)
    assert.deepEqual(center(tube, end), straight)
    let last = entry.z
    for (const wall of walls) {
      assert.ok((wall.z - last) / tube.speed >= 1)
      last = wall.z
    }
    let maxTurn = 0,
      high = 0,
      low = 0
    for (let n = 0; n < 9 * HZ && g.p.z < walls.at(-1)!.z; n++) {
      g.step()
      if (g.p.z < entry.z + 14) continue
      const axis = center(tube, g.p.z)
      maxTurn = Math.max(maxTurn, Math.abs(axis.x - entry.x))
      high = Math.max(high, axis.y - straight.y)
      low = Math.min(low, axis.y - straight.y)
      assert.ok(Math.abs(g.p.x - axis.x) < 1e-6)
      assert.ok(Math.abs(g.p.y + 0.8 - axis.y) < 1e-6)
    }
    assert.ok(maxTurn > 4)
    assert.ok(high - low > (level === 'turing' || level === 'maxwell' ? radius : 2 * radius))
    if (level === 'maxwell') assert.ok(low < -radius)
    assert.equal(g.tunnel?.hits, count - walls.filter((w) => w.opening === 'center').length)
  })

  test(level + ' keeps the pilot and gate arrows in frame on steep approaches', () => {
    const tube = new Game(level).course.tunnel!
    for (const reduced of [false, true]) {
      const camera = new PerspectiveCamera(reduced ? 49 : 60, 1.6, 0.08, 160)
      for (const wall of tube.walls) {
        const gate = center(tube, wall.z)
        const dir = aperture(wall)
        const arrow = new Vector3(gate.x + dir.x, gate.y + dir.y, -wall.z)
        for (let z = wall.z - (level === 'turing' ? 24 : 16); z <= wall.z; z++) {
          const axis = center(tube, z)
          for (const sign of [-1, 1]) {
            const p = new Vector3(axis.x + sign * 3.25, axis.y - 0.8 + sign * 3.25, -z)
            tunnelCamera(camera, p, tube, reduced)
            camera.updateMatrixWorld()
            if (reduced || level === 'turing') assert.equal(camera.rotation.z, 0)
            const pilot = p
              .clone()
              .add(new Vector3(0, 0.8, 0))
              .project(camera)
            assert.ok(Math.abs(pilot.x) < 0.8 && pilot.y > -0.5 && pilot.y < 0.7)
            const cue = arrow.clone().project(camera)
            assert.ok(Math.abs(cue.x) < 0.9 && Math.abs(cue.y) < 0.9)
            // The camera must see through the bend without crossing a rib.
            for (let i = 1; i < 10; i++) {
              const sight = camera.position.clone().lerp(arrow, i / 10)
              const at = center(tube, -sight.z)
              const clearance = level === 'blackwell' ? 7.5 : radius - 0.5
              assert.ok(Math.hypot(sight.x - at.x, sight.y - at.y) < clearance)
              if (level === 'turing') {
                const slot = aperture(wall, z)
                const live = camera.position
                  .clone()
                  .lerp(new Vector3(gate.x + slot.x, gate.y + slot.y, -wall.z), i / 10)
                assert.ok(Math.hypot(live.x - at.x, live.y - at.y) < clearance)
              }
            }
          }
        }
      }
    }
  })

  test(level + ' crosses the tunnel and returns control on a new checkpoint', () => {
    const g = new Game(level)
    const tube = g.course.tunnel!
    for (const input of decode(clears[level].tape)) {
      g.step(input)
      if (g.tunnel) break
    }
    assert.ok(g.tunnel)
    const start = g.tick
    let dodges = 0
    for (const action of frames(script)) {
      g.step(action)
      for (const event of g.events) {
        if (event.type === 'dodge') dodges++
        if (event.type !== 'exit') continue
        assert.equal(dodges, count)
        assert.equal(event.value, count)
        assert.equal(g.tick - start, ((tube.end - tube.entry.z) * HZ) / tube.speed)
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

test('up-left clears a wide gate, misses a low door and lines up a corner', () => {
  const axis = { x: 0, y: 0 }
  const p = { x: -bank * Math.SQRT1_2, y: bank * Math.SQRT1_2 - 0.8, z: 0 }
  const walls = (level: 'volta' | 'maxwell' | 'turing') => new Game(level).course.tunnel!.walls
  assert.equal(passage(p, axis, walls('volta')[2]), 'mint')
  assert.equal(passage(p, axis, walls('maxwell')[0]), undefined)
  const corner = walls('turing')[5]
  assert.equal(passage(p, axis, corner), 'mint')
  assert.equal(passage({ ...p, x: 0 }, axis, corner), undefined)
})

test('Volta carries a held bank up the winding and rewards a deliberate release', () => {
  for (const release of [true, false]) {
    const g = launch('volta')
    const run = g.tunnel!
    const heights: number[] = []
    while (g.tunnel && g.tick < 8 * HZ) {
      g.step({ x: release && run.next === 3 ? 0 : -0.62 })
      if (g.events.some((e) => e.type === 'dodge')) heights.push(g.p.y + 0.8 - center(run.tube, g.p.z).y)
    }
    assert.ok(heights[0] < 0.1 && heights[1] > 2.5 && heights[2] < 0.1)
    assert.equal(run.hits, release ? 0 : 1)
    assert.equal(run.copies, 0)
  }
})

test('Maxwell lines up three low bulkheads and gives the crew a level, dry flight between them', () => {
  const g = launch('maxwell')
  const run = g.tunnel!
  const { walls } = run.tube
  const first = walls[0].z
  const low = center(run.tube, first)
  for (const wall of walls.slice(0, 3)) {
    assert.deepEqual(center(run.tube, wall.z), low)
    assert.equal(aperture(wall, first).y, -bank)
    assert.ok(aperture(wall, first - 13.5).y > -bank + 0.8)
  }
  while (g.p.z < walls[2].z && g.tick < HZ * 5) {
    g.step({ z: -0.64 })
    if (g.p.z >= first && g.p.z < walls[2].z) {
      assert.equal(g.p.x, low.x)
      assert.ok(Math.abs(g.p.y - (low.y - bank - 0.8)) < 1e-6)
      assert.ok(g.p.y > -5.5)
    }
  }
  assert.equal(run.next, 3)
  assert.equal(run.hits, 0)
})

test('Turing rotates the iris onto the predicted mark even on the two hands-off crossings', () => {
  const g = launch('turing')
  const run = g.tunnel!
  for (const wall of run.tube.walls) {
    const before = aperture(wall, wall.z - 20)
    const hit = aperture(wall)
    assert.ok(Math.hypot(before.x - hit.x, before.y - hit.y) > wall.portRadius)
    assert.deepEqual(aperture(wall, wall.z + 0.25), hit)
  }
  for (const input of frames('210 s,240,120 w,120 ds,120 aw,120')) g.step({ ...input, yaw: Math.PI * 0.83 })
  assert.equal(run.hits, 0)
  assert.equal(run.next, 6)
})

test('Turing breaks the iris at contact, drains threads once and resets on a clean gate', () => {
  const g = launch('turing')
  const run = g.tunnel!
  g.lanes = g.awake = 12
  for (let i = 0; i < 210; i++) g.step({ x: 1 })
  assert.deepEqual(run.impact, { tick: g.tick, x: bank, y: 0 })
  assert.deepEqual(g.events, [{ type: 'crash', value: 4 }])
  assert.equal(g.lanes, 8)
  const contact = { ...run.impact }
  for (let i = 0; i < 119; i++) g.step()
  assert.deepEqual(run.impact, contact)
  g.step()
  assert.equal(run.impact, undefined)
  assert.deepEqual(g.events, [{ type: 'dodge', value: 2 }])
  assert.equal(run.hits, 1)
  assert.equal(g.lanes, 8)
})

test('Turing still shatters the iris with armor or only the last thread left', () => {
  for (const armored of [true, false]) {
    const g = launch('turing')
    g.lanes = g.awake = armored ? 8 : 1
    for (let i = 0; i < 209; i++) g.step()
    if (armored) g.encounters.activate(g, 'mega')
    g.step()
    assert.ok(g.tunnel!.impact)
    assert.deepEqual(g.events, [{ type: armored ? 'shield' : 'crash', value: 0 }])
    assert.equal(g.lanes, armored ? 8 : 1)
    g.recover()
    g.step({ z: 1 })
    assert.ok(g.tunnel)
    assert.equal(g.tunnel.impact, undefined)
  }
})

test('the fastest coil and harbor lines need only one change of steering', () => {
  for (const level of ['volta', 'maxwell'] as const) {
    const g = launch(level)
    const run = g.tunnel!
    while (g.tunnel && g.tick < HZ * 8) {
      const release = level === 'volta' && run.packet === 4
      const x = level === 'maxwell' && run.next < 3 ? 1 : -1
      g.step({ x: release ? 0 : x, z: release ? 0 : -x, jump: run.loaded && !run.armed })
    }
    assert.equal(run.copies, run.tube.walls.length)
    assert.equal(run.hits, 0)
    assert.equal(g.ground, run.tube.exit.id)
  }
})

test('Blackwell lets every gold line return to mint, including the switch after a miss', () => {
  for (let mask = 0; mask < 32; mask++) {
    const g = launch('blackwell')
    const run = g.tunnel!
    let gold = 0
    while (g.tunnel && g.tick < HZ * 8) {
      const wall = gateFor(run)
      if (!wall) {
        g.step()
        continue
      }
      const fast = mask & (1 << run.next)
      const dir = fast ? wall.packet : openings[wall.opening]
      const last = run.next
      g.step({ x: Math.sign(dir.x), z: Math.sign(dir.y) })
      if (last === run.next) continue
      if (fast) gold++
      const next = gateFor(run)
      if (next) assert.equal(next.opening !== run.tube.walls[run.next].opening, !!fast)
    }
    assert.equal(run.hits, 0)
    assert.equal(run.copies, gold)
    assert.equal(g.shared, gold >= 2 ? 4 : 0)
    assert.equal(g.ground, run.tube.exit.id)
  }
  const g = launch('blackwell')
  const run = g.tunnel!
  while (run.next === 0 && g.tick < HZ * 2) g.step({ x: 1, z: 1 })
  assert.equal(gateFor(run)?.opening, 'right')
  while (run.next === 1 && g.tick < HZ * 3) g.step()
  assert.equal(run.hits, 1)
  assert.equal(run.streak, 0)
  assert.equal(gateFor(run)?.opening, 'right')
  while (run.next === 2 && g.tick < HZ * 4) g.step({ x: 1 })
  assert.equal(run.hits, 1)
})

test('NVLink can chain five express ports without Jump and hands off to the next coil', () => {
  const g = new Game('blackwell')
  const tube = g.course.tunnel!
  assert.equal(tube.name, 'NVLink')
  g.anchor = { ...tube.entry }
  g.recover()
  g.step({ z: 1 })
  const run = g.tunnel!
  const boosts = []
  while (g.tunnel && g.tick < 8 * HZ) {
    const target = tube.walls[run.next]?.packet
    g.step(target ? { x: Math.sign(target.x), z: Math.sign(target.y) } : {})
    for (const e of g.events) {
      if (e.type === 'peerCopy') boosts.push(e.value)
      assert.notEqual(e.type, 'pickup')
    }
  }
  assert.deepEqual(boosts, [1, 2, 3, 4, 5])
  assert.equal(run.hits, 0)
  assert.equal(g.shared, 4)
  assert.ok(g.tick - run.start < HZ * 5.6)
  assert.equal(g.ground, tube.exit.id)
  for (let i = 0; i < 3 * HZ && g.anchor.id !== 'peak'; i++) g.step({ z: 1 })
  assert.equal(g.anchor.id, 'peak')
})

test('no steering hits every freight door exactly once, without killing 07 or stalling', () => {
  const g = launch('maxwell')
  g.lanes = 10
  const hits = []
  while (g.tunnel && g.tick < 1500) {
    const z = g.p.z
    g.step({ jump: true, gather: true })
    assert.ok(g.p.z > z)
    for (const e of g.events) if (e.type === 'crash') hits.push(e.value)
  }
  assert.deepEqual(hits, [4, 4, 1, 0, 0])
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
  hazards.touch(g)
  g.tick = 300 - beam.phase
  g.p.y += 1.4
  hazards.touch(g)
  assert.equal(g.lanes, 16)
  g.p.y = beam.y
  hazards.touch(g)
  hazards.touch(g)
  assert.equal(g.lanes, 12)
})

test('sweeping blocks ride the pistons, with a safe side and Thread Block protection', () => {
  for (const shield of [true, false]) {
    const g = new Game('pascal')
    const block = g.course.blockers!.find((q) => q.piston === 2)!
    g.tick = 1180
    g.lifts = g.course.lifts(g.tick)
    const y = blockerY(block, g)
    assert.ok(y > block.y + 4)
    const x = blockerX(block, g)
    g.p = { x: block.x, y, z: block.z }
    const hazards = g.encounters.hazards
    hazards.touch(g)
    assert.equal(g.lanes, 4)
    if (shield) g.encounters.activate(g, 'mega')
    g.p.x = x
    hazards.touch(g)
    assert.equal(g.lanes, shield ? 4 : 1)
  }
})
