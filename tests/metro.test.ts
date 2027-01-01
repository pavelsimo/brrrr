import test from 'node:test'
import assert from 'node:assert/strict'
import { HZ } from '../src/course.ts'
import { carPitch, MetroTraffic } from '../src/metro.ts'
import { Game } from '../src/sim.ts'

test('Rubin passes start and finish inside the portals and keep rolling after a rail jump', () => {
  const g = new Game('rubin')
  const metro = new MetroTraffic(g.course.rails)
  while (!g.link && g.tick < 300) g.step({ z: 1 })
  assert.equal(g.link?.from.id, 'runway')
  const [outbound, inbound] = metro.lines
  const clear = 22 + 2 * carPitch + 4
  metro.update(g, false)
  g.step()
  metro.update(g, false)
  assert.ok(outbound.active && outbound.x > clear)
  const before = outbound.x
  g.step({ jump: true })
  assert.equal(g.link, undefined)
  for (let i = 1; i < HZ; i++) g.step()
  metro.update(g, false)
  assert.ok(Math.abs(outbound.x - (before - 24)) < 1e-6)
  assert.equal(inbound.active, false)
  while (outbound.active && g.tick < 10 * HZ) {
    g.step()
    metro.update(g, false)
  }
  assert.ok(!outbound.active && outbound.x < -clear)
  assert.ok(inbound.active)
  const x = inbound.x
  metro.update(g, false)
  assert.equal(inbound.x, x)
  g.step()
  metro.update(g, false)
  assert.ok(inbound.x > x)
})

test('retries, reduced motion and a fresh run cannot leave a train in midair', () => {
  const g = new Game('rubin')
  const metro = new MetroTraffic(g.course.rails)
  const enter = (id: string) => {
    g.link = g.course.rails.find((r) => r.from.id === id)!
    metro.update(g, false)
  }
  g.tick = 100
  enter('runway')
  g.tick += HZ
  enter('spur')
  const [, returnTrain] = metro.lines
  // The spur joins the already scheduled service.
  assert.ok(returnTrain.start > g.tick)
  g.tick += HZ * 2
  metro.update(g, false)
  assert.ok(returnTrain.active)
  metro.update(g, true)
  assert.ok(metro.lines.every((l) => !l.active))
  g.tick = 20
  enter('railIn-1')
  g.tick += HZ
  metro.update(g, false)
  assert.equal(metro.lines.filter((l) => l.active).length, 1)
  metro.update(new Game('rubin'), false)
  assert.ok(metro.lines.every((l) => !l.active))
})

test('both sides of every Rubin rail clear the passing cabins and overhead beams', () => {
  const { rails } = new Game('rubin').course
  const { lines } = new MetroTraffic(rails)
  for (const { from, path } of rails) {
    assert.ok(
      lines.some((line) => line.stops.includes(from.id)),
      from.id,
    )
    for (const { z, y, angle, scale } of lines) {
      for (const p of path) {
        const across = (p.z - z) * Math.cos(angle) - p.x * Math.sin(angle)
        if (Math.abs(across) > 2.4 * scale + 1) continue
        // Two metres below the cabin centre, five up to the wheel crown.
        assert.ok(y - 2 * scale > p.y + 5 || y + 5 * scale < p.y - 2, from.id)
      }
    }
  }
})
