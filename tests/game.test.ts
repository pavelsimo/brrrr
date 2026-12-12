import test from 'node:test'
import assert from 'node:assert/strict'
import { Clock, Game, ghostAt, entrance, throughput, slot } from '../src/sim.ts'
import { HZ, highway, gates, deck, spindle } from '../src/course.ts'
import { decode, Storage } from '../src/save.ts'
import { frames, rail, tunnel, pads } from './routes.ts'

function replay(script: string, g = new Game()) {
  const events: string[] = [],
    contacts = new Set<string>()
  for (const input of frames(script)) {
    if (g.finished) break
    g.step(input)
    contacts.add(g.ground)
    events.push(...g.events.map((e) => e.type))
  }
  return { g, events, contacts }
}
for (const [route, script, required] of [
  ['Rail', rail, ['02', '03', 'link', 'link2', 'pin1', 'pin2']],
  ['Pads', pads, ['cone1', 'cone2', 'cone3', 'cone4', 'cone5', 'cone6', '06', '05']],
  ['Tunnel', tunnel, ['west', 'west2', 'west3', 'east', 'east2']],
] as const) {
  test(route + ' route can deliver a full warp from spawn with real inputs', () => {
    const { g, events, contacts } = replay(script)
    assert.equal(g.route, route)
    assert.equal(g.finished, true)
    assert.equal(g.lanes, 32)
    assert.equal(events.filter((e) => e === 'wake').length, 7)
    assert.equal(events.filter((e) => e === 'finish').length, 1)
    assert.ok(!events.includes('recover'))
    for (const id of [...required, '04', 'shuttle', 'port']) assert.ok(contacts.has(id), id)
    assert.deepEqual(decode(JSON.stringify(g.run)), g.run)
    assert.ok(Math.abs(throughput(g.run) - 32 / (g.tick / HZ)) < 1e-10)
  })
}
test('idle clock starts on movement and each ring wakes four lanes once', () => {
  const g = new Game()
  replay('500,90 g', g)
  assert.equal(g.tick, 0)
  replay('45,218 w', g)
  assert.equal(g.lanes, 16)
  g.recover()
  assert.equal(g.lanes, 16)
  assert.equal(g.taken.size, 3)
})
test('unprotected landings remove individual lanes and keep the lead alive', () => {
  const narrow = highway.find((s) => s.id === 'link')!
  for (const tight of [0, 0.5, 1]) {
    const g = new Game()
    g.p = { ...narrow }
    g.ground = ''
    g.v.y = -9
    g.tight = tight
    g.awake = g.lanes = 32
    const expected =
      1 +
      Array.from({ length: 31 }, (_, i) => slot(i + 1, tight)).filter(
        (d) => Math.abs(d.x) <= narrow.w! / 2 + 0.32,
      ).length
    g.land(narrow)
    assert.equal(g.lanes, expected)
    assert.equal(g.fallen.length, 32 - expected)
    g.recover()
    assert.equal(g.lanes, expected)
  }
})
test('at full speed an ungathered warp loses lanes at the final gate', () => {
  const late = replay(rail.replace('45 wg,51 w', '82 w'))
  assert.equal(late.g.finished, true)
  assert.ok(late.g.lanes < 16)
  assert.ok(throughput(late.g.run) < throughput(replay(rail).g.run))
})
test('the conveyor cannot carry the leader through the side of a gate', () => {
  const { g } = replay('60 w,190,30 a,220 wg')
  assert.ok(Math.abs(g.p.z - gates[0].z) < 0.1)
  assert.equal(g.p.y, -3.6)
})
test('gathering slows travel and the final long gap needs speed', () => {
  const gap = highway.find((s) => s.id === 'merge')!
  for (const gather of [false, true]) {
    const g = new Game()
    g.p = { x: gap.x, y: gap.y, z: 144.3 }
    g.ground = gap.id
    g.tight = +gather
    g.v.z = gather ? 6.2 : 12
    replay(gather ? '100 wjg' : '100 wj', g)
    assert.equal(g.ground === 'sprint', !gather)
  }
})
test('the ghost uses the same timeline regardless of render rate', () => {
  const expected = replay(tunnel).g
  for (const fps of [30, 60, 144]) {
    const g = new Game(),
      clock = new Clock(),
      actions = frames(tunnel)
    let i = 0
    while (i < actions.length)
      clock.advance(1 / fps, () => {
        if (i < actions.length) g.step(actions[i++])
      })
    assert.deepEqual(g.run, expected.run)
    assert.deepEqual(ghostAt(g.run, 0), entrance)
    assert.equal(ghostAt(g.run, g.tick), undefined)
  }
})
test('invalid replays are ignored and only an improved throughput replaces the ghost', () => {
  const storage = new Storage()
  assert.equal(decode('{"lanes":4,"ticks":18,"trace":[]}'), undefined)
  const a = replay(rail).g.run,
    b = replay(tunnel).g.run
  assert.ok(storage.submit(a))
  assert.ok(storage.submit(b))
  assert.equal(storage.submit(a), false)
  assert.equal(storage.best, b)
})
test('jump buffer, coyote jump and recovery at a stationary anchor', () => {
  const g = new Game()
  g.ground = ''
  g.coyote = 8
  g.step({ jump: true })
  assert.ok(g.v.y > 0)
  g.coyote = 0
  g.p = { x: deck.x, z: deck.z, y: 2.11 }
  g.v.y = -6
  g.step({ jump: true })
  g.step()
  assert.ok(g.v.y > 0)
  g.recover()
  assert.equal(g.ground, spindle.id)
})
