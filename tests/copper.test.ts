import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Box3, Mesh } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { courses } from '../src/levels.ts'
import { roofGrate } from '../src/grating.ts'

test('the formation traces run on solid copper while grating decks keep their grille', () => {
  for (const id of ['buffer', 'byte', 'runout']) {
    const lid = courses.tesla.terrain.find((s) => s.id === id)!
    assert.equal(roofGrate('tesla', lid), 0)
  }
  const cover = courses.maxwell.terrain.find((s) => s.id === 'foundry')!
  assert.ok(roofGrate('maxwell', cover) > 0)
})

test('Tesla components decode as single painted meshes with their feet centred on the board', async () => {
  const data = readFileSync(new URL('../public/copper.glb', import.meta.url))
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const { scene } = await loader.parseAsync(new Uint8Array(data).buffer, '')
  scene.updateMatrixWorld(true)
  for (const name of ['HeatSink', 'Relay', 'Capacitor']) {
    const part = scene.getObjectByName(name)
    assert.ok(part, name)
    const meshes = part.getObjectsByProperty('isMesh', true)
    assert.equal(meshes.length, 1, name)
    const [mesh] = meshes
    assert.ok(mesh instanceof Mesh)
    const { position, normal, color } = mesh.geometry.attributes
    assert.equal(normal.count, position.count)
    assert.equal(color.count, position.count)
    // The light shader selects the mint lacquer by its green/red difference.
    let mint = 0
    for (let i = 0; i < color.count; i++) if (color.getY(i) - color.getX(i) > 0.78) mint++
    assert.ok(mint > 0 && mint < color.count, name)
    const { min, max } = new Box3().setFromObject(part)
    assert.ok(Math.abs(min.y) < 0.01 && max.y > 16, name)
    assert.ok(Math.abs(min.x + max.x) < 0.01 && Math.abs(min.z + max.z) < 0.25, name)
    assert.ok(max.x - min.x < 10 && max.z - min.z < 10, name)
  }
})
