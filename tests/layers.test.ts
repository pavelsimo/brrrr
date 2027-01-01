import test from 'node:test'
import assert from 'node:assert/strict'
import { HZ, rect, type Surface } from '../src/course.ts'
import { Game } from '../src/sim.ts'
import { Encounters } from '../src/encounters.ts'
import { type SyncSpec, popOffer } from '../src/foes.ts'
import { scatter } from '../src/rescue.ts'
import { roofFrame } from '../src/route-camera.ts'
import { chute, section } from '../src/slides.ts'
import { Chain } from '../src/chain.ts'

// Replace geometry on one simulation only. Exercise the real 120 Hz
// collision, crew, encounter, checkpoint and recovery paths together.
function scene(terrain: Surface[], level: 'hopper' | 'fermi' | 'pascal' = 'fermi') {
  const g = new Game(level)
  g.course = {
    ...g.course,
    terrain,
    rings: [],
    slides: [],
    rails: [],
    checkpoints: [terrain[0].id],
    stations: [],
    foes: [],
    syncs: [],
    enemies: [],
    chases: [],
    lifts: () => [],
    pads: [],
    heat: [],
    beams: [],
    blockers: [],
    mechs: new Map(),
  }
  g.encounters = new Encounters(g.course)
  g.tick = HZ
  g.rings = []
  g.lifts = []
  g.anchor = { ...terrain[0] }
  g.ground = terrain[0].id
  g.p = { x: 0, y: terrain[0].y, z: 100 }
  g.awake = g.lanes = 32
  return g
}
const road = () => rect('road', 0, 130, 10, 36, 90)

test('a 12 m drop reaches a live floor, lift or slide, while a true miss returns to the anchor', () => {
  for (const level of ['hopper', 'fermi', 'pascal'] as const) {
    for (const kind of ['station', 'lift', 'slide', 'void']) {
      const g = scene([rect('high', 0, 75, 14, 14, 12)], level)
      const low = rect(kind, 0, 100, 2, 20, 15)
      if (kind === 'station') g.course.terrain.push(low)
      if (kind === 'lift') g.course.lifts = () => [low]
      if (kind === 'slide') g.course.slides = [chute('slide', 0, 0, 100, 150, 2, 20)]
      g.ground = ''
      g.v.y = -1
      if (kind === 'station') {
        scatter(g, 4)
        assert.equal(g.loose[0]?.y, low.y)
      }
      while (g.tick < 3 * HZ && !g.ground) g.step()
      assert.equal(g.recoveries, Number(kind === 'void'), level + ' ' + kind)
      assert.equal(g.ground, kind === 'void' ? 'high' : kind)
    }
  }
})

test('a steep bank catches a descending runner from above at the predicted tick', () => {
  const slope = { ...chute('bank', 0, 0, 95, 111, 10, 14), bank: 7 }
  for (const gap of [0.02, -0.02]) {
    const g = scene([rect('high', 0, 75, 10, 14, 12)])
    g.course.slides = [slope]
    g.p = { x: 6, y: section(slope, 97.5, 6).y + gap, z: 97.5 }
    g.launch(13)
    g.v = { x: 0, y: -1, z: 12 }
    const vote = g.landingVote
    if (gap > 0) {
      assert.ok(vote && !vote.miss)
      assert.equal(vote.surface.id, 'bank')
      assert.equal(vote.ticks, 1)
    }
    g.step({ z: 1 })
    assert.equal(g.ground, gap > 0 ? 'bank' : '')
    if (gap > 0) assert.equal(g.p.y, section(slope, g.p.z, g.p.x).y)
  }
})

test('a drop off a suspended deck keeps the lens above the lip while the lower route stays beneath it', () => {
  const roof = { ...rect('upper', 0, 100, 16, 12, 16), overpass: true }
  const g = scene([road(), roof])
  g.p.z = 114
  assert.equal(roofFrame(g, 14).clearance, 6)
  assert.equal(roofFrame(g, 19).clearance, Infinity)
  assert.ok(roofFrame(g, 19).rim > roof.y)
  g.p.z = 132
  assert.equal(roofFrame(g, 19).rim, -Infinity)
})

test('the ceiling stops a coil under a highway and its preview agrees with touchdown', () => {
  for (const level of ['fermi', 'pascal'] as const) {
    const roof = { ...rect('upper', 0, 100, 16, 12, 15), overpass: true }
    const g = scene([road(), roof], level)
    assert.equal(roofFrame(g).clearance, 6)
    g.course.pads.push('road')
    g.land(g.course.terrain[0])
    g.course.pads.length = 0
    g.step()
    const vote = g.landingVote
    assert.ok(vote && !vote.miss)
    assert.equal(vote.surface.id, 'road')
    for (let i = 0; i < vote.ticks; i++) {
      g.step()
      assert.ok(g.p.y <= roof.y - 3)
    }
    assert.equal(g.ground, 'road')
    g.p.y = roof.y
    assert.equal(roofFrame(g).clearance, Infinity)
    g.launch(13)
    for (let i = 0; i < HZ && !g.ground; i++) g.step()
    assert.equal(g.ground, 'upper')
  }
})

function room() {
  const low = road()
  const g = scene([low, { ...rect('express', 0, 120, 19, 12, 80), overpass: true }])
  const s: SyncSpec = {
    x: 0,
    y: 10,
    z: 124,
    id: 'local',
    width: 16,
    height: 5,
    depth: 30,
    burst: 2,
  }
  g.course.syncs.push(s)
  g.encounters.foes.add({ x: 3, y: 10, z: 118, wave: s.id, kind: 'scoreboard' })
  return { g, s, foes: g.encounters.foes }
}

test('retrying from a side road or upper express re-arms a closed gate', () => {
  for (const upper of [true, false]) {
    const { g, s, foes } = room()
    g.step()
    assert.ok(foes.armed.has(s.id))
    g.recover()
    assert.ok(!foes.armed.has(s.id))
    g.p = { x: upper ? 0 : 14, y: upper ? 19 : 10, z: 100 }
    g.ground = upper ? 'express' : 'road'
    for (let k = 0; k < 3 * HZ; k++) g.step({ z: 1 })
    assert.ok(foes.armed.has(s.id) && !foes.opened.has(s.id))
    assert.equal(g.p.z, s.z - 0.7)
  }
})

test('a mandatory seal holds a boosted bypass and a swept guided crossing', () => {
  const { g, s, foes } = room()
  g.ground = 'express'
  g.p.y = 19
  g.encounters.activate(g, 'cache')
  for (let i = 0; i < 2 * HZ; i++) g.step({ z: 1 })
  assert.ok(foes.armed.has(s.id))
  assert.equal(g.p.z, s.z - 0.7)
  const before = { ...g.p, z: s.z - 5 }
  g.p.z = s.z + 4
  g.rail = 0
  foes.step(g, before)
  assert.equal(g.p.z, s.z - 0.7)
  assert.equal(g.rail, -1)
})

test('a local mercy Pop releases a runner once with shared memory, crew, chain and speed', () => {
  const { g, s, foes } = room()
  const chain = new Chain()
  g.lanes = 2
  g.step()
  g.tick += popOffer
  g.p.y = 19
  foes.pop(g)
  assert.ok(!foes.list[0].dead)
  g.p.y = s.y
  g.step()
  foes.pop(g)
  chain.update(g)
  g.step()
  chain.update(g)
  assert.equal(foes.opened.get(s.id), g.tick)
  assert.equal(g.shared, 4)
  assert.equal(g.lanes, 11)
  assert.equal(chain.best, 2)
  assert.equal(g.encounters.effect, 'cache')
  assert.equal(g.encounters.until - g.tick, 2 * HZ)
  g.step()
  assert.ok(!g.events.some((e) => e.type === 'sync'))
})

test('Tile Bridge on an ordinary deck carries a solo crew up or down six metres with a single late tap', () => {
  for (const rise of [6, -6]) {
    const launch = rect('lip', 0, 100, 10, 14, 20)
    const land = rect('landing', 0, 152, 10 + rise, 14, 20)
    const g = scene([launch, land])
    g.lanes = 1
    g.course.stations.push({ ...g.p, deck: launch.id, kind: 'bridge', end: 142, span: 32, bend: 2, rise })
    let tapped = false
    for (let k = 0; k < 5 * HZ && g.p.z < 146; k++) {
      const gather: boolean = !tapped && g.p.z > 109.5
      g.step({ z: 1, gather })
      tapped ||= gather
      assert.equal(g.recoveries, 0)
    }
    assert.equal(g.ground, land.id)
    assert.equal(g.p.y, land.y)
    assert.equal(g.crew.tiles.length, 0)
    assert.equal(g.lanes, 2)
  }
})

test('Runners harvest both layers relative to 07, leaving a ring beyond their reach', () => {
  const g = scene([road()])
  g.course.stations.push({ ...g.p, deck: 'road', kind: 'runners', end: 150, height: 10, ahead: 22 })
  g.rings = [
    { x: 6, y: 1, z: 105 },
    { x: -6, y: 19, z: 120 },
    { x: 7, y: 21, z: 115 },
  ]
  for (let i = 0; i < HZ; i++) g.step()
  assert.deepEqual([...g.taken], [0, 1])
  g.p.y = 12
  for (let i = 0; i < HZ; i++) g.crew.step(Object.assign(g, { tick: g.tick + 1 }))
  assert.equal(g.taken.size, 3)
})

test('a pitched beam clips a high shot and an elevated shutter but leaves the low patrol intact', () => {
  const g = scene([road()])
  g.course.stations.push({ ...g.p, deck: 'road', kind: 'beam', end: 170, length: 68, slope: 0.15 })
  const high = { x: 0, y: 19, z: 160 }
  g.course.syncs.push({ ...high, id: 'grate', width: 8, destructible: true })
  const foes = g.encounters.foes
  const [a, b] = foes.add({ ...high, kind: 'scoreboard' }, { ...high, y: 10, kind: 'scoreboard' })
  foes.packets.push({ p: { ...high }, v: { x: 0, y: 0, z: 0 }, born: g.tick, returned: false })
  for (let i = 0; i < 2 * HZ; i++) g.step({ gather: i === 0 })
  assert.equal(foes.packets.length, 0)
  assert.ok(a.dead && !b.dead)
  assert.ok(foes.opened.has('grate'))
})

test('a missed beam pad never locks the shutter, and a leashed Leak stays on its perch', () => {
  const g = scene([road()])
  const [leak] = g.encounters.foes.add({ x: 4, y: 10, z: 117, kind: 'leak', span: 1.5 })
  for (let i = 0; i < 2 * HZ; i++) g.step()
  assert.ok(Math.hypot(leak.p.x - 4, leak.p.z - 117) <= 1.50001)
  g.course.syncs.push({ x: 0, y: 10, z: 104, id: 'grate', width: 8, destructible: true })
  g.step()
  assert.ok(!g.encounters.foes.opened.has('grate'))
  g.encounters.foes.pop(g)
  assert.ok(g.encounters.foes.opened.has('grate'))
})
