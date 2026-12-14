import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { Level } from '../src/levels.ts'
import { Game } from '../src/sim.ts'
import { frames, maxwell, pascal } from './routes.ts'

function fromCheckpoint(level: Level, id: string, inputs: string) {
  const g = new Game(level)
  const pad = g.course.terrain.find((s) => s.id === id)!
  g.anchor = { ...pad }
  g.p = { ...pad }
  g.ground = id
  g.lanes = g.awake = 32
  const events: string[] = []
  for (const input of frames(inputs)) {
    g.step(input)
    for (const event of g.events) events.push(event.type)
    assert.equal(g.lanes, 32, level + ' at ' + g.tick)
  }
  assert.ok(!events.includes('recover'))
  return { g, events }
}

test('Hopper can drive the convoy and open both locks without jumping', () => {
  const { g, events } = fromCheckpoint('hopper', 'join0', '64 wd,375 w,64 wa,460 w')
  assert.equal(g.ground, 'join2')
  assert.ok(!events.includes('land'))
  assert.equal(events.filter((e) => e === 'smash').length, 3)
  assert.equal(events.filter((e) => e === 'unlock').length, 2)
  assert.ok(events.includes('shield'))
})

test('Hopper’s faster outside lane rewards steering around the three blockers', () => {
  const { g, events } = fromCheckpoint('hopper', 'join0', '61 wa,129 w,22 wa,50 w,39 wd,70 w')
  assert.equal(g.ground, 'join1')
  assert.ok(events.includes('cache'))
  assert.equal(g.encounters.hazards.tripped.size, 0)
})

test('Volta can link two coils, grab Cache in midair and make the next checkpoint', () => {
  const { g, events } = fromCheckpoint('volta', 'join0', '103 wa,235 w,66 wd,63 wg')
  assert.equal(g.ground, 'join1')
  assert.deepEqual(
    events.filter((e) => e === 'spring' || e === 'cache'),
    ['spring', 'cache', 'spring'],
  )
})

for (const [level, start, end] of [
  ['ampere', 'join0', 'join1'],
  ['kepler', 'join3', 'join4'],
  ['rubin', 'join1', 'join2'],
] as const) {
  test(level + ' has a working outside rail after dispatch', () => {
    const { g, events } = fromCheckpoint(level, start, '84 wa,360 w')
    assert.equal(g.ground, end)
    assert.ok(events.includes('rail'))
  })
}

test('Turing can carve around both sweepers and descend without a jump', () => {
  const { g, events } = fromCheckpoint('turing', 'join7', '103 wd,20 w,55 wd,28 w,63 wa,170 w')
  assert.equal(g.ground, 'join8')
  assert.ok(events.includes('slide'))
  assert.ok(!events.includes('jump'))
})

test('Maxwell can collect Tensor above the furnace and smash through the lock', () => {
  const { g, events } = fromCheckpoint('maxwell', 'join1', '94 wa,198 w,60 wd,180 w')
  assert.equal(g.ground, 'join2')
  assert.ok(events.includes('tensor'))
  assert.ok(events.includes('unlock'))
})

test('Blackwell can catch Overclock and jump from the outside terrace to the dome entrance', () => {
  const { g, events } = fromCheckpoint('blackwell', 'join1', '102 wa,84 w,38 wa,44 wg,49 w,62 wdj,70 wg,80 w')
  assert.equal(g.ground, 'join2')
  assert.ok(events.includes('clock'))
  assert.ok(events.includes('cache'))
})

test('Pascal can bypass the piston climbs on the outside springs', () => {
  for (const [id, side] of [
    [0, 'a'],
    [2, 'd'],
  ] as const) {
    const { g, events } = fromCheckpoint('pascal', 'join' + id, '108 w' + side + ',207 w,76 wg,60 w')
    assert.equal(g.ground, 'join' + (id + 1))
    assert.equal(events.filter((e) => e === 'spring').length, 2)
  }
})

test('Rubin takes the raised shield, crosses right to the lock and banks left for Cache', () => {
  const straight = new Game('rubin')
  const pad = straight.course.terrain.find((s) => s.id === 'join1')!
  straight.anchor = { ...pad }
  straight.recover()
  straight.lanes = straight.awake = 32
  const missed = frames('63 w,45 wj,24 wg,120 w').some((a) => {
    straight.step(a)
    return straight.events.some((e) => e.type === 'recover')
  })
  assert.ok(missed)
  const { g, events } = fromCheckpoint(
    'rubin',
    'join1',
    '63 w,45 waj,24 wg,54 w,82 wd,60 w,63 wa,73 w,18 wd,40 w',
  )
  assert.equal(g.ground, 'join2')
  assert.deepEqual(
    events.filter((e) => ['clone', 'shield', 'unlock', 'cache'].includes(e)),
    ['clone', 'shield', 'unlock', 'cache'],
  )
})

test('Maxwell can thread the upper catwalk between the staggered blockers', () => {
  const { g, events } = fromCheckpoint('maxwell', 'join4', '85 wa,35 waj,45 wg,48 w,15 wa,61 w,25 wd,105 w')
  assert.equal(g.ground, 'join5')
  assert.equal(events.filter((e) => e === 'jump').length, 1)
  assert.ok(events.includes('cache'))
})

test('Maxwell cuts right and jumps the gap to catch Cache on the other pallet', () => {
  const straight = new Game('maxwell')
  const driven = new Game('maxwell')
  for (const input of frames(maxwell)) {
    const crossing = straight.anchor.id === 'join4'
    straight.step(crossing ? { z: 1 } : input)
    driven.step(input)
    if (driven.anchor.id === 'join5') break
  }
  assert.equal(driven.anchor.id, 'join5')
  assert.equal(driven.encounters.effect, 'cache')
  assert.equal(driven.lanes, 32)
  assert.equal(straight.lanes, 28)
})

test('Pascal breaks through on the first landing after turning into a cube', () => {
  const without = new Game('pascal'),
    withCube = new Game('pascal')
  const start = without.course.terrain.find((s) => s.id === 'join0')!
  const tensor = without.course.powers.findIndex((p) => p.kind === 'tensor' && p.z > start.z)
  without.encounters.used.add(tensor)
  const wall = without.encounters.hazards.locks.find((q) => q.z > start.z)!
  for (const input of frames(pascal)) {
    without.step(input)
    withCube.step(input)
    if (withCube.ground === 'anvil' && withCube.p.z > wall.z + 2) break
  }
  assert.equal(without.ground, 'anvil')
  assert.equal(without.v.z, 0)
  assert.ok(!wall.broken)
  assert.equal(withCube.ground, 'anvil')
  assert.ok(withCube.cube)
  assert.ok(withCube.encounters.hazards.locks.find((q) => q.z === wall.z)!.broken)
})
