import test from 'node:test'
import assert from 'node:assert/strict'
import { Chain } from '../src/chain.ts'
import { courses, levels } from '../src/levels.ts'
import { matrixCell } from '../src/matrix.ts'
import { Game } from '../src/sim.ts'

test('matrix floors show row-by-column products and leave their input strips inactive', () => {
  for (const level of levels) {
    const course = courses[level]
    assert.ok(course.matrices.size)
    for (const floor of course.matrices.values()) {
      const { deck, width, depth, pattern } = floor
      const { rows, columns } = pattern
      assert.ok(width > 0 && width < deck.w! && depth > 0 && depth < deck.d!)
      assert.equal(rows.length, 7)
      assert.equal(columns.length, 7)
      for (const v of [...rows, ...columns]) {
        assert.equal(v.length, 4)
        assert.ok(v.every((sign) => Math.abs(sign) === 1))
      }
      let gold = 0
      for (let row = -1; row <= 7; row++) {
        for (let col = -1; col <= 7; col++) {
          const cell = matrixCell(floor, {
            x: deck.x + (Math.max(-3.75, Math.min(3.75, col - 3)) * width) / 8,
            z: deck.z + (Math.max(-3.75, Math.min(3.75, 3 - row)) * depth) / 8,
            y: deck.y,
          })
          if (!rows[row] || !columns[col]) {
            assert.equal(cell, undefined)
            continue
          }
          // With ±1 operands every mismatch costs two points.
          const mismatches = rows[row].filter((v, k) => v !== columns[col][k]).length
          assert.deepEqual(cell, { row, col, value: 4 - 2 * mismatches })
          if (!mismatches) gold++
        }
      }
      assert.ok(gold > 0 && gold < 49)
    }
  }
})

test('crossing Volta’s gold diagonal pays once per run, even after a recovery', () => {
  const g = new Game('volta')
  const chain = new Chain()
  const run = () => {
    for (let i = 0; i < 80; i++) {
      g.step({ z: 1 })
      chain.update(g)
    }
  }
  run()
  assert.equal(chain.count, 1)
  assert.equal(g.shared, 4)
  assert.equal(g.matrixHits.get('runway')?.row, 3)
  g.shared = 0
  g.recover()
  run()
  assert.equal(g.shared, 0)
  assert.equal(chain.count, 1)
  assert.equal(new Game('volta').matrixHits.size, 0)
})

test('only contact counts, and a matrix hit on touchdown cannot rescue that same landing', () => {
  const g = new Game('volta')
  g.tick = 1
  g.ground = ''
  g.lanes = g.awake = 32
  // The near-right corner of the diagonal leaves part of a spread warp off the edge.
  g.p = { x: 3.4, y: 1, z: -0.9 }
  g.step()
  assert.equal(g.shared, 0)
  while (!g.ground && g.tick < 120) g.step()
  assert.equal(g.ground, 'runway')
  assert.equal(g.shared, 4)
  assert.ok(g.lanes < 32)
  assert.ok(!g.events.some((event) => event.type === 'shared'))
  assert.ok(g.events.some((event) => event.type === 'matrix'))
  assert.equal(new Chain().update(g), false)
})

test('both Hopper matrix floors trigger independently on a +4 landing', () => {
  const g = new Game()
  const hits = []
  for (const { deck, pattern, width, depth } of g.course.matrices.values()) {
    const row = pattern.cells.findIndex((line) => line.includes(4))
    const col = pattern.cells[row].indexOf(4)
    g.ground = ''
    g.p = { x: deck.x + ((col - 3) * width) / 8, y: deck.y + 0.01, z: deck.z - ((row - 3) * depth) / 8 }
    g.v = { x: 0, y: -4, z: 0 }
    g.step({ z: 1 })
    if (g.events.some((event) => event.type === 'matrix')) hits.push(g.ground)
    assert.equal(g.shared, 4)
  }
  assert.deepEqual(hits, ['bus', 'bank'])
})
