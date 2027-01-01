import test from 'node:test'
import assert from 'node:assert/strict'
import { HZ, dist, on, type Point } from '../src/course.ts'
import { expressVisible } from '../src/city-machines.ts'
import { section } from '../src/slides.ts'
import { span } from '../src/crew-powers.ts'
import { cageDepth, inRoom, popOffer } from '../src/foes.ts'
import { levels, type Level } from '../src/levels.ts'
import { Game } from '../src/sim.ts'

const sizes = [1, 2, 3, 4, 5, 6, 7, 32]
const rooms = levels.filter((level) => new Game(level).course.syncs.some((s) => !s.destructible))

// Enter a live deck without playing the preceding city. A solo survivor
// already woke everyone, so dormant threads cannot mask a failed rescue.
function start(level: Level, p: Point, lanes = 1) {
  const g = new Game(level)
  g.tick = HZ
  g.p = { x: p.x, y: p.y, z: p.z }
  const { terrain, checkpoints } = g.course
  g.ground = terrain.find((d) => d.y === p.y && on(p, d))!.id
  const anchor = terrain.filter((d) => checkpoints.includes(d.id) && d.z <= p.z).sort((a, b) => b.z - a.z)[0]
  if (anchor) g.anchor = { ...anchor }
  g.lanes = lanes
  g.awake = 32
  return g
}

function enter(level: Level, lanes = 1, captain = true) {
  const s = new Game(level).course.syncs.find((q) => !q.destructible && !!q.captain === captain)!
  const g = start(level, { ...s, z: s.z - 20 }, lanes)
  g.step()
  const foes = g.encounters.foes
  assert.equal(foes.armed.get(s.id), g.tick, s.id)
  return { s, g, foes }
}

test('Ada’s final volley holds a jumping crew until the earned room-wide Pop', () => {
  const level = 'ada'
  for (const lanes of sizes) {
    const { g, s, foes } = enter(level, lanes, false)
    const armed = g.tick
    const deadline = s.duration ?? popOffer + HZ + 1
    let blocked = false
    for (let i = 0; i < deadline && !foes.opened.has(s.id); i++) {
      g.step({ z: 1, jump: i % 100 === 0, gather: i >= popOffer && i < popOffer + HZ })
      if (!foes.opened.has(s.id)) {
        assert.ok(g.p.z <= s.z - 0.7, s.id)
        blocked ||= g.p.z === s.z - 0.7
      }
      assert.equal(g.recoveries, 0, s.id)
      assert.equal(g.coherence.overheat, 0, s.id)
    }
    assert.ok(blocked, s.id)
    assert.equal(foes.opened.get(s.id), armed + deadline, s.id)
    assert.ok(
      g.events.some((e) => e.type === 'sync'),
      s.id,
    )
    assert.equal(g.shared, 4)
    assert.ok(g.lanes >= 9)
    assert.equal(g.encounters.effect, 'cache')
    assert.equal(g.encounters.until - g.tick, Math.round(s.burst! * HZ))
    for (let i = 0; i < 30; i++) {
      g.step({ z: 1 })
      assert.ok(!g.events.some((e) => e.type === 'sync'))
    }
    assert.ok(g.p.z > s.z, s.id)
  }
})

test('no timer, crash or remote Pop releases a captain, even with one thread', () => {
  assert.equal(rooms.length, levels.length)
  for (const level of rooms) {
    const { g, s, foes } = enter(level)
    const boss = foes.list.find((f) => f.spec.captain)!
    assert.equal(foes.list.filter((f) => f.spec.wave === s.id && !f.dead).length, 3)
    for (const enemy of foes.list) if (enemy.spec.wave === s.id) foes.kill(g, enemy, false)
    for (let i = 0; i < popOffer + HZ; i++) {
      g.step({ z: 1 })
      assert.ok(g.p.z <= s.z - 0.7 && !foes.opened.has(s.id), level)
    }
    assert.equal(boss.plates, 3, level)
    g.p = { x: s.x, y: s.y, z: s.z - 20 }
    boss.p = { x: s.x, y: s.y, z: s.z - 5 }
    foes.pop(g)
    assert.equal(boss.plates, 3, level)
    assert.ok(!boss.dead)
    assert.equal(g.recoveries, 0)
  }
})

test('three separate hits release each seal and dismiss escorts exactly once', () => {
  for (const level of rooms) {
    const { g, s, foes } = enter(level)
    const boss = foes.list.find((f) => f.spec.captain)!
    for (const left of [2, 1, 0]) {
      g.tick += HZ
      g.p = { ...boss.p }
      if (boss.kind === 'conflict' && left) {
        foes.pop(g)
        assert.equal(boss.state, 'open')
        assert.equal(boss.plates, left + 1)
      }
      foes.pop(g)
      foes.pop(g)
      assert.equal(boss.plates, left)
      foes.step(g, g.p)
      assert.equal(foes.opened.has(s.id), !left)
      if (left && boss.kind === 'leak')
        assert.equal(foes.list.filter((f) => f.spec.escort && !f.dead).length, 2)
    }
    assert.ok(foes.list.every((f) => f.spec.wave !== s.id || f.dead))
    assert.equal(g.shared, 4)
    assert.ok(g.lanes >= 9)
    assert.equal(g.encounters.effect, 'cache')
    foes.step(g, g.p)
    assert.equal(g.events.filter((e) => e.type === 'sync').length, 1)
  }
})

test('a solo arrival can beat every Captain with Gather and steering alone', () => {
  for (const level of rooms) {
    const { g, s, foes } = enter(level)
    const boss = foes.list.find((f) => f.spec.captain)!
    const gun = boss.kind === 'scoreboard'
    let returns = 0
    for (let i = 0; i < 12 * HZ && !foes.opened.has(s.id); i++) {
      if (gun) {
        // Stand still and catch the shots just before impact.
        const gather = foes.packets.some((q) => !q.returned && dist(g.p, q.p) < 3)
        g.step({ gather })
        if (g.events.some((e) => e.type === 'parry')) returns++
      } else {
        // Chase into Pop range, leaving time to cool down after each release.
        const d = dist(g.p, boss.p)
        const aim = d < 1.6 ? 0 : 1 / d
        g.step({ x: (boss.p.x - g.p.x) * aim, z: (boss.p.z - g.p.z) * aim, gather: i % 112 < 98 })
      }
    }
    assert.ok(foes.opened.has(s.id), level)
    assert.equal(g.recoveries, 0, level)
    if (gun) {
      assert.equal(returns, 3, level)
      assert.equal(g.warpPops, 0, level)
    }
  }
})

test('captain rooms resist backing out to wait safely outside', () => {
  for (const level of rooms) {
    const { g, s, foes } = enter(level)
    for (let i = 0; i < HZ; i++) {
      g.step({ z: -1 })
      assert.ok(g.p.z >= s.z - (s.depth ?? cageDepth), s.id)
      assert.ok(foes.armed.has(s.id))
    }
  }
})

test('a fall clears each unfinished encounter and its packets, then arms a fresh attempt', () => {
  for (const level of rooms) {
    const { g, s, foes } = enter(level)
    const p = { ...g.p },
      ground = g.ground
    const anchor = g.anchor
    g.p.x += 80
    g.ground = ''
    g.v.y = -12
    for (let i = 0; i < 3 * HZ && !g.recoveries; i++) g.step()
    assert.equal(g.recoveries, 1, s.id)
    assert.equal(g.ground, anchor.id)
    assert.ok(!foes.armed.has(s.id) && !foes.opened.has(s.id))
    assert.equal(foes.packets.length, 0)
    g.p = p
    g.ground = ground
    g.step()
    assert.equal(foes.armed.get(s.id), g.tick)
  }
})

test('Ada replaces a wholly crashed wave on solid ground and accepts a mercy Pop between arrivals', () => {
  const { g, s, foes } = enter('ada', 1, false)
  const wave = () => foes.list.filter((f) => f.spec.wave === s.id && !f.dead)
  const armed = g.tick
  for (const f of wave()) foes.kill(g, f, false)
  g.step()
  for (let i = 0; i < 0.6 * HZ; i++) g.step()
  assert.equal(wave().length, 0)
  g.step()
  assert.equal(wave().length, 1)
  const [replacement] = wave()
  assert.equal(replacement.kind, 'interrupt')
  assert.ok(inRoom(s, replacement.p))
  assert.ok(g.tops.some((d) => d.y === replacement.p.y && on(replacement.p, d)))
  assert.ok(dist(g.p, replacement.p) >= 7)
  // Place the next crash inside the empty interval around the offer.
  g.tick = armed + popOffer - HZ
  for (let i = 0; i < HZ - 2; i++) g.step({ gather: true })
  foes.kill(g, replacement, false)
  g.step({ gather: true })
  g.step({ gather: true })
  assert.ok(!foes.opened.size)
  assert.ok(g.coherence.popReady)
  g.step()
  assert.equal(g.warpPops, 1)
  assert.equal(foes.opened.get(s.id), armed + popOffer + 1)
})

test('a swept crossing hits every Sync seal and cannot jump or sidestep a beam wall', () => {
  for (const level of levels)
    for (const s of new Game(level).course.syncs) {
      for (const dx of [-s.width, 0, s.width]) {
        const g = new Game(level)
        const foes = g.encounters.foes
        g.tick = HZ
        g.p = { x: s.x + dx, y: s.y + (dx ? 0 : s.destructible ? 4 : 20), z: s.z - 1 }
        g.v.z = 24
        for (let i = 0; i < 12; i++) {
          const from = { ...g.p }
          g.p.z += g.v.z / HZ
          foes.step(g, from)
        }
        assert.ok(foes.armed.has(s.id) && !foes.opened.has(s.id))
        assert.equal(g.p.z, s.z - 0.7)
      }
    }
})

test('every Tile Bridge accepts a one-frame late tap past the lip or resets a missed crossing', () => {
  for (const level of levels)
    for (const s of new Game(level).course.stations) {
      if (s.kind !== 'bridge') continue
      for (const lanes of sizes)
        for (const miss of [false, true]) {
          const g = start(level, { ...s, z: s.z - 5 }, lanes)
          let taps = 0,
            builds = 0
          for (let i = 0; i < 6 * HZ && g.p.z < s.end + 4 && !g.recoveries; i++) {
            const gather = !miss && !taps && g.p.z > s.end - (s.span ?? span) + 0.1
            if (gather) taps++
            g.step({ z: 1, gather })
            if (g.events.some((e) => e.type === 'buildBridge')) builds++
          }
          assert.equal(builds, Number(!miss), s.deck)
          assert.equal(g.recoveries, Number(miss), s.deck)
          assert.equal(g.crew.tiles.length, 0)
          assert.ok(g.ground && !g.ground.startsWith('span'), s.deck)
          if (!miss) assert.ok(g.p.z >= s.end + 4, s.deck)
          else assert.equal(g.ground, g.anchor.id)
        }
    }
})

test('solo arrival wakes a helper on every runner and beam station and one tap fires exactly once', () => {
  for (const level of levels)
    for (const s of new Game(level).course.stations) {
      if (s.kind === 'bridge') continue
      const g = start(level, s)
      const events: string[] = []
      for (let i = 0; i < HZ; i++) {
        g.step({ gather: i === 20 })
        events.push(...g.events.map((e) => e.type))
      }
      assert.ok(g.lanes >= 2, s.deck)
      assert.equal(events.filter((e) => e === s.kind).length, 1, s.deck)
      if (s.kind === 'beam') assert.equal(events.filter((e) => e === 'beamFire').length, 1, s.deck)
    }
})

test('dropping below each overlapping high road reaches the lower floor and a jump stays underneath', () => {
  for (const level of levels) {
    const { terrain } = new Game(level).course
    for (const roof of terrain.filter((d) => d.overpass)) {
      const low = terrain.find((d) => roof.y - d.y > 4 && on(roof, d))
      if (!low) continue
      const g = new Game(level)
      g.tick = HZ
      g.anchor = { ...roof }
      g.ground = ''
      g.p = { x: roof.x, y: roof.y - 1, z: roof.z }
      g.v.y = -1
      for (let i = 0; i < 2 * HZ && !g.ground; i++) g.step()
      assert.equal(g.ground, low.id, roof.id)
      for (let i = 0; i < HZ; i++) {
        g.step({ jump: i === 0 })
        assert.ok(g.p.y < roof.y, roof.id)
      }
      assert.equal(g.recoveries, 0, roof.id)
    }
  }
})

test('all checkpoint anchors support a full crew for the first second after recovery', () => {
  for (const level of levels)
    for (const id of new Game(level).course.checkpoints) {
      const g = new Game(level)
      g.tick = HZ
      const anchor = g.course.terrain.find((d) => d.id === id)
      assert.ok(anchor, level + ' ' + id)
      g.anchor = { ...anchor }
      g.awake = g.lanes = 32
      g.recover()
      for (let i = 0; i < HZ; i++) {
        g.step()
        assert.equal(g.ground, id, level)
        assert.equal(g.lanes, 32, id)
        assert.ok(!g.events.some((e) => ['hit', 'crash', 'recover'].includes(e.type)), id)
      }
    }
})

test('Rubin shutter opens by beam or close Pop, and blocks a run around it without a pad', () => {
  for (const route of ['beam', 'pop', 'side']) {
    const c = new Game('rubin').course
    const s = c.syncs.find((q) => q.destructible)!
    const pad = c.stations.find((q) => q.deck === 'centralJunction')!
    const g = start('rubin', {
      x: s.x - (route === 'side' ? 6 : 0),
      y: s.y,
      z: route === 'beam' ? pad.z : s.z - 5,
    })
    const foes = g.encounters.foes
    let blocked = false
    for (let i = 0; i < 180; i++) {
      g.step({
        z: route === 'beam' ? 0 : 1,
        gather: route === 'beam' ? i === 0 : route === 'pop' && i >= 70 && i < 170,
      })
      if (!foes.opened.has(s.id) && g.p.z === s.z - 0.7) blocked = true
    }
    assert.equal(g.recoveries, 0)
    assert.equal(blocked, route !== 'beam')
    assert.equal(foes.opened.has(s.id), route !== 'side')
    if (route === 'side') assert.ok(g.p.z < s.z && foes.armed.has(s.id))
    if (route === 'beam') assert.ok(g.p.z === pad.z && !g.warpPops)
    if (route === 'pop') assert.equal(g.warpPops, 1)
  }
})

test('Hopper lift guards both edges through the bend and meets the full width of the exit', () => {
  const pad = new Game('hopper').course.stations.find((s) => s.deck === 'trackBed')!
  for (const offset of [-2, 0, 2]) {
    for (const drift of [-0.25, 0, 0.25]) {
      const g = start('hopper', { ...pad, x: pad.x + offset }, 32)
      for (let i = 0; i < 5 * HZ && g.p.z < pad.end + 12; i++) {
        g.step({ z: 1, x: g.ground === pad.deck ? 0 : drift, gather: i === 0 })
        assert.ok(g.ground, `offset ${offset}, drift ${drift}, z ${g.p.z}`)
      }
      assert.equal(g.ground, 'signalBox')
      assert.equal(g.recoveries, 0)
      assert.equal(g.crew.tiles.length, 0)
    }
  }
})

test('07 can jump over a lift guard', () => {
  const pad = new Game('hopper').course.stations.find((s) => s.deck === 'trackBed')!
  const g = start('hopper', pad, 32)
  for (let i = 0; i < 2 * HZ && g.ground !== 'span2'; i++) g.step({ z: 1, gather: true })
  assert.equal(g.ground, 'span2')
  for (let i = 0; i < HZ / 2; i++) g.step({ x: 1 })
  assert.equal(g.ground, 'span2')
  const edge = g.p.x
  for (let i = 0; i < HZ / 3; i++) g.step({ x: 1, jump: i === 0 })
  assert.ok(g.p.x > edge + 1)
  assert.equal(g.ground, '')
})

test('Tile Bridge hoists the crew smoothly to the signal box, including a stop and reversal', () => {
  const pad = new Game('hopper').course.stations.find((s) => s.deck === 'trackBed')!
  const g = start('hopper', pad, 32)
  const visited = new Set<string>()
  const walk = (z: number) => {
    const y = g.p.y
    g.step({ z, gather: true })
    assert.ok(Math.abs(g.p.y - y) < 0.15)
    assert.ok(g.ground)
    visited.add(g.ground)
  }
  for (let i = 0; i < 3 * HZ && g.p.z < pad.end - 15; i++) walk(1)
  for (let i = 0; i < HZ; i++) walk(0)
  const paused = g.p.y
  for (let i = 0; i < HZ; i++) walk(0)
  assert.equal(g.p.y, paused)
  for (let i = 0; i < HZ / 2; i++) walk(-1)
  assert.ok(g.p.y < paused - 1)
  for (let i = 0; i < 4 * HZ && g.p.z < pad.end + 1; i++) walk(1)
  assert.equal(g.ground, 'signalBox')
  assert.equal(g.p.y, pad.y + 14)
  assert.equal([...visited].filter((id) => id.startsWith('span')).length, 8)
  assert.equal(g.recoveries, 0)
})

test('overpasses clear the lower route by 20 m across bends, banks and train crossings', () => {
  for (const level of levels) {
    const { terrain, lifts, slides, rails } = new Game(level).course
    for (const roof of [...terrain, ...lifts(0)].filter((s) => s.overpass)) {
      const check = (road: string, y: number) => {
        if (level === 'hopper' && ['expressFront', 'expressRear', 'stationClock'].includes(roof.id)) {
          const start = terrain.find((q) => q.id === 'join1')!
          assert.ok(expressVisible(start, roof))
          assert.ok(!expressVisible(start, { ...roof, y: y + 3 }))
        } else assert.ok(roof.y - y >= 20, level + ' ' + road + ' under ' + roof.id)
      }
      const half = roof.d ? roof.d / 2 : roof.r
      const width = roof.w ? roof.w / 2 : roof.r
      const roads = terrain.filter(
        (s) => !s.overpass && s.y < roof.y && Math.abs(s.z - roof.z) < half + (s.d ? s.d / 2 : s.r),
      )
      for (let z = roof.z - half + 0.25; z < roof.z + half; z += 0.5) {
        const banks = slides?.filter((s) => z >= s.z && z <= s.end) ?? []
        for (let x = roof.x - width + 0.25; x < roof.x + width; x += 0.5) {
          const p = { x, y: roof.y, z }
          if (!on(p, roof, 0)) continue
          for (const road of roads) if (on(p, road, 0)) check(road.id, road.y)
          for (const bank of banks) {
            const row = section(bank, z, x)
            if (on(p, row, 0)) check(row.id, row.y)
          }
        }
      }
      for (const rail of rails) {
        if (rail.to.id === roof.id || rail.from.id === roof.id) continue
        for (const p of rail.path) if (p.y < roof.y && on(p, roof, 0)) check(rail.from.id, p.y)
      }
    }
  }
})

test('high springs reach the first upper landing at normal speed and full flow', () => {
  for (const level of levels) {
    for (const pad of new Game(level).terrain.filter((s) => s.launchRise)) {
      for (const flow of [0, 1])
        for (const entry of [-1, 0, 1]) {
          const g = start(level, pad, 32)
          g.flow = flow
          g.p.z += entry * (pad.r - 0.08)
          g.land(pad)
          for (let i = 0; i < 2 * HZ && !g.ground; i++) g.step({ z: 1, gather: true })
          const deck = g.tops.find((s) => s.id === g.ground)
          assert.ok(deck?.overpass && deck.y >= pad.y + pad.launchRise! - 0.2, pad.id)
          assert.equal(g.recoveries, 0, pad.id)
        }
    }
  }
})
