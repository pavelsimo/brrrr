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

for (const level of levels.filter((id) => new Game(id).halfpipe.enabled)) {
  test(level + ' can follow its gold line, chain four boosts and land beyond the fork', () => {
    const g = approach(level)
    const pipe = g.halfpipe
    const chain = new Chain()
    const hits: number[] = []
    const keys = level === 'fermi' ? [7, 25, 43] : []
    let apex = 0,
      launches = 0,
      rewards = 0
    while (g.ground !== 'join1') {
      assert.ok(pipe.inView(g))
      const d = g.p.z - pipe.start
      const first = Math.sign(pipe.strips[1].x)
      const second = Math.sign(pipe.strips[2].x)
      const x = d < 6 ? 0 : d < 22 ? first : d < 45 ? second : d < 52 ? -second : 0
      const jump = keys.length > 0 && d >= keys[0]
      if (jump) keys.shift()
      g.step({ z: 1, x, jump })
      chain.update(g)
      if (pipe.flight) apex = Math.max(apex, g.p.y - pipe.flight.from.y)
      for (const e of g.events) {
        if (e.type === 'strip') hits.push(e.value)
        if (e.type === 'credits') rewards++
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
    assert.equal(rewards, hits.length + g.banked.size)
    assert.equal(g.lanes, 4 + hits.length * 2 + 4 * g.taken.size)
    assert.equal(g.shared, 4)
    assert.equal(g.anchor.id, 'join1')
    assert.equal(g.overclock, undefined)
    assert.ok(g.v.z > speed)
  })
}

test('Tesla crosses a shallow S while Volta holds the high outside wall', () => {
  const s = approach('tesla').halfpipe
  assert.ok(s.center(21) < s.entry.x - 8 && s.center(43) > s.entry.x + 8)
  assert.ok(s.floor(21, 4) - s.floor(21, 0) < 1.5)
  assert.ok(s.strips[1].x < 0 && s.strips[2].x > 0)

  const wall = approach('volta').halfpipe
  assert.ok(wall.center(32) > wall.entry.x + 15)
  assert.ok(wall.floor(32, 4) - wall.floor(32, -4) > 4)
  assert.ok(wall.bank(32, 4) > Math.PI / 3)
  assert.ok(wall.strips[1].x > 3 && wall.strips[2].x > 3)
})

test('Pascal climbs two left shelves with a flat riding line and a steep shoulder', () => {
  const pipe = approach('pascal').halfpipe
  let last = pipe.entry.y
  for (const strip of pipe.strips.slice(1, 3)) {
    const d = (strip.start + strip.end) / 2
    const y = pipe.floor(d, strip.x)
    assert.ok(strip.x < -3 && y > last + 7)
    assert.ok(y > pipe.floor(d, 0) + 2)
    assert.ok(Math.abs(pipe.bank(d, strip.x)) < 0.4)
    assert.ok(pipe.bank(d, -1.5) < -0.8)
    last = y
  }
})

test('Fermi rewards each downslope landing, even after coasting through a missed key', () => {
  for (const timing of [-2.5, 0, 2.5]) {
    const g = approach('fermi')
    const pipe = g.halfpipe
    const keys = [25 + timing, 43 + timing]
    while (g.ground !== 'join1') {
      const d = g.p.z - pipe.start
      const jump = keys.length > 0 && d >= keys[0]
      if (jump) keys.shift()
      g.step({ z: 1, jump })
      if (d > 4 && g.events.some((e) => e.type === 'strip')) {
        assert.ok(g.events.some((e) => e.type === 'land'))
        assert.ok(pipe.floor(d + 0.1, 0) < pipe.floor(d, 0))
      }
      assert.ok(g.tick < 700)
    }
    assert.deepEqual([...pipe.hits], [0, 2, 3])
    assert.equal(g.shared, 0)
  }
})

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
      g.events.some((e) => e.type === 'credits'),
      attempt === 1,
    )
    assert.ok(g.overclock.pace > 20)
    g.recover()
    assert.equal(g.overclock, undefined)
  }
})

test('Hopper hides the halfpipe during Warp Split and restores it on recovery at dispatch', () => {
  const g = approach('hopper')
  const pipe = g.halfpipe
  g.p = { ...g.splitRoute!.pad }
  assert.ok(pipe.inView(g))
  g.step({ jump: true, gather: true })
  assert.ok(g.split)
  for (let i = 0; i < 120; i++) {
    assert.ok(!pipe.inView(g))
    g.step({ x: -1 })
  }
  g.recover()
  assert.equal(g.ground, 'dispatch')
  assert.ok(pipe.inView(g))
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
  for (const level of levels.filter((id) => new Game(id).halfpipe.enabled)) {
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

test('a straight line through the valley runs into Dropouts on the wall and sweep', () => {
  for (const level of ['volta', 'rubin'] as const) {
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
  for (const level of levels.filter((id) => new Game(id).halfpipe.enabled)) {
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

test('Fermi carries speed over all three climbs without any timed jumps', () => {
  const g = approach('fermi')
  const pipe = g.halfpipe
  let peak = 0
  while (g.ground !== 'join1' && g.tick < 600) {
    g.step({ z: 1 })
    if (!g.overclock || pipe.flight) continue
    const d = g.p.z - pipe.start
    if (d > 6) assert.ok(pipe.pace > 2 * speed)
    peak = Math.max(peak, pipe.pace)
  }
  assert.equal(g.ground, 'join1')
  assert.equal(pipe.hits.size, 1)
  assert.ok(peak >= 30)
})
