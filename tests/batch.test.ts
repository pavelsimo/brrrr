import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { gantryLights } from '../src/lighting.ts'
import { bake, batch, roundedBox, Scenery, visibleInstances } from '../src/batch.ts'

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

test('course packing matches individual bakes and preserves live children in order', () => {
  const g = new Scenery()
  const mat = new T.MeshStandardMaterial()
  const geo = roundedBox(1.7, 2.2, 1.5, 0.1)
  const n = geo.attributes.position.count
  geo.setAttribute('ink', new T.BufferAttribute(new Int8Array(n).fill(-7), 1))
  geo.setAttribute('plate', new T.BufferAttribute(new Float32Array(n * 4).fill(0.7), 4))
  const parts = Array.from({ length: 4 }, (_, i) => {
    const mesh = new T.Mesh(
      g.template('rounded', () => geo),
      mat,
    )
    mesh.position.set(i * 0.73, 4.2, -3 - i)
    return mesh
  })
  parts[1].rotation.y = 0.7
  parts[2].scale.set(2, 1, 0.6)
  const child = new T.Group()
  const instances = new T.InstancedMesh(geo, mat, 2)
  const multi = new T.Mesh(geo, [mat])
  g.add(parts[0], child, parts[1], instances, parts[2], parts[3], multi)
  const expected = mergeGeometries(parts.map(bake))
  batch(g, 'course')
  assert.equal(g.templates.size, 0)
  assert.deepEqual(g.children.slice(0, 3), [child, instances, multi])
  for (const part of parts) assert.equal(part.parent, null)
  const actual = (g.children[3] as T.Mesh).geometry
  assert.deepEqual(actual.index!.array, expected.index!.array)
  for (const key of ['position', 'normal', 'plate', 'ink'])
    assert.deepEqual(actual.attributes[key].array, expected.attributes[key].array)
})

test('large scenery batches keep indices above 65535', () => {
  const g = new T.Group()
  const geo = new T.BoxGeometry(1, 1, 1, 8, 8, 8)
  const mat = new T.MeshBasicMaterial()
  const count = 140
  for (let i = 0; i < count; i++) g.add(new T.Mesh(geo, mat))
  batch(g, 'course')
  const ids = (g.children[0] as T.Mesh).geometry.index!.array
  assert.ok(ids instanceof Uint32Array)
  assert.equal(ids.at(-1), geo.index!.array.at(-1)! + (count - 1) * geo.attributes.position.count)
})

test('gantry lights retain every intersecting range, including wide views and camera reversals', () => {
  const root = new T.Group()
  const lamps = [-3, -4, -5, -6, -7, -12, 4, 6, 8, 10].map((z) => {
    const lamp = new T.PointLight(0xffffff, 1, 2.5)
    lamp.position.z = z
    root.add(lamp)
    return lamp
  })
  const select = gantryLights(root)!
  const camera = new T.PerspectiveCamera(60, 1, 0.1, 10)
  const frustum = new T.Frustum()
  for (const yaw of [0, Math.PI, 0]) {
    camera.rotation.y = yaw
    camera.updateMatrixWorld()
    select(
      frustum.setFromProjectionMatrix(
        new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
      ),
    )
    const visible = lamps.filter((lamp) => lamp.visible)
    assert.equal(visible.length, yaw ? 5 : 6)
    for (const lamp of yaw ? lamps.slice(6) : lamps.slice(0, 6)) assert.ok(lamp.visible)
  }
})

test('instance banks only upload when the visible poses change, including on a camera reversal', () => {
  const geo = new T.BoxGeometry()
  geo.computeBoundingBox()
  const units = [-4, 3, -6].map((z) => {
    const pose = new T.Matrix4().makeTranslation(0, 0, z)
    return { pose, bounds: geo.boundingBox!.clone().applyMatrix4(pose) }
  })
  const bank = visibleInstances(geo, new T.MeshBasicMaterial(), units)
  const camera = new T.PerspectiveCamera(60, 1, 0.1, 10)
  function view(yaw: number) {
    camera.rotation.y = yaw
    camera.updateMatrixWorld()
    return new T.Frustum().setFromProjectionMatrix(
      new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
  }
  function visible(yaw: number) {
    assert.equal(bank.intersectsFrustum(view(yaw)), bank.count > 0)
    return Array.from({ length: bank.count }, (_, i) => {
      const pose = new T.Matrix4()
      bank.getMatrixAt(i, pose)
      return pose.elements[14]
    })
  }
  assert.deepEqual(visible(0), [-4, -6])
  const version = bank.instanceMatrix.version
  assert.deepEqual(visible(0), [-4, -6])
  assert.equal(bank.instanceMatrix.version, version)
  assert.deepEqual(visible(Math.PI / 2), [])
  assert.deepEqual(visible(Math.PI), [3])
  assert.deepEqual(visible(0), [-4, -6])
  assert.equal(bank.instanceMatrix.version, version + 2)

  // The shadow camera can look away from the bank after the main camera
  // queued it for drawing. Its pass must leave the visible machines intact.
  bank.castShadow = true
  assert.deepEqual(visible(0), [-4, 3, -6])
  const uploaded = bank.instanceMatrix.version
  assert.equal(bank.intersectsFrustum(view(Math.PI / 2)), false)
  assert.equal(bank.count, 3)
  assert.deepEqual(visible(Math.PI), [-4, 3, -6])
  assert.equal(bank.instanceMatrix.version, uploaded)
})
