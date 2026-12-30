import assert from 'node:assert/strict'
import test from 'node:test'
import { Group, InstancedMesh, Mesh, type PlaneGeometry, type ShaderMaterial } from 'three'
import { shock } from '../src/chase.ts'
import { Game } from '../src/sim.ts'
import { WallBolts } from '../src/wall-bolts.ts'

test('Tesla’s first bolt marks its landing zone with reduced motion and clears on contact or reset', () => {
  for (const reduced of [false, true]) {
    const g = new Game('tesla')
    const [run] = g.course.chases
    g.p = { x: run.x, y: run.y, z: run.z }
    g.land(run.start)
    g.chase.step(g)
    const [first] = run.shots
    const root = new Group()
    const bolts = new WallBolts(root)
    const sparks = root.children.find((o) => o instanceof InstancedMesh)!
    const markers = (distance: number) => {
      g.p.z = first.z - distance
      g.chase.z = g.p.z - 10
      bolts.update(g, g.p.z, reduced, false)
      return root.children.filter(
        (o): o is Mesh<PlaneGeometry, ShaderMaterial> =>
          o instanceof Mesh && o.visible && o.position.z === -first.z,
      )
    }
    assert.equal(markers(shock.warning + 0.1).length, 0)
    const warnings = markers(shock.warning - 0.1)
    assert.deepEqual(
      warnings.map((m) => m.position.x),
      [first.x],
    )
    assert.ok(warnings.every((m) => m.geometry.parameters.width === 2 * shock.radius))
    assert.ok(warnings.every((m) => m.material.uniforms.remaining.value > 0))
    assert.ok(!sparks.visible)
    markers(shock.descent - 1)
    assert.equal(sparks.visible, !reduced)
    const impacts = markers(shock.impact)
    assert.equal(impacts.length, 1)
    assert.ok(impacts.every((m) => m.material.uniforms.remaining.value === 0))
    g.encounters.hazards.tripped.add(first)
    assert.equal(markers(0).length, 0)
    g.chase.reset()
    bolts.update(g, g.p.z, reduced, false)
    assert.ok(root.children.every((o) => !o.visible))
  }
})
