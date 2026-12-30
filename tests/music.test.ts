import assert from 'node:assert/strict'
import test from 'node:test'
import { composition, cues, prepareLoop } from '../art/music.ts'
import { chime } from '../src/audio.ts'
import { courses, levels } from '../src/levels.ts'

test('music prompts cover the playable cues and match the pickup chimes', () => {
  const keys = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']
  for (const level of levels) {
    for (const track of [level, 'boss', 'chase', 'reunion'] as const) {
      if (track === 'chase' && !courses[level].chases.length) continue
      if (track === 'reunion' && level !== 'ada') continue
      const cue = track === 'chase' ? 'chase-tesla' : track === 'boss' ? 'boss-' + level : track
      const { request } = composition(cue)
      const root = chime(track, 0, level)
      const midi = Math.round(69 + 12 * Math.log2(root / 440))
      const mode = chime(track, 1, level) / root < 1.09 ? 'Phrygian' : 'major'
      // The Wall shifts the tonal centre to the relative minor without changing the pickup notes.
      const expected =
        cue === 'chase-tesla' ? keys[(midi + 9) % 12] + ' natural minor' : keys[midi % 12] + ' ' + mode
      assert.equal(cues[cue][1], expected, cue)
      if ('compositionPlan' in request) {
        for (const chunk of request.compositionPlan.chunks) {
          assert.ok(chunk.positiveStyles.includes(expected), cue)
          assert.ok(chunk.positiveStyles.includes('instrumental'))
        }
      } else {
        assert.ok(request.prompt.includes(expected), cue)
        assert.ok(request.forceInstrumental)
      }
    }
  }
  assert.throws(() => composition('../tesla'), /Unknown cue/)
  assert.throws(() => composition('constructor'), /Unknown cue/)
})

test('Tesla Grand Prix fits 32 bars at 120 BPM with two extra bars for the loop seam', () => {
  const { seconds, request } = composition('tesla')
  assert.ok('prompt' in request)
  assert.equal(seconds, 64)
  assert.equal(request.musicLengthMs, 68000)
  assert.match(request.prompt, /120 BPM in C major/)
})

test('Phase Shift preserves Ampere’s 45-second loop and adds two bars for editing', () => {
  const { seconds, request } = composition('ampere')
  assert.ok('prompt' in request)
  assert.equal(seconds, 45)
  assert.equal(request.musicLengthMs, 48750)
  assert.match(request.prompt, /128 BPM in D major/)
  assert.match(request.prompt, /through bar 24/)
})

for (const cue of ['kepler', 'rubin', 'pascal', 'turing', 'blackwell', 'ada']) {
  test(`${cue} returns to its hook after eight bars of contrasting music`, () => {
    const { seconds, request } = composition(cue, 'Muted guitar')
    assert.equal(seconds, 45)
    assert.ok('compositionPlan' in request)
    const chunks = request.compositionPlan.chunks
    assert.deepEqual(
      chunks.map((chunk) => chunk.durationMs),
      [15000, 15000, 18750],
    )
    for (const chunk of chunks) {
      assert.ok(chunk.text.split('\n').every((line) => line.length <= 200))
    }
    assert.deepEqual(chunks[0].positiveStyles, chunks[2].positiveStyles)
    assert.notDeepEqual(chunks[0].positiveStyles, chunks[1].positiveStyles)
    assert.ok(chunks.every((chunk) => chunk.positiveStyles.includes('Muted guitar')))
  })
}

test('every boss has a distinct hook and bridge with two spare bars for a loop edit', () => {
  const hooks = new Set<string>()
  const bridges = new Set<string>()
  for (const level of levels) {
    const cue = 'boss-' + level
    const { seconds, request } = composition(cue)
    const barMs = 240000 / cues[cue][0]
    assert.ok('compositionPlan' in request)
    const chunks = request.compositionPlan.chunks
    assert.deepEqual(
      chunks.map((chunk) => chunk.durationMs),
      [8, 8, 10].map((bars) => Math.round(bars * barMs)),
    )
    assert.equal(seconds * 1000, 24 * barMs)
    const [opening, bridge, reprise] = chunks.map((chunk) => chunk.positiveStyles.at(-1)!)
    assert.equal(reprise, opening)
    assert.notEqual(bridge, opening)
    hooks.add(opening)
    bridges.add(bridge)
    for (const chunk of chunks) assert.ok(chunk.text.split('\n').every((line) => line.length <= 200))
  }
  assert.equal(hooks.size, levels.length)
  assert.equal(bridges.size, levels.length)
})

test('Memory Wall keeps a bar per bolt interval and covers a clean escape', () => {
  const chase = composition('chase-tesla', 'Muted guitar')
  assert.ok('prompt' in chase.request)
  const [wall] = courses.tesla.chases
  const bar = chase.seconds / 8
  for (let i = 1; i < wall.shots.length; i++) {
    const gap = (wall.shots[i].z - wall.shots[i - 1].z) / wall.speed
    assert.ok(Math.abs(gap - bar) < 0.002)
  }
  assert.ok(chase.seconds > (wall.end - wall.z) / wall.speed)
  assert.equal(chase.request.musicLengthMs, Math.ceil(9 * bar * 1000))
  assert.match(chase.request.prompt, /Muted guitar/)
})

test('other chases include one spare beat and the reunion stays in sync with the dance', () => {
  const chase = composition('chase-ampere')
  assert.ok('prompt' in chase.request)
  assert.equal(chase.request.musicLengthMs, Math.ceil((33 * 60000) / 176))
  assert.equal(composition('reunion').seconds, 48)
})

test('loop seam wraps both stereo channels without adding time or clipping', () => {
  const frames = 4800
  const samples = new Float32Array(frames * 4)
  samples.fill(0.1, 0, frames * 2)
  for (let i = frames * 2 - 2; i < samples.length; i += 2) {
    samples[i] = -1
    samples[i + 1] = 0.5
  }
  const loop = prepareLoop(samples, frames)
  assert.equal(loop.length, frames * 2)
  assert.deepEqual(loop.slice(0, 2), loop.slice(-2))
  assert.ok(loop[0] < 0 && loop[1] > 0)
  assert.ok(loop.every((sample) => Math.abs(sample) <= 0.9))
  assert.throws(() => prepareLoop(new Float32Array(frames * 2), frames), /too short/)
  assert.throws(() => prepareLoop(new Float32Array(frames * 4), frames), /invalid audio/)
})
