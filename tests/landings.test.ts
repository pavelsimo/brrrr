import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/sim.ts'
import { section } from '../src/slides.ts'
import { frames } from './routes.ts'

test('Volta catches a close first jump once and still rejects a clear undershoot', () => {
  for (const runup of [75, 79, 80]) {
    const g = new Game('volta')
    let landings = 0
    for (const input of frames(runup + ' w,102 wj')) {
      g.step(input)
      if (g.events.some((event) => event.type === 'land')) landings++
    }
    assert.equal(g.ground, runup === 75 ? '' : 'bus')
    assert.equal(landings, runup === 75 ? 0 : 1)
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
