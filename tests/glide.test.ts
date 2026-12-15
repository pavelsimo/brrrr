import test from 'node:test'
import assert from 'node:assert/strict'
import { HZ, on } from '../src/course.ts'
import { levels } from '../src/levels.ts'
import { Game } from '../src/sim.ts'
import { Chain } from '../src/chain.ts'
import { Demonstration, Student, train } from '../src/student.ts'
import { frames, rail } from './routes.ts'

function launch(g: Game, index = 0) {
  const path = g.paths[index]
  g.anchor = { ...path.from }
  g.p = { ...path.pad }
  g.ground = path.from.id
  assert.match(g.glideHint!, /Gather \+ Jump/)
  g.step({ jump: true, gather: true })
  const flight = g.glide
  assert.ok(flight)
  return flight
}

for (const level of levels) {
  test(level + ' wing pads give control of banking and folding and rejoin at real checkpoints', () => {
    for (const [index] of new Game(level).paths.entries()) {
      const times = []
      for (const perfect of [false, true]) {
        const g = new Game(level)
        const flight = launch(g, index)
        const chain = new Chain()
        let hits = 0
        while (g.glide) {
          assert.ok(g.tick < 10 * HZ)
          const next = flight.gates[flight.next]
          g.step(perfect && next ? { x: Math.sign(next.bank), gather: next.fold } : {})
          chain.update(g)
          hits += Number(g.events.some((e) => e.type === 'jet'))
        }
        assert.equal(hits, perfect ? flight.gates.length : 0)
        assert.ok(chain.best >= hits)
        assert.ok(on(g.p, flight.path.to, 0))
        assert.equal(g.ground, flight.path.to.id)
        assert.equal(g.anchor.id, g.ground)
        assert.equal(g.shared, perfect ? 4 : 0)
        assert.ok(g.awake <= 32)
        assert.equal(g.awake, g.lanes)
        times.push(g.tick)
      }
      assert.ok(times[0] > times[1] + HZ)
    }
  })
}

test('wrong wing shape misses even with correct steering. A late roll opens the landing independently', () => {
  const g = new Game()
  const run = launch(g)
  const lock = g.encounters.hazards.locks.find((q) => q.z === 136)!
  while (g.glide) {
    const gate = run.gates[run.next]
    g.step(gate ? { x: Math.sign(gate.bank), gather: !gate.fold } : { jump: run.roll < 0 })
  }
  assert.equal(run.hits, 0)
  assert.ok(run.impact > run.roll)
  assert.ok(lock.broken)
  assert.ok(g.encounters.bots.find((b) => b.spec.z === 139)?.dead)
  assert.equal(g.shared, 4)
  assert.equal(g.ground, 'merge')
})

test('normal jumps are preserved, recovery cancels flight, and replaying gates cannot farm lanes', () => {
  const g = new Game()
  g.ground = 'sync'
  g.p = { ...g.paths[0].pad }
  g.step({ jump: true })
  assert.equal(g.glide, undefined)
  assert.ok(g.events.some((e) => e.type === 'jump'))
  const first = launch(g)
  while (!first.hits) g.step({ x: -1 })
  const n = g.awake
  g.recover()
  assert.equal(g.glide, undefined)
  const second = launch(g)
  while (!second.hits) g.step({ x: -1 })
  assert.equal(g.awake, n)
  assert.ok(!g.events.some((e) => e.type === 'jet'))
})

test('07 and a trained student both deliver the full pack after two stomps, a perfect flight and a roll', () => {
  const original = frames(rail)
  const route = original
    .slice(0, 1718)
    .concat(frames('1 wajg,145 wa,83 wdg,90 wa,95 w'), original.slice(2408))
  for (const frame of route.slice(1510, 1532)) frame.x = 1
  route[2030].jump = true
  const demo = new Demonstration()
  const g = new Game()
  for (const frame of route) {
    demo.record(frame)
    g.step(frame)
    if (g.tick === 1600) assert.equal(g.breakers.count, 2)
    if (g.finished) break
  }
  assert.ok(g.finished)
  assert.equal(g.lanes, 32)
  assert.equal(g.paths[0].ranked.size, 4)
  demo.checkpoint = demo.ticks
  const lesson = train('hopper', undefined, demo)
  assert.ok(lesson?.passed)
  const trained = new Student('hopper', lesson)
  for (let i = 0; i < g.tick; i++) trained.step()
  assert.ok(trained.game.finished)
  assert.equal(trained.game.tick, g.tick)
  assert.equal(trained.game.lanes, g.lanes)
  assert.equal(trained.game.breakers.count, g.breakers.count)
  assert.deepEqual(trained.game.paths[0].ranked, g.paths[0].ranked)
  const replay = new Game()
  for (const action of route) replay.step(action)
  assert.deepEqual(replay.run, g.run)
})
