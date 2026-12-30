import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { musicFile } from '../src/audio.ts'
import { cities, neighbor } from '../src/flight.ts'
import { Game } from '../src/sim.ts'
import { courses, levels } from '../src/levels.ts'
import { spacing } from '../src/warp-split.ts'

test('the city grid has reciprocal directions and one winding progression path', () => {
  const turns = new Set<string>()
  for (const city of cities) {
    let exits = 0
    for (const [x, z] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const i = neighbor(city.i, x, z)
      if (i === undefined) continue
      exits++
      assert.equal(neighbor(i, -x, -z), city.i)
      if (i === city.i + 1) turns.add(x + ',' + z)
    }
    assert.ok(exits >= 2)
    if (city.i) assert.ok(Math.hypot(city.x - cities[city.i - 1].x, city.z - cities[city.i - 1].z) <= 34)
  }
  assert.equal(turns.size, 3)
  assert.equal(neighbor(1, 0, -1), 6)
  assert.equal(neighbor(6, 0, -1), 9)
})

test('all seven pursuits share one loop and fallback while bosses keep their own', () => {
  const chases = levels.filter((level) => courses[level].chases.length)
  assert.equal(chases.length, 7)
  for (const level of chases) assert.equal(musicFile('chase', level), 'chase')
  const tracks = [...levels.map((level) => musicFile('boss', level)), 'chase']
  for (const format of ['ogg', 'm4a']) {
    const sizes = new Set()
    for (const track of tracks) {
      const file = readFileSync(new URL('../public/music/' + track + '.' + format, import.meta.url))
      assert.ok(file.length > 100000)
      assert.equal(
        format === 'ogg' ? file.toString('ascii', 0, 4) : file.toString('ascii', 4, 8),
        format === 'ogg' ? 'OggS' : 'ftyp',
      )
      sizes.add(file.length)
    }
    assert.equal(sizes.size, tracks.length)
  }
})

test('Deadlock damages grounded contact with its shell and either claw, even in training', () => {
  for (const x of [-3, 0, 3]) {
    const g = new Game('hopper')
    const b = g.boss
    b.staged = false
    b.spec = { ...b.spec, hp: 1 }
    b.age = g.tick = 120
    b.phase = 120
    g.ground = 'dome'
    g.p = { ...b.center, x: b.center.x + x, z: b.center.z - 3 }
    g.lanes = g.awake = 16
    g.step()
    assert.equal(b.hits, 0)
    assert.equal(g.lanes, 14)
    assert.ok(g.events.some((e) => e.type === 'crash'))
    g.step()
    assert.equal(g.lanes, 14)
  }
})

test('Hopper split gates and both flight paths clear the bank through touchdown', () => {
  for (const x of [-1, 0, 1])
    for (const gather of [true, false]) {
      const g = new Game('hopper')
      const route = g.splitRoute!
      const pipe = g.halfpipe
      const check = (x: number, y: number, z: number, margin: number) => {
        const d = z - pipe.start
        const dx = x - pipe.center(d)
        if (d < 0 || Math.abs(dx) > 5.5 + margin) return
        assert.ok(y > pipe.floor(d, Math.max(-5.5, Math.min(5.5, dx))) + margin, JSON.stringify({ x, y, z }))
      }
      for (const gate of route.gates)
        for (const side of [-1, 1]) check(gate.x + side * spacing(+gate.gather), gate.y, gate.z, 1.8)
      g.p = { ...route.pad }
      g.ground = 'dispatch'
      g.step({ jump: true, gather: true })
      assert.ok(g.split)
      while (g.split && g.tick < 1000) {
        for (const lane of [g.p.x, g.split.right]) check(lane, g.p.y, g.p.z, 1)
        g.step({ x, gather })
      }
      assert.equal(g.ground, 'join0')
    }
})

test('Ampere carriers and ferries let the gathered pack run and jump freely', () => {
  for (const [from, to] of [
    ['carrier', 'sync'],
    ['carrier3', 'merge'],
    ['k0xf0', 'k0xf1'],
    ['k0xf5', 'hub0'],
  ]) {
    const g = new Game('ampere')
    g.tick = 1
    g.lifts = g.course.lifts(g.tick)
    g.ground = from
    g.p = { ...g.lifts.find((s) => s.id === from)! }
    const input = { z: 1, gather: true }
    for (let i = 0; i < 30; i++) g.step(input)
    assert.equal(g.ride, undefined)
    assert.equal(g.ground, from)
    g.step({ ...input, jump: true, jumpHeld: true })
    assert.ok(g.v.y > 0)
    for (let i = 0; i < 120 && !g.ground; i++) g.step({ ...input, jumpHeld: true })
    assert.equal(g.ground, to)
  }
})

test('rolling through a wide stunt span awards a crystal once and preserves the next drone dive', () => {
  const g = new Game('hopper')
  for (const first of [true, false]) {
    const path = g.paths[0]
    g.p = { ...path.pad }
    g.ground = path.from.id
    g.step({ jump: true, gather: true })
    const flight = g.glide!
    let count = 0
    while (g.glide && g.tick < 2000) {
      const gate = flight.gates[flight.next]
      g.step({
        x: gate ? Math.sign(gate.bank) : 0,
        gather: gate?.fold,
        jump: flight.roll < 0 && gate.z - g.p.z < 3,
      })
      if (g.events.some((e) => e.type === 'stunt')) {
        count++
        assert.ok(g.events.some((e) => e.type === 'crystal' && e.value === 2))
      }
    }
    assert.equal(count, first ? 1 : 0)
    assert.equal(flight.hits, flight.gates.length)
    assert.equal(flight.kills, flight.drones.length)
    g.recover()
  }
})
