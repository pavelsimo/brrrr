import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/sim.ts'
import { rideSample } from '../src/pulse.ts'
import { socketCharge } from '../src/boss.ts'
import { frames } from './routes.ts'

const courses = ['tesla', 'fermi', 'ada'] as const

test('every formation launch reaches its marked deck and leaves ordinary jumps available on single routes', () => {
  for (const id of courses) {
    const { course } = new Game(id)
    for (const [from, pad] of Object.entries(course.pulses!)) {
      for (const gather of [false, true]) {
        const g = new Game(id)
        const source = course.terrain.find((s) => s.id === from)!
        g.p = { ...source }
        g.ground = from
        g.step({ jump: true, gather })
        const target = gather ? pad.gather : pad.spread
        if (!target) {
          assert.equal(g.ride, undefined)
          assert.ok(g.v.y > 0)
          continue
        }
        assert.equal(g.ride?.to.id, target)
        const end = g.ride!.duration
        for (let i = 0; i < end; i++) g.step({ gather })
        assert.equal(g.ground, target)
        assert.equal(g.ride, undefined)
      }
    }
  }
})

test('Tesla can take the zigzag on foot and collect both mint targets', () => {
  const g = new Game('tesla')
  for (const action of frames('118 w,71 waj,92 w,23 wjd,142 wg,85 wjdg,49 wg,38 wajg,94 wg')) g.step(action)
  assert.equal(g.ground, 'bus')
  assert.equal(g.breakers.count, 2)
  assert.equal(g.shared, 4)
})

test('Fermi plays each key once and wakes eight threads for a completed chord', () => {
  const g = new Game('fermi')
  const notes = []
  for (const action of frames('118 w,71 waj,92 w,35 wjdg,68 wg,102 wjg,51 wjdg,74 wg,118 wjg')) {
    g.step(action)
    for (const e of g.events) {
      if (e.type === 'note') notes.push(e.value)
      if (e.type === 'chord') assert.ok(g.events.some((q) => q.type === 'wake' && q.value === 8))
    }
  }
  assert.equal(g.ground, 'treble')
  assert.deepEqual(notes, [0, 1, 2])
  assert.equal(g.lanes, 28)
  g.events = []
  for (const s of g.lifts.slice(0, 3)) g.land(s)
  assert.ok(!g.events.some((e) => e.type === 'chord' || e.type === 'note'))
})

test('Ada can change destinations once before halfway without a jump in position or velocity', () => {
  for (const early of [false, true]) {
    const g = new Game('ada')
    g.step({ jump: true })
    const ride = g.ride!
    const change = Math.floor(ride.duration / 2) + Number(!early)
    for (let i = 1; i <= ride.duration; i++) {
      const expected = rideSample(ride, i / ride.duration)
      g.step({ gather: i === change })
      if (i === change) {
        assert.deepEqual(g.p, expected.p)
        assert.deepEqual(g.v, expected.v)
        assert.equal(
          g.events.some((e) => e.type === 'refract'),
          early,
        )
      }
    }
    assert.equal(g.ground, early ? 'west' : 'east')
    assert.equal(g.dock, early ? '111' : '112')
  }
})

test('both low routes on Ada rejoin at the final gate with a full warp', () => {
  const g = new Game('ada')
  const path =
    '65 w,225 wj,25 waj,113 w,55 wdj,66 w,55 waj,96 w,80 waj,66 w,200 wjg,45 wdj,102 w,56 waj,79 w,44 wdj,136 w,74 wdj,84 wg'
  for (const action of frames(path)) {
    g.step(action)
    assert.equal(g.rail, -1)
    assert.ok(!g.events.some((e) => e.type === 'recover'))
  }
  assert.equal(g.ground, 'merge')
  assert.equal(g.lanes, 32)
})

test('sockets reject interrupted charges, slow runs and low jumps', () => {
  for (const id of courses) {
    const g = new Game(id)
    const b = g.boss
    g.tick = 1
    g.ground = 'dome'
    g.p = { ...b.center, x: b.center.x + b.socket.x, z: b.center.z + b.socket.z }
    g.tight = 1
    for (let i = 0; i < socketCharge - 1; i++) g.step({ gather: true })
    assert.equal(b.hits, 0)
    if (id === 'tesla') {
      assert.equal(b.chargeTicks, socketCharge - 1)
      g.step({ jump: true, gather: true })
      assert.equal(b.chargeTicks, 0)
    } else if (id === 'fermi') {
      for (let i = 0; i < 30; i++) g.step()
    } else g.step({ jump: true })
    assert.equal(b.hits, 0)
  }
})
