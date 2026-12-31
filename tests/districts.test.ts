import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Box3, Matrix4, Mesh, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { districtParts, mapMotion, mountAt } from '../src/cluster-parts.ts'
import { cities, Flight, shops } from '../src/flight.ts'
import { levels } from '../src/levels.ts'
import { Game } from '../src/sim.ts'
import { machines, onSilicon, pours, workstations } from '../src/workstations.ts'

async function load(name: string) {
  const data = readFileSync(new URL('../public/' + name + '.glb', import.meta.url))
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const { scene } = await loader.parseAsync(new Uint8Array(data).buffer, '')
  scene.updateMatrixWorld(true)
  return scene
}

async function kit(name: string) {
  const scene = await load(name)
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

test('every Adventure stop has its course machinery inside the socket and below the nameplate', async () => {
  const [board, copper, silicon, carriers] = await Promise.all([
    kit('cluster/fabric'),
    kit('copper'),
    kit('silicon'),
    kit('carriers'),
  ])
  assert.equal(cities.length, levels.length)
  for (const p of cities) {
    const level = levels[p.i]
    const label = level[0].toUpperCase() + level.slice(1)
    const tray = board(label + '_Tray')
    assert.ok(tray.containsPoint(new Vector3(p.x, p.y, p.z)), label)
    assert.ok(tray.intersectsBox(board(label + '_City')), label)
    const part = onSilicon(level) ? silicon : level === 'tesla' ? copper : carriers
    const mounts = Object.entries(districtParts(level))
    assert.ok(mounts.length)
    for (const [name, poses] of mounts) {
      assert.ok(poses.length, name)
      const source = part(name)
      for (const pose of poses.map(mountAt(p))) {
        const bounds = source.clone().applyMatrix4(pose)
        const { min, max } = bounds
        assert.ok(min.x >= p.x - 7.5 && max.x <= p.x + 7.5, name)
        assert.ok(min.z >= p.z - 12 && max.z <= p.z - 2.4, name)
        assert.ok(max.y > p.y && max.y < p.y + 8, name)
      }
    }
  }
})

test('shop pads clear the highway and remain reachable by flying straight east', async () => {
  const board = await load('cluster/fabric')
  const bridges = board.children.filter((node) => node.name.startsWith('InfiniBand_'))
  assert.equal(bridges.length, cities.length)
  const v = new Vector3()
  for (const shop of shops) {
    const flight = new Flight(cities[shop.i])
    for (let frame = 0; frame < 11; frame++) flight.step(1 / 15, 1, 0, 0, false, false)
    assert.equal(flight.nearest, shop)
    assert.ok(flight.inRange)
    for (const bridge of bridges) {
      const mesh = bridge.getObjectByProperty('isMesh', true)
      assert.ok(mesh instanceof Mesh)
      const positions = mesh.geometry.attributes.position
      let clearance = Infinity
      for (let i = 0; i < positions.count; i++) {
        v.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld)
        clearance = Math.min(clearance, Math.hypot(shop.x - v.x, shop.z - v.z))
      }
      assert.ok(clearance > 2.84, bridge.name)
    }
  }
})

test('map keys, hoists and carriers move independently of their bases with no accumulated drift', async () => {
  const board = await load('cluster/fabric')
  const names: string[] = []
  board.traverse((node) => {
    const move = mapMotion(node)
    if (!move) return
    names.push(node.name)
    const size = new Box3().setFromObject(node).getSize(new Vector3())
    assert.ok(size.x > 0 && size.x < 3 && size.z < 5, node.name)
    const axis = node.name.startsWith('Slide') ? 'x' : 'y'
    move(0)
    const rest = node.position.clone()
    let stroke = 0
    for (let frame = 1; frame <= 60; frame++) {
      move(frame / 15)
      stroke = Math.max(stroke, Math.abs(node.position[axis] - rest[axis]))
    }
    assert.ok(stroke > 0.06, node.name)
    move(0)
    assert.deepEqual(node.position, rest)
  })
  const expected = { Key: 9, Lift: 4, Slide_ampere: 3, Slide_maxwell: 3 }
  assert.deepEqual(
    names.sort(),
    Object.entries(expected)
      .flatMap(([part, n]) => Array.from({ length: n }, (_, i) => part + '_' + i))
      .sort(),
  )
})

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
