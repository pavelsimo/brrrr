import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3 } from 'three'
import { Game } from '../src/sim.ts'
import { HZ, speed } from '../src/course.ts'
import { blockerX, blockerY } from '../src/hazards.ts'
import { bank, center, openings, passage, radius } from '../src/tunnel.ts'
import { tunnelCamera } from '../src/motion-camera.ts'
import { frames, volta } from './routes.ts'

test('diagonal ports and pickups use the same radial bank as cardinal gates', () => {
  for (const dir of Object.values(openings)) assert.ok(Math.abs(Math.hypot(dir.x, dir.y) - 1) < 1e-9)
})

// Play from spawn through the wing pads, then steer each gate without boosts.
const maxwell =
  '120 w,75 wdj,80 w,72 wajg,26 wg,84 wjdg,20 wg,94 wjg,30 wag,112 wdj,63 wag,63 wd,71 w,' +
  '210 d,135 s,135 a,135 w,135 d,121 w'
const turing =
  '113 w,9 wd,9 w,27 wd,9 w,9 wd,9 w,9 wd,18 w,18 wd,63 w,66 wj,36 wgb,26 w,63 wj,37 wgb,69 wa,135 w,18 wa,9 w,72 wa,9 w,9 wa,18 w,18 wa,20 w,95 wjg,15 wg,115 wjg,20 wg,135 wjd,75 wag,72 wd,72 wag,92 w,' +
  '210 s,120 w,120 d,120 a,120 ds,120 aw,121 w'
const blackwell =
  '289 w,95 wjg,95 wjg,85 wjg,154 wg,33 dg,103 wdj,57 wag,66 wa,70 w,' + '168 a,120 w,120 d,120 s,120 a,97 w'

for (const [level, script, count] of [
  ['volta', volta, 4],
  ['maxwell', maxwell, 5],
  ['turing', turing, 6],
  ['blackwell', blackwell, 5],
] as const) {
  test(level + ' follows the bends without input and gives at least a second per dodge', () => {
    const g = new Game(level)
    const tube = g.course.tunnel!
    const { entry, walls, end } = tube
    g.anchor = { ...entry }
    g.recover()
    g.step({ z: 1 })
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
    assert.ok(high - low > 2 * radius)
    if (level === 'turing' || level === 'maxwell') assert.ok(low < -radius)
    assert.equal(g.tunnel?.hits, count)
  })

  test(level + ' keeps the pilot and gate arrows in frame on steep approaches', () => {
    const tube = new Game(level).course.tunnel!
    for (const reduced of [false, true]) {
      const camera = new PerspectiveCamera(reduced ? 49 : 60, 1.6, 0.08, 160)
      for (const wall of tube.walls) {
        const gate = center(tube, wall.z)
        const dir = openings[wall.opening]
        const arrow = new Vector3(gate.x + dir.x * 3.25, gate.y + dir.y * 3.25, -wall.z)
        for (let z = wall.z - 16; z <= wall.z; z++) {
          const axis = center(tube, z)
          for (const sign of [-1, 1]) {
            const p = new Vector3(axis.x + sign * 3.25, axis.y - 0.8 + sign * 3.25, -z)
            tunnelCamera(camera, p, tube, reduced)
            camera.updateMatrixWorld()
            if (reduced) assert.equal(camera.rotation.z, 0)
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
              assert.ok(Math.hypot(sight.x - at.x, sight.y - at.y) < radius - 0.5)
            }
          }
        }
      }
    }
  })

  test(level + ' crosses the tunnel and returns control on a new checkpoint', () => {
    const g = new Game(level)
    const tube = g.course.tunnel!
    let start = 0,
      dodges = 0
    const seen = new Set(tube.walls.map((w) => w.opening))
    assert.equal(seen.size, level === 'turing' ? 6 : 4)
    for (const action of frames(script)) {
      g.step(action)
      for (const event of g.events) {
        if (event.type === 'tunnel') start = g.tick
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

test('the same diagonal clears a wide gate, clips a narrow port and lines up a corner', () => {
  const axis = { x: 0, y: 0 }
  const p = { x: bank, y: -bank - 0.8, z: 0 }
  const walls = (level: 'volta' | 'maxwell' | 'turing') => new Game(level).course.tunnel!.walls
  assert.equal(passage(p, axis, walls('volta')[2]), 'mint')
  assert.equal(passage(p, axis, walls('maxwell')[0]), undefined)
  const corner = walls('turing')[4]
  assert.equal(passage(p, axis, corner), 'mint')
  assert.equal(passage({ ...p, x: 0 }, axis, corner), undefined)
})

test('InfiniBand can chain five express ports without Jump and hands off to the next coil', () => {
  const g = new Game('blackwell')
  const tube = g.course.tunnel!
  assert.equal(tube.name, 'InfiniBand')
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
    const x = blockerX(block, g)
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
