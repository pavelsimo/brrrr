import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/sim.ts'
import type { Level } from '../src/levels.ts'
import * as routes from './routes.ts'

// Play from spawn. Follow the reference controls up to a turnoff so
// patrols, moving decks and expiring powers keep their real timing.
function branch(level: Level, turn: number, inputs: string) {
  const g = new Game(level)
  const script = routes[level === 'hopper' ? 'rail' : level]
  for (const action of routes.frames(script).slice(0, turn)) g.step(action)
  const events: string[] = []
  const contacts = new Set<string>()
  for (const action of routes.frames(inputs)) {
    g.step(action)
    contacts.add(g.ground)
    for (const e of g.events) events.push(e.type)
    assert.equal(g.lanes, g.awake, level + ' at tick ' + g.tick)
  }
  assert.ok(!events.includes('recover'))
  return { g, events, contacts }
}

test('Hopper runs the right bend and spends the clone on the lock', () => {
  const { g, events } = branch('hopper', 1265, '55 wd,80 w,73 wd,76 w,99 wa,50 w')
  assert.equal(g.ground, 'sync')
  assert.equal(g.lanes, 32)
  assert.ok(!events.includes('jump'))
  assert.deepEqual(
    events.filter((e) => ['cache', 'clone', 'unlock'].includes(e)),
    ['cache', 'clone', 'unlock'],
  )
  assert.ok(!g.clone)
})

test('Volta runs the gardens and breaks through to the upper coil', () => {
  const { g, events } = branch('volta', 1368, '139 wa,30 w,32 wa,130 w,90 wd,32 w,36 wdj,40 w')
  assert.equal(g.dock, '12')
  assert.equal(g.ground, 'sync')
  assert.equal(g.lanes, 32)
  assert.ok(events.includes('unlock') && events.includes('smash'))
  assert.equal(events.filter((e) => e === 'jump').length, 1)
})

test('Ampere chains three Warp Boosts down the low road and rejoins the bridge', () => {
  const { g, events } = branch(
    'ampere',
    0,
    '64 w,70 wa,40 waj,48 wgb,70 w,15 wa,18 w,20 wa,103 w,26 wd,39 w,29 wd,112 w,28 wdj,40 wg',
  )
  assert.equal(g.dock, '21')
  assert.equal(g.ground, 'bridge2')
  assert.equal(g.lanes, 32)
  assert.equal(events.filter((e) => e === 'cache').length, 3)
  assert.equal(events.filter((e) => e === 'jump').length, 2)
})

test('Blackwell can gather past the Collector and ram both locks on the stairs', () => {
  const { g, events } = branch('blackwell', 891, '42 wag,98 wa,15 w,39 wa,90 w,69 wd,79 w,65 wdj,46 w')
  assert.equal(g.ground, 'merge')
  assert.equal(events.filter((e) => e === 'unlock').length, 2)
  assert.equal(events.filter((e) => e === 'jump').length, 1)
})

test('Kepler can bank left for Thread Block and drive through a crossing and a shutter', () => {
  const { g, events } = branch('kepler', 518, '32 wa,112 wd,19 w,35 wd,33 w')
  assert.equal(g.ground, 'slide2')
  assert.ok(events.includes('mega') && events.includes('smash') && events.includes('shield'))
})

test('Maxwell can cross aligned ferries without jumping', () => {
  const { g, contacts } = branch('maxwell', 3248, '142 w')
  assert.deepEqual([...contacts], ['ferry8', 'ferry9'])
  assert.equal(g.lanes, 32)
})

test('Pascal can race all four outside banks without riding any pistons', () => {
  const { g, contacts, events } = branch(
    'pascal',
    0,
    '120 w,72 wdj,80 w,28 wdj,100 w,60 wd,130 w,102 wa,29 wagb,80 a,' +
      '69 w,22 waj,106 w,78 wa,122 w,104 wd,28 wdgb,80 d,' +
      '61 w,36 wdj,94 w,78 wd,122 w,104 wa,28 wagb,80 a,' +
      '69 w,55 waj,67 w,72 wa,88 w,130 wd,60 w',
  )
  assert.equal(g.ground, 'dispatch')
  assert.equal(g.lanes, 32)
  assert.equal(events.filter((e) => e === 'spring').length, 12)
  assert.ok(![...contacts].some((id) => id.startsWith('piston')))
})

test('Turing can take either outside rim instead of jumping to a pulse', () => {
  for (const [turn, inputs, bank] of [
    [890, '115 wd,68 w,57 wa,24 w', 'bank1'],
    [3666, '115 wa,68 w,57 wd,24 w', 'bank4'],
  ] as const) {
    const { g, events, contacts } = branch('turing', turn, inputs)
    assert.equal(g.ground, bank)
    assert.equal(g.lanes, 32)
    assert.ok(events.includes('cache'))
    assert.ok(![...contacts].some((id) => id.startsWith('pulse')))
  }
})

test('Both Rubin rooftops open the lock, but only the west dock keeps armour for the sweeper', () => {
  for (const [dock, inputs] of [
    ['81', '80 waj,112 w,80 wdj,157 w'],
    ['82', '80 wdj,112 w,80 waj,157 w'],
  ] as const) {
    const { g, events } = branch('rubin', 626, inputs)
    assert.equal(g.dock, dock)
    assert.ok(events.includes('unlock'))
    assert.equal(g.armored, dock === '81')
    assert.equal(g.link?.to.id, 'valley')
  }
})

test('Maxwell can leave the fourth ferry early and catch Thread Block above the last crossing', () => {
  const { g, events, contacts } = branch(
    'maxwell',
    0,
    '120 w,75 wdj,80 w,72 wajg,56 wg,80 wjdg,40 w,85 wj,188,128 w,19 wd,32 w,93 wa,18 w,58 wag,75 wg',
  )
  assert.ok(g.tunnel)
  assert.ok(contacts.has('ferry3') && !contacts.has('ferry4'))
  // The east dock clears the first two patrols. Ride the fourth ferry
  // onto the spring, then pick up Thread Block to double the exit ring.
  assert.deepEqual(
    events.filter((e) => ['salvo', 'smash', 'zap', 'spring', 'mega'].includes(e)),
    ['salvo', 'smash', 'smash', 'zap', 'spring', 'mega'],
  )
  assert.equal(events.filter((e) => e === 'jump').length, 4)
  assert.equal(g.lanes, 32)
})
