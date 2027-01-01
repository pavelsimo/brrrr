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

test('Hopper can use a Pop and a jump to clear the convoy', () => {
  const first = fromCheckpoint('hopper', 'join0', '64 wd,110 wg,10 w,16 wgb,77 wg,10 w,95 wjg,45 wg')
  assert.equal(first.g.ground, 'join1')
  // The set pieces between the two halves have their own tests.
  const second = fromCheckpoint('hopper', 'hub1', '120 w,130 wg,185 w')
  assert.equal(second.g.ground, 'join2')
  const events = [...first.events, ...second.events]
  assert.equal(events.filter((e) => e === 'jump').length, 1)
  assert.equal(events.filter((e) => e === 'smash').length, 1)
  assert.equal(events.filter((e) => e === 'warpPop').length, 3)
})

test('Hopper’s faster outside lane rewards steering around the three blockers', () => {
  const { g, events } = fromCheckpoint('hopper', 'join0', '61 wa,129 w,18 wa,44 w,39 wd,70 w')
  assert.equal(g.ground, 'join1')
  assert.ok(events.includes('cache'))
  assert.equal(g.encounters.hazards.tripped.size, 0)
})

for (const [level, checkpoint, approach] of [
  ['volta', 'join0', '61 w,54 wdj,107 w,85 waj,21 w'],
  ['rubin', 'spillway', '63 w,45 waj,24 wg,54 w'],
] as const) {
  test(level + ' loses four lanes to the sweeper if the rider skips the turn', () => {
    const { g } = fromCheckpoint(level, checkpoint, approach)
    const crashed = frames('70 w').some((input) => {
      g.step(input)
      return g.events.some((e) => e.type === 'crash')
    })
    assert.ok(crashed)
    assert.equal(g.lanes, 28)
  })
}

test('Volta lands on the terminal and swerves onto the exit coil without a third jump', () => {
  const { g, events } = fromCheckpoint(
    'volta',
    'join0',
    '61 w,54 wdj,107 w,85 waj,21 w,52 wd,62 w,30 wa,110 w',
  )
  assert.equal(g.ground, 'join1')
  assert.deepEqual(
    events.filter((e) => ['jump', 'land', 'spring'].includes(e)),
    ['jump', 'land', 'jump', 'land', 'spring', 'land'],
  )
})

test('Kepler can chain two Pops on the west route or carve down the faster ice lane', () => {
  const heavy = fromCheckpoint('kepler', 'join0', '65 wa,60 w,62 wg,53 wdg,43 w,53 wag,65 wg,65 wd,57 w')
  assert.equal(heavy.g.ground, 'join1')
  assert.equal(heavy.events.filter((e) => e === 'warpPop').length, 2)
  const fast = fromCheckpoint('kepler', 'join0', '86 wd,290 w')
  assert.equal(fast.g.ground, 'join1')
  assert.ok(fast.events.includes('cache'))
  assert.ok(fast.checkpoint > 0 && fast.checkpoint < heavy.checkpoint)
})

test('Volta can link two coils, trigger Warp Boost on the second landing and make the next checkpoint', () => {
  const { g, events } = fromCheckpoint('volta', 'join0', '103 wa,235 w,66 wd,63 wg')
  assert.equal(g.ground, 'join1')
  assert.deepEqual(
    events.filter((e) => e === 'spring' || e === 'cache'),
    ['spring', 'cache', 'spring'],
  )
})

for (const [level, start, end] of [
  ['ampere', 'join0', 'join1'],
  ['kepler', 'join1', 'join2'],
  ['rubin', 'spillway', 'join2'],
] as const) {
  test(level + ' has a working outside rail after dispatch', () => {
    const { g, events } = fromCheckpoint(level, start, '84 wa,360 w')
    assert.equal(g.ground, end)
    assert.ok(events.includes('rail'))
  })
}

test('Blackwell can jump from the outside terrace to the dome entrance', () => {
  const { g, events } = fromCheckpoint('blackwell', 'join1', '102 wa,84 w,38 wa,44 wg,49 w,62 wdj,70 wg,30 w')
  assert.equal(g.ground, 'join2')
  assert.ok(events.includes('cache'))
})

test('Pascal can bypass the piston climbs on the outside springs', () => {
  for (const [start, end, side] of [
    ['join0', 'join1', 'a'],
    ['spillway', 'join2', 'd'],
  ] as const) {
    const { g, events } = fromCheckpoint('pascal', start, '108 w' + side + ',207 w,76 wg,60 w')
    assert.equal(g.ground, end)
    assert.equal(events.filter((e) => e === 'spring').length, 2)
  }
})

test('Rubin lands tight on the needle, crosses right and banks left for Warp Boost', () => {
  const { g, events } = fromCheckpoint(
    'rubin',
    'spillway',
    '63 w,47 waj,24 wg,40 w,110 wd,12 w,96 wa,78 w,18 wd,20 w',
  )
  assert.ok(g.ground === 'join2' || g.ground === 'k0x0')
  assert.ok(events.includes('cache'))
})

test('Maxwell can thread the upper catwalk between the staggered blockers', () => {
  const { g, events } = fromCheckpoint('maxwell', 'join0', '85 wa,35 waj,38 wgb,48 w,15 wa,61 w,25 wd,105 w')
  assert.equal(g.ground, 'join1')
  assert.equal(events.filter((e) => e === 'jump').length, 1)
  assert.ok(events.includes('cache'))
})

test('Maxwell cuts right and jumps the gap to catch Warp Boost on the other pallet', () => {
  const driven = atCheckpoint('maxwell', 'join0', 14)
  const pallets = new Set<string>()
  let boosted = false
  for (let i = 0; i < 420; i++) {
    const pa = driven.lifts.find((s) => s.id === 'palletA')!
    const pb = driven.lifts.find((s) => s.id === 'palletB')!
    const target = driven.p.z < pa.z + 6 ? pa.x + 2.6 : driven.p.z < pb.z + 4 ? pb.x - 1.5 : 0
    const dx = target - driven.p.x - driven.v.x * 0.1
    const jump = driven.ground === 'palletA' && driven.p.z > pa.z + 5.8
    driven.step({
      z: 1,
      x: Math.abs(dx) > 0.35 ? Math.sign(dx) : 0,
      jump,
      jumpHeld: true,
      gather: driven.p.z > pa.z - 2,
    })
    if (driven.ground.startsWith('pallet')) pallets.add(driven.ground)
    if (driven.encounters.effect === 'cache') boosted = true
    if (driven.anchor.id === 'join1') break
  }
  assert.deepEqual([...pallets], ['palletA', 'palletB'])
  assert.equal(driven.anchor.id, 'join1')
  assert.ok(boosted)
  assert.equal(driven.lanes, 32)
})

test('Pascal can run across the anvil with or without releasing a charged Pop', () => {
  const approach = '66 wd,24 w,80 wjg,17 wg,57 wajg,28 wg'
  for (const release of [false, true]) {
    const g = atCheckpoint('pascal', 'join0', 121)
    const anvil = g.course.terrain.find((s) => s.id === 'anvil')!
    for (const input of frames(approach)) g.step(input)
    assert.equal(g.ground, 'anvil')
    assert.ok(g.coherence.popReady)
    for (let i = 0; i < 65; i++) g.step({ z: 1, gather: !release })
    assert.equal(g.lanes, 32)
    assert.equal(g.warpPops, release ? 1 : 0)
    assert.ok(g.p.z > anvil.z)
    assert.ok(g.v.z > 0)
  }
})
