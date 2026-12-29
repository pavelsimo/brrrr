import test from 'node:test'
import assert from 'node:assert/strict'
import { cities, shops, Flight } from '../src/flight.ts'

test('the crew can reach every city and shop with continuous flight controls', () => {
  const flight = new Flight(cities[0])
  for (const stop of [...cities, ...shops].sort((a, b) => a.i - b.i)) {
    for (let i = 0; i < 240; i++) {
      const dx = stop.x - flight.x,
        dz = stop.z - flight.z
      flight.step(1 / 60, dx / 5, dz / 5, 0, false, false)
    }
    assert.equal(flight.nearest, stop)
    assert.ok(flight.inRange)
    assert.ok(flight.distance < 0.1)
  }
})
test('boosting and descending clears rooftops with room for the trailing crew', () => {
  const flight = new Flight(cities[0])
  for (const direction of [-1, 1]) {
    for (let i = 0; i < 190; i++) {
      flight.step(1 / 60, 0, direction, -1, true, false)
      assert.ok(flight.y >= 11)
      if (cities.some((c) => Math.abs(flight.z - (c.z - 8.6)) < 6)) assert.ok(flight.y >= 17)
    }
  }
})

test('flight can hover off the link, change altitude and boost even with reduced motion', () => {
  const flight = new Flight(cities[0])
  for (let i = 0; i < 60; i++) flight.step(1 / 60, 0, 1, 1, false, true)
  assert.ok(!flight.inRange)
  assert.equal(flight.index, 0)
  assert.ok(flight.y > 20)
  for (let i = 0; i < 60; i++) flight.step(1 / 60, 0, 0, -1, false, true)
  assert.ok(flight.y < 20)
  assert.ok(Math.abs(flight.vz) < 0.01)
  for (let i = 0; i < 60; i++) flight.step(1 / 60, 1, 0, 0, true, true)
  assert.ok(flight.x > 30)
})
