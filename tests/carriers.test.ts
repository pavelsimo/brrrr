import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Box3, Matrix4, Mesh, PerspectiveCamera, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { courses } from '../src/levels.ts'
import { mount, overlap, transferLinks } from '../src/moving-decks.ts'
import { Flythrough } from '../src/flythrough.ts'
import { pumps, ship, waterHeight } from '../src/cooling.ts'
import { Game } from '../src/sim.ts'

test('the casting line marks both sides of each jump, including the opposing carriers', () => {
  const { terrain, lifts } = courses.ampere
  const initial = lifts(0)
  const links = transferLinks('ampere', terrain, initial)
  assert.ok(links.every((link) => !link.walk))
  const jumps = links.map(({ from, to }) => from(initial).id + ' → ' + to(initial).id)
  assert.deepEqual(jumps.sort(), [
    'bank → carrier',
    'bus → carrier2',
    'carrier → sync',
    'carrier2 → carrier3',
    'carrier3 → merge',
  ])
  // The press strokes are vertical. Their illuminated edges have a
  // separate cue and do not inherit sideways carrier jump arrows.
  assert.equal(initial.filter((s) => s.id.startsWith('stamp')).length, 8)
  const pair = links.find(({ from }) => from(initial).id === 'carrier2')!
  assert.ok(overlap(pair.from(initial), pair.to(initial)))
  const apart = lifts(99)
  assert.equal(overlap(pair.from(apart), pair.to(apart)), undefined)
})

test('Maxwell only lights contiguous loads and clips each strip to both moving decks', () => {
  const { terrain, lifts } = courses.maxwell
  const initial = lifts(0)
  assert.deepEqual(
    initial.filter((s) => mount('maxwell', s) === 'waterBlock').map((s) => s.id),
    Array.from({ length: 10 }, (_, i) => 'ferry' + i),
  )
  assert.deepEqual(
    initial.filter((s) => mount('maxwell', s) === 'suspended').map((s) => s.id),
    ['load0', 'load1', 'load2', 'loadHook0', 'loadHook1', 'loadHook2'],
  )
  const links = transferLinks('maxwell', terrain, initial)
  assert.deepEqual(
    links.map(({ from, to }) => [from(initial).id, to(initial).id]),
    [
      ['ferry0', 'ferry1'],
      ['ferry2', 'ferry3'],
      ['ferry6', 'ferry7'],
      ['ferry8', 'ferry9'],
      ['load0', 'load1'],
      ['load1', 'load2'],
    ],
  )
  let lit = 0,
    dark = 0
  for (let tick = -660; tick <= 1440; tick += 4) {
    const current = lifts(tick)
    for (const { from, to, walk } of links) {
      const a = from(current),
        b = to(current)
      // Suspended loads divide a 32 m crossing into exact thirds.
      assert.ok(walk && a.y === b.y && Math.abs(a.z + a.d! / 2 - (b.z - b.d! / 2)) < 1e-10)
      const shared = overlap(a, b)
      if (!shared) {
        dark++
        assert.ok(Math.abs(a.x - b.x) > (a.w! + b.w!) / 2 - 1.6)
        continue
      }
      lit++
      for (const s of [a, b]) assert.ok(Math.abs(s.x - shared.x) + shared.span / 2 <= s.w! / 2 - 0.3)
    }
  }
  assert.ok(lit && dark)
})

test('the opening tour passes the flight deck before climbing over the tunnel', () => {
  const game = new Game('maxwell')
  const tour = new Flythrough(game)
  const chase = new PerspectiveCamera()
  chase.position.set(game.p.x, game.p.y + 6, 10 - game.p.z)
  const bridge = new Vector3(ship.x, waterHeight + 12, -ship.z)
  let framed = false
  let last = Infinity
  for (let i = 0; i < 660; i++) {
    const camera = tour.cameraFor(chase)
    const p = camera.position
    assert.ok(-p.z <= last, 'the tour doubled back')
    last = -p.z
    const toBridge = bridge.clone().sub(p)
    if (toBridge.length() < 34 && camera.getWorldDirection(new Vector3()).dot(toBridge.normalize()) > 0.93)
      framed = true
    tour.advance(tour.seconds / 660)
  }
  assert.ok(framed)
})

// Project the decoded hardware itself, including angled pipes, onto the
// footprint swept by each moving deck. Check both ends of a full stroke.
test('the cooling loop and flight deck clear the bleed pads and the full stroke of every lift', async () => {
  const scene = await loadKit()
  const p = new Vector3()
  const lifts = courses.maxwell.lifts(0)
  const pads = courses.maxwell.terrain.filter((s) => s.id.startsWith('bleed'))
  function check(name: string, x: number, z: number, yaw: number) {
    const mesh = scene.getObjectByName(name)?.getObjectByProperty('isMesh', true)
    assert.ok(mesh instanceof Mesh)
    const matrix = new Matrix4().makeRotationY(yaw).setPosition(x, 0, -z).multiply(mesh.matrixWorld)
    for (const s of pads) {
      let nearest = Infinity
      for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
        mesh.getVertexPosition(i, p).applyMatrix4(matrix)
        nearest = Math.min(nearest, Math.hypot(p.x - s.x, p.z + s.z) - s.r)
      }
      assert.ok(nearest > 0.8, `${name} at ${z} leaves ${nearest} m beside ${s.id}`)
    }
    for (const s of lifts) {
      if (!s.travel || Math.abs(z - s.z) > 32 + s.d! / 2) continue
      const half = s.w! / 2 + s.travel.range
      let nearest = Infinity
      for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
        mesh.getVertexPosition(i, p).applyMatrix4(matrix)
        const gap = Math.max(Math.abs(p.x - s.travel.center) - half, Math.abs(p.z + s.z) - s.d! / 2)
        nearest = Math.min(nearest, gap)
      }
      assert.ok(nearest > 1.3, `${name} at ${z} leaves ${nearest} m beside ${s.id}`)
    }
  }
  for (const [x, , z, yaw] of pumps) check('Loop', x, z, yaw)
  assert.ok(ship.z - 24 > courses.maxwell.tunnel!.end)
  check('FlightDeck', ship.x, ship.z, ship.yaw)
})

async function loadKit() {
  const data = readFileSync(new URL('../public/carriers.glb', import.meta.url))
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const { scene } = await loader.parseAsync(new Uint8Array(data).buffer, '')
  scene.updateMatrixWorld(true)
  return scene
}

test('compression preserves the pouring lip, coolant path, rotor pivot and flight deck', async () => {
  const scene = await loadKit()
  for (const name of ['Caster', 'Kiln', 'Loop', 'Impeller', 'Radiator', 'FlightDeck']) {
    const meshes = scene.getObjectByName(name)?.getObjectsByProperty('isMesh', true)
    assert.equal(meshes?.length, 1, name)
    const [mesh] = meshes
    assert.ok(mesh instanceof Mesh)
    const { color, position, normal } = mesh.geometry.attributes
    assert.equal(color.count, position.count)
    assert.equal(normal.count, position.count)
    const { min, max } = new Box3().setFromObject(mesh)
    if (name === 'Loop') {
      const vessel = [],
        pipe = []
      for (let i = 0; i < color.count; i++) {
        if (color.getZ(i) < 0.94) continue
        const g = color.getY(i)
        if (g < 0.14) vessel.push(color.getX(i))
        else if (g < 0.42) pipe.push(color.getX(i))
      }
      assert.equal(Math.min(...vessel), 0)
      assert.equal(Math.max(...vessel), 1)
      assert.ok(Math.max(...pipe) > 0.25 && Math.max(...pipe) < 0.32)
      for (const [, height] of pumps) assert.ok(height + min.y < waterHeight)
    }
    if (name === 'Impeller') {
      assert.ok(Math.abs(min.x + max.x) < 0.01 && Math.abs(min.y + max.y) < 0.01)
      assert.ok(max.x > 3.5 && max.x < 3.7)
    }
    if (name === 'FlightDeck') assert.ok(min.y < 0 && max.y > 16 && max.z > 18)
    if (name === 'Caster' || name === 'Kiln') {
      const hot = []
      for (let i = 0; i < color.count; i++) {
        if (color.getY(i) - color.getZ(i) > 0.89)
          hot.push(mesh.getVertexPosition(i, new Vector3()).applyMatrix4(mesh.matrixWorld))
      }
      assert.ok(hot.length > 0 && hot.length < color.count)
      if (name === 'Caster') {
        assert.ok(hot.some((p) => Math.hypot(p.x, p.y - 6.2, p.z) < 0.03))
        const die = new Box3().setFromPoints(hot.filter((p) => Math.abs(p.y - 0.04) < 0.01))
        assert.ok(die.min.x < -2 && die.max.x > 2 && die.min.z < -2 && die.max.z > 2)
      }
    }
  }
})

test('Maxwell keeps both decks of the quay open and the moving cargo within spring reach', () => {
  const c = courses.maxwell
  const dock = c.terrain.find((s) => s.id === 'dryDock')!
  const exit = c.terrain.find((s) => s.id === 'quayHead')!
  const spring = c.terrain.find((s) => s.id === 'cargoHook')!
  const walk = c.terrain.find((s) => s.id === 'craneWalk')!
  const loads = c.lifts(0).filter((s) => s.id.startsWith('loadHook'))
  assert.equal(loads.length, 3)
  // The outgoing tiles climb to quayHead. Leave room above even that end.
  for (const deck of [...loads, walk]) assert.ok(deck.y - exit.y >= 21, deck.id)
  assert.ok(spring.z - spring.r >= dock.z - dock.d! / 2)
  // Sample both extremes of the crane stroke and the approaches between.
  for (let tick = 120; tick < 120 + 160 * Math.PI; tick += 40) {
    for (const flow of [0, 1]) {
      const g = new Game('maxwell')
      g.tick = tick
      g.lifts = c.lifts(tick)
      g.flow = flow
      g.p = { ...spring, z: spring.z - spring.r }
      g.land(spring)
      for (let i = 0; i < 240 && !g.ground; i++) g.step({ z: 1 })
      assert.equal(g.ground, loads[0].id, 'tick ' + tick + ' flow ' + flow)
      assert.equal(g.recoveries, 0)
    }
  }
})
