import assert from 'node:assert/strict'
import test from 'node:test'
import { Group, Mesh, type PlaneGeometry, type ShaderMaterial, Vector3 } from 'three'
import { poison } from '../src/chase.ts'
import { Game } from '../src/sim.ts'
import { Venom } from '../src/venom.ts'

test('Stingwing marks both split targets, turns them into puddles on impact and clears them on contact', () => {
  for (const reduced of [false, true]) {
    const g = new Game('rubin')
    const [run] = g.course.chases
    const pair = run.shots.filter((q) => run.shots.some((r) => q !== r && q.z === r.z))
    assert.equal(pair.length, 2)
    g.chase.entryZ = run.z
    g.chase.destroyedZ = run.z - 11
    const root = new Group()
    const venom = new Venom(root)
    const mouth = new Vector3()
    const markers = (distance: number) => {
      venom.update(g, run, pair[0].z - distance, mouth, 0, reduced, reduced)
      return root.children.filter(
        (obj): obj is Mesh<PlaneGeometry, ShaderMaterial> =>
          obj instanceof Mesh && obj.visible && obj.position.z === -pair[0].z,
      )
    }
    assert.equal(markers(poison.warning + 0.1).length, 0)
    const warnings = markers(poison.warning - 0.1)
    assert.deepEqual(
      warnings.map((m) => m.position.x),
      pair.map((q) => q.x),
    )
    assert.ok(warnings.every((m) => m.material.uniforms.countdown.value > 0))
    const pools = markers(poison.impact)
    assert.equal(pools.length, 2)
    assert.ok(pools.every((m) => m.material.uniforms.countdown.value === 0))
    g.encounters.hazards.tripped.add(pair[0])
    assert.deepEqual(
      markers(0).map((m) => m.position.x),
      [pair[1].x],
    )
    assert.equal(markers(-4).length, 0)
  }
})
