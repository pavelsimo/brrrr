import assert from 'node:assert/strict'
import test from 'node:test'
import { Matrix4 } from 'three'
import { disc, HZ, rect } from '../src/course.ts'
import { follower, pose } from '../src/motion.ts'
import { Game, slot } from '../src/sim.ts'
import { section } from '../src/slides.ts'
import { stack, ThreadLandings } from '../src/thread-landing.ts'
import { ThreadReactions } from '../src/thread-motion.ts'

const flight = (n: number) => follower(n, 1, 0, pose(1, 12, 0, 0, 0, 2, 2, 1, 1, 2), Infinity, 99)

test('a trailing pilot reaches over the lip and braces only after getting across', () => {
  const g = new Game('ada')
  const pack = new ThreadLandings()
  g.p.z = -4
  function land(n: number, ticks: number, z: number) {
    g.tick = HZ + ticks
    pack.sample(g, 1, 1, true)
    const f = flight(n)
    const y = pack.arrive(n, f, 0.6, pack.at(0, z), 0.73, 0)
    return { f, y }
  }
  land(1, 0, -4.8)
  land(31, 0, -6.5)
  const front = land(1, 9, -4.3)
  const rear = land(31, 9, -6)
  assert.ok(front.f.stretch < -0.22 && front.y < 0.45)
  assert.ok(rear.f.cheer < 0 && rear.y > 0.8 && rear.f.arms > 0.9)
  assert.equal(rear.f.stretch, flight(31).stretch)
  assert.ok(land(1, 30, -2.5).f.cheer > 0.6)
  assert.ok(land(31, 30, -5.01).f.cheer < 0)
  assert.equal(land(31, 31, -4.9).f.stretch, flight(31).stretch)
  assert.ok(land(31, 42, -4.4).f.stretch < -0.2)
  assert.equal(land(31, 43, -5.1).f.stretch, flight(31).stretch)
})

test('pilots sample live lift positions, round rims and disappearing mask tiles', () => {
  const g = new Game('ada')
  const pack = new ThreadLandings()
  g.p.z = 17
  const lift = disc('lift', 0, 17, 0.2, 1)
  g.lifts = [lift]
  g.moving = [{ ...rect('gate', 2, 17, 0, 1, 2), mech: { kind: 'mask', when: 'gather' } }]
  pack.sample(g, 0, 1, true)
  assert.equal(pack.at(0.7, 17.7), 0.2)
  assert.equal(pack.at(0.8, 17.8), -Infinity)
  assert.equal(pack.at(2, 17), -Infinity)
  lift.x = -3
  g.tight = 1
  pack.sample(g, 0, 1, true)
  assert.equal(pack.at(0, 17), -Infinity)
  assert.equal(pack.at(-3, 17), 0.2)
  assert.equal(pack.at(2, 17), 0)
})

test('the rear rank follows the uphill section of a slide and the moving arena apron', () => {
  const g = new Game('kepler')
  const pack = new ThreadLandings()
  const slope = g.course.slides![1]
  g.ground = slope.id
  const front = section(slope, slope.z + 12)
  const back = section(slope, front.z - 5)
  Object.assign(g.p, { x: front.x, y: front.y, z: front.z })
  pack.sample(g, 0, 1, true)
  assert.ok(back.y > front.y + 0.7)
  assert.equal(pack.at(back.x, back.z), back.y)
  const lift = g.course.elevator
  g.ground = lift.id
  g.p.y = lift.y + 6
  pack.sample(g, 0, 1, true)
  const rim = lift.z - lift.d! / 2
  assert.equal(pack.at(lift.x, rim - 2), g.p.y)
  assert.equal(pack.at(lift.x, rim - 4), -Infinity)
})

test('a local burst startles one wing before the opposite wing looks over', () => {
  const g = new Game('tesla')
  const pack = new ThreadReactions()
  const matrices = new Float32Array(8 * 16)
  g.tick = 100
  g.lanes = 9
  for (let n = 1; n < g.lanes; n++) {
    const d = slot(n, 0)
    new Matrix4().setPosition(g.p.x + d.x, 0.6, -g.p.z - d.z).toArray(matrices, (n - 1) * 16)
  }
  pack.observe(g, matrices, true)
  const bot = g.encounters.bots[0],
    hit = slot(7, 0)
  Object.assign(bot.p, { x: g.p.x + hit.x + 0.15, y: 0, z: g.p.z + hit.z })
  g.tick += 2
  g.encounters.smash(g, bot)
  pack.observe(g, matrices, true)
  const react = (n: number) => {
    const f = flight(n)
    pack.impact(n, g, f)
    return f
  }
  g.tick += 12
  assert.ok(react(7).y > flight(7).y && react(7).cheer < 0)
  assert.deepEqual(react(8), flight(8))
  g.tick += 32
  assert.ok(react(8).gaze > flight(8).gaze)
  assert.equal(react(8).y, flight(8).y)
  pack.observe(g, matrices, false)
  assert.deepEqual(react(8), flight(8))
})

test('gathered pilots retain a narrow footprint and reduced motion skips the scramble', () => {
  const g = new Game('ada')
  const pack = new ThreadLandings()
  g.tick = 130
  pack.sample(g, 1, 1, false)
  for (let n = 1; n < 32; n++) {
    const d = slot(n, 1)
    stack(n, d, 1)
    assert.ok(Math.abs(d.x) < 0.75 && d.z < -1)
    const f = flight(n)
    pack.pursue(n, f, 1)
    assert.equal(pack.arrive(n, f, 0.8, -Infinity, 0.37, 1), 0.8)
    assert.deepEqual(f, flight(n))
  }
})

test('07 holds the weight of a hard landing until the next takeoff', () => {
  const brace = (age: number, jump = 1) => pose(1, 12, 0, 0, 0, jump, 1, age, 1, 1)
  assert.equal(brace(0.075).stretch, brace(0).stretch)
  assert.ok(brace(0.21).stretch > 0 && brace(0.21).flex > 0)
  assert.ok(brace(0.03, 0).stretch > 0 && brace(0.03, 0).flex === 0)
})
