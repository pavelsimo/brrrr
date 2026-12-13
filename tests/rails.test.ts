import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/sim.ts'
import { frames, rubin } from './routes.ts'

test('Rubin rides all four switchbacks without steering and saves each new floor', () => {
  const g = new Game('rubin')
  const landings = []
  // Mirror the recorded route through the east dock.
  for (const action of frames(rubin)) {
    const link = g.link
    const previous = g.p.y
    if (link) g.step()
    else g.step(g.anchor.id === 'roof' ? { ...action, x: -action.x } : action)
    if (link) {
      assert.ok((g.p.y - previous) * (link.to.y - link.from.y) >= 0)
      if (!g.link) {
        assert.equal(g.ground, link.to.id)
        assert.equal(g.anchor.id, link.to.id)
        assert.equal(g.p.y, link.to.y)
        landings.push(g.p.y)
      }
    }
    assert.ok(!g.events.some((e) => e.type === 'recover'))
    if (g.finished) break
  }
  assert.deepEqual(landings, [18, 2, 25, 7])
  assert.equal(g.dock, '82')
  assert.ok(g.finished)
  assert.equal(g.lanes, 32)
})

test('jumping off late in a drop can reach the lower deck before recovery', () => {
  const g = new Game('rubin')
  for (const action of frames(rubin)) {
    g.step(action)
    if (g.link?.to.id === 'valley' && g.p.z >= 126) break
  }
  assert.ok(g.p.y < g.anchor.y - 7)
  g.step({ jump: true })
  assert.equal(g.link, undefined)
  assert.equal(g.rail, -1)
  assert.ok(g.v.y > 0)
  for (let i = 0; i < 100; i++) g.step({ z: 1 })
  assert.equal(g.ground, 'valley')
  assert.equal(g.anchor.id, 'valley')
})

test('missing a rail resets the rider on the previous roof and allows a retry', () => {
  const g = new Game('rubin')
  for (const action of frames(rubin)) {
    g.step(action)
    if (g.link?.to.id === 'valley' && g.p.z >= 110) break
  }
  g.step({ jump: true })
  for (let i = 0; i < 300 && !g.ground; i++) g.step({ x: 1 })
  assert.equal(g.ground, 'ridge')
  assert.equal(g.p.y, 19)
  for (let i = 0; i < 100; i++) g.step({ z: 1 })
  assert.equal(g.link?.to.id, 'valley')
})
