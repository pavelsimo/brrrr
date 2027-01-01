import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { AnimationMixer, Mesh } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { Game } from '../src/sim.ts'
import { fallCost } from '../src/rescue.ts'
import { channels, channelAt } from '../src/cooling.ts'

test('liquid contact precedes one ordinary checkpoint recovery on both banks', () => {
  for (const level of ['ampere', 'maxwell'] as const) {
    for (const x of [-1, 1]) {
      const game = new Game(level)
      const lanes = game.lanes
      const start = { ...game.p }
      for (let i = 0; i < 240 && !game.recoveries; i++) game.step({ x })
      assert.equal(game.recoveries, 1)
      const [hit, recovery] = game.events.filter((e) => e.type === 'plunge' || e.type === 'recover')
      assert.equal(hit.type, 'plunge')
      assert.ok(hit.source && hit.source.x * x > 10)
      assert.equal(hit.source.y, channels[level].y)
      assert.ok(hit.value > 10)
      assert.deepEqual(recovery, { type: 'recover', value: fallCost })
      assert.equal(game.lanes, lanes - fallCost)
      assert.deepEqual(game.p, start)
      game.step()
      assert.ok(!game.events.some((e) => e.type === 'plunge'))
    }
  }
})

test('the banks, bulkhead and non-liquid courses keep ordinary fall recovery', () => {
  for (const level of ['ampere', 'maxwell'] as const) {
    const game = new Game(level)
    const { width, start, setback } = channels[level]
    const z = game.course.arena.z
    assert.ok(channelAt(level, z, 0, z - setback - 1))
    for (const [x, at] of [
      [width / 2 + 1, 0],
      [-width / 2 - 1, 0],
      [0, start - 1],
      [0, z - setback + 1],
      [0, z],
    ]) {
      assert.equal(channelAt(level, z, x, at), undefined)
    }
  }
  const game = new Game('tesla')
  for (let i = 0; i < 240 && !game.recoveries; i++) game.step({ x: 1 })
  assert.equal(game.recoveries, 1)
  assert.ok(!game.events.some((e) => e.type === 'plunge'))
})

test('the exported pilot bobs above the crest and submerges before the cut', async () => {
  const data = readFileSync('public/plunge.glb')
  const { scene, animations } = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength), '')
  const pilot = scene.getObjectByName('Pilot')!
  const crown = scene.getObjectByName('Crown')
  assert.ok(crown instanceof Mesh && crown.geometry.attributes.uv)
  const mixer = new AnimationMixer(scene)
  for (const clip of animations) mixer.clipAction(clip).play()
  mixer.setTime(0)
  assert.ok(pilot.position.y > 2)
  mixer.setTime(16 / 60)
  const impact = pilot.position.y
  mixer.setTime(22 / 60)
  assert.ok(crown.morphTargetInfluences!.some((n) => n > 0.95))
  assert.ok(pilot.position.y > impact + 0.2)
  mixer.setTime(61 / 60)
  assert.ok(pilot.position.y < -1.5)
})
