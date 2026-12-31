import { rehearsal } from './encounter-fixture.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { CacheMisses } from '../src/cache-misses.ts'
import { diveTicks, spawn, type Foe } from '../src/foes.ts'
import { Game } from '../src/sim.ts'

// Use indexed stand-ins for the seven sculpted parts so the actual batch,
// pose and draw ranges can be exercised without a browser or asset loader.
function rig(g: Game) {
  const root = new T.Group()
  const parts = Array.from({ length: 7 }, () => new T.BoxGeometry())
  const misses = new CacheMisses(root, parts, new T.MeshStandardMaterial())
  const batch = root.children.find((o): o is T.BatchedMesh => o instanceof T.BatchedMesh)!
  const signals = root.children.find(
    (o): o is T.InstancedMesh => o instanceof T.InstancedMesh && o.material instanceof T.ShaderMaterial,
  )!
  const center = (slot: number) => {
    const pose = new T.Matrix4()
    batch.getMatrixAt(slot, pose)
    return new T.Vector3().setFromMatrixPosition(pose)
  }
  function draw(foes: Foe[], reduced = false, low = false) {
    misses.begin()
    for (const f of foes) misses.draw(g, f, reduced, low)
    misses.finish()
  }
  return { batch, signals, center, draw }
}

test('returning gate escorts share a post without merging or leaving stale parts behind', () => {
  const g = rehearsal('kepler')
  const gate = g.course.syncs[0]
  g.tick = 100
  g.p = { x: gate.x, y: gate.y, z: gate.z - 9 }
  const { batch, center, draw } = rig(g)
  for (const side of [-1, 1]) {
    const pair = g.encounters.foes.list.filter(
      (f) => f.spec.wave === gate.id && f.flight && side * f.flight.slot > 0 && side * f.flight.origin.x > 0,
    )
    assert.equal(pair.length, 2)
    for (const f of pair) {
      f.flight!.gate = gate
      f.p = { x: gate.x + side * (gate.width / 2 - 1.4), y: gate.y + 1.65, z: gate.z - 2.5 }
      f.set('windup', g.tick - 8)
    }
    for (const reduced of [false, true]) {
      draw(pair, reduced)
      // The first four parts are the shell, eye and two jaws.
      assert.ok(center(4).y - center(0).y > 1.75)
      assert.notEqual(batch.getGeometryIdAt(0), batch.getGeometryIdAt(4))
      draw([pair[1]], reduced)
      assert.ok(batch.getVisibleAt(2))
      assert.ok(!batch.getVisibleAt(3) && !batch.getVisibleAt(6))
    }
  }
  draw([])
  assert.ok(!batch.visible)
})

test('a crossing snapper vaults the leader and returns to the exact hit point for a sweep', () => {
  const g = new Game('volta')
  const origin = { ...g.p, kind: 'miss' as const, z: 30 }
  const [captain, jaw] = spawn(origin)
  g.encounters.foes.list = [captain, jaw]
  g.tick = 150
  jaw.set('charge', g.tick - diveTicks / 2)
  jaw.p = { ...captain.p }
  jaw.flight!.mark.x = captain.flight!.mark.x + 2
  g.p = { ...jaw.p, z: jaw.p.z - 10 }
  const position = { ...jaw.p }
  const { center, draw, signals } = rig(g)
  draw([captain, jaw])
  assert.ok(center(3).y > center(0).y + 1.8)
  assert.ok(signals.visible)
  g.p = { x: position.x + 4.19, y: position.y - 0.8, z: position.z + 2.69 }
  const expected = new T.Vector3(position.x, position.y, -position.z)
  for (const reduced of [false, true]) {
    for (const low of [false, true]) {
      draw([jaw], reduced, low)
      assert.ok(center(0).distanceTo(expected) < 0.0001)
      assert.equal(signals.visible, !reduced && !low)
      assert.deepEqual(jaw.p, position)
    }
  }
})

test('one interception sends the two escorts in different directions and clears the batch on a seek', () => {
  const g = new Game('volta')
  const [, , jaw, , skate] = spawn({ ...g.p, kind: 'miss' })
  const { batch, center, draw, signals } = rig(g)
  for (const f of [jaw, skate]) {
    f.p = { ...g.p, y: g.p.y + 1.35 }
    f.burstAt = 100
  }
  g.tick = 114
  draw([jaw, skate])
  const jawAt = center(0)
  assert.ok(jawAt.y > center(3).y + 0.8)
  assert.ok(center(3).x > jawAt.x + 1.5)
  assert.equal(signals.count, 4)
  draw([jaw, skate], false, true)
  assert.equal(signals.count, 2)
  draw([jaw, skate], true)
  assert.ok(!batch.visible && !signals.visible)
  g.tick = 145
  draw([jaw, skate], false, true)
  assert.ok(!batch.visible)
  g.tick = 114
  draw([jaw, skate])
  assert.ok(center(0).equals(jawAt))
})
