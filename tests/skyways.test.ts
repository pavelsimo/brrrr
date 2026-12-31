import test from 'node:test'
import assert from 'node:assert/strict'
import {
  Box3,
  Frustum,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  Triangle,
  MeshBasicMaterial,
  OrthographicCamera,
  Vector3,
} from 'three'
import { Game } from '../src/sim.ts'

test('Turing gantries and turbines leave the folding platforms clear', async (t) => {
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
  // A curved ribbon can surround a clear landing inside its bounding box.
  // Intersect actual triangles there, including sloping side walls.
  const surfaces: Mesh[] = []
  scenery.updateMatrixWorld()
  scenery.traverse((o) => {
    if (o instanceof Mesh) surfaces.push(o)
  })
  const bounds: Box3[] = []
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
  for (const roof of game.lifts.filter((s) => s.full)) {
    const clearance = new Box3().setFromCenterAndSize(
      new Vector3(roof.x, roof.y + 2, -roof.z),
      new Vector3(roof.full!.w - 0.05, 3.8, roof.full!.d - 0.05),
    )
    for (const mesh of surfaces) {
      if (!clearance.intersectsBox(new Box3().setFromObject(mesh))) continue
      const {
        index,
        attributes: { position },
      } = mesh.geometry
      const pt = (i: number) =>
        new Vector3().fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(mesh.matrixWorld)
      for (let i = 0; i < (index?.count ?? position.count); i += 3) {
        assert.ok(!clearance.intersectsTriangle(new Triangle(pt(i), pt(i + 1), pt(i + 2))), roof.id)
      }
    }
    assert.ok(!bounds.some((b) => clearance.intersectsBox(b)), roof.id)
  }
})
