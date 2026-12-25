import test from 'node:test'
import assert from 'node:assert/strict'
import { Matrix4, Vector3 } from 'three'
import { follower, pose } from '../src/motion.ts'
import { regroup } from '../src/rescue.ts'
import { Game, slot } from '../src/sim.ts'
import { closeRanks, ThreadReactions } from '../src/thread-motion.ts'

function edgeLanding() {
  const g = new Game()
  g.tick = 100
  g.lanes = 32
  const matrices = new Float32Array(62 * 16)
  for (let n = 1; n < g.lanes; n++) {
    const d = slot(n, 0)
    new Matrix4()
      .makeScale(0.73, 0.73, 0.73)
      .setPosition(g.p.x + d.x + 0.2, 0.56, -g.p.z - d.z)
      .toArray(matrices, (n - 1) * 16)
  }
  const pack = new ThreadReactions()
  pack.observe(g, matrices, false)
  g.tick += 2
  g.checkFormation((x) => x > g.p.x - 2.1)
  pack.observe(g, matrices, false)
  return { g, pack, matrices }
}

test('the six lost threads tumble from their own rendered positions with distinct impulses', () => {
  const { g, pack, matrices } = edgeLanding()
  assert.equal(g.fallen.length, 6)
  const flight = g.fallen.map((q) => {
    const start = pack.tumble(q, g.tick)!
    const offset = (q.lane! - 1) * 16 + 12
    assert.deepEqual([start.x, start.y, start.z], [...matrices.slice(offset, offset + 3)])
    assert.equal(pack.tumble(q, g.tick + 89)!.size, 0)
    return pack.tumble(q, g.tick + 24)!
  })
  assert.ok(new Set(flight.map((f) => f.y.toFixed(2))).size >= 5)
  assert.ok(flight.some((f) => f.pitch < 0) && flight.some((f) => f.pitch > 0))
})

test('the remaining threads keep their identities as neighbors flinch and the back row fills gaps', () => {
  const { g, pack } = edgeLanding()
  const lost = g.fallen.map((q) => q.lane!)
  const origins = closeRanks(g.lanes, lost)
  const survivors = Array.from({ length: 31 }, (_, i) => i + 1).filter((n) => !lost.includes(n))
  assert.deepEqual(
    origins.slice(1).sort((a, b) => a - b),
    survivors,
  )
  assert.equal(origins[6], 30)
  const m = pose(1, 12, 0, 0, 0, 2, 2, 1, 1, 2)
  const response = (n: number) => {
    const d = slot(n, 0)
    const f = follower(n, 1, 0, m, 1, 1)
    const before = { ...f }
    pack.recoil(n, g, d, f)
    return { f, d, before }
  }
  assert.deepEqual(response(6).d, slot(30, 0))
  g.tick += 22
  const neighbor = response(4)
  assert.ok(neighbor.f.y > neighbor.before.y && neighbor.f.cheer < 0)
  const far = response(7)
  assert.equal(far.f.y, far.before.y)
  g.tick += 58
  const settled = response(6)
  assert.deepEqual(settled.d, slot(6, 0))
  assert.deepEqual(settled.f, settled.before)
})

test('rescued threads depart from the last visible ring and arrive at different times', () => {
  const g = new Game()
  const pack = new ThreadReactions()
  g.tick = 100
  g.lanes = 4
  const group = { ...g.p, origin: { ...g.p }, count: 2, tick: 20, until: 720 }
  g.loose = [group]
  const matrices = new Float32Array(62 * 16)
  pack.observe(g, matrices, false)
  pack.bundle(group, 3)
  for (let n = 3; n < 5; n++) new Matrix4().setPosition(n, 1, 2).toArray(matrices, n * 16)
  g.tick += 2
  regroup(g)
  pack.observe(g, matrices, false)
  matrices.fill(0)
  assert.equal(g.lanes, 6)
  assert.equal(pack.rescue(3, g.tick), undefined)
  assert.deepEqual(pack.rescue(4, g.tick), { start: new Vector3(3, 1, 2), u: 0 })
  assert.deepEqual(pack.rescue(5, g.tick), { start: new Vector3(4, 1, 2), u: 0 })
  assert.ok(pack.rescue(4, g.tick + 21)!.u > pack.rescue(5, g.tick + 21)!.u)
  assert.equal(pack.rescue(4, g.tick + 42), undefined)
  g.tick = 0
  pack.observe(g, matrices, false)
  assert.equal(pack.rescue(5, g.tick), undefined)
})

test('only the nearby wing dodges a patrol and turning off the scan clears its reaction', () => {
  const g = new Game('tesla')
  const pack = new ThreadReactions()
  const matrices = new Float32Array(62 * 16)
  const patrol = g.encounters.bots[0]
  const right = slot(7, 0)
  Object.assign(patrol.p, { x: g.p.x + right.x + 0.6, y: g.p.y, z: g.p.z + right.z + 1 })
  const m = pose(1, 12, 0, 0, 0, 2, 2, 1, 1, 2)
  const flight = (n: number) => follower(n, 1, 0, m, 1, 1)
  const dodging = (n: number) => {
    const f = flight(n)
    const d = slot(n, 0)
    pack.dodge(g, d, f)
    assert.deepEqual(d, slot(n, 0))
    return f
  }
  pack.observe(g, matrices, true)
  assert.ok(dodging(7).x < flight(7).x)
  assert.deepEqual(dodging(8), flight(8))
  pack.observe(g, matrices, false)
  assert.deepEqual(dodging(7), flight(7))
})
