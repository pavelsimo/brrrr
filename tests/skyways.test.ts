import test from 'node:test'
import assert from 'node:assert/strict'
import {
  Box3,
  Frustum,
  Group,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  OrthographicCamera,
  Vector3,
} from 'three'
import { Game } from '../src/sim.ts'

test('Turing gantries and turbines leave both fan roofs and their exits clear', async (t) => {
  // The shared sprite textures need a canvas at import time, even without a renderer.
  const context = { createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }
  Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => context }) } })
  t.after(() => {
    Reflect.deleteProperty(globalThis, 'document')
  })
  const { skyway } = await import('../src/skyways.ts')
  const { coolingWorks } = await import('../src/turbines.ts')
  const game = new Game('turing')
  const scenery = new Group()
  const light = new MeshBasicMaterial()
  skyway(game, scenery, new Group(), light, light)
  const bounds = scenery.children.map((mesh) => new Box3().setFromObject(mesh))
  // Turbine transforms are populated during culling. Include the whole course.
  const cooling = new Group()
  coolingWorks(cooling, game.level, { value: 0 }, { value: false })
  const turbines = cooling.children[0] as InstancedMesh
  const camera = new OrthographicCamera(-50, 50, 100, -100, 0, game.course.finish)
  turbines.intersectsFrustum(new Frustum().setFromProjectionMatrix(camera.projectionMatrix))
  const pose = new Matrix4()
  for (let i = 0; i < turbines.count; i++) {
    turbines.getMatrixAt(i, pose)
    bounds.push(turbines.geometry.boundingBox!.clone().applyMatrix4(pose))
  }
  for (const { roof } of game.updrafts) {
    const clearance = new Box3().setFromCenterAndSize(
      new Vector3(roof.x, roof.y + 2, -roof.z),
      new Vector3(roof.w!, 4, roof.d! + 2),
    )
    assert.ok(!bounds.some((box) => box.intersectsBox(clearance)), roof.id)
  }
})
