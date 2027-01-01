import test from 'node:test'
import assert from 'node:assert/strict'
import { HZ, on } from '../src/course.ts'
import { Game } from '../src/sim.ts'
import { levels } from '../src/levels.ts'
import type { CrewKind } from '../src/districts.ts'
import { beamReach, spinTicks, shotTicks, tileCount } from '../src/crew-powers.ts'
import { briefing } from '../src/briefing.ts'
import { frames } from './routes.ts'
import routes from './pilot/routes.json' with { type: 'json' }

test('each course is streamlined and crew powers vary across the campaign', () => {
  const previousFinish = {
    tesla: 1073,
    hopper: 897,
    volta: 994,
    ampere: 1006,
    kepler: 808,
    rubin: 1241,
    fermi: 917,
    maxwell: 1401,
    pascal: 910,
    turing: 1752,
    blackwell: 1158,
    ada: 1232,
  }
  const plans = new Set<string>()
  const powers = new Set<CrewKind>()
  for (const level of levels) {
    const g = new Game(level),
      c = g.course
    assert.ok(c.finish < previousFinish[level], level)
    const { stations } = c.district
    const kinds = stations.map((s) => s.kind)
    // Order every station by the approach, including pads outside the district.
    const route = [...c.stations].sort((a, b) => a.z - b.z)
    assert.ok(route.length, level)
    plans.add(route.map((s) => s.kind).join(','))
    assert.equal(new Set(kinds).size, kinds.length, level)
    for (const kind of kinds) powers.add(kind)
    for (const s of stations) {
      const deck = c.terrain.find((q) => q.id === s.deck)!
      assert.ok(on(s, deck, 0))
      assert.equal(s.y, deck.y)
      if (s.kind === 'bridge') {
        assert.ok(c.checkpoints.includes(s.deck))
        assert.ok(deck.z < s.z - 2.1)
      }
    }
  }
  assert.ok(plans.size >= 9)
  assert.deepEqual(powers, new Set(['bridge', 'runners', 'beam']))
})

test('a straight run can cross each bridge with one tap and collect both side lanes at each runner pad', () => {
  for (const level of levels) {
    for (const s of new Game(level).course.district.stations) {
      if (s.kind === 'beam') continue
      const g = new Game(level)
      g.tick = HZ
      g.lanes = g.awake = 32
      g.ground = s.deck
      g.p = { x: s.x, y: s.y, z: s.z - 5 }
      const label = level + '/' + s.deck
      let tapped = false
      for (let i = 0; i < 10 * HZ && g.p.z < s.end + 4 && !g.recoveries; i++) {
        const gather: boolean = s.kind === 'bridge' && g.p.z > s.z && !tapped
        g.step({ z: 1, gather })
        tapped ||= gather
      }
      assert.ok(!g.recoveries && g.p.z >= s.end + 4, label)
      if (s.kind === 'runners') {
        const collected = g.rings.filter(
          (r, i) => g.taken.has(i) && Math.abs(r.x - s.x) > 6 && r.z >= s.z && r.z <= s.end,
        )
        assert.equal(collected.length, 16, label)
      }
    }
  }
})

test('every Reduction Beam opens one solid wall on impact and leaves the next encounter intact', () => {
  const galleries = []
  for (const level of levels) {
    const g = new Game(level)
    const pad = g.course.stations.find((s) => s.kind === 'beam')
    if (!pad) continue
    galleries.push(level)
    const wall = g.course.syncs.find((s) => s.id === pad.wall)!
    assert.ok(wall.destructible && wall.z === pad.end && wall.z > pad.z)
    assert.ok(!g.course.foes.some((f) => f.z > pad.z && f.z <= wall.z && f.y === pad.y))
    g.tick = HZ
    g.ground = pad.deck
    g.p = { x: pad.x, y: pad.y, z: pad.z }
    const foes = g.encounters.foes
    let breaks = 0
    for (let i = 0; i <= spinTicks + shotTicks; i++) {
      g.step({ gather: i === 0 })
      if (g.events.some((e) => e.type === 'sync')) breaks++
      assert.equal(foes.opened.has(wall.id), beamReach(i - spinTicks) >= wall.z - pad.z, level)
      assert.ok(!g.events.some((e) => e.type === 'ambush'))
    }
    assert.equal(breaks, 1)
    assert.deepEqual([...foes.opened.keys()], [wall.id])
    assert.equal(g.encounters.smashed, 0)
    assert.ok(foes.list.every((f) => !f.dead))
    g.recover()
    assert.ok(foes.opened.has(wall.id))
    assert.ok(!g.crew.available(pad, g))
    assert.ok(!new Game(level).encounters.foes.opened.has(wall.id))
  }
  assert.deepEqual(galleries, ['ampere', 'rubin', 'maxwell', 'pascal', 'blackwell', 'ada'])
})

test('a late Gather still fires after the intact wall stops the crew', () => {
  const { g, s } = atPad('beam')
  for (let i = 0; i < 3 * HZ; i++) g.step({ z: 1 })
  assert.equal(g.p.z, s.end - 0.7)
  assert.equal(g.crew.active, s)
  assert.ok(!g.encounters.foes.opened.has(s.wall!))
  for (let i = 0; i < spinTicks + 20; i++) g.step({ z: 1, gather: i === 0 })
  assert.ok(g.encounters.foes.opened.has(s.wall!))
  assert.ok(g.p.z > s.end)
})

test('each pier route lets a full crew skip the pad at base speed and full flow', () => {
  for (const level of levels) {
    for (const flow of [0, 1]) {
      const g = new Game(level)
      const sector = g.course.district.sectors.find((s) => s.kind === 'bridge')
      if (!sector) continue
      const piers = g.course.terrain.filter((s) => s.id.startsWith(sector.id + 'Pier'))
      const start = g.course.terrain.find((s) => s.z === sector.z && g.course.checkpoints.includes(s.id))!
      g.tick = HZ
      g.lanes = g.awake = 32
      g.flow = flow
      g.v.z = 12.2 + flow * 4.2
      g.p = { x: start.x, y: start.y, z: start.z }
      g.land(start)
      const jumps = [flow ? 33 : 36, 46, 57]
      const visited = new Set<string>()
      for (let i = 0; i < 10 * HZ && !g.recoveries && g.ground !== sector.id; i++) {
        const d = g.p.z - start.z
        const target = d < 41 ? piers[0] : d < 59 ? piers[1] : start
        const dx = target.x - g.p.x - (g.v.x * Math.abs(g.v.x)) / 88
        const jump = d >= jumps[0] && !!g.ground
        if (jump) jumps.shift()
        g.step({
          z: 1,
          x: Math.abs(dx) < 0.36 ? 0 : Math.sign(dx),
          gather: d > 28 && d < 65,
          jump,
          jumpHeld: true,
        })
        visited.add(g.ground)
        assert.equal(g.crew.tiles.length, 0)
      }
      assert.equal(g.ground, sector.id, level)
      assert.ok(
        piers.every((pier) => visited.has(pier.id)),
        level,
      )
      assert.equal(g.lanes, 32, level)
    }
  }
})

test('both shoulders stay blocked until a close Warp Pop breaks the wall', () => {
  for (const level of levels) {
    for (const pad of new Game(level).course.district.stations) {
      if (pad.kind !== 'beam') continue
      for (const side of [-1, 1]) {
        const g = new Game(level)
        g.tick = 6 * HZ + 1
        g.lanes = g.awake = 32
        g.ground = pad.deck
        g.p = { x: pad.x + side * 6, y: pad.y, z: pad.z - 5 }
        const wall = g.course.syncs.find((s) => s.id === pad.wall)!
        for (let i = 0; i < 10 * HZ && g.p.z < pad.end + 4 && !g.recoveries; i++) {
          const ahead = wall.z - g.p.z
          if (!g.encounters.foes.opened.has(wall.id)) assert.ok(ahead >= 0.69)
          g.step({ z: 1, gather: ahead < 16 && ahead > 2 })
        }
        assert.ok(g.encounters.foes.opened.has(wall.id))
        assert.ok(!g.recoveries && g.p.z >= pad.end + 4, level + '/' + pad.deck + ' side ' + side)
        assert.equal(g.crew.spent, undefined)
      }
    }
  }
})

for (const level of ['ampere', 'blackwell'] as const) {
  test(level + ' lets a full warp fire the beam and jump straight down the middle to the lift', () => {
    for (const flow of [0, 1]) {
      const g = new Game(level)
      const pad = g.course.stations.find((s) => s.kind === 'beam')!
      g.tick = HZ
      g.flow = flow
      g.lanes = g.awake = 32
      g.ground = pad.deck
      g.p = { x: pad.x + (level === 'blackwell' ? 1 : 0), y: pad.y, z: pad.z }
      const takeoffs = level === 'blackwell' ? [23, 56, 78] : [26, 50]
      const landings: string[] = []
      for (let i = 0; i < 9 * HZ && !g.ascending && !g.recoveries; i++) {
        const jump = takeoffs.length > 0 && g.p.z >= pad.z + takeoffs[0]
        if (jump) takeoffs.shift()
        const airborne = !g.ground
        g.step({ z: 1, gather: i === 0, jump, jumpHeld: true })
        if (airborne && g.ground) landings.push(g.ground)
      }
      if (level === 'blackwell') {
        assert.ok(g.encounters.foes.opened.has('gravitySeal'))
        assert.deepEqual(landings, ['sector1Shutter', 'sector1Catch', 'elevator'])
      } else assert.deepEqual(landings, ['sector0Pour', 'sector0Pour'])
      assert.ok(g.ascending)
      assert.equal(g.lanes, 32)
      assert.equal(g.recoveries, 0)
    }
  })
}

function atPad(kind: CrewKind, lanes = 32) {
  const g = new Game(kind === 'bridge' ? 'hopper' : kind === 'runners' ? 'volta' : 'ampere')
  const s = g.course.district.stations.find((s) => s.kind === kind)!
  g.tick = HZ
  g.lanes = g.awake = lanes
  g.p = { x: s.x, y: s.y, z: s.z }
  g.ground = s.deck
  g.step()
  assert.equal(g.crew.active, s)
  return { g, s }
}

test('the bridge waits for Gather, stays under a stopped player and resets at the far bank', () => {
  const { g, s } = atPad('bridge')
  for (let i = 0; i < 10 * HZ; i++) g.step()
  assert.equal(g.crew.active, s)
  assert.equal(g.crew.tiles.length, 0)
  g.step({ gather: true })
  assert.equal(g.crew.tiles.length, tileCount)
  assert.equal(new Game(g.level).tops.filter((d) => d.id.startsWith('span')).length, 0)
  for (let i = 0; i < 3 * HZ && g.p.z < s.z + 19; i++) g.step({ z: 1 })
  for (let i = 0; i < 10 * HZ; i++) g.step()
  assert.match(g.ground, /^span/)
  assert.equal(g.crew.tiles.length, tileCount)
  for (let i = 0; i < 3 * HZ && g.p.z < s.end + 4; i++) g.step({ z: 1 })
  assert.match(g.ground, /Land$/)
  assert.equal(g.crew.tiles.length, 0)
  assert.equal(g.recoveries, 0)
})

test('walking away, missing the pad and falling without using it all leave a route back', () => {
  const { g, s } = atPad('bridge')
  for (let i = 0; i < HZ && g.p.z > s.z - 6; i++) g.step({ z: -1 })
  assert.ok(g.crew.available(s, g))
  g.p.x = s.x + 4
  for (let i = 0; i < 2 * HZ && g.p.z < s.z + 4; i++) g.step({ z: 1 })
  assert.match(briefing(g, 'Shift')![1], /cyan pad/)
  g.p.x = s.x
  for (let i = 0; i < 3 * HZ && !g.recoveries; i++) g.step({ z: 1 })
  assert.equal(g.recoveries, 1)
  assert.equal(g.ground, s.deck)
  assert.ok(g.p.z < s.z && g.crew.available(s, g))
  for (let i = 0; i < 3 * HZ && g.recoveries === 1; i++) g.step({ z: 1 })
  assert.equal(g.recoveries, 2)
  assert.ok(g.crew.available(s, g))
  for (let i = 0; i < 3 * HZ && !g.crew.tiles.length; i++) g.step({ z: 1, gather: true })
  assert.equal(g.crew.tiles.length, tileCount)
})

test('Hopper can finish by jumping both piers without building the bridge', () => {
  const g = new Game('hopper')
  const piers = new Set<string>()
  for (const i of frames(routes.rail)) {
    g.step(i)
    if (g.ground.includes('Pier')) piers.add(g.ground)
    assert.equal(g.crew.tiles.length, 0)
  }
  assert.equal(piers.size, 2)
  assert.equal(g.recoveries, 0)
  assert.ok(g.finished)
})

test('different threads fly to both sides, collect on contact once and return to formation', () => {
  const { g, s } = atPad('runners')
  for (let i = 0; i < 5; i++) g.step()
  const flights = [...g.crew.runners.values()]
  assert.equal(flights.length, 2)
  const [a, b] = flights
  assert.ok((g.rings[a.ring].x - s.x) * (g.rings[b.ring].x - s.x) < 0)
  g.collectRing(a.ring, true)
  while (g.tick < Math.max(a.hit, b.hit) - 1) g.step()
  assert.ok(g.taken.size <= 1)
  g.step()
  assert.equal(g.taken.size, 2)
  assert.equal(g.events.filter((e) => e.type === 'credits').length, 1)
  g.step()
  g.collectRing(b.ring)
  assert.equal(g.events.length, 0)
  for (let i = 0; i < HZ; i++) g.step()
  assert.equal(g.crew.runners.size, 0)
  assert.equal(g.lanes, 32)
  assert.equal(g.banked.size, 2)
})

test('a solo player receives a helper to start retrieving rings', () => {
  const { g } = atPad('runners', 1)
  for (let i = 0; i < 2 * HZ; i++) g.step()
  assert.equal(g.banked.size, 2)
  assert.ok(g.lanes > 1)
})

test('one Gather tap locks onto the wall while steering and the beam ends at its face', () => {
  const { g, s } = atPad('beam')
  g.step({ z: 1, gather: true })
  assert.equal(g.crew.spinning, g.tick)
  for (let i = 0; i < spinTicks - 1; i++) g.step({ z: 1, x: 1 })
  assert.equal(g.encounters.foes.opened.size, 0)
  g.step({ z: 1 })
  const shot = g.crew.shot!
  assert.equal(shot.start, g.tick)
  assert.ok(shot.x > s.x + 3)
  for (let i = 0; i < shotTicks; i++) g.step()
  assert.equal(shot.stop, s.end - shot.z)
  assert.ok(Math.abs(shot.x + shot.drift * shot.stop! - s.x) < 0.01)
  assert.ok(g.encounters.foes.opened.has(s.wall!))
})

test('Pascal’s overhead freight line clears the intact motor hall wall', () => {
  const g = new Game('pascal')
  const s = g.course.syncs.find((q) => q.id === 'motorWall')!
  const deck = g.course.terrain.find((d) => d.id === 'crownBeam')!
  g.tick = HZ
  g.p = { x: deck.x, y: deck.y, z: s.z - 1 }
  g.ground = deck.id
  for (let i = 0; i < 36; i++) g.step({ z: 1 })
  assert.ok(g.p.z > s.z && g.ground === deck.id)
  assert.ok(!g.encounters.foes.armed.has(s.id))
})
