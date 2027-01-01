import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/sim.ts'
import { HZ, on } from '../src/course.ts'
import { levels, type Level } from '../src/levels.ts'
import { foldWidth } from '../src/crossings.ts'
import { section, under } from '../src/slides.ts'

function atDispatch(level: Level, tick = 1) {
  const g = new Game(level)
  const s = g.course.terrain.find((q) => q.id === 'dispatch')!
  g.tick = tick
  g.lifts = g.course.lifts(tick)
  g.p = { x: s.x, y: s.y, z: s.z - 5 }
  g.ground = s.id
  g.anchor = { ...s }
  g.lanes = g.awake = 32
  g.v.z = 12
  return g
}

test('the six alternatives to Overclock all have ordinary ground at dispatch', () => {
  const removed = ['ampere', 'kepler', 'maxwell', 'turing', 'blackwell', 'ada']
  assert.deepEqual(
    levels.filter((level) => !new Game(level).halfpipe.enabled),
    removed,
  )
  for (const id of levels) {
    const g = atDispatch(id)
    assert.ok(
      g.course.syncs.every((s) => s.z - (s.depth ?? 28) > g.p.z + 16),
      id,
    )
    if (!g.halfpipe.enabled) {
      g.step({ jump: true, jumpHeld: true, z: 1 })
      assert.ok(!g.ground && g.v.y > 0 && !g.overclock, id)
    }
  }
})

test('one continuous steering line brings a full warp down all five walls', () => {
  const g = new Game('kepler')
  g.lanes = g.awake = 32
  const floors = new Set<string>()
  for (let i = 0; i < 18 * HZ && g.ground !== 'dispatch'; i++) {
    const z = g.p.z + 1
    const slide = g.course.slides!.find((s) => s.end >= z)
    let x = slide ? section(slide, z).x : 0
    if (z > 36 && z < 57) x = -5 + 5 * Math.min(1, (z - 36) / 11)
    const delta = x - g.p.x - 0.078 * g.v.x
    g.step({
      z: 1,
      x: Math.abs(delta) < 0.18 ? 0 : Math.sign(delta),
      gather: (z > 155 && z < 173) || (z > 225 && z < 234),
    })
    floors.add(g.ground)
    assert.ok(!g.events.some((e) => ['jump', 'recover', 'fall', 'loss'].includes(e.type)))
    assert.equal(g.lanes, 32)
  }
  assert.equal(g.ground, 'dispatch')
  const opening = g.course.slides!.filter((s) => s.end < g.p.z)
  assert.equal(opening.length, 5)
  for (const s of opening) assert.ok(floors.has(s.id))
})

test('Maxwell rewards a well-timed run and resets a mistimed crossing on the departure dock', () => {
  for (const tick of [180, 540, 570, 600, 630]) {
    const g = atDispatch('maxwell', tick)
    const feet = new Set<string>()
    for (let i = 0; i < 5 * HZ && g.ground !== 'join0'; i++) {
      g.step({ z: 1 })
      feet.add(g.ground)
      if (g.events.some((e) => e.type === 'recover')) break
    }
    if (tick === 180) {
      assert.equal(g.ground, 'dispatch')
      assert.ok(g.events.some((e) => e.type === 'recover'))
    } else {
      assert.deepEqual([...feet], ['dispatch', 'load0', 'load1', 'load2', 'join0'])
      assert.equal(g.lanes, 32)
    }
  }
})

test('Blackwell folds a precision turn into the next docking window and recovery clears the boost', () => {
  for (const inside of [true, false]) {
    const g = atDispatch('blackwell')
    const origin = g.anchor.z
    const feet = new Set<string>()
    for (let i = 0; i < 6 * HZ && g.ground !== 'join0'; i++) {
      const z = g.p.z - origin
      const arc = Math.sin(((z - 8) / 32) * Math.PI)
      const delta = (inside ? -3.6 - 2 * arc : 4 + 6 * arc) - g.p.x - g.v.x * 0.08
      g.step({ z: 1, x: Math.abs(delta) < 0.3 ? 0 : Math.sign(delta), gather: inside && z < 31 })
      feet.add(g.ground)
    }
    assert.deepEqual([...feet], ['dispatch', inside ? 'sling' : 'outerArc', 'join0'])
    assert.equal(g.lanes, 32)
    assert.equal(g.v.z > 16, inside)
    assert.equal(g.slingUntil > g.tick, inside)
    g.recover()
    assert.equal(g.slingUntil, 0)
  }
})

test('folding leaves remain navigable on the centre line over the entire cycle', () => {
  for (let tick = 1; tick < 4 * HZ; tick += 12) {
    const g = atDispatch('turing', tick)
    for (let i = 0; i < 5 * HZ && g.ground !== 'join0'; i++) {
      g.step({ z: 1, gather: g.p.z < g.anchor.z + 26 })
      if (g.ground === 'drawbridge') {
        assert.equal(g.lifts.find((s) => s.id === 'drawbridge')!.w, foldWidth(g.tick, 0.65))
      }
      assert.equal(g.lanes, 32)
    }
    assert.equal(g.ground, 'join0')
  }
})

test('the forge powers a smash through a live shield, with room to bypass on the left', () => {
  for (const aim of [-2, 2.6]) {
    const g = atDispatch('ampere')
    const forge = g.course.terrain.find((s) => s.id === 'forge')!
    const guard = g.encounters.foes.list.find((f) => f.kind === 'conflict' && on(f.p, forge, 0))!
    const end = guard.spec.z + 5
    let warned = false
    while (g.tick < 500 && g.p.z < end) {
      const offset = aim - g.p.x - g.v.x * 0.08
      g.step({ z: 1, x: Math.abs(offset) > 0.16 ? Math.sign(offset) : 0 })
      warned ||= guard.state === 'windup'
    }
    assert.ok(warned && g.p.z >= end)
    assert.equal(g.recoveries, 0)
    assert.equal(g.lanes, 32)
    assert.equal(g.mega, aim > 0)
    assert.equal(guard.dead, aim > 0)
    assert.equal(g.encounters.smashed, aim > 0 ? 1 : 0)
  }
})

test('recovering at dispatch restores the forge for another run at the shield', () => {
  const g = atDispatch('ampere')
  g.encounters.used.add('forge')
  g.recover()
  assert.equal(g.encounters.used.has('forge'), false)
})

test('Tesla can thread both outside contacts and release on the boulevard with all 32', () => {
  const g = new Game('tesla')
  const s = g.course.terrain.find((q) => q.id === 'k0x1')!
  g.tick = 100
  g.p = { x: -5, y: s.y, z: s.z }
  g.v.z = 12
  g.ground = s.id
  g.anchor = { ...s }
  g.lanes = g.awake = 32
  const floors = new Set<string>()
  let hop = 0,
    popped = false
  for (let i = 0; i < 6 * HZ && g.p.z < s.z + 58; i++) {
    const z = g.p.z - s.z
    const goal = z < 18 ? -6.2 : z < 29 ? -8.6 : z < 37 ? -5.7 : 2
    const offset = goal - g.p.x - g.v.x * 0.08
    const jump = !!(g.ground && z > [18, 29, 37][hop])
    if (jump) hop++
    g.step({
      z: 1,
      x: Math.abs(offset) < 0.26 ? 0 : Math.sign(offset),
      gather: z > 9 && z < 50,
      jump,
      jumpHeld: true,
    })
    if (g.ground) floors.add(g.ground)
    if (g.events.some((e) => e.type === 'warpPop')) popped = true
    assert.equal(g.lanes, 32)
  }
  assert.deepEqual([...floors], ['k0x1', 'k0x2', 'contact0', 'contact1', 'k0x4', 'k0x5'])
  assert.ok(popped)
})

test('the four short same-height gaps can be crossed without a jump at both speeds', () => {
  for (const [city, from, to] of [
    ['hopper', 'link2', 'sync'],
    ['hopper', 'sprint', 'dispatch'],
    ['volta', 'bus', 'fuse'],
    ['blackwell', 'gravityB', 'join1'],
  ] as const) {
    for (const size of [4, 32])
      for (const boosted of [false, true]) {
        const g = new Game(city),
          s = g.tops.find((q) => q.id === from)!
        g.tick = 1
        g.p = { x: s.x, y: s.y, z: s.z }
        g.v.z = boosted ? 17 : 12
        if (boosted) g.warpPopUntil = 140
        g.ground = from
        g.anchor = { ...s }
        g.awake = g.lanes = size
        const label = [city, from, size, boosted].join(' ')
        for (let i = 0; i < 2 * HZ && g.ground !== to; i++) {
          g.step({ z: 1, gather: true })
          assert.ok(!g.events.some((e) => ['jump', 'recover', 'fall'].includes(e.type)), label)
          assert.ok(g.ground, label)
        }
        assert.equal(g.ground, to, label)
      }
  }
})

// Ten seconds cover the crane strokes and several complete patrol cycles.
// Test coils, moving platforms and banked walls at the point of contact.
test('patrol centres stay over their playable surface through the full stroke', () => {
  for (const id of levels) {
    const g = new Game(id)
    for (let t = 0; t < 10 * HZ; t += 3) {
      g.lifts = g.course.lifts(t)
      g.encounters.advance(t, g.lifts)
      const decks = g.tops
      for (const { p, spec } of g.encounters.bots) {
        const slide = under(g.course.slides, p.z, p.x)
        const d = p.z - g.halfpipe.start
        const pipe =
          g.halfpipe.enabled &&
          d >= 0 &&
          d < g.halfpipe.lip &&
          Math.abs(p.x - g.halfpipe.center(d)) <= 1 &&
          Math.abs(p.y - g.halfpipe.floor(d, 0)) < 2
        if (pipe) continue
        const surfaces = slide ? [section(slide, p.z, p.x), ...decks] : decks
        assert.ok(
          surfaces.some((s) => on(p, s, 0) && Math.abs(s.y - p.y) < 3),
          id + ' ' + spec.kind + ' at ' + p.z + ' tick ' + t,
        )
      }
    }
  }
})
