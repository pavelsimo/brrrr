import test from 'node:test'
import assert from 'node:assert/strict'
import type { Audio } from '../src/audio.ts'
import { battleSound } from '../src/battle-sound.ts'
import { HZ } from '../src/course.ts'
import { Game } from '../src/sim.ts'

test('Frostbite skating never starts noise voices, even when the attack clock is parked', () => {
  const g = new Game('kepler')
  g.ground = 'dome'
  g.v.z = 15
  g.boss.age = 120
  // Buffer preparation is fine. Any actual voice would allocate a gain node.
  const ctx = {
    sampleRate: 48000,
    createBuffer: (_channels: number, length: number) => ({ getChannelData: () => new Float32Array(length) }),
    createGain: () => assert.fail('Unexpected voice while skating'),
  }
  const audio = { ctx, effects: {}, muted: false } as unknown as Audio
  for (const act of [1, 2] as const) {
    g.boss.act = act
    assert.ok(g.boss.active)
    for (let i = 0; i < HZ; i++) {
      g.tick++
      g.boss.age++
      g.boss.phase = act === 1 ? i : 0
      battleSound(audio, g)
    }
  }
})
