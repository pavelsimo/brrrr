import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/sim.ts'
import type { Level } from '../src/levels.ts'
import * as routes from './routes.ts'

// Play from spawn. Follow the reference controls up to a turnoff so
// patrols, moving decks and speed strips keep their real timing.
function branch(level: Level, turn: number | readonly [string, number, number], inputs: string) {
  const g = new Game(level)
  const script = routes[level === 'hopper' ? 'rail' : level]
  if (typeof turn === 'number') {
    for (const action of routes.frames(script).slice(0, turn)) g.step(action)
  } else {
    // Reproduce the moving deck phase at the start of this maneuver.
    const [id, tick, offset] = turn
    g.tick = tick
    g.lifts = g.course.lifts(tick)
    const deck = [...g.course.terrain, ...g.lifts].find((p) => p.id === id)!
    g.p = { ...deck, z: deck.z + offset }
    g.anchor = { ...deck }
    g.ground = id
    g.lanes = g.awake = 32
  }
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

test('Hopper runs the right bend to sync without jumping', () => {
  const { g, events } = branch('hopper', 1265, '55 wd,80 w,73 wdg,39 wg,75 wag,30 wa,42 w')
  assert.equal(g.ground, 'sync')
  assert.equal(g.lanes, 32)
  assert.ok(!events.includes('jump'))
  assert.deepEqual(
    events.filter((e) => ['cache', 'warpPop'].includes(e)),
    ['cache', 'warpPop'],
  )
})

test('Volta runs the gardens to the upper coil', () => {
  const { g, events } = branch('volta', 1368, '139 wa,30 w,32 wag,110 wg,55 wd,36 wdj,60 w')
  assert.equal(g.dock, '12')
  assert.equal(g.ground, 'sync')
  assert.equal(g.lanes, 32)
  assert.ok(events.includes('warpPop'))
  assert.equal(events.filter((e) => e === 'jump').length, 1)
})

test('Ampere chains three Warp Boosts down the low road and rejoins the bridge', () => {
  const { g, events } = branch(
    'ampere',
    0,
    '64 w,70 wa,40 waj,48 wgb,70 w,15 wa,27 w,20 wa,106 w,23 wd,52 w,26 wd,83 w,28 wdj,55 wg',
  )
  assert.equal(g.dock, '21')
  assert.equal(g.ground, 'bridge2')
  assert.equal(g.lanes, 32)
  assert.equal(events.filter((e) => e === 'cache').length, 3)
  assert.equal(events.filter((e) => e === 'jump').length, 2)
})

test('Blackwell can gather past the Collector and chain two Pops on the stairs', () => {
  const { g, events } = branch('blackwell', ['bus', 891, 1.1], '140 wag,15 w,36 wag,86 wg,30 wd,83 wdj,19 wg')
  assert.equal(g.ground, 'merge')
  assert.equal(events.filter((e) => e === 'warpPop').length, 2)
  assert.equal(events.filter((e) => e === 'jump').length, 1)
})

test('Kepler can carve all five ice bends without jumping or losing a thread', () => {
  const { g, events, contacts } = branch(
    'kepler',
    0,
    '108 w,12 wa,12 w,24 wa,12 w,36 wa,12 w,12 wg,12 wag,36 wg,12 wdg,24 wg,12 wdg,24 wg,' +
      '12 wd,12 w,12 wd,12 w,12 wd,24 w,12 wd,36 w,24 wd,12 w,36 wd,12 w,24 wd,12 wdg,120 wg,' +
      '72 w,24 wa,12 w,144 wa,12 wag,84 wg,48 w,12 wb,132 wdb,12 wb,108 wab,48 wag,108 wg,' +
      '72 w,12 wa,12 w,12 wa,48 w,120 wd,23 wa',
  )
  assert.equal(g.ground, 'dispatch')
  assert.equal(g.dock, '41')
  assert.equal(g.lanes, 32)
  assert.ok(!events.includes('jump'))
  assert.deepEqual(
    [...contacts].filter((s) => s.startsWith('slide')),
    ['slide1', 'slide2', 'slide3', 'slide4', 'slide5'],
  )
})

test('Maxwell can cross aligned ferries without jumping', () => {
  const { g, contacts } = branch('maxwell', ['ferry8', 3439, -2], '136 w')
  assert.deepEqual([...contacts], ['ferry8', 'ferry9'])
  assert.equal(g.lanes, 32)
})

test('Pascal can race all four outside banks without riding any pistons', () => {
  // Aim the stick at each coil, correcting for incoming velocity. Cut
  // inside on the ledges and swing right to miss the final blocker.
  const g = new Game('pascal')
  let target = 'east'
  const events: string[] = [],
    contacts = new Set<string>()
  for (let i = 0; i < 3500; i++) {
    let s = g.course.terrain.find((p) => p.id === target)!,
      jump = false
    if (g.ground === target) {
      if (target === 'dispatch') break
      if (g.p.z > s.z + s.d! / 2 - 2) {
        jump = true
        target = target === 'east' ? 'coil0' : 'coil' + (+target.slice(5) + 1)
        s = g.course.terrain.find((p) => p.id === target)!
      }
    }
    if (g.ground === 'runway' && g.p.z > 11.4) jump = true
    let x = s.x,
      z = s.z
    if (s.id.startsWith('ledge')) x -= Math.sign(x) * 1.5
    if (s.id === g.ground || s.id === 'dispatch') z += 9
    if (target === 'dispatch') x = 14
    if (g.ground === 'runway' && !jump) x = 0
    if (target.startsWith('coil') && +target.slice(4) % 3 === 0 && target != 'coil0') z += 0.55
    if (target.startsWith('coil') && +target.slice(4) % 3 === 1) x += Math.sign(x) * 0.1
    let dx = x - g.p.x,
      dz = z - g.p.z
    let v = Math.min(1, Math.hypot(dx, dz) / 2.3)
    let dir = { x: dx - g.v.x * 0.115, z: dz - g.v.z * 0.115 }
    let size = Math.hypot(dir.x, dir.z) || 1
    g.step({ x: (dir.x / size) * v, z: (dir.z / size) * v, jump, gather: g.p.y > s.y && g.v.y < 0 })
    if (g.events.some((e) => e.type === 'spring')) {
      const n = +target.slice(4)
      target = n === 11 ? 'dispatch' : n % 3 === 2 ? 'ledge' + n : 'coil' + (n + 1)
    }
    contacts.add(g.ground)
    events.push(...g.events.map((e) => e.type))
    assert.equal(g.lanes, g.awake)
    assert.ok(!events.includes('recover'))
  }
  assert.equal(g.ground, 'dispatch')
  assert.equal(g.lanes, 32)
  assert.equal(events.filter((e) => e === 'spring').length, 12)
  assert.ok(![...contacts].some((id) => id.startsWith('piston')))
})

test('Turing can take either outside rim instead of jumping to a pulse', () => {
  for (const [id, bank, sign] of [
    ['cutIn1', 'bank1', 1],
    ['cutIn4', 'bank4', -1],
  ] as const) {
    const g = new Game('turing')
    const start = g.course.terrain.find((s) => s.id === id)!
    const cut = g.course.terrain.find((s) => s.id === 'cut' + id.slice(-1))!
    const end = g.course.terrain.find((s) => s.id === bank)!
    g.tick = 1
    g.lifts = g.course.lifts(1)
    g.ground = id
    g.anchor = { ...start }
    g.p = { x: start.x, y: start.y, z: start.z }
    g.lanes = g.awake = 32
    g.gathering = true
    g.tight = 1
    const contacts = new Set<string>()
    const events: string[] = []
    for (let i = 0; i < 360; i++) {
      const tx = g.p.z < cut.z + cut.d! / 2 - 2 ? cut.x : end.x
      const dx = tx - g.p.x - g.v.x * 0.08
      g.step({ z: 1, x: Math.abs(dx) > 0.25 ? Math.sign(dx) : sign * 0.1, gather: true })
      if (g.ground) contacts.add(g.ground)
      for (const e of g.events) events.push(e.type)
      if (g.ground === bank) break
    }
    assert.equal(g.ground, bank)
    assert.equal(g.lanes, 32)
    assert.ok(events.includes('cache'))
    assert.ok(![...contacts].some((s) => s.startsWith('pulse')))
  }
})

test('Both Rubin rooftops reach the valley rail with no armor', () => {
  for (const [dock, inputs] of [
    ['81', '80 waj,104 w,80 wdj,157 w'],
    ['82', '80 wdjg,108 wg,80 wajg,157 wg'],
  ] as const) {
    const { g, events } = branch('rubin', 626, inputs)
    assert.equal(g.dock, dock)
    assert.ok(!events.includes('snatch'))
    assert.ok(!g.armored)
    assert.equal(g.link?.to.id, 'valley')
  }
})

test('Maxwell can take the spring from the fourth ferry to NVLink', () => {
  const g = new Game('maxwell')
  const sling = g.course.terrain.find((s) => s.id === 'sling')!
  const sync = g.course.terrain.find((s) => s.id === 'sync')!
  g.tick = 1
  g.lifts = g.course.lifts(1)
  const f3 = g.lifts.find((s) => s.id === 'ferry3')!
  g.ground = 'ferry3'
  g.anchor = { ...f3 }
  g.p = { x: sling.x - 1.2, y: f3.y, z: f3.z - 2 }
  g.v = { x: 0, y: 0, z: 12 }
  g.lanes = g.awake = 28
  const events: string[] = []
  const contacts = new Set<string>(['ferry3'])
  let sprung = false
  for (let i = 0; i < 360; i++) {
    const x = sprung ? (g.p.x > sync.x + 1.5 ? -1 : g.p.x < sync.x - 1.5 ? 1 : 0) : g.p.x < sling.x - 0.5 ? 1 : 0
    g.step({ z: 1, x, gather: sprung })
    if (g.ground) contacts.add(g.ground)
    for (const e of g.events) {
      events.push(e.type)
      if (e.type === 'spring') sprung = true
    }
    if (g.tunnel) break
  }
  assert.ok(g.tunnel)
  assert.ok(contacts.has('ferry3') && !contacts.has('ferry4'))
  assert.ok(events.includes('spring') && events.includes('tunnel'))
})
