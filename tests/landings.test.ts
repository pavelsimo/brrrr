import test from 'node:test'
import assert from 'node:assert/strict'
import { checkpointSlab, liftApronDepth } from '../src/arena.ts'
import { spanAt } from '../src/contours.ts'
import { HZ, on, type Surface } from '../src/course.ts'
import { courses, levels } from '../src/levels.ts'
import { Game } from '../src/sim.ts'
import { section } from '../src/slides.ts'
import { frames } from './routes.ts'

test('course decks can share an edge without cutting into each other', () => {
  for (const level of levels) {
    const course = courses[level]
    // The elevator trigger overlaps the final checkpoint.
    const fixed = course.terrain.filter((s) => s !== course.elevator && s !== course.arena)
    const decks = fixed.filter((s) => s.w)
    function check(deck: Surface, other: Surface) {
      // A lower catch floor may be intentionally below a playable roof.
      if (Math.abs(deck.y - other.y) >= 3) return
      if (deck.w && other.w && (deck.contour || other.contour)) {
        const first = Math.max(deck.z - deck.d! / 2, other.z - other.d! / 2)
        const end = Math.min(deck.z + deck.d! / 2, other.z + other.d! / 2)
        if (end <= first + 1e-6) return
        for (let i = 0; i <= 64; i++) {
          const z = first + ((end - first) * i) / 64
          const a = deck.contour ? spanAt(deck, z) : deck
          const b = other.contour ? spanAt(other, z) : other
          assert.ok(
            Math.abs(a.x - b.x) >= (a.w! + b.w!) / 2 - 1e-6,
            level + ' ' + deck.id + ' overlaps ' + other.id,
          )
        }
        return
      }
      if (!deck.w) {
        if (deck.r <= 0 || (other.r <= 0 && !other.w)) return
        if (other.w) return check(other, deck)
        assert.ok(
          Math.hypot(deck.x - other.x, deck.z - other.z) >= deck.r + other.r - 1e-6,
          level + ' ' + deck.id + ' overlaps ' + other.id,
        )
        return
      }
      const overlap = other.w
        ? Math.abs(deck.x - other.x) < (deck.w! + other.w) / 2 - 1e-6 &&
          Math.abs(deck.z - other.z) < (deck.d! + other.d!) / 2 - 1e-6
        : on(other, deck, other.r - 1e-6)
      assert.ok(!overlap, level + ' ' + deck.id + ' overlaps ' + other.id)
    }
    for (const [i, deck] of decks.entries()) {
      for (const other of decks.slice(i + 1)) check(deck, other)
    }
    // Five seconds covers a full cycle of even the slowest ferry.
    for (let tick = 0; tick < 5 * HZ; tick++) {
      const moving = course.lifts(tick)
      for (const [i, deck] of moving.entries()) {
        for (const other of fixed) check(deck, other)
        for (const other of moving.slice(i + 1)) check(deck, other)
      }
    }
  }
})

test('each final checkpoint meets the lift apron without a gap or overlapping faces', () => {
  for (const level of levels) {
    const course = courses[level]
    const { terrain, checkpoints, elevator } = course
    const pad = terrain.find((s) => s.id === checkpoints.at(-1))!
    const start = pad.z - pad.d! / 2
    const apron = elevator.z - elevator.d! / 2 - liftApronDepth
    const slab = checkpointSlab(pad, course)
    assert.ok(slab.d! > 0 && slab.y === elevator.y, level)
    assert.ok(Math.abs(slab.z - slab.d! / 2 - start) < 1e-6, level)
    assert.ok(Math.abs(slab.z + slab.d! / 2 - apron) < 1e-6, level)
  }
})

test('Volta catches a close first jump once and still rejects a clear undershoot', () => {
  for (const runup of [70, 71, 72]) {
    const g = new Game('volta')
    let landings = 0
    for (const input of frames(runup + ' w,102 wj')) {
      g.step(input)
      if (g.events.some((event) => event.type === 'land')) landings++
    }
    assert.equal(g.ground, runup === 70 ? '' : 'bus')
    assert.equal(landings, runup === 70 ? 0 : 1)
  }
})

test('Turing catches an expanding rim under a falling rider and carries them as it opens', () => {
  const g = new Game('turing')
  g.tick = 300
  g.lifts = g.course.lifts(g.tick)
  const s = g.lifts[0]
  g.ground = ''
  g.p = { x: s.x + s.w! / 2 + 0.33, z: s.z, y: s.y + 0.01 }
  g.v.y = -10
  assert.equal(g.below, undefined)
  g.step()
  assert.equal(g.ground, '')
  for (let i = 0; i < 10; i++) {
    g.step()
    assert.equal(g.ground, s.id)
    assert.equal(g.p.y, s.y)
  }
})

test('Kepler slide edges support the same footprint as the landing marker', () => {
  const g = new Game('kepler')
  const slide = g.course.slides![0]
  const s = section(slide, slide.end - 4)
  g.tick = 1
  g.ground = ''
  g.p = { x: s.x + s.w! / 2 + 0.2, z: s.z, y: s.y + 0.03 }
  g.v.y = -10
  assert.equal(g.below?.id, slide.id)
  for (let i = 0; i < 10; i++) {
    g.step()
    assert.equal(g.ground, slide.id)
    assert.equal(g.p.y, s.y)
  }
})
