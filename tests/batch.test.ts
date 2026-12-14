import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { bake, batch, roundedBox } from '../src/batch.ts'

test('indexed boxes retain every rounded face and normal, including clamped radii', () => {
  for (const [w, h, d, r] of [
    [4, 3, 5, 0.3],
    [0.19, 0.07, 0.12, 0.04],
  ]) {
    const expected = new RoundedBoxGeometry(w, h, d, 2, r)
    const indexed = roundedBox(w, h, d, r)
    assert.ok(indexed.attributes.position.count < expected.attributes.position.count / 4)
    const actual = indexed.toNonIndexed()
    for (const key of ['position', 'normal'])
      assert.deepEqual(actual.attributes[key].array, expected.attributes[key].array)
  }
})

test('baking decodes packed GLB vertices without modifying shared geometry', () => {
  const geo = new T.BufferGeometry()
  const data = new T.InterleavedBuffer(new Int16Array([0, 32767, 0, 0, 0, 32767]), 6)
  geo.setAttribute('position', new T.InterleavedBufferAttribute(data, 3, 0, true))
  geo.setAttribute('normal', new T.InterleavedBufferAttribute(data, 3, 3, true))
  const mesh = new T.Mesh(geo)
  mesh.position.set(1, 2, 3)
  const copy = bake(mesh)
  assert.deepEqual([...copy.attributes.position.array], [1, 3, 3])
  assert.deepEqual([...copy.attributes.normal.array], [0, 0, 1])
  assert.equal(geo.attributes.position.getX(0), 0)
})

test('course draw ranges follow the camera in both directions and retain intersecting edges', () => {
  const group = new T.Group()
  const material = new T.MeshBasicMaterial()
  for (const z of [-100, -20, -60]) {
    const box = new T.Mesh(new T.BoxGeometry(2, 2, 8), material)
    box.position.z = z
    group.add(box)
  }
  batch(group, 'course')
  assert.equal(group.children.length, 1)
  const mesh = group.children[0] as T.Mesh
  const camera = new T.PerspectiveCamera(60, 1, 1, 30)
  function range(z: number, reverse = false) {
    camera.position.z = z
    camera.rotation.y = reverse ? Math.PI : 0
    camera.updateMatrixWorld()
    const f = new T.Frustum().setFromProjectionMatrix(
      new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    return mesh.intersectsFrustum(f) ? { ...mesh.geometry.drawRange } : undefined
  }
  assert.deepEqual(range(0), { start: 0, count: 36 })
  assert.deepEqual(range(-68), { start: 72, count: 36 })
  assert.equal(range(-110), undefined)
  assert.deepEqual(range(-68, true), { start: 36, count: 36 })
  camera.far = 150
  camera.updateProjectionMatrix()
  assert.deepEqual(range(0), { start: 0, count: 108 })
})

test('face-based effects keep separate vertices in triangle order', () => {
  const group = new T.Group()
  const box = new T.BoxGeometry()
  group.add(new T.Mesh(box))
  batch(group, 'faces')
  const result = (group.children[0] as T.Mesh).geometry
  assert.equal(result.index, null)
  assert.deepEqual(result.attributes.position.array, box.toNonIndexed().attributes.position.array)
})
