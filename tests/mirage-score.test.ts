import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { beat, clips, nextBeat, samples, warning } from '../src/mirage-score.ts'
import { Game } from '../src/sim.ts'
import { decode } from './pilot/tape.ts'
import clears from './pilot/clears.json' with { type: 'json' }

test('Mirage ships both audio formats for every layer and accent', () => {
  for (const id of clips) {
    const file = '../public/music/mirage/' + id
    const ogg = readFileSync(new URL(file + '.ogg', import.meta.url))
    const aac = readFileSync(new URL(file + '.m4a', import.meta.url))
    assert.equal(ogg.toString('ascii', 0, 4), 'OggS', id)
    assert.equal(aac.toString('ascii', 4, 8), 'ftyp', id)
    assert.ok(ogg.length > 8000 && aac.length > 8000, id)
  }
})

test('a missing layer rejects the entire Mirage set so the stereo mix can play', async () => {
  const load = async (file: string) => {
    if (file === 'mirage/reflections') throw new Error('Missing glass loop')
    return {} as AudioBuffer
  }
  await assert.rejects(samples(load), /Missing glass loop/)
})

test('Mirage transitions use one grid and never wait an extra beat', () => {
  const start = 1.07
  for (let n = 0; n < 128; n++) {
    const at = start + n * beat
    assert.equal(nextBeat(start, at), at)
    assert.equal(nextBeat(start, at + 0.001), start + (n + 1) * beat)
  }
})

test('Mirage gives one directional warning per shot and one per ring on the Ada clear', () => {
  const game = new Game('ada')
  const pans: number[][] = [[], [], []]
  const speeds: number[] = []
  for (const input of decode(clears.ada.tape)) {
    game.step(input)
    const cue = warning(game)
    if (cue) {
      pans[game.boss.act - 1].push(Math.sign(cue.pan))
      if (game.boss.act === 3) speeds.push(cue.speed)
    }
    if (game.boss.clear) break
  }
  assert.ok(game.boss.clear)
  assert.deepEqual(pans[0], [-1, 1, 0])
  assert.ok(pans[1].length >= 2 && pans[1].every((p, i) => p === (i % 2 ? 1 : -1)))
  assert.deepEqual(pans[2], [0, 0, 0, 0, 0, 0])
  assert.deepEqual(speeds, [1, 1, 1.05, 1, 1.05, 1.1])
})
