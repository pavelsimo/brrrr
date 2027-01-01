import test from 'node:test'
import assert from 'node:assert/strict'
import { on, dist } from '../src/course.ts'
import { Game } from '../src/sim.ts'
import { levels } from '../src/levels.ts'
import { drives } from '../src/track.ts'
import { frames } from './routes.ts'

test('Tesla lets the player land narrow and Pop through a patrol without a power-up', () => {
  const g = new Game('tesla')
  for (const i of frames('113 w,55 wja,67 w,155 wjg,45 w,110 wj,155 wjg,25 w,45 wj,45 wg')) g.step(i)
  assert.equal(g.ground, 'byte')
  assert.equal(g.lanes, 32)
  for (const i of frames('72 wg')) g.step(i)
  assert.equal(g.ground, 'runout')
  assert.equal(g.encounters.smashed, 0)
  assert.ok(g.coherence.popReady)
  g.step({ z: 1 })
  assert.ok(g.events.some((e) => e.type === 'warpPop'))
  assert.equal(g.encounters.smashed, 1)
  // Tap Gather on the way out to reflect the dispatch gun's first shot.
  let returned = false
  for (const i of frames('42 w,1 wg,56 w')) {
    g.step(i)
    returned ||= g.events.some((e) => e.type === 'parry')
  }
  assert.ok(returned)
  assert.equal(g.encounters.smashed, 2)
  assert.equal(g.ground, 'dispatch')
  assert.equal(g.lanes, 32)
  assert.equal(g.encounters.used.size, 0)
  assert.deepEqual(g.encounters.strips, g.course.district.strips)
})

test('every strip sits on a deck, triggers once, and follows its carrier', () => {
  for (const level of levels) {
    const g = new Game(level)
    const e = g.encounters
    for (const [id, strip] of Object.entries(e.strips)) {
      const fixed = g.course.terrain.find((q) => q.id === id)
      const deck = fixed ?? g.course.lifts(115).find((q) => q.id === id)!
      assert.ok(deck, level + '/' + id)
      assert.notEqual(id, 'runway')
      assert.equal(strip.kind === 'mega', level === 'ampere' && ['forge', 'feedBelt'].includes(id))
      g.p = { x: deck.x + strip.x, y: deck.y, z: deck.z + strip.z }
      assert.ok(on(g.p, deck, 0), level + '/' + id)
      if (fixed) {
        for (const ring of g.rings)
          if (Math.abs(ring.y - deck.y - 1) < 2) assert.ok(dist(ring, g.p) > 2, level + '/' + id)
      }
      e.cross(g, deck)
      assert.equal(e.effect, strip.kind)
      assert.equal(e.until, g.tick + drives[strip.kind].ticks)
      e.advance(e.until - 1)
      assert.equal(e.effect, strip.kind)
      g.tick = e.until
      e.advance(g.tick)
      e.cross(g, deck)
      assert.equal(e.effect, null)
    }
  }
})

test('jumping above a speed strip leaves it ready for the landing', () => {
  const g = new Game('ampere')
  g.tick = 1
  const deck = g.course.terrain.find((q) => q.id === 'cacheIn')!
  const strip = g.encounters.strips.cacheIn
  g.p = { x: deck.x + strip.x, y: deck.y + 1, z: deck.z + strip.z }
  g.ground = ''
  g.step()
  assert.equal(g.encounters.used.size, 0)
  while (!g.ground && g.tick < 120) g.step()
  assert.equal(g.ground, deck.id)
  assert.equal(g.encounters.effect, 'cache')
  assert.ok(g.encounters.used.has(deck.id))
})
