import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { restTicks } from '../src/boss.ts'
import { arenaPoint } from '../src/arena.ts'
import { Chain } from '../src/chain.ts'
import { HZ, on } from '../src/course.ts'
import { spawn, type FoeKind } from '../src/foes.ts'
import { courses, levels, type Level } from '../src/levels.ts'
import { targets } from '../src/medals.ts'
import { beat, fuse, overlap, refill, solid } from '../src/machinery.ts'
import { cell, hot, Panic, snap, styles } from '../src/panic.ts'
import { Game, type Input } from '../src/sim.ts'
import { decode } from './pilot/tape.ts'

const clears = JSON.parse(readFileSync(new URL('./pilot/clears.json', import.meta.url), 'utf8')) as Record<
  Level,
  { ticks: number; lanes: number; tape: string }
>

// The clock only starts with the first input. Skip ahead of it.
function started(level: Level) {
  const g = new Game(level)
  g.tick = 1
  return g
}
function ring(level: Level = 'tesla') {
  const g = new Game(level)
  const c = g.boss.center
  g.tick = 1
  g.boss.age = 1
  g.ground = 'dome'
  g.anchor = { ...c }
  g.p = { ...c, z: c.z - 3 }
  g.lanes = g.awake = 32
  return g
}

// Put 07 on a real, flat deck with a single enemy ahead.
function duel(kind: FoeKind, dx = 0, dz = 8) {
  const g = started('volta')
  const deck = g.course.syncs[0]
  g.ground = 'k1x0'
  g.p = { x: 0, y: deck.y, z: deck.z - 32 }
  g.lanes = g.awake = 32
  const at = { x: dx, y: deck.y, z: g.p.z + dz }
  g.encounters.foes.list = spawn({ kind, ...at })
  g.step()
  return { g, foe: g.encounters.foes.list[0] }
}
function run(g: Game, ticks: number, input: (i: number) => Input = () => ({})) {
  const events: string[] = []
  for (let i = 0; i < ticks; i++) {
    g.step(input(i))
    events.push(...g.events.map((e) => e.type))
  }
  return events
}

for (const level of levels) {
  test(level + ' can be finished from the start through all three acts', () => {
    const { tape, ticks, lanes } = clears[level]
    const g = new Game(level)
    const chain = new Chain()
    const seen = new Set<string>()
    for (const input of decode(tape)) {
      g.step(input)
      chain.update(g)
      for (const { type } of g.events) seen.add(type)
      if (g.finished) break
    }
    assert.ok(g.finished)
    assert.equal(g.tick, ticks)
    assert.equal(g.lanes, lanes)
    // The gold time is always one that a real run has reached.
    assert.ok(ticks <= targets[level][0] * HZ)
    for (const type of ['ambush', 'sync']) assert.equal(seen.has(type), level !== 'tesla', type)
    for (const type of ['dome', 'panic', 'overdrive', 'clear']) assert.ok(seen.has(type), type)
    if (g.course.chases.length) assert.ok(seen.has('chase') && seen.has('outrun'))
  })
}

test('every course is long, has its own order of set pieces, and shows each enemy somewhere', () => {
  const kinds = new Set<string>()
  const shapes = new Set<string>()
  for (const level of levels) {
    const c = courses[level]
    assert.ok(c.finish > 650, level)
    assert.equal(c.syncs.length > 0, level !== 'tesla')
    for (const f of c.foes) kinds.add(f.kind)
    shapes.add([...c.mechs.values()].map((s) => s.mech!.kind).join())
    for (const id of c.checkpoints) assert.ok(!c.mechs.has(id), level + ' respawns on ' + id)
  }
  assert.equal(kinds.size, 6)
  assert.ok(shapes.size >= 10)
})

test('memory banks alternate and always overlap while they swap', () => {
  const bank = (phase: 0 | 1) => ({ id: '', x: 0, y: 0, z: 0, r: 0, mech: { kind: 'bank' as const, phase } })
  let both = 0
  for (let t = 0; t < 4 * beat; t++) {
    const a = solid(bank(0), t, 0),
      b = solid(bank(1), t, 0)
    assert.ok(a || b)
    both += Number(a && b)
  }
  assert.equal(both, 4 * overlap)
})

test('a cache line holds for one use, evicts, and refills', () => {
  const line = { id: 'a', x: 0, y: 0, z: 0, r: 0, mech: { kind: 'cache' as const } }
  const touched = new Map([['a', 100]])
  assert.ok(solid(line, 9999, 0))
  assert.ok(solid(line, 100 + fuse - 1, 0, touched))
  assert.ok(!solid(line, 100 + fuse, 0, touched))
  assert.ok(solid(line, 101 + refill, 0, touched))
})

test('a predicate deck drops the wrong formation and holds the right one', () => {
  const c = courses.kepler
  const mask = [...c.mechs.values()].find((s) => s.mech!.kind === 'mask' && s.mech!.when === 'gather')!
  for (const gather of [true, false]) {
    const g = started('kepler')
    g.p = { x: mask.x, y: mask.y, z: mask.z }
    g.ground = mask.id
    g.anchor = { ...mask }
    g.gathering = gather
    g.tight = Number(gather)
    run(g, 20, () => ({ gather }))
    assert.equal(g.ground === mask.id, gather)
  }
})

test('belts carry 07 along even without input', () => {
  const belt = [...courses.ampere.mechs.values()].find((s) => s.mech!.kind === 'belt' && s.mech!.z > 0)!
  const g = started('ampere')
  g.p = { x: belt.x, y: belt.y, z: belt.z - 4 }
  g.ground = belt.id
  const { z } = g.p
  run(g, 60)
  assert.ok(g.p.z > z + 2)
})

test('the landing forecast agrees with where a jump across switching banks ends up', () => {
  const bank = [...courses.volta.mechs.values()].find((s) => s.mech!.kind === 'bank')!
  for (let start = 0; start < 2 * beat; start += 19) {
    const g = new Game('volta')
    g.tick = start
    g.p = { x: bank.x, y: bank.y, z: bank.z }
    g.ground = bank.id
    if (!solid(bank, start + 1, 0)) continue
    g.step({ z: 1, jump: true })
    const vote = g.landingVote
    if (!vote || vote.miss) continue
    for (let i = 0; i < 200 && !g.ground; i++) g.step({ z: 1 })
    assert.equal(g.ground, vote.surface.id, 'from tick ' + start)
  }
})

test('an Interrupt telegraphs, then a sidestep beats it, a stomp smashes it and standing still hurts', () => {
  const still = duel('interrupt')
  const events = run(still.g, 160)
  assert.ok(events.indexOf('warning') < events.indexOf('hit'))
  const side = duel('interrupt')
  const dodge = run(side.g, 160, (i) => ({ x: i > 40 && i < 85 ? 1 : 0 }))
  assert.ok(dodge.includes('sidestep'))
  assert.ok(!dodge.includes('hit'))
  const parry = duel('interrupt')
  const flipped = run(parry.g, 160, () => {
    const q = parry.foe
    return { gather: q.state === 'charge' && Math.abs(q.p.z - parry.g.p.z) < 5 }
  })
  assert.ok(flipped.includes('parry') && flipped.includes('smash'))
})

test('a tap of Gather returns a Scoreboard packet to its sender', () => {
  const { g, foe } = duel('scoreboard', 0, 16)
  const events = run(g, 400, () => {
    const q = g.encounters.foes.packets[0]
    return { gather: !!q && !q.returned && q.p.z - g.p.z < 3 }
  })
  assert.ok(events.includes('packet') && events.includes('parry'))
  assert.ok(foe.dead && !foe.crashed)
  assert.ok(!events.includes('crash'))
})

test('a Memory Leak grows while ignored and splits once', () => {
  const { g, foe } = duel('leak', 0, 12)
  const before = foe.size
  run(g, 120)
  assert.ok(foe.size > before)
  const { foes } = g.encounters
  g.p = { ...foe.p, y: foe.p.y + foe.height + 0.25 }
  g.ground = ''
  g.v = { x: 0, y: -8, z: 0 }
  run(g, 6)
  assert.ok(foe.dead)
  assert.equal(foes.list.filter((f) => !f.dead).length, 2)
  for (const f of foes.list.filter((q) => !q.dead)) assert.ok(f.size < 0.7)
})

test('a Bank Conflict shrugs off one stomp and falls to a Warp Pop', () => {
  const { g, foe } = duel('conflict', 0, 12)
  const drop = () => {
    g.p = { ...foe.p, y: foe.p.y + foe.height + 0.25 }
    g.ground = ''
    g.v = { x: 0, y: -8, z: 0 }
    run(g, 6)
  }
  drop()
  assert.equal(foe.state, 'open')
  assert.ok(!foe.dead)
  drop()
  assert.ok(foe.dead)
  const pop = duel('conflict', 0, 3.5)
  pop.g.encounters.foes.pop(pop.g)
  assert.ok(pop.foe.dead && !pop.foe.crashed)
})

test('a spread warp sweeps up Cache Misses that sting a gathered one', () => {
  const wide = duel('miss', 0, 9)
  const swept = run(wide.g, 260, () => ({ z: 0.2 }))
  assert.ok(swept.filter((e) => e === 'smash').length >= 4)
  assert.ok(!swept.includes('hit'))
  const tight = duel('miss', 0, 9)
  assert.ok(run(tight.g, 260, (i) => ({ gather: true, z: i < 0 ? 1 : 0 })).includes('hit'))
})

test('a Divergence tether trips a runner and clears under a jump', () => {
  const { g } = duel('divergence', 0, 7)
  assert.ok(run(g, 90, () => ({ z: 1 })).includes('crash'))
  const jump = duel('divergence', 0, 7)
  const events = run(jump.g, 90, (i) => ({ z: 1, jump: i === 22 }))
  assert.ok(events.includes('sidestep'))
  assert.ok(!events.includes('crash'))
})

test('a respawn gets a second of quiet and sends nearby hunters home', () => {
  const { g, foe } = duel('interrupt', 0, 7)
  run(g, 30)
  assert.equal(foe.state, 'windup')
  g.anchor = { ...g.p, id: 'k1x0' }
  g.p.y -= 60
  g.ground = ''
  const events = run(g, HZ)
  assert.ok(events.includes('recover'))
  assert.equal(foe.state, 'idle')
  assert.ok(!events.slice(events.indexOf('recover')).includes('hit'))
})

test('a barrier requires player action even after the room-wide Warp Pop becomes available', () => {
  for (const fight of [true, false]) {
    const g = started('volta')
    const gate = g.course.syncs[0]
    const deck = [...g.course.terrain].find((s) => on(gate, s, 0) && s.y === gate.y)!
    g.p = { x: gate.x, y: gate.y, z: gate.z - 25 }
    g.ground = deck.id
    g.lanes = g.awake = 32
    g.step()
    assert.ok(g.encounters.foes.armed.has(gate.id))
    if (fight)
      for (const f of g.encounters.foes.list) if (f.spec.wave === gate.id) g.encounters.foes.kill(g, f)
    let opened = 0
    for (let i = 1; i < 16 * HZ && !opened; i++) {
      g.step({ z: 1 })
      if (!g.encounters.foes.opened.has(gate.id)) assert.ok(g.p.z <= gate.z)
      else opened = i
    }
    if (fight) assert.ok(opened > 0 && opened <= 2)
    else {
      assert.equal(opened, 0)
      // A replacement takes a moment to arrive.
      const { list } = g.encounters.foes
      for (let i = 0; i < HZ && !list.some((f) => f.spec.wave === gate.id && !f.dead); i++) g.step()
      g.encounters.foes.pop(g)
      g.step()
      assert.ok(g.encounters.foes.opened.has(gate.id))
    }
  }
})

test('the Memory Wall catches a dawdler for a few threads but never traps them', () => {
  const g = started('tesla')
  const chase = g.course.chases[0]
  g.p = { x: chase.x, y: chase.y, z: chase.z + 0.1 }
  g.ground = chase.start.id
  g.lanes = g.awake = 32
  const events = run(g, 4 * HZ)
  assert.ok(events.includes('chase') && events.includes('crash'))
  assert.ok(g.lanes >= 24)
  assert.ok(g.chase.gap(g) > 0)
})

test('neighbouring guardians never share a second act', () => {
  for (const [i, level] of levels.entries())
    if (i) assert.notEqual(styles[level], styles[levels[i - 1]], level)
})

test('every floor kernel leaves safe ground within a short dash of anywhere on the deck', () => {
  const echo = [-6, -4, -2, 0, 2, 4, 6].map((x) => ({ x, z: -5 + x / 3 }))
  for (const level of levels)
    for (let k = 0; k < 12; k++) {
      let burning = 0
      for (let x = -14; x <= 14; x += 2)
        for (let z = -14; z <= 4; z += 2) {
          const p = arenaPoint(x, z, 1)
          if (!hot(level, k, p.x, p.z, echo)) continue
          burning++
          let nearest = Infinity
          for (let a = 0; a < 24; a++)
            for (let r = 1; r <= 9; r += 0.5) {
              const q = {
                x: p.x + r * Math.sin((a * Math.PI) / 12),
                z: p.z + r * Math.cos((a * Math.PI) / 12),
              }
              const safe = arenaPoint(q.x, q.z, 1)
              if (Math.hypot(safe.x - q.x, safe.z - q.z) > 0.01) continue
              if (!hot(level, k, q.x, q.z, echo)) nearest = Math.min(nearest, r)
            }
          // The warning lasts 0.8 s. A dash covers about ten units.
          assert.ok(nearest <= 8, `${level} cycle ${k} at ${p.x},${p.z}`)
        }
      assert.ok(burning > 0, `${level} cycle ${k} is empty`)
    }
})

test('a floor burst waits for its warning, hits only lit cells, and passes under a jump', () => {
  for (const [side, jump] of [
    ['lit', false],
    ['safe', false],
    ['lit', true],
  ] as const) {
    const g = ring('tesla')
    const b = g.boss
    b.restUntil = b.age + restTicks
    const xs = [-6, -4, -2, 0, 2, 4, 6]
    const x = xs.find(
      (q) =>
        hot('tesla', 0, q, -5, []) === (side === 'lit') &&
        hot('tesla', 0, q + cell, -5, []) === (side === 'lit'),
    )!
    g.p.x = b.center.x + snap(x)
    g.p.z = b.center.z - 5
    let burnt = -1
    for (let i = 0; i < 150; i++) {
      g.step({ jump: jump && i === 92 })
      if (g.events.some((e) => ['hit', 'crash', 'loss'].includes(e.type)) && burnt < 0) burnt = i
    }
    assert.equal(burnt >= 0, side === 'lit' && !jump, side + ' jump ' + jump)
    if (burnt >= 0) assert.ok(burnt >= 98, 'burnt at ' + burnt)
  }
})

test('a full fight runs signature, kernel panic, then a single finishing hit on Hopper', () => {
  const g = ring('hopper')
  const b = g.boss
  assert.equal(b.pips, b.spec.hp + 4)
  assert.equal(b.damage, 0)
  b.hits = b.spec.hp
  b.lastHit = b.age
  assert.ok(!b.defeated)
  assert.equal(b.damage, b.spec.hp)
  const events = run(g, 130)
  assert.ok(events.includes('panic'))
  assert.equal(b.act, 2)
  b.panic!.progress = 3
  b.lastHit = b.age
  assert.equal(b.damage, b.spec.hp + 3)
  assert.ok(run(g, 130).includes('overdrive'))
  assert.equal(b.act, 3)
  assert.equal(b.damage, b.spec.hp + 3)
  b.hits = b.spec.hp
  assert.ok(b.defeated)
  assert.equal(b.damage, b.pips)
})

test('a baited charge breaks a power core and stuns the bull', () => {
  const g = ring('hopper')
  const b = g.boss
  Object.assign(b, { act: 2, hits: b.spec.hp, actAt: 0, age: 60 })
  b.panic = new Panic('hopper')
  g.p.x = b.center.x + 8
  g.p.z = b.center.z - 12
  g.step()
  const bull = b.panic.foes[0]
  Object.assign(bull.p, { x: b.center.x + 8, z: b.center.z + 4 })
  bull.dir = { x: 0, z: -1 }
  bull.set('windup', g.tick)
  assert.equal(b.panic.linedUp(b), 2)
  assert.match(b.cue(g).action, /Hold steady/)
  bull.set('charge', g.tick)
  assert.match(b.cue(g).action, /Sidestep/)
  run(g, 60)
  assert.equal(b.panic.progress, 1)
  assert.equal(bull.state, 'stun')
  assert.equal(b.damage, b.spec.hp + 1)
})

test('a power relay scores on contact and cannot be farmed by standing still', () => {
  const g = ring('volta')
  const b = g.boss
  Object.assign(b, { act: 2, hits: b.spec.hp, actAt: 0, age: 1 })
  b.panic = new Panic('volta')
  const { x, z } = b.panic.beacon
  g.p.x = b.center.x + x
  g.p.z = b.center.z + z
  const actions = run(g, HZ)
  assert.equal(b.panic.progress, 1)
  assert.ok(!actions.includes('packet'))
  assert.match(b.cue(g).action, /Jump/)
})

test('the Memory Wall runs every runway with steering alone and ignores jumps and braking', () => {
  for (const level of levels)
    for (const chase of courses[level].chases) {
      const g = started(level)
      g.p = { x: chase.x, y: chase.y, z: chase.z + 0.1 }
      g.land(chase.start)
      g.chase.step(g)
      let turned = false
      while (g.chase.active) {
        const row = g.course.rings.find((q) => q.z > g.p.z - 0.6 && q.z < chase.end)
        const dx = (row?.x ?? chase.x) - g.p.x - (g.v.x * Math.abs(g.v.x)) / 210
        g.step({ x: Math.abs(dx) > 0.3 ? Math.sign(dx) : 0, z: -1, jump: true, brake: true, gather: true })
        turned ||= Math.abs(g.p.x - chase.x) > 3
        assert.ok(g.ground && g.tick < 12 * HZ, level)
        assert.equal(g.p.y, chase.y)
        assert.ok(!g.events.some((e) => ['crash', 'recover', 'jump'].includes(e.type)), level)
      }
      assert.ok(turned && g.events.some((e) => e.type === 'outrun'), level)
    }
})

test('eight threads form a single-use shield and extend Warp Pop during a boss wave', () => {
  for (const count of [7, 8]) {
    const g = ring('tesla')
    const b = g.boss
    g.lanes = g.awake = count
    b.hits = b.spec.hp
    b.lastHit = b.age
    run(g, 65)
    assert.equal(b.act, 2)
    assert.equal(b.crewShield, count === 8)
    assert.equal(g.hammer, count === 8)
    const foes = g.encounters.foes
    foes.list = spawn({ kind: 'conflict', ...g.p, z: g.p.z - 7 })
    foes.pop(g)
    assert.equal(foes.list[0].dead, count === 8)
    const before = g.lanes
    b.damageFrom(g)
    assert.equal(g.lanes, before - (count === 8 ? 0 : 2))
    assert.ok(!b.crewShield)
    b.age += 73
    b.damageFrom(g)
    assert.equal(g.lanes, before - (count === 8 ? 2 : 4))
  }
})

test('both sides of every fork carry the warp to the same checkpoint with different rewards', () => {
  for (const level of ['ampere', 'rubin', 'fermi', 'maxwell', 'pascal', 'ada'] as const) {
    const paths = new Set()
    for (const side of [-1, 1]) {
      const g = started(level)
      const hub = g.course.terrain.find((s) => s.id === 'hub1')!
      g.p = { ...hub, x: hub.x + side * 4 }
      g.land(hub)
      g.lanes = g.awake = 32
      while (g.anchor.id !== 'spillway') {
        g.step({ z: 1 })
        if (g.ground.endsWith('Chute')) paths.add(g.ground)
        assert.ok(g.tick < 5 * HZ, level)
      }
      assert.equal(g.crystals.size, g.clone ? 2 : 5, level)
      assert.equal(g.lanes, 32)
    }
    assert.deepEqual(paths, new Set(['goldChute', 'mintChute']), level)
  }
})

test('timed barriers announce entry, hold the sides and release on a clear or timeout', () => {
  let rooms = 0
  for (const level of levels) {
    const gate = courses[level].syncs.find((s) => s.duration)
    if (!gate) continue
    rooms++
    for (const fight of [true, false]) {
      const g = started(level)
      const foes = g.encounters.foes
      g.p = { x: gate.x, y: gate.y, z: gate.z - 25 }
      g.ground = g.course.terrain.find((s) => on(g.p, s, 0) && s.y === gate.y)!.id
      g.anchor = { ...g.p, id: g.ground }
      g.step()
      assert.ok(g.events.some((e) => e.type === 'ambush'))
      const armed: number = foes.armed.get(gate.id)!
      assert.equal(armed, g.tick)
      g.p.x = gate.x + gate.width / 2
      g.v.x = 4
      g.step()
      assert.ok(g.p.x < gate.x + gate.width / 2)
      assert.equal(g.v.x, 0)
      assert.ok(!g.events.some((e) => e.type === 'ambush'))
      if (fight) {
        for (const f of foes.list) if (f.spec.wave === gate.id) foes.kill(g, f)
      } else {
        g.tick = armed + gate.duration! - 2
        g.step()
        assert.ok(!foes.opened.has(gate.id))
      }
      g.step()
      assert.equal(foes.opened.get(gate.id), g.tick)
      assert.ok(g.events.some((e) => e.type === 'sync'))
      assert.ok(foes.list.filter((f) => f.spec.wave === gate.id).every((f) => f.dead))
    }
  }
  assert.equal(rooms, 8)
})
