import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { Level } from '../src/levels.ts'
import { Game } from '../src/sim.ts'
import { frames } from './routes.ts'

function atCheckpoint(level: Level, id: string, tick = 0) {
  const g = new Game(level)
  const pad = g.course.terrain.find((s) => s.id === id)!
  assert.ok(pad, id)
  g.tick = tick
  g.lifts = g.course.lifts(tick)
  g.anchor = { ...pad }
  g.p = { ...pad }
  g.ground = id
  g.lanes = g.awake = 32
  return g
}
function fromCheckpoint(level: Level, id: string, inputs: string) {
  const g = atCheckpoint(level, id)
  const events: string[] = []
  let checkpoint = 0
  for (const input of frames(inputs)) {
    g.step(input)
    for (const event of g.events) {
      events.push(event.type)
      if (event.type === 'checkpoint') checkpoint = g.tick
    }
    assert.equal(g.lanes, 32, level + ' at ' + g.tick)
  }
  assert.ok(!events.includes('recover'))
  return { g, events, checkpoint }
}

test('Hopper can drive the convoy and open both locks without jumping', () => {
  const first = fromCheckpoint('hopper', 'join0', '64 wd,375 w')
  assert.equal(first.g.ground, 'join1')
  // The set pieces between the two halves have their own tests.
  const second = fromCheckpoint('hopper', 'hub1', '170 w,50 wg,210 w')
  assert.equal(second.g.ground, 'join2')
  const events = [...first.events, ...second.events]
  assert.ok(!events.includes('land'))
  assert.equal(events.filter((e) => e === 'smash').length, 3)
  assert.equal(events.filter((e) => e === 'unlock').length, 2)
  assert.ok(events.includes('shield'))
})

test('Hopper’s faster outside lane rewards steering around the three blockers', () => {
  const { g, events } = fromCheckpoint('hopper', 'join0', '61 wa,129 w,18 wa,50 w,39 wd,70 w')
  assert.equal(g.ground, 'join1')
  assert.ok(events.includes('cache'))
  assert.equal(g.encounters.hazards.tripped.size, 0)
})

for (const [level, checkpoint, approach] of [
  ['volta', 'join0', '61 w,54 wdj,107 w,85 waj,21 w'],
  ['rubin', 'join1', '63 w,45 waj,24 wg,54 w'],
] as const) {
  test(level + ' spends Clone on the first lock and loses four lanes if the rider skips the turn', () => {
    const { g, events } = fromCheckpoint(level, checkpoint, approach)
    assert.ok(events.includes('clone'))
    assert.ok(events.includes('unlock'))
    assert.equal(g.clone, false)
    const crashed = frames('70 w').some((input) => {
      g.step(input)
      return g.events.some((e) => e.type === 'crash')
    })
    assert.ok(crashed)
    assert.equal(g.lanes, 28)
  })
}

test('Volta breaks the lock on landing and swerves onto the exit coil without a third jump', () => {
  const { g, events } = fromCheckpoint(
    'volta',
    'join0',
    '61 w,54 wdj,107 w,85 waj,21 w,52 wd,62 w,30 wa,110 w',
  )
  assert.equal(g.ground, 'join1')
  assert.deepEqual(
    events.filter((e) => e !== 'checkpoint' && e !== 'crystal'),
    ['jump', 'land', 'clone', 'jump', 'unlock', 'land', 'spring', 'land'],
  )
})

test('Kepler can ram two gates and both patrols or weave down the faster ice lane', () => {
  const heavy = fromCheckpoint('kepler', 'join1', '65 wa,122 w,53 wd,43 w,53 wa,80 w,65 wd,57 w')
  assert.equal(heavy.g.ground, 'join2')
  assert.deepEqual(
    heavy.events.filter((e) => e !== 'checkpoint' && e !== 'crystal'),
    ['mega', 'shield', 'unlock', 'smash', 'smash', 'unlock'],
  )
  const fast = fromCheckpoint('kepler', 'join1', '86 wd,97 w,20 wa,50 w,20 wd,110 w')
  assert.equal(fast.g.ground, 'join2')
  assert.ok(fast.events.includes('cache'))
  assert.ok(fast.checkpoint > 0 && fast.checkpoint < heavy.checkpoint)
})

test('Volta can link two coils, grab Warp Boost in midair and make the next checkpoint', () => {
  const { g, events } = fromCheckpoint('volta', 'join0', '103 wa,235 w,66 wd,63 wg')
  assert.equal(g.ground, 'join1')
  assert.deepEqual(
    events.filter((e) => e === 'spring' || e === 'cache'),
    ['spring', 'cache', 'spring'],
  )
})

for (const [level, start, end] of [
  ['ampere', 'join0', 'join1'],
  ['kepler', 'hub1', 'join3'],
  ['rubin', 'join1', 'join2'],
] as const) {
  test(level + ' has a working outside rail after dispatch', () => {
    const { g, events } = fromCheckpoint(level, start, '84 wa,360 w')
    assert.equal(g.ground, end)
    assert.ok(events.includes('rail'))
  })
}

test('Turing can carve around both sweepers and descend without a jump', () => {
  const { g, events } = fromCheckpoint('turing', 'join2', '113 wd,20 w,55 wd,28 w,63 wa,170 w')
  assert.equal(g.ground, 'join3')
  assert.ok(events.includes('slide'))
  assert.ok(!events.includes('jump'))
})

test('Maxwell can collect Thread Block above the furnace and smash through the lock', () => {
  const { g, events } = fromCheckpoint('maxwell', 'join1', '94 wa,198 w,60 wd,180 w')
  assert.equal(g.ground, 'join2')
  assert.ok(events.includes('mega'))
  assert.ok(events.includes('unlock'))
})

test('Blackwell can jump from the outside terrace to the dome entrance', () => {
  const { g, events } = fromCheckpoint('blackwell', 'hub1', '102 wa,84 w,38 wa,44 wg,49 w,62 wdj,70 wg,30 w')
  assert.equal(g.ground, 'join2')
  assert.ok(events.includes('cache'))
})

test('Pascal can bypass the piston climbs on the outside springs', () => {
  for (const [start, end, side] of [
    ['join0', 'join1', 'a'],
    ['spillway', 'join3', 'd'],
  ] as const) {
    const { g, events } = fromCheckpoint('pascal', start, '108 w' + side + ',207 w,76 wg,60 w')
    assert.equal(g.ground, end)
    assert.equal(events.filter((e) => e === 'spring').length, 2)
  }
})

test('Rubin smashes the lock on the needle, crosses right and banks left for Warp Boost', () => {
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
    '63 w,47 waj,24 wg,54 w,103 wd,43 w,84 wa,62 w,18 wd,40 w',
  )
  assert.equal(g.ground, 'join2')
  assert.deepEqual(
    events.filter((e) => ['clone', 'shield', 'unlock', 'cache'].includes(e)),
    ['clone', 'unlock', 'cache'],
  )
})

test('Maxwell can thread the upper catwalk between the staggered blockers', () => {
  const { g, events } = fromCheckpoint('maxwell', 'join2', '85 wa,35 waj,38 wgb,48 w,15 wa,61 w,25 wd,105 w')
  assert.equal(g.ground, 'join3')
  assert.equal(events.filter((e) => e === 'jump').length, 1)
  assert.ok(events.includes('cache'))
})

test('Maxwell cuts right and jumps the gap to catch Warp Boost on the other pallet', () => {
  const straight = atCheckpoint('maxwell', 'join2', 14)
  const driven = atCheckpoint('maxwell', 'join2', 14)
  const pallets = new Set<string>()
  for (const input of frames('68 w,100 wjg,39 wg,54 wdjg,140 wg')) {
    straight.step({ z: 1 })
    driven.step(input)
    if (driven.ground.startsWith('pallet')) pallets.add(driven.ground)
    if (driven.anchor.id === 'join3') break
  }
  assert.deepEqual([...pallets], ['palletA', 'palletB'])
  assert.equal(driven.anchor.id, 'join3')
  assert.equal(driven.encounters.effect, 'cache')
  assert.equal(driven.lanes, 32)
  assert.ok(straight.encounters.effect !== 'cache')
  assert.ok(straight.lanes < 32)
})

test('Pascal breaks through on the first landing after going giant', () => {
  const without = atCheckpoint('pascal', 'join0', 121),
    withBlock = atCheckpoint('pascal', 'join0', 121)
  const start = without.course.terrain.find((s) => s.id === 'join0')!
  const block = without.course.powers.findIndex((p) => p.kind === 'mega' && p.z > start.z)
  without.encounters.used.add(block)
  const wall = without.encounters.hazards.locks.find((q) => q.z > start.z)!
  let pickupX = 0
  for (const input of frames('66 wd,24 w,80 wjg,17 wg,57 wajg,95 wg')) {
    without.step(input)
    withBlock.step(input)
    if (withBlock.ground === 'jackA' && withBlock.mega) pickupX = withBlock.p.x - start.x
    if (withBlock.ground === 'anvil' && withBlock.p.z > wall.z + 2) break
  }
  assert.ok(pickupX > 3.5)
  assert.ok(Math.abs(withBlock.p.x - start.x) < 1)
  assert.equal(without.ground, 'anvil')
  assert.equal(without.v.z, 0)
  assert.ok(!wall.broken)
  assert.equal(withBlock.ground, 'anvil')
  assert.ok(withBlock.mega)
  assert.ok(withBlock.encounters.hazards.locks.find((q) => q.z === wall.z)!.broken)
})
