import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { courses, levels } from '../src/levels.ts'
import { Game } from '../src/sim.ts'
import { WallClaws } from '../src/wall-claws.ts'

// Exercise the actual batch transforms with indexed proxies, without
// loading a renderer, textures or the rest of the enemy pool.
function rig(g: Game) {
  const root = new T.Group()
  const parts = Array.from({ length: 7 }, () => new T.BoxGeometry())
  const claws = new WallClaws(root, parts, new T.MeshStandardMaterial())
  const batch = root.children[0] as T.BatchedMesh
  function pose(z: number, reduced = false, low = false) {
    g.p.z = z
    g.chase.z = z - 22
    claws.update(g, reduced, low)
    const blades: T.Matrix4[] = []
    let sparks = 0
    for (let i = 0; i < batch.instanceCount; i++) {
      if (!batch.getVisibleAt(i)) continue
      const part = batch.getGeometryIdAt(i)
      if (part === 0) blades.push(batch.getMatrixAt(i, new T.Matrix4()))
      if (part === 5) sparks++
    }
    return { blades, sparks }
  }
  return { batch, pose }
}

test('Memory Wall reaches line up with open gaps and clear even a late jump', () => {
  for (const id of levels) {
    for (const c of courses[id].chases) {
      const g = new Game(id)
      g.chase.active = c
      const { pose, batch } = rig(g)
      const decks = g.course.terrain.filter((s) => s.z > c.z && s.z < c.end)
      assert.equal(c.grips.length, decks.length - 1)
      for (const [i, grip] of c.grips.entries()) {
        // The thickest wrist cap reaches 1.59 m each side of its hinge.
        assert.ok(grip.z - decks[i].z - decks[i].d! / 2 > 1.6, id)
        assert.ok(decks[i + 1].z - decks[i + 1].d! / 2 - grip.z > 1.6, id)
        for (const reduced of [false, true]) {
          for (const low of [false, true]) {
            const { blades, sparks } = pose(grip.z, reduced, low)
            const cutting = blades.filter((m) => Math.abs(m.elements[14] + grip.z) < 0.001)
            assert.equal(cutting.length, grip.side ? 2 : 4, id)
            assert.equal(sparks > 0, !reduced && !low)
            for (const m of cutting) {
              // Check the carapace crest, not just the tip of the tooth.
              const top = new T.Vector3(2.31, 1.76, 0).applyMatrix4(m)
              assert.ok(top.y < c.y, id)
              if (grip.side) assert.equal(Math.sign(m.elements[12] - c.x), grip.side)
            }
          }
        }
      }
      g.chase.active = undefined
      pose(c.end)
      assert.ok(!batch.visible)
    }
  }
})

test('paired claws follow the player across a gap without crossing or breaking the deck plane', () => {
  const g = new Game('blackwell')
  const c = g.course.chases[0]
  g.chase.active = c
  const { pose } = rig(g)
  const gap = c.grips.at(-1)!
  for (const x of [-4, 4]) {
    g.p.x = c.x + x
    for (let i = -16; i <= 10; i++) {
      const { blades } = pose(gap.z + i / 10)
      const tips = blades.map((m) => new T.Vector3(4.73, 0.06, 0).applyMatrix4(m))
      assert.equal(tips.length, 4)
      assert.ok(Math.max(tips[0].x, tips[1].x) < Math.min(tips[2].x, tips[3].x))
      if (i === 0) assert.ok(tips.every((p) => Math.sign(p.x - c.x) === Math.sign(x)))
      for (const m of blades) {
        assert.ok(new T.Vector3(2.31, 1.76, 0).applyMatrix4(m).y < c.y)
      }
    }
  }
})

test('the last pair squeeze the live beam and release on a real trip', () => {
  const g = new Game('tesla')
  const c = g.course.chases[0]
  const beam = c.terminal
  assert.ok(g.course.beams!.includes(beam))
  g.chase.active = c
  const { pose } = rig(g)
  const opening = () => {
    const { blades } = pose(beam.z)
    const tips = blades.map((m) => new T.Vector3(4.68, 0.06, 0).applyMatrix4(m))
    assert.equal(tips.length, 4)
    for (const tip of tips) assert.ok(Math.abs(tip.x - c.x) > beam.width / 2)
    return tips[0].distanceTo(tips[1])
  }
  g.tick = 210 - beam.phase
  assert.ok(opening() > 3)
  g.tick = 322 - beam.phase
  // The pointed end must rise clear of the last deck before moving
  // inboard to touch the posts. Check both docking and withdrawal.
  const deck = g.course.terrain.find((s) => s.z < beam.z && s.z + s.d! / 2 > beam.z)!
  for (let i = -90; i < 40; i++) {
    const { blades } = pose(beam.z + i / 10)
    for (const m of blades) {
      const tip = new T.Vector3(4.73, 0.06, 0).applyMatrix4(m)
      assert.ok(Math.abs(tip.x - deck.x) > deck.w! / 2 || tip.y > deck.y)
    }
  }
  assert.ok(opening() < 0.6)
  g.p = { x: beam.x, y: beam.y, z: beam.z }
  g.encounters.hazards.touch(g, beam.y)
  g.chase.step(g)
  assert.equal(g.chase.shortedAt, g.tick)
  g.tick += 7
  const releasing = opening()
  assert.ok(releasing > 0.6 && releasing < 3)
  g.tick += 7
  assert.ok(opening() > 3)
})
