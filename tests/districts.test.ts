import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Box3, Matrix4, Mesh, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { levels } from '../src/levels.ts'
import { Game } from '../src/sim.ts'
import { machines, onSilicon, pours, workstations } from '../src/workstations.ts'

async function kit(name: string) {
  const data = readFileSync(new URL('../public/' + name + '.glb', import.meta.url))
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const { scene } = await loader.parseAsync(new Uint8Array(data).buffer, '')
  scene.updateMatrixWorld(true)
  return (part: string) => {
    const meshes = scene.getObjectByName(part)?.getObjectsByProperty('isMesh', true)
    assert.equal(meshes?.length, 1, part)
    const [mesh] = meshes
    assert.ok(mesh instanceof Mesh)
    const { color, normal, position } = mesh.geometry.attributes
    assert.equal(color.count, position.count)
    assert.equal(normal.count, position.count)
    return new Box3().setFromObject(mesh)
  }
}

// Include the side routes, full ferry strokes and fully expanded pulse pads.
// Test the actual compressed art against a column above and below each deck.
function clear(game: Game, bounds: Box3, poses: Matrix4[]) {
  const { course: c, level } = game
  const decks = [...c.terrain, ...c.lifts(0)]
  for (const pose of poses) {
    assert.ok(pose.elements.every(Number.isFinite))
    const { min, max } = bounds.clone().applyMatrix4(pose)
    for (const q of decks) {
      const x = q.travel?.center ?? q.x
      const w = (q.full?.w ?? q.w ?? 2 * q.r) / 2 + (q.travel?.range ?? 0)
      const d = (q.full?.d ?? q.d ?? 2 * q.r) / 2
      const gap = Math.max(x - w - max.x, min.x - x - w, -q.z - d - max.z, min.z + q.z - d)
      assert.ok(gap > 1.3, level + ' at ' + -pose.elements[14] + ' leaves ' + gap + ' beside ' + q.id)
    }
  }
}

test('the industrial bays clear every route and continue through the final approach', async () => {
  const part = await kit('silicon')
  const districts = levels.filter(onSilicon)
  assert.equal(districts.length, 9)
  for (const level of districts) {
    const game = new Game(level)
    const poses = workstations(game)
    const { arena, tunnel, finish } = game.course
    const points = poses.map((p) => -p.elements[14])
    clear(game, part(machines[level].part), poses)
    // Tunnels have their own enclosure. Ada ends inside Mirage’s vault.
    for (let z = 60; z < arena.z - 52; z += 10) {
      if (tunnel && z > tunnel.entry.z - 12 && z < tunnel.end + 9) continue
      assert.ok(
        points.some((at) => Math.abs(at - z) < 48),
        level + ' at ' + z,
      )
    }
    if (level !== 'ada') assert.equal(points.filter((z) => z > finish).length, 2)
  }
  for (const name of ['Escapement', 'Ram']) {
    const box = part(name)
    assert.ok(box.getSize(new Vector3()).length() > 2)
    assert.ok(box.containsPoint(new Vector3()))
  }
})

test('Ampere has room for the presses on both sides of the route all the way through Firehawk', async () => {
  const game = new Game('ampere')
  const part = await kit('carriers')
  const poses = pours.map(([x, y, z]) =>
    new Matrix4().makeRotationY(x < 0 ? Math.PI : 0).setPosition(x, y, -z),
  )
  clear(game, part('Caster'), poses)
  for (let z = 61; z < game.course.chases[0].end; z += 10) {
    assert.ok(
      pours.some(([, , at]) => Math.abs(at - z) < 44),
      'gap at ' + z,
    )
  }
})
