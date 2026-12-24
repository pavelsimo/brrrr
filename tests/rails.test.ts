import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/sim.ts'
import { railAt } from '../src/course.ts'
import { coach } from '../src/coaching.ts'
import { frames, rubin } from './routes.ts'

test('rail sampling follows distance through a bend and preserves endpoint behavior', () => {
  const path = [
    { x: 0, y: 0, z: 0, s: 0 },
    { x: 0, y: 0, z: 3, s: 3 },
    { x: 3, y: 0, z: -1, s: 8 },
  ]
  assert.deepEqual(railAt(-1, path), { x: 0, y: 0, z: -1 })
  assert.deepEqual(railAt(3, path), { x: 0, y: 0, z: 3 })
  assert.deepEqual(railAt(5.5, path), { x: 1.5, y: 0, z: 1 })
  assert.deepEqual(railAt(10, path), { x: 3, y: 0, z: -1 })
})

test('Rubin rides all four switchbacks without steering and saves each new floor', () => {
  const g = new Game('rubin')
  const landings = []
  // Mirror the recorded route through the east dock.
  for (const action of frames(rubin)) {
    const link = g.link
    const previous = g.p.y
    if (link) g.step()
    else g.step(g.anchor.id === 'roof' ? { ...action, x: -action.x } : action)
    if (link) {
      assert.ok((g.p.y - previous) * (link.to.y - link.from.y) >= 0)
      if (!g.link) {
        assert.equal(g.ground, link.to.id)
        assert.equal(g.anchor.id, link.to.id)
        assert.equal(g.p.y, link.to.y)
        landings.push(g.p.y)
      }
    }
    assert.ok(!g.events.some((e) => e.type === 'recover'))
    if (g.finished) break
  }
  assert.deepEqual(landings, [18, 2, 25, 7])
  assert.equal(g.dock, '82')
  assert.ok(g.finished)
  assert.equal(g.lanes, 32)
})

test('jumping off late in a drop can reach the lower deck before recovery', () => {
  const g = new Game('rubin')
  for (const action of frames(rubin)) {
    g.step(action)
    if (g.link?.to.id === 'valley' && g.p.z >= 126) break
  }
  assert.ok(g.p.y < g.anchor.y - 7)
  g.step({ jump: true })
  assert.equal(g.link, undefined)
  assert.equal(g.rail, -1)
  assert.ok(g.v.y > 0)
  for (let i = 0; i < 100; i++) g.step({ z: 1 })
  assert.equal(g.ground, 'valley')
  assert.equal(g.anchor.id, 'valley')
})

test('missing a rail resets the rider on the previous roof and allows a retry', () => {
  const g = new Game('rubin')
  for (const action of frames(rubin)) {
    g.step(action)
    if (g.link?.to.id === 'valley' && g.p.z >= 110) break
  }
  g.step({ jump: true })
  for (let i = 0; i < 300 && !g.ground; i++) g.step({ x: 1 })
  assert.equal(g.ground, 'ridge')
  assert.equal(g.p.y, 19)
  for (let i = 0; i < 100; i++) g.step({ z: 1 })
  assert.equal(g.link?.to.id, 'valley')
})

test('Hopper coasts to 02 in under five seconds from spawn and still rewards all three leans', () => {
  function ride(script: string) {
    const g = new Game()
    let boosts = 0
    for (const action of frames(script)) {
      g.step(action)
      if (g.events.some((e) => e.type === 'dodge')) boosts++
      if (g.ground === '02') break
    }
    assert.equal(g.ground, '02')
    assert.equal(g.lanes, g.awake)
    assert.equal(g.boostUntil, 0)
    return { boosts, tick: g.tick, lanes: g.lanes }
  }
  const coast = ride('220 w,90 a,600')
  const bank = ride('220 w,130 a,52 d,67 a,180 w')
  assert.equal(coast.boosts, 0)
  assert.equal(bank.boosts, 3)
  assert.equal(bank.lanes, coast.lanes)
  assert.ok(coast.tick < 600)
  assert.ok(coast.tick - bank.tick > 54)
})

test('Rubin boosts through both motors and resets speed on an early exit', () => {
  const g = new Game('rubin')
  let boosts = 0
  for (const i of frames('134 w,130 wa,100 wd')) {
    g.step(i)
    if (g.events.some((e) => e.type === 'dodge')) boosts++
  }
  assert.equal(boosts, 2)
  assert.ok(g.boostUntil > g.tick)
  g.step({ jump: true })
  assert.equal(g.rail, -1)
  assert.equal(g.lean, 0)
  assert.equal(g.boostUntil, 0)
  assert.equal(g.nextBank, undefined)
})

test('every Rubin gold prompt takes a left jump to SM 81 at least a second ahead of the roof route', () => {
  const ordinary = new Game('rubin')
  for (const action of frames(rubin)) {
    ordinary.step(action)
    if (ordinary.dock) break
  }
  assert.equal(ordinary.dock, '81')
  const approach = frames('134 w,160 wa')
  const scouting = new Game('rubin')
  let prompts = 0
  for (const input of approach) {
    scouting.step(input)
    if (coach(scouting, false, 'Z', 'C')?.[0] !== 'A + Z') continue
    prompts++
    const g = new Game('rubin')
    for (const action of approach.slice(0, scouting.tick)) g.step(action)
    g.step({ x: -1, z: 1, jump: true })
    let gold = false
    while (!g.dock && g.tick < ordinary.tick) {
      g.step({ z: 1 })
      if (g.link?.from.id === 'spur') gold = true
      assert.equal(g.lanes, g.awake)
    }
    assert.ok(gold)
    assert.equal(g.dock, '81')
    assert.equal(g.anchor.id, 'west')
    assert.equal(g.lanes, 32)
    assert.ok(ordinary.tick - g.tick >= 120)
  }
  assert.ok(prompts >= 40)
})
