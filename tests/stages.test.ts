import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Group, InstancedMesh, Mesh, Raycaster, Triangle, Vector3 } from 'three'
import { skies } from '../src/atmosphere.ts'
import { Game } from '../src/sim.ts'

before(() => {
  // The shared sprite textures need a canvas when loading the stage renderer.
  const context = { createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }
  Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => context }) } })
})
after(() => {
  Reflect.deleteProperty(globalThis, 'document')
})

test('spring faces clear the approach deck even when their centres are beyond its edge', async () => {
  const { stage } = await import('../src/stages.ts')
  for (const [level, id] of [
    ['blackwell', 'coilC'],
    ['turing', 'irisSpring'],
    ['ada', 'prismSpring'],
    ['blackwell', 'escapeVelocity'],
  ] as const) {
    const game = new Game(level)
    const pad = game.course.terrain.find((s) => s.id === id)!
    const { scenery } = stage(game)
    scenery.updateMatrixWorld()
    const plates = scenery.children.filter((o) => o instanceof Mesh && o.geometry.hasAttribute('plate'))
    // Sample the overlapping flat faces, inside the bevel and outside the arrow insert.
    const origin = new Vector3(pad.x + 0.1, pad.y + 1, -pad.z + pad.r - 0.5)
    const ray = new Raycaster(origin, new Vector3(0, -1, 0), 0, 1.1)
    const [spring, deck] = ray.intersectObjects(plates, false)
    assert.ok(spring && deck, id)
    assert.ok(spring.point.y > deck.point.y + 0.01, id)
    assert.ok(Math.abs(deck.point.y - pad.y) < 0.001, id)
  }
})

test('scenery leaves headroom over side routes, low roads and the full ferry stroke', async () => {
  const { stage } = await import('../src/stages.ts')
  const { district } = await import('../src/city.ts')
  const { Circuitry } = await import('../src/power.ts')
  for (const [level, ids] of [
    ['hopper', ['ticketHall', 'trackBed']],
    ['rubin', ['underground', 'signB']],
    ['turing', ['cut4']],
    ['kepler', ['iceFin']],
    ['ada', ['echo']],
    ['fermi', ['pedalTone']],
  ] as const) {
    const game = new Game(level)
    const root = new Group()
    if (!game.hopper) root.add(stage(game).scenery)
    district(root, game.course, { value: 0 }, skies[level], level)
    new Circuitry().install(game, root)
    root.updateMatrixWorld()
    for (const id of ids) {
      const s = [...game.course.terrain, ...game.lifts].find((s) => s.id === id)!
      const x = s.travel?.center ?? s.x
      const range = s.travel?.range ?? 0
      const rows = s.contour?.stations ?? [[0, s.w!]]
      const left = Math.min(...rows.map(([dx, w]) => x + dx - w / 2)) - range
      const right = Math.max(...rows.map(([dx, w]) => x + dx + w / 2)) + range
      const space = new Box3(
        new Vector3(left + 0.05, s.y + 0.25, -s.z - s.d! / 2 + 0.05),
        new Vector3(right - 0.05, s.y + 2.25, -s.z + s.d! / 2 - 0.05),
      )
      // Check the triangles, since a single batch can span both sides of the road.
      root.traverse((mesh) => {
        if (!(mesh instanceof Mesh) || mesh instanceof InstancedMesh || mesh.material.transparent) return
        if (!space.intersectsBox(new Box3().setFromObject(mesh))) return
        const {
          index,
          attributes: { position },
        } = mesh.geometry
        const tri = new Triangle()
        const read = (v: Vector3, i: number) =>
          v.fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(mesh.matrixWorld)
        for (let i = 0; i < (index?.count ?? position.count); i += 3) {
          read(tri.a, i)
          read(tri.b, i + 1)
          read(tri.c, i + 2)
          if (space.intersectsTriangle(tri)) assert.fail(level + '/' + id + ' at ' + tri.a.toArray())
        }
      })
    }
  }
})
