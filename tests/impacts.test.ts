import assert from 'node:assert/strict'
import test from 'node:test'
import { Vector3 } from 'three'
import { Audio } from '../src/audio.ts'
import { Sparks } from '../src/sparks.ts'

test('damage sparks survive a simultaneous pickup and clear on recovery or reduced motion', () => {
  const sparks = new Sparks()
  const pilot = new Vector3(3, 0, -20)
  for (const type of ['hit', 'crash', 'snatch']) {
    sparks.fire(type, 1, pilot)
    sparks.fire('ring', 1, new Vector3())
    sparks.update(1, true)
    assert.ok(sparks.mesh.visible)
    assert.equal(sparks.mesh.position.x, pilot.x)
    assert.equal(sparks.mesh.material.uniforms.impact.value, true)
    sparks.update(1.05, false)
    assert.ok(!sparks.mesh.visible)
    sparks.fire('recover', 1.1, pilot)
    sparks.update(1.1, true)
    assert.ok(!sparks.mesh.visible)
  }
  sparks.fire('ring', 0, pilot)
  assert.equal(sparks.mesh.material.uniforms.impact.value, false)
})

test('a late sample still gives immediate impact feedback without the old sawtooth', () => {
  const audio = new Audio()
  audio.ctx = { currentTime: 3 } as AudioContext
  const tones: Parameters<Audio['tone']>[] = []
  audio.tone = (...args) => tones.push(args)
  for (const type of ['hit', 'crash', 'snatch', 'shatter']) {
    tones.length = 0
    audio.play({ type, value: 0 })
    assert.equal(tones[0][4], 3)
    assert.ok(tones.every((tone) => tone[3] !== 'sawtooth'))
    assert.equal(
      tones.some((tone) => tone[4]! > 3),
      type === 'shatter',
    )
  }
  audio.muted = true
  tones.length = 0
  audio.play({ type: 'hit', value: 4 })
  assert.equal(tones.length, 0)
})
