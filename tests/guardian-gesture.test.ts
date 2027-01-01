import test from 'node:test'
import { readFileSync } from 'node:fs'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import assert from 'node:assert/strict'
import {
  Box3,
  Group,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  Vector3,
} from 'three'
import { levels } from '../src/levels.ts'
import { linkage, stops } from '../src/arena-linkage.ts'
import { machineDeck } from '../src/arena-floor.ts'
import { Game } from '../src/sim.ts'
import { battleCamera } from '../src/battle-camera.ts'
import { restTicks } from '../src/boss.ts'

// Load the live rigs with only the canvas required for the halo textures.
const context = { createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }
Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => context }) } })
const { guardian } = await import('../src/guardian-kit.ts')
const { frostbiteModels } = await import('../src/frostbite.ts')
const { encounterArt } = await import('../src/boss-view.ts')
Reflect.deleteProperty(globalThis, 'document')

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const { scene: warden } = await loader.parseAsync(
  new Uint8Array(readFileSync(new URL('../public/warden.glb', import.meta.url))).buffer,
  '',
)

const { scene: ice } = await loader.parseAsync(
  new Uint8Array(readFileSync(new URL('../public/frostbite.glb', import.meta.url))).buffer,
  '',
)
const frost = frostbiteModels(ice)

function rig(g: Game) {
  const arena = new Group()
  const core = guardian(g.level, warden)
  arena.add(core)
  arena.position.set(g.boss.center.x, g.boss.center.y, -g.boss.center.z)
  const wings = ['Left', 'Right'].map((side) => core.getObjectByName(g.level + side)!)
  const draw = encounterArt(arena, g, core, wings)
  return {
    arena,
    core,
    pose: (still = false) => {
      draw(g, g.tick / 120, still)
      arena.updateMatrixWorld(true)
    },
  }
}

test('Frostbite’s fans and vents fit their orbit and disappear on contact in both motion modes', () => {
  for (const mesh of Object.values(frost)) {
    assert.ok(mesh.geometry.hasAttribute('color'), mesh.name)
    assert.ok(mesh.geometry.hasAttribute('normal'), mesh.name)
  }
  const g = new Game('kepler')
  const { arena, pose } = rig(g)
  const b = g.boss
  b.age = b.phase = 120
  const p = new Vector3()
  for (const still of [false, true]) {
    b.broken.clear()
    pose(still)
    for (const [i, name] of ['Turbo Fan', 'Hot Vent'].entries()) {
      const q = b.crystal(i)
      const group = arena.getObjectsByProperty('name', name)
      assert.equal(group.length, 3)
      const target = group[0]
      arena.worldToLocal(target.getWorldPosition(p))
      assert.ok(Math.hypot(p.x - q.x, p.z + q.z) < 0.001)
      const size = new Box3().setFromObject(target, true).getSize(p)
      assert.ok(size.x < 3.1 && size.z < 3.1 && size.y > 1.1)
      b.broken.add(i)
      pose(still)
      const visible: Object3D[] = []
      arena.traverseVisible((obj) => {
        if (obj.name === name) visible.push(obj)
      })
      assert.deepEqual(visible, group.slice(1))
    }
  }
})

test('Mirage retains all 96 trailer parts at their original mounts and the red prism gaze', async () => {
  const { scene } = await loader.parseAsync(
    new Uint8Array(readFileSync(new URL('./fixtures/guardians.glb', import.meta.url))).buffer,
    '',
  )
  const archive = scene.getObjectByName('ada')!
  archive.position.set(0, 0, 0)
  archive.updateWorldMatrix(true, true)
  warden.updateWorldMatrix(true, true)
  for (const [name, count] of [
    ['adaHead', 38],
    ['adaLeft', 29],
    ['adaRight', 29],
  ] as const) {
    const current = warden.getObjectByName(name)!
    const original = archive.getObjectByName(name)!
    assert.equal(current.children.length, count)
    assert.equal(original.children.length, count)
    for (const part of original.children) {
      const match = current.children.find((child) => child.name === part.name)
      assert.ok(match, part.name)
      // The packed asset uses quantized vertices inside extra transform nodes.
      const bounds = new Box3().setFromObject(match, true)
      const reference = new Box3().setFromObject(part, true)
      assert.ok(bounds.min.distanceTo(reference.min) < 0.001, part.name)
      assert.ok(bounds.max.distanceTo(reference.max) < 0.001, part.name)
    }
  }
  const { core } = rig(new Game('ada'))
  const lenses = core
    .getObjectsByProperty('isMesh', true)
    .filter((obj) => (obj as Mesh).material instanceof MeshStandardMaterial)
    .map((obj) => (obj as Mesh).material as MeshStandardMaterial)
    .filter((mat) => mat.name === 'Mirage glow')
  assert.deepEqual(
    lenses.map((mat) => mat.emissive.getHex()),
    [0xff0028],
  )
})

function surge(broken: number[], x: number) {
  const g = new Game('ampere'),
    b = g.boss
  g.tick = b.age = b.lastHit = 1
  b.hits = broken.length
  b.impact.x = broken.at(-1) === 1 ? 5 : -5
  b.broken = new Set(broken)
  b.restUntil = 1 + restTicks
  g.anchor = { ...b.center }
  g.p = { x: b.center.x + x, y: b.center.y, z: b.center.z - 3 }
  g.land(b.center)
  for (let i = 0; i < 110; i++) g.step()
  return g
}

test('either cannon can be knocked out, opening its own lane on the very next pulse', () => {
  for (const i of [0, 1]) {
    const x = i ? 5 : -5
    const safe = surge([i], x),
      live = surge([i], -x)
    const b = safe.boss
    const { core, pose } = rig(safe)
    pose()
    const flues = core.getObjectsByProperty('name', 'Flue')
    assert.equal(flues.length, 2)
    assert.ok(flues[i].scale.y < flues[1 - i].scale.y - 0.4)
    assert.equal(b.elevation(x, -3), 0)
    assert.ok(b.elevation(-x, -3) > 1)
    assert.equal(b.cue(safe).warning, false)
    assert.equal(live.boss.cue(live).warning, true)
    const deck = machineDeck('ampere')
    deck.update(b, false)
    const pos = deck.geometry.getAttribute('position'),
      profile = deck.geometry.getAttribute('machining')
    for (let j = 0; j < pos.count; j++) {
      if (pos.getZ(j) < 0) continue
      assert.equal(profile.getX(j) > 0, Math.abs(pos.getX(j) + x) < 3.2)
    }
    deck.geometry.dispose()
    for (let t = 0; t < 25; t++) {
      safe.step()
      live.step()
    }
    assert.ok(safe.boss.lastDamage < 0)
    assert.ok(live.boss.lastDamage > 0)
  }
})
test('the exposed visor leaves both destroyed gun lanes grounded', () => {
  const b = surge([1, 0], 5).boss
  assert.ok(b.elevation(0, -3) > 1)
  assert.equal(b.elevation(-5, -3), 0)
  assert.equal(b.elevation(5, -3), 0)
})

test('one shared piston draw loses the severed arm and keeps its partner above the raised lane', () => {
  const b = surge([0], -5).boss
  const arena = new Group(),
    core = new Object3D(),
    head = new Object3D()
  const wings = [new Object3D(), new Object3D()]
  head.position.set(0, 4, -8)
  wings[0].visible = false
  wings[1].position.set(3.2, 1, 1)
  const update = linkage(arena, 'ampere', core, head, wings)
  const rig = arena.children[0] as InstancedMesh
  assert.ok(rig instanceof InstancedMesh)
  const full = rig.count
  stops(core, head, wings, 'ampere')(b)
  assert.ok(wings[1].position.y - 1.66 >= b.elevation(5, -3))
  update(b, false)
  assert.equal(rig.count, full / 2)
  assert.equal(arena.children.length, 1)
  rig.dispose()
  rig.geometry.dispose()
})
test('the portrait reveal keeps both Riptide pincers inside the frame', () => {
  const g = new Game('maxwell', { bossIntro: true })
  const { x, y, z } = g.boss.center
  g.p = { x, y, z: z - 3 }
  // Match the Maxwell pilot entry tick and the reveal frame from cast.mjs.
  g.tick = 8839
  g.boss.introAge = 97
  const { core, pose } = rig(g)
  const tip = new Vector3()
  for (const aspect of [390 / 844, 9 / 16]) {
    const camera = new PerspectiveCamera(76, aspect, 0.08, 160)
    for (const still of [false, true]) {
      pose(still)
      battleCamera(camera, new Vector3(x, y, -g.p.z), g, true, still, 1 / 60, true)
      camera.updateMatrixWorld()
      for (const side of ['Left', 'Right']) {
        let extent = 0
        core.getObjectByName('maxwell' + side)!.traverseVisible((obj) => {
          if (!(obj instanceof Mesh)) return
          const points = obj.geometry.getAttribute('position')
          for (let i = 0; i < points.count; i++) {
            tip.fromBufferAttribute(points, i).applyMatrix4(obj.matrixWorld).project(camera)
            extent = Math.max(extent, Math.abs(tip.x))
          }
        })
        assert.ok(extent > 0.5 && extent < 1, side + ' ' + extent)
      }
    }
  }
})

test('Arc Flash recoils on the struck side and holds steady with reduced motion', () => {
  const g = new Game('volta')
  const { core, pose } = rig(g)
  const b = g.boss
  b.lastHit = 12
  b.impact.x = -3
  b.age = 23
  const eyes = core.getObjectsByProperty('name', 'Iris')
  assert.equal(eyes.length, 2)
  pose()
  assert.ok(eyes[0].scale.y < 0.2 && eyes[1].scale.y > 0.45)
  pose(true)
  assert.equal(eyes[0].scale.y, eyes[1].scale.y)
})

test('all twelve guardian rigs render the same pose on repeated frames and leave combat untouched', () => {
  for (const level of levels) {
    const g = new Game(level)
    const b = g.boss
    g.tick = b.age = 215
    b.phase = 111
    const { arena, pose } = rig(g)
    const capture = () => {
      const matrices: number[] = []
      arena.traverseVisible((node) => matrices.push(...node.matrixWorld.elements))
      assert.ok(matrices.length > 16 * 10 && matrices.every(Number.isFinite), level)
      return matrices
    }
    const before = { ...g.p }
    pose()
    const first = capture()
    pose()
    assert.deepEqual(capture(), first, level)
    b.phase = 0
    b.age++
    g.tick++
    pose()
    const release = capture()
    assert.notDeepEqual(release, first, level)
    assert.deepEqual(g.p, before)
    assert.equal(b.phase, 0)
    assert.equal(b.age, 216)
    assert.equal(b.damage, 0)
  }
})
