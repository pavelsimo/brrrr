import test from 'node:test'
import assert from 'node:assert/strict'
import { Clock, Game, ghostAt, entrance, throughput, slot } from '../src/sim.ts'
import { runningSpeed } from '../src/landing.ts'
import { landingCap } from '../src/rescue.ts'
import { HZ, highway, gates, deck, spindle, cones, roofs, dist } from '../src/course.ts'
import { decode, Storage } from '../src/save.ts'
import { frames } from './routes.ts'
import routes from './pilot/routes.json' with { type: 'json' }
const { rail, tunnel, pads } = routes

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
  ['PCIe Rail', rail, ['02', '03', 'link', 'link2', 'pin1', 'merge']],
  ['HBM Stack', pads, ['cone1', 'cone2', 'cone3', 'cone4', 'cone5', 'cone6', '06', 'eastBend0']],
  ['L2 Bypass', tunnel, ['tile6', 'tile7', 'tile0', '04', 'east']],
] as const) {
  test(route + ' route can deliver a full warp from spawn with real inputs', () => {
    const { g, events, contacts } = replay(script)
    assert.equal(g.route, route)
    assert.equal(g.finished, true)
    assert.equal(g.lanes, 32)
    assert.ok(events.filter((e) => e === 'wake').length >= 7)
    assert.equal(events.filter((e) => e === 'finish').length, 1)
    assert.ok(!events.slice(0, events.indexOf('dock')).includes('recover'))
    for (const id of [...required, 'shuttle', 'sprint', 'dispatch', 'dome']) assert.ok(contacts.has(id), id)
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
    const fits =
      1 +
      Array.from({ length: 31 }, (_, i) => slot(i + 1, tight)).filter(
        (d) => Math.abs(d.x) <= narrow.w! / 2 + 0.32,
      ).length
    const expected = Math.max(fits, 32 - landingCap)
    g.land(narrow)
    assert.equal(g.lanes, expected)
    assert.equal(g.fallen.length, 32 - expected)
    g.recover()
    assert.equal(g.lanes, expected)
  }
})
test('only a gathered crossing earns the amber lane bonus', () => {
  const gate = gates.at(-1)!
  for (const gather of [false, true]) {
    const g = new Game()
    g.tick = 1
    g.ground = 'sprint'
    g.p = { x: gate.x, y: gate.y, z: gate.z - 4 }
    g.v.z = 12
    g.lanes = g.awake = 32
    replay(gather ? '45 wg' : '45 w', g)
    assert.ok(g.p.z > gate.z)
    assert.equal(g.lanes, 32)
    assert.equal(g.bonuses.size, Number(gather))
    assert.equal(g.shared, gather ? 4 : 0)
  }
})
test('the conveyor carries the leader past a skipped bonus', () => {
  const { g } = replay('60 w,190,30 a,60 w')
  assert.ok(g.p.z > gates[0].z)
  assert.equal(g.bonuses.size, 0)
  assert.equal(g.p.y, -3.6)
})
test('the final long gap is equally reachable with Gather on and off', () => {
  const gap = highway.find((s) => s.id === 'merge')!
  for (const gather of [false, true]) {
    const g = new Game()
    g.p = { x: gap.x, y: gap.y, z: 144.3 }
    g.ground = gap.id
    g.tight = +gather
    g.v.z = 12
    replay(gather ? '100 wjg' : '100 wj', g)
    assert.equal(g.ground, 'sprint')
    assert.equal(g.v.z, runningSpeed(null, 0, g.flow))
  }
})
test('a close jump onto Volta catches the lip even a couple of ticks after crossing its height', () => {
  for (const runup of [71, 72, 73, 74]) {
    const { g, events } = replay(runup + ' w,102 wj', new Game('volta'))
    assert.equal(g.ground, 'bus', 'runup ' + runup)
    assert.equal(g.p.y, 1)
    assert.equal(events.filter((e) => e === 'land').length, 1)
  }
  assert.equal(replay('70 w,102 wj', new Game('volta')).g.ground, '')
})
test('right then forward clears the HBM Stack with early, late and gathered jumps', () => {
  // The middle approach jumps during the short drop from the spindle onto the deck.
  for (const approach of ['230 w,20 d', '240 w,30 d', '220 w,64 d']) {
    for (const gather of [false, true]) {
      const { g } = replay(approach)
      for (const pad of [...cones, roofs[5]]) {
        // Vent heat between jumps so the 5-second thermal limit never
        // forces a spread on the final pad.
        if (gather && pad === cones[3]) replay('30', g)
        const held = pad === cones[0] ? { x: 1, gather } : { z: 1, gather }
        g.step({ ...held, jump: true })
        const vote = g.landingVote
        assert.ok(vote && !vote.miss)
        for (let i = 0; !g.ground && i < HZ; i++) g.step(held)
        assert.equal(g.ground, pad.id)
        assert.deepEqual(g.p, { x: vote.x, y: vote.y, z: vote.z })
        if (pad.r) {
          assert.ok(dist(g.p, pad) < pad.r / 2)
          // Keep moving for a quarter second before reacting to the landing.
          for (let i = 0; i < HZ / 4; i++) g.step(held)
          assert.equal(g.ground, pad.id)
        }
      }
      assert.equal(g.dock, '06')
      if (gather) assert.equal(g.lanes, 32)
    }
  }
})

test('the HBM assist supports short taps from rest and lets the player steer back out', () => {
  const { g } = replay('225 w,46 d,45 dj,90 g')
  for (const pad of cones.slice(1)) {
    replay('1 wjg,100 g', g)
    assert.equal(g.ground, pad.id)
  }
  assert.equal(g.lanes, 32)
  replay('10 wj,40 s', g)
  assert.ok(g.v.z < 0)
  assert.equal(g.dock, '')
})

test('descending onto the lip of a pink pad or roof gives stable footing', () => {
  for (const s of [cones[2], roofs[1]]) {
    const g = new Game()
    g.tick = 1
    g.ground = ''
    g.p = { x: s.x + (s.r || s.w! / 2) + 0.35, z: s.z, y: s.y + 0.01 }
    g.v = { x: -12, z: 0, y: -12 }
    g.step({ x: -1 })
    assert.equal(g.ground, s.id)
    g.step()
    assert.equal(g.p.y, s.y)
    assert.equal(g.v.y, 0)
  }
})
test('a carrier can catch a falling player as it slides under them', () => {
  const g = new Game('ampere')
  const s = g.lifts[0]
  g.ground = ''
  g.p = { x: s.x + s.w! / 2 + 0.34, z: s.z, y: s.y + 0.01 }
  g.v.y = -10
  g.step({ z: 1 })
  assert.equal(g.ground, s.id)
  const offset = g.p.x - g.lifts[0].x
  g.step()
  assert.ok(Math.abs(g.p.x - g.lifts[0].x - offset) < 1e-9)
})
test('a jump that peaks just under a platform does not snap through it', () => {
  const g = new Game('volta')
  g.tick = 1
  g.ground = ''
  g.p = { x: 0, z: 18, y: 0.9 }
  g.v.y = 1
  replay('20', g)
  assert.equal(g.ground, '')
  assert.ok(g.p.y < 0.9)
})
test('capped frames preserve tick counts after long browser sessions', () => {
  const clock = new Clock()
  let now = 530000,
    ticks = 0
  for (let frame = 0; frame < 1000; frame++) {
    const last = now
    now += (8 * 1000) / HZ
    clock.advance((now - last) / 1000, () => ticks++)
  }
  assert.equal(ticks, 8000)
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
  const a = replay(tunnel).g.run,
    b = replay(rail).g.run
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
