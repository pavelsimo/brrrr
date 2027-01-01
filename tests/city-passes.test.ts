import test from 'node:test'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { HZ } from '../src/course.ts'
import { passages, passTime, type PassCity } from '../src/city-passes.ts'
import { Game } from '../src/sim.ts'
import clears from './pilot/clears.json' with { type: 'json' }
import { decode } from './pilot/tape.ts'

for (const level of Object.keys(passages) as PassCity[]) {
  const { start, duration } = passages[level]
  test(`${level} plays one complete pass on the recorded route`, () => {
    const g = new Game(level)
    let departure = 0
    for (const input of decode(clears[level].tape)) {
      g.step(input)
      if (!departure && g.p.z >= start) departure = g.tick
      if (g.tick % 2 !== 0) continue
      const t = passTime(g, false)
      // The sound and view can sample the same frame in either order.
      assert.equal(passTime(g, false), t)
      if (!departure) assert.equal(t, undefined)
      else {
        const elapsed = g.tick - departure - (departure % 2)
        if (elapsed > duration * HZ) {
          assert.equal(t, undefined)
          return
        }
        assert.equal(t, elapsed / (duration * HZ))
      }
    }
    assert.fail('The pass did not finish')
  })
}

test('braking, jumping and recrossing cannot hold or restart a pass', () => {
  const g = new Game('tesla')
  g.p.z = passages.tesla.start
  g.tick = 500
  assert.equal(passTime(g, false), 0)
  g.tick += (HZ * passages.tesla.duration) / 2
  assert.equal(passTime(g, false), 0.5)
  g.p.z -= 2
  g.p.y += 4
  g.tick += HZ
  assert.equal(passTime(g, false), undefined)
  g.p.z += 2
  g.tick++
  assert.equal(passTime(g, false), undefined)
  g.tick = 0
  assert.equal(passTime(g, false), undefined)
  g.tick = 500
  assert.equal(passTime(g, false), 0)
})

test('reduced motion cancels the pass for this run only and late entry skips it', () => {
  for (const late of [false, true]) {
    const g = new Game('kepler')
    g.tick = 800
    g.p.z = passages.kepler.start + (late ? 20 : 0)
    assert.equal(passTime(g, false), late ? undefined : 0)
    assert.equal(passTime(g, true), undefined)
    g.tick += HZ
    assert.equal(passTime(g, false), undefined)
  }
  const fresh = new Game('kepler')
  fresh.tick = 800
  fresh.p.z = passages.kepler.start
  assert.equal(passTime(fresh, false), 0)
  assert.equal(passTime(new Game('rubin'), false), undefined)
})

test('city models keep the named attachment points, paint and occlusion channel after compression', () => {
  const names = {
    tesla: ['Capsule', 'Passenger', 'Glass', 'Receiver', 'Tube'],
    kepler: ['Cetacean'],
    ampere: ['Trolley', 'Crucible', 'Bridge'],
    maxwell: ['Tug', 'Windows', 'Tow'],
    turing: ['Dart', 'Canopy'],
  }
  for (const city of Object.keys(passages) as PassCity[]) {
    const data = readFileSync(new URL('../public/pass-' + passages[city].file + '.glb', import.meta.url))
    // The first chunk in a binary glTF contains the scene in JSON.
    const doc = JSON.parse(data.toString('utf8', 20, 20 + data.readUInt32LE(12)))
    const parts = new Set(doc.nodes.map((node: { name?: string }) => node.name))
    for (const name of names[city]) assert.ok(parts.has(name), city + ' needs ' + name)
    for (const mesh of doc.meshes) {
      for (const prim of mesh.primitives) {
        assert.equal(doc.accessors[prim.attributes.COLOR_0]?.type, 'VEC4', city)
      }
    }
  }
})
