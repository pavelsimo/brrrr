import test from 'node:test'
import assert from 'node:assert/strict'
import { courses, levels } from '../src/levels.ts'
import { Game } from '../src/sim.ts'
import { Panic } from '../src/panic.ts'
import { chime } from '../src/audio.ts'
import { packetVelocity } from '../src/foes.ts'

test('every course changes elevation before the lift and has its own sequence of arena rounds', () => {
  const sequences = new Set<string>()
  for (const level of levels) {
    const g = new Game(level)
    const decks = [...g.course.terrain, ...g.lifts].filter((q) => q.z < g.course.elevator.z)
    const heights = decks.map((q) => q.y)
    assert.ok(Math.max(...heights) - Math.min(...heights) > 1, level)
    const p = new Panic(level)
    const rounds = [0, 1, 2].map((n) => {
      p.progress = n
      return p.style
    })
    sequences.add(rounds.join('/'))
  }
  assert.equal(sequences.size, levels.length)
})

test('a stationary Scoreboard leads a runner all the way to the intercept', () => {
  const g = new Game('maxwell')
  g.v.z = 12.2
  const source = { ...g.p, x: g.p.x + 12, z: g.p.z + 6 }
  const shot = packetVelocity(g, source, { x: 0, y: 0, z: 0 })
  const t = (g.p.x - source.x) / shot.x
  assert.ok(t > 0)
  assert.ok(Math.abs(source.z + shot.z * t - g.p.z - g.v.z * t) < 0.001)
})

test('pickup pitches follow each score and stay finite through the last key', () => {
  for (const track of [...levels, 'boss'] as const) {
    for (let i = 0; i < 24; i++) assert.ok(Math.abs(chime(track, i + 7) - chime(track, i) * 2) < 1e-8)
  }
  assert.ok(Math.abs(chime('maxwell', 0) - 277.18) < 0.01)
  assert.ok(Math.abs(chime('blackwell', 0) - 246.94) < 0.01)
})

test('Ada’s course and vault use Phrygian pickup chimes, and the reunion uses major', () => {
  for (const track of ['ada', 'boss', 'reunion'] as const) {
    const tonic = chime(track, 0, 'ada')
    const second = chime(track, 1, 'ada')
    const semitones = 12 * Math.log2(second / tonic)
    assert.ok(Math.abs(semitones - (track === 'reunion' ? 2 : 1)) < 1e-8)
  }
})

test('every pursuit uses the Memory Wall pickup pitches', () => {
  for (const level of levels) {
    if (!courses[level].chases.length) continue
    for (let degree = 0; degree < 24; degree++) {
      assert.equal(chime('chase', degree, level), chime('tesla', degree))
    }
  }
})
