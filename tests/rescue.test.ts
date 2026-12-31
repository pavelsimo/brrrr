import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/sim.ts'
import { courses, levels, type Level } from '../src/levels.ts'
import { coach } from '../src/coaching.ts'
import { grade, paceTarget } from '../src/medals.ts'
import { dist, HZ, on } from '../src/course.ts'
import { attacks } from '../src/chase.ts'
import { fallCost, landingCap } from '../src/rescue.ts'

function full(level: Level = 'hopper') {
  const g = new Game(level)
  g.tick = 1
  g.lanes = g.awake = 32
  return g
}
function arena(level: Level) {
  const g = full(level)
  g.p = { ...g.boss.center, z: g.boss.center.z - 8 }
  g.ground = 'dome'
  g.anchor = { ...g.p, id: 'dome' }
  return g
}

test('a rough landing costs six threads at most, and running through them wins them back', () => {
  const g = full()
  const deck = g.course.terrain.find((s) => s.id === 'join1')!
  g.p = { ...deck, z: deck.z - 7 }
  g.ground = deck.id
  g.anchor = { ...deck }
  g.taken = new Set(g.course.rings.keys())
  g.checkFormation(() => false)
  assert.equal(g.lanes, 32 - landingCap)
  const [q] = g.loose
  assert.equal(q.count, landingCap)
  assert.ok(g.course.terrain.some((s) => s.y === q.y && on(q, s, 0)))
  assert.ok(q.z > g.p.z + 4)
  let back = 0
  for (let i = 0; i < 2 * HZ && g.loose.length; i++) {
    g.step({ x: q.x - g.p.x, z: q.z - g.p.z })
    back += g.events.find((e) => e.type === 'regroup')?.value ?? 0
  }
  assert.equal(back, landingCap)
  assert.equal(g.lanes, 32)
})

test('scattered threads fade after six seconds', () => {
  const g = full()
  const deck = g.course.terrain.find((s) => s.id === 'join1')!
  g.p = { ...deck }
  g.ground = deck.id
  g.taken = new Set(g.course.rings.keys())
  g.lose(4)
  assert.equal(g.loose.length, 1)
  for (let i = 0; i < 6 * HZ; i++) g.step()
  assert.equal(g.loose.length, 0)
  assert.equal(g.lanes, 28)
})

test('every course puts scattered threads on solid ground', () => {
  for (const level of levels) {
    const g = full(level)
    for (const s of courses[level].terrain) {
      if (['dome', 'elevator', 'port'].includes(s.id)) continue
      g.loose = []
      g.p = { x: s.x, y: s.y, z: s.z }
      g.lanes = 32
      g.lose(4)
      if (
        (s.w && g.course.checkpoints.includes(s.id)) ||
        ['runway', 'vent', 'cone1', 'coil1', 'coil4', 'k0x0', 'k0x2'].includes(s.id)
      )
        assert.equal(g.loose.length, 1, level + ' ' + s.id)
      for (const q of g.loose) {
        const name = level + ' ' + s.id
        assert.ok(q.y - s.y <= 3.5 && s.y - q.y <= 5 && Math.abs(q.x - s.x) <= 6, name)
        assert.ok(
          g.course.terrain.some((d) => {
            if (d.y !== q.y || !on(q, d, 0)) return false
            if (d.id === 'vent' && s.y >= -1) return false
            if (
              d.w &&
              d.w <= 6 &&
              d.d! <= 6 &&
              g.course.foes.some((f) => f.kind === 'scoreboard' && on(f, d, 0))
            )
              return false
            const r = q.radius!
            return d.w
              ? Math.abs(q.x - d.x) + r <= d.w / 2 + 1e-6 && Math.abs(q.z - d.z) + r <= d.d! / 2 + 1e-6
              : Math.hypot(q.x - d.x, q.z - d.z) + r <= d.r
          }),
          name,
        )
        for (const h of g.encounters.hazards.heat) {
          if (Math.abs(q.y - h.y) >= 2 || Math.abs(q.z - h.z) >= 3) continue
          assert.ok(Math.abs(q.x - h.x) >= 2 + h.scale * 5.67, name)
        }
      }
    }
  }
})

test('hitting a chase shutter leaves a reachable rescue clear of incoming attacks', () => {
  for (const level of levels) {
    for (const run of courses[level].chases) {
      const shutters = courses[level].blockers!.filter((q) => q.z > run.z && q.z < run.end)
      for (const obstacle of shutters) {
        const g = full(level)
        const label = level + ' at ' + obstacle.z
        g.p = { x: obstacle.x, y: obstacle.y, z: obstacle.z - 2 }
        g.land(g.p.z < run.runway.z - run.runway.d! / 2 ? run.start : run.runway)
        g.chase.step(g)
        for (let t = 0; t < HZ && !g.loose.length; t++) g.step()
        const [ring] = g.loose
        assert.ok(ring && ring.z > g.p.z, label)
        for (const shot of run.shots) {
          if (!g.encounters.hazards.tripped.has(shot))
            assert.ok(dist(ring, shot) >= ring.radius! + attacks[run.pursuer].radius, label)
        }
        // Clear the shutter row before steering toward the rescue.
        for (let t = 0; t < HZ / 5; t++) g.step()
        while (g.p.z < ring.z && g.loose.includes(ring) && g.tick < 2 * HZ) {
          const dx = ring.x - g.p.x - (g.v.x * Math.abs(g.v.x)) / 210
          g.step({ x: Math.abs(dx) > 0.15 ? Math.sign(dx) : 0 })
          assert.ok(!g.events.some((e) => e.type === 'crash'), label)
        }
        assert.ok(
          g.events.some((e) => e.type === 'regroup'),
          label,
        )
      }
    }
  }
})

test('a fall costs two threads that wait past the checkpoint, and the lead always survives', () => {
  for (const lanes of [32, 1]) {
    const g = full()
    const bus = g.course.terrain.find((s) => s.id === 'bus')!
    g.lanes = lanes
    g.taken = new Set(g.course.rings.keys())
    g.anchor = { ...bus }
    g.p = { x: bus.x + 40, y: 5, z: bus.z }
    g.ground = ''
    g.step()
    const lost = Math.min(fallCost, lanes - 1)
    assert.deepEqual(
      g.events.filter((e) => e.type === 'recover'),
      [{ type: 'recover', value: lost }],
    )
    assert.equal(g.lanes, lanes - lost)
    assert.equal(g.loose.length, Number(lost > 0))
  }
})

test('rescues can never push a warp past 32 threads', () => {
  const g = full()
  g.lose(4)
  g.wake(8)
  assert.equal(g.lanes, 32)
  assert.equal(g.join(4), 0)
  assert.equal(g.awake, 32)
})

test('jumping on the spot cannot finish Deadlock', () => {
  for (const every of [15, 20, 24, 30]) {
    const g = arena('hopper')
    for (let i = 0; i < 40 * HZ; i++) g.step({ jump: i % every === 0 })
    assert.equal(g.boss.hits, 2)
  }
})

test('the crown moves to a different moth between visits and replays the same way', () => {
  const order = (tick: number) => {
    const g = arena('turing')
    g.tick = tick
    g.boss.step(g)
    return [0, 1, 2].map((hits) => ((g.boss.hits = hits), g.boss.real)).join('')
  }
  const seen = new Set(Array.from({ length: 54 }, (_, i) => order(9000 + i)))
  assert.equal(seen.size, 27)
  assert.equal(order(9001), order(9001))
})

test('wing pads accept both a fresh and a held Gather', () => {
  for (const tap of [false, true]) {
    const g = full()
    g.p = { ...g.paths[0].pad }
    g.ground = ''
    g.v.y = -1
    while (!g.ground) g.step({ gather: true })
    if (tap) g.step({})
    g.step({ gather: true })
    g.step({ gather: true, jump: true })
    assert.equal(!!g.glide, true)
  }
})

test('jump advice appears before a gap on every course with one, and only near the edge', () => {
  for (const level of levels.filter((l) => l !== 'hopper')) {
    const g = full(level)
    const tips = new Set<string>()
    for (const s of g.course.terrain) {
      if (!s.w) continue
      g.ground = s.id
      g.p = { x: s.x, y: s.y, z: s.z + s.d! / 2 - 3 }
      g.v = { x: 0, y: 0, z: 12 }
      const tip = coach(g, false, 'Z', 'C')
      if (tip?.[0] === 'Z') tips.add(tip[1])
      g.p.z -= 20
      if (s.d! > 12) assert.notEqual(coach(g, false, 'Z', 'C')?.[0], 'Z')
    }
    assert.ok(tips.size > 0, level)
  }
})

test('ranks reward a full pack, then speed, and name the next step', () => {
  assert.deepEqual(grade('hopper', 50 * HZ, 32), { rank: 'S', goal: '' })
  assert.equal(grade('hopper', 62 * HZ, 2).rank, 'D')
  assert.equal(grade('hopper', 50 * HZ, 24).goal, '2 more threads for an A')
  assert.equal(grade('hopper', (paceTarget('hopper') + 10) * HZ, 32).rank, 'A')
  assert.match(grade('hopper', (paceTarget('hopper') + 10) * HZ, 32).goal, /^10\.0\ds faster for an S$/)
  assert.equal(
    grade('hopper', (paceTarget('hopper') + 10) * HZ, 31).goal,
    '1 more thread and a faster run for an S',
  )
})

test('short checkpoints leave a reachable rescue after a fall', () => {
  for (const level of ['hopper', 'kepler', 'turing'] as const) {
    const g = new Game(level)
    for (let i = 0; i < 360 && !g.events.some((e) => e.type === 'recover'); i++)
      g.step(level === 'hopper' ? { x: 1 } : { z: 1 })
    const q = g.loose.find((drop) => drop.tick === g.tick)
    assert.ok(q, level)
    assert.equal(q.count, fallCost)
    assert.ok(Math.abs(q.x - g.p.x) >= 2.2)
    const start = g.lanes
    for (let i = 0; i < HZ && g.loose.includes(q); i++) g.step({ x: q.x - g.p.x, z: q.z - g.p.z })
    assert.deepEqual(
      g.events.find((e) => e.type === 'regroup'),
      { type: 'regroup', value: fallCost },
    )
    assert.equal(g.lanes, start + fallCost)
  }
})

test('coincident rescues announce the actual total once, including at the cap', () => {
  for (const lanes of [28, 31]) {
    const g = arena('hopper')
    g.boss.step(g)
    g.lose(2)
    g.lose(2)
    assert.equal(g.loose.length, 2)
    g.lanes = lanes
    g.tick += 30
    g.p = { ...g.loose[0] }
    g.after()
    assert.equal(g.lanes, 32)
    assert.deepEqual(
      g.events.filter((e) => e.type === 'regroup'),
      [{ type: 'regroup', value: 32 - lanes }],
    )
  }
})
