import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/sim.ts'
import { planPulse, rideSample } from '../src/pulse.ts'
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

test('Tesla welcomes left, straight and right jumps before the first gathered burst', () => {
  for (const dir of ['a', '', 'd']) {
    const g = new Game('tesla')
    for (const input of frames('113 w,55 wj' + dir + ',67 w,200 wjg')) {
      g.step(input)
      assert.equal(g.lanes, g.awake)
      assert.equal(g.encounters.used.size, 0)
    }
    assert.equal(g.ground, 'bus')
    assert.ok(g.p.z > g.anchor.z + 5)
    assert.ok(g.coherence.popReady)
    assert.equal(g.lanes, dir ? 20 : 16)
  }
})

test('Tesla can take the zigzag on foot and collect the mint target on the exit deck', () => {
  const g = new Game('tesla')
  for (const action of frames('118 w,71 waj,92 w,23 wjd,105 wg,76 wjdg,40 wg,33 wajg,85 wg')) g.step(action)
  assert.equal(g.ground, 'bus')
  assert.equal(g.breakers.count, 1)
  assert.equal(g.lanes, 28)
  assert.equal(g.shared, 4)
})

test('Fermi plays each key once and wakes eight threads for a completed chord', () => {
  const g = new Game('fermi')
  const notes = []
  for (const action of frames('118 w,71 waj,92 w,35 wjdg,68 wg,102 wjg,51 wjdg,39 wg,22 wajg,78 wg')) {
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

test('Ada offers both prism arcs without a wing pad taking priority', () => {
  for (const gather of [true, false]) {
    const g = new Game('ada')
    g.p = { ...g.course.terrain.find((s) => s.id === 'prism')! }
    g.ground = 'prism'
    g.step({ z: 1, gather })
    const ride = planPulse(g)
    assert.ok(ride?.prism)
    g.step({ jump: true, gather })
    assert.equal(g.ride?.to, ride.to)
    assert.ok(!g.glide)
  }
})

test('both low routes on Ada rejoin at the final gate with a full warp', () => {
  const g = new Game('ada')
  const path =
    '65 w,195 wj,25 waj,102 w,48 wdj,66 w,47 waj,98 w,67 waj,55 w,170 wjg,34 wdj,70 w,43 waj,65 w,32 wdjg,39 wg,43 w,59 wdj,65 wg'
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

test('quick taps and held jumps both reach the first docks with a safe landing forecast', () => {
  for (const x of [-1, 0, 1]) {
    for (const jumpHeld of [false, true]) {
      const g = new Game('tesla')
      for (let i = 0; i < 110; i++) g.step({ z: 1 })
      g.step({ x, z: 1, jump: true, jumpHeld })
      const vote = g.landingVote
      assert.ok(vote && !vote.miss && !vote.risk)
      for (let i = 0; i < 110 && !g.ground; i++) g.step({ x, z: 1, jumpHeld })
      assert.equal(g.ground, x > 0 ? 'east' : 'west')
      assert.equal(g.lanes, g.awake)
      assert.deepEqual(g.p, { x: vote.x, y: vote.y, z: vote.z })
    }
  }
})
