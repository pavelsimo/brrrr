import test from 'node:test'
import assert from 'node:assert/strict'
import { Chain } from '../src/chain.ts'
import { levels, type Level } from '../src/levels.ts'
import { Game } from '../src/sim.ts'
import { speed } from '../src/course.ts'

function approach(level: Level = 'pascal') {
  const g = new Game(level)
  const start = g.course.terrain.find((s) => s.id === 'dispatch')!
  g.p = { ...start }
  g.v.z = speed
  g.land(start)
  return g
}

for (const level of levels) {
  test(level + ' can follow its gold line, chain four boosts and land beyond the fork', () => {
    const g = approach(level)
    const pipe = g.halfpipe
    const chain = new Chain()
    const hits: number[] = []
    let apex = 0,
      launches = 0,
      crystals = 0
    while (g.ground !== 'join1') {
      const d = g.p.z - pipe.start
      const first = Math.sign(pipe.strips[1].x)
      const second = Math.sign(pipe.strips[2].x)
      const x = d < 6 ? 0 : d < 22 ? first : d < 45 ? second : d < 52 ? -second : 0
      g.step({ z: 1, x })
      chain.update(g)
      if (pipe.flight) apex = Math.max(apex, g.p.y - pipe.flight.from.y)
      for (const e of g.events) {
        if (e.type === 'strip') hits.push(e.value)
        if (e.type === 'crystal') crystals++
        if (e.type === 'launchRamp') {
          launches++
          assert.equal(g.ground, '')
          assert.ok(pipe.flight)
          assert.ok(pipe.pace > 2 * speed)
        }
        assert.ok(!['recover', 'loss', 'crash', 'hit'].includes(e.type), e.type)
      }
      assert.ok(g.tick < 600)
    }
    assert.equal(launches, 1)
    assert.ok(apex > 2)
    assert.deepEqual(hits, [1, 2, 3, 4])
    assert.equal(chain.best, 4)
    assert.equal(crystals, hits.length + g.crystals.size)
    assert.equal(g.lanes, 4 + hits.length * 2 + 4 * g.taken.size)
    assert.equal(g.shared, 4)
    assert.equal(g.anchor.id, 'join1')
    assert.equal(g.overclock, undefined)
    assert.ok(g.v.z > speed)
  })
}

test('jumping off a bank lets 07 cut across the bowl and ride the other wall', () => {
  const g = approach()
  const pipe = g.halfpipe
  while (g.p.z < pipe.start + 20) {
    g.step({ z: 1, x: pipe.hits.size ? pipe.side : 0 })
    assert.ok(g.tick < 240)
  }
  assert.ok(pipe.offset * pipe.side > 2)
  g.step({ jump: true, x: -pipe.side })
  assert.equal(g.ground, '')
  assert.ok(g.v.y > 0)
  while (!g.ground) {
    g.step({ z: 1, x: -pipe.side })
    assert.ok(g.tick < 350)
  }
  assert.equal(g.ground, 'mask0')
  assert.ok(pipe.offset * pipe.side < -2)
  assert.ok(Math.abs(g.p.y - pipe.floor(g.p.z - pipe.start, pipe.offset)) < 1e-8)
})

test('recovery allows a new boost without double-paying for a strip', () => {
  const g = approach()
  for (const attempt of [1, 2]) {
    while (!g.overclock?.hits.size) {
      g.step({ z: 1 })
      assert.ok(g.tick < 450)
    }
    assert.equal(
      g.events.some((e) => e.type === 'crystal'),
      attempt === 1,
    )
    assert.ok(g.overclock.pace > 20)
    g.recover()
    assert.equal(g.overclock, undefined)
  }
})

test('Hopper can cut across the early hoops to the mint lane', () => {
  for (const at of [8, 12, 15]) {
    const g = approach('hopper')
    g.lanes = g.awake = 32
    while (g.p.z < g.halfpipe.start + at) {
      g.step({ z: 1 })
      assert.ok(g.tick < 300)
    }
    g.step({ z: 1, x: 1, gather: true })
    assert.ok(g.railExit)
    assert.equal(g.overclock, undefined)
    while (!g.ground) {
      g.step({ z: 1 })
      assert.ok(g.tick < 450)
    }
    assert.equal(g.ground, 'uniform0')
    assert.equal(g.encounters.effect, 'cache')
    assert.equal(g.lanes, 32)
    assert.equal(g.shared, 0)
  }
})

test('the mint lane stays on the lower course on either side of the fork', () => {
  for (const level of levels) {
    const g = approach(level)
    const mint = g.course.terrain.find((s) => s.id === 'uniform0')!
    g.lanes = g.awake = 32
    g.p.x = mint.x
    while (g.ground !== 'join0') {
      g.step({ z: 1, gather: true })
      assert.equal(g.overclock, undefined, level)
      assert.ok(g.tick < 600, level)
    }
    assert.equal(g.lanes, 32, level)
    assert.equal(g.anchor.id, 'join0', level)
  }
})

test('a straight line through the valley runs into Dropouts on sweeps and slaloms', () => {
  for (const level of ['volta', 'ampere'] as const) {
    const g = approach(level)
    let hit = false
    for (let tick = 0; tick < 500 && !g.halfpipe.flight; tick++) {
      g.step({ z: 1 })
      if (g.events.some((e) => e.type === 'hit')) hit = true
    }
    assert.ok(hit, level)
  }
})

test('Overclock joins the entry straight and eases through the bends, banks and launch', () => {
  for (const level of levels) {
    const pipe = approach(level).halfpipe
    const h = 1 / 64
    const center = (d: number) => pipe.center(d)
    assert.equal(center(0), pipe.entry.x)
    assert.equal(center(pipe.lip), pipe.entry.x)
    assert.ok(Math.abs(center(h) - center(0)) < 0.00001, level)
    assert.ok(Math.abs(center(pipe.lip - h) - center(pipe.lip)) < 0.00001, level)
    assert.ok(Math.abs(pipe.floor(pipe.lip, 0) - pipe.entry.y - 14.1) < 1e-6, level)

    // Compare the second differences along the spine and both edges. A
    // tangent-only join can still snap the camera as the curvature changes.
    const heights = [-5.5, 0, 5.5].map((x) => (d: number) => pipe.floor(d, x))
    for (const path of [center, ...heights]) {
      const bend = (d: number) => (path(d + h) - 2 * path(d) + path(d - h)) / (h * h)
      for (let d = h; d < pipe.lip; d += h) {
        assert.ok(Math.abs(bend(d) - bend(d - h)) < 0.01, level + ' near ' + d)
      }
    }
  }
})
