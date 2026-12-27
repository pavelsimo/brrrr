import test from 'node:test'
import assert from 'node:assert/strict'
import { HZ, on } from '../src/course.ts'
import { levels } from '../src/levels.ts'
import { Game } from '../src/sim.ts'
import { Chain } from '../src/chain.ts'
import { Demonstration, Student, train } from '../src/student.ts'
import { frames } from './routes.ts'
import routes from './pilot/routes.json' with { type: 'json' }
const { wings } = routes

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
          assert.ok(g.tick < (flight.path.long ? 16 : 10) * HZ)
          const next = flight.gates[flight.next]
          g.step(perfect && next ? { x: Math.sign(next.bank), gather: next.fold } : {})
          chain.update(g)
          hits += Number(g.events.some((e) => e.type === 'jet'))
        }
        assert.equal(hits, perfect ? flight.gates.length : 0)
        assert.ok(flight.drones.length > 0)
        assert.equal(flight.kills, perfect ? flight.drones.length : 0)
        assert.ok(chain.best >= hits)
        assert.ok(on(g.p, flight.path.to, 0))
        assert.equal(g.ground, flight.path.to.id)
        assert.equal(g.anchor.id, g.ground)
        assert.equal(g.shared, perfect ? 4 : 0)
        assert.ok(g.awake <= 32)
        if (perfect) assert.equal(g.awake, g.lanes)
        else assert.ok(g.lanes < g.awake)
        times.push(g.tick)
      }
      assert.ok(times[0] > times[1] + HZ)
    }
  })
}

test('Tesla points right from the first burst and launches directly with Gather still active', () => {
  const g = new Game('tesla')
  for (const input of frames('113 w,55 wja,67 w,151 wjg')) g.step(input)
  assert.equal(g.ground, 'bus')
  assert.match(g.glideHint!, /Blue wings →/)
  for (const input of frames('28 dg,1 djg')) g.step(input)
  assert.equal(g.glide?.path.to.id, 'dispatch')
})

test('long crossings have time for paired attacks, several turns and a separate landing roll', () => {
  const long = []
  for (const level of levels) {
    for (const [index, path] of new Game(level).paths.entries()) {
      if (!path.long) continue
      long.push(level)
      const g = new Game(level)
      const flight = launch(g, index)
      assert.ok(flight.gates.length >= 5)
      assert.ok(flight.drones.length > flight.gates.filter((gate) => gate.fold).length)
      let shots = 0
      while (g.glide && g.tick < 10 * HZ) {
        const gate = flight.gates[flight.next]
        g.step(gate ? { x: Math.sign(gate.bank), gather: gate.fold } : { jump: flight.roll < 0 })
        if (g.events.some((e) => e.type === 'blaster')) {
          assert.ok(g.gathering && gate.fold)
          shots++
        }
      }
      assert.equal(g.ground, path.to.id)
      assert.ok(g.tick > 5 * HZ)
      assert.equal(shots, flight.drones.length)
      assert.ok(flight.impact > flight.gates.at(-1)!.tick!)
      assert.equal(g.lanes, g.awake)
    }
  }
  assert.deepEqual(long, ['tesla', 'volta', 'maxwell', 'pascal', 'turing', 'ada'])
})

test('an incoming drone costs a thread on contact, but banking clear or rolling avoids it', () => {
  for (const action of ['contact', 'dodge', 'roll']) {
    const g = new Game('tesla')
    const flight = launch(g)
    const drone = flight.drones[0]
    while (!drone.passed && g.tick < 2 * HZ) {
      g.step({ x: action === 'dodge' ? -1 : 1, jump: action === 'roll' && flight.u > 0.1 })
    }
    assert.ok(drone.passed)
    assert.equal(drone.fired, undefined)
    assert.equal(flight.next, 0)
    assert.equal(g.lanes, action === 'contact' ? 3 : 4)
  }
})

test('gathered shots travel to the target, and a retry cannot score the same drone twice', () => {
  const g = new Game('tesla')
  for (let attempt = 0; attempt < 2; attempt++) {
    const flight = launch(g)
    const drone = flight.drones[0]
    const start = g.tick
    while (!flight.kills && g.tick - start < 2 * HZ) g.step({ gather: true, x: 1 })
    assert.ok(drone.fired && drone.destroyed && drone.destroyed > drone.fired)
    assert.equal(g.encounters.smashed, 1)
    assert.equal(
      g.events.some((e) => e.type === 'smash'),
      attempt === 0,
    )
    g.recover()
  }
})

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
  const route = frames(wings)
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
